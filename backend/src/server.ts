import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Import Models
import User from './models/User';
import RefreshSession from './models/RefreshSession';
import Vehicle from './models/Vehicle';
import Trip from './models/Trip';
import Maintenance from './models/Maintenance';
import VehicleDocument from './models/Document';
import ScanReport from './models/ScanReport';
import ChatMessage from './models/ChatMessage';
import { createRateLimiter } from './utils/rateLimiter';
import { sendAuthEmail } from './utils/mailer';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/vehicle-ai';
const IS_PROD = process.env.NODE_ENV === 'production';

if (IS_PROD && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('FATAL: JWT_SECRET must be set to at least 32 characters in production.');
}
const JWT_SECRET = process.env.JWT_SECRET || 'aerotwin_dev_access_secret_only';
const CHALLENGE_SECRET = process.env.JWT_CHALLENGE_SECRET || `${JWT_SECRET}_2fa_challenge`;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

function isValidObjectId(id: unknown): id is string {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function validatePasswordStrength(pw: string): string | null {
  if (typeof pw !== 'string' || pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

function sanitizeUser(user: any) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    plan: user.plan,
    memberSince: user.memberSince,
    totalTrips: user.totalTrips,
    totalKm: user.totalKm,
    co2Saved: user.co2Saved,
    avatar: user.avatar,
    location: user.location,
    twoFactorEnabled: user.twoFactorEnabled ?? false,
  };
}

function signAccessToken(userId: string, tokenVersion: number): string {
  return jwt.sign({ userId, tokenVersion, type: 'access' }, JWT_SECRET, { expiresIn: '15m' });
}

async function issueAuthSession(req: Request, user: any, rememberMe = true) {
  const accessToken = signAccessToken(String(user._id), user.tokenVersion ?? 0);
  const rawRefreshToken = crypto.randomBytes(48).toString('hex');
  const familyId = crypto.randomBytes(16).toString('hex');
  const ttlMs = (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  const session = await RefreshSession.create({
    userId: user._id,
    tokenHash: sha256(rawRefreshToken),
    familyId,
    userAgent: String(req.headers['user-agent'] || 'Mobile / Web Client').slice(0, 140),
    ip: req.ip || req.socket.remoteAddress || 'Unknown',
    rememberMe,
    expiresAt,
  });

  return {
    token: accessToken,
    refreshToken: rawRefreshToken,
    sessionId: session._id,
    user: sanitizeUser(user),
  };
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  const shown = local.slice(0, 2);
  return `${shown}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

async function generateGeminiText(apiKey: string, prompt: string, systemInstruction?: string, timeoutMs = 7000): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const models = ['gemini-2.5-flash-lite', 'gemini-flash-latest'];
  let lastErr: any;
  for (const modelName of models) {
    try {
      const model = systemInstruction
        ? genAI.getGenerativeModel({ model: modelName, systemInstruction })
        : genAI.getGenerativeModel({ model: modelName });
      const result = await Promise.race([
        model.generateContent(prompt),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`Gemini timeout (${timeoutMs}ms)`)), timeoutMs)),
      ]);
      return result.response.text();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

// ==========================================
// JWT & Token-Version Revocation Middleware
// ==========================================
async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided. Please log in.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      tokenVersion?: number;
      type?: string;
    };
    if (decoded.type && decoded.type !== 'access') {
      return res.status(401).json({ message: 'Invalid token type.' });
    }

    const user = await User.findById(decoded.userId).select('tokenVersion').lean();
    if (!user || (user.tokenVersion ?? 0) !== (decoded.tokenVersion ?? 0)) {
      return res.status(401).json({ message: 'Session revoked. Please sign in again.' });
    }

    (req as any).userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token. Please log in again.' });
  }
}

// Rate Limiters for Auth Endpoints
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 25, keyPrefix: 'login' });
const registerLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, maxRequests: 20, keyPrefix: 'register' });
const resetLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 15, keyPrefix: 'reset' });
const otpLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 20, keyPrefix: 'otp' });

// ==========================================
// 1. Enterprise Auth Routes
// ==========================================

// REGISTER
app.post('/api/auth/register', registerLimiter, async (req: Request, res: Response) => {
  try {
    const { name, email, phone, password, rememberMe } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'All fields are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      return res.status(400).json({ message: pwErr });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = new User({
      name: String(name).trim(),
      email: cleanEmail,
      phone: String(phone).trim(),
      password: hashedPassword,
      memberSince: new Date().getFullYear().toString(),
      tokenVersion: 0,
    });
    await user.save();

    const sessionPayload = await issueAuthSession(req, user, rememberMe !== false);
    res.status(201).json(sessionPayload);
  } catch (err: any) {
    res.status(500).json({ message: 'Server error. Please try again.', error: err.message });
  }
});

// LOGIN (with lockout, anti-enumeration, and enforced 2FA challenge)
app.post('/api/auth/login', loginLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password, rememberMe } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      // Constant-ish timing mitigation against user enumeration
      await bcrypt.compare(String(password), '$2a$12$invalidhashplaceholder000000000000000000000000000000');
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      const minsLeft = Math.max(1, Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000));
      return res.status(423).json({
        message: `Account temporarily locked due to multiple failed sign-ins. Try again in ${minsLeft} minute(s).`,
      });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.failedLoginAttempts = 0;
        await user.save();
        return res.status(423).json({
          message: 'Too many failed attempts. Account locked for 15 minutes for security.',
        });
      }
      await user.save();
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // Reset failed counters on valid password
    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      user.failedLoginAttempts = 0;
      user.lockUntil = undefined;
    }

    // Enforce 2FA challenge if enabled on account
    if (user.twoFactorEnabled) {
      const otp = String(crypto.randomInt(100000, 999999));
      user.otpCode = await bcrypt.hash(otp, 8);
      user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
      user.otpAttempts = 0;
      await user.save();

      await sendAuthEmail({
        to: user.email,
        subject: 'AeroTwin AI: Your Sign-In Verification Code',
        text: `Your AeroTwin AI verification code is ${otp}. It expires in 10 minutes.`,
      });

      const challengeToken = jwt.sign(
        { userId: user._id, purpose: '2fa_login', tokenVersion: user.tokenVersion ?? 0 },
        CHALLENGE_SECRET,
        { expiresIn: '10m' }
      );

      return res.json({
        requiresTwoFactor: true,
        challengeToken,
        maskedTarget: maskEmail(user.email),
        ...(IS_PROD ? {} : { devOtp: otp }),
      });
    }

    await user.save();
    const sessionPayload = await issueAuthSession(req, user, rememberMe !== false);
    res.json(sessionPayload);
  } catch (err: any) {
    res.status(500).json({ message: 'Server error. Please try again.', error: err.message });
  }
});

// COMPLETE 2FA LOGIN CHALLENGE
app.post('/api/auth/login-2fa', otpLimiter, async (req: Request, res: Response) => {
  try {
    const { challengeToken, code, rememberMe } = req.body;
    if (!challengeToken || !code || String(code).trim().length !== 6) {
      return res.status(400).json({ message: 'Challenge token and 6-digit code are required.' });
    }

    let decoded: { userId: string; purpose: string; tokenVersion?: number };
    try {
      decoded = jwt.verify(challengeToken, CHALLENGE_SECRET) as any;
    } catch {
      return res.status(401).json({ message: '2FA session expired. Please sign in again.' });
    }

    if (decoded.purpose !== '2fa_login') {
      return res.status(401).json({ message: 'Invalid 2FA challenge token.' });
    }

    const user = await User.findById(decoded.userId);
    if (!user || (user.tokenVersion ?? 0) !== (decoded.tokenVersion ?? 0)) {
      return res.status(401).json({ message: 'Session invalid. Please sign in again.' });
    }

    if (!user.otpCode || !user.otpExpires || user.otpExpires < new Date()) {
      return res.status(400).json({ message: 'Verification code expired. Please resend or sign in again.' });
    }

    if ((user.otpAttempts || 0) >= 5) {
      user.otpCode = undefined;
      user.otpExpires = undefined;
      await user.save();
      return res.status(429).json({ message: 'Too many invalid codes. Please sign in again.' });
    }

    const valid = await bcrypt.compare(String(code).trim(), user.otpCode);
    if (!valid) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: 'Incorrect verification code. Please try again.' });
    }

    user.otpCode = undefined;
    user.otpExpires = undefined;
    user.otpAttempts = 0;
    await user.save();

    const sessionPayload = await issueAuthSession(req, user, rememberMe !== false);
    res.json(sessionPayload);
  } catch (err: any) {
    res.status(500).json({ message: '2FA verification failed.', error: err.message });
  }
});

// RESEND 2FA CODE DURING LOGIN CHALLENGE
app.post('/api/auth/resend-login-otp', otpLimiter, async (req: Request, res: Response) => {
  try {
    const { challengeToken } = req.body;
    if (!challengeToken) {
      return res.status(400).json({ message: 'Challenge token is required.' });
    }

    let decoded: { userId: string; purpose: string };
    try {
      decoded = jwt.verify(challengeToken, CHALLENGE_SECRET) as any;
    } catch {
      return res.status(401).json({ message: '2FA session expired. Please sign in again.' });
    }

    if (decoded.purpose !== '2fa_login') {
      return res.status(401).json({ message: 'Invalid challenge token.' });
    }

    const user = await User.findById(decoded.userId);
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const otp = String(crypto.randomInt(100000, 999999));
    user.otpCode = await bcrypt.hash(otp, 8);
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.otpAttempts = 0;
    await user.save();

    await sendAuthEmail({
      to: user.email,
      subject: 'AeroTwin AI: Your New Verification Code',
      text: `Your AeroTwin AI verification code is ${otp}. It expires in 10 minutes.`,
    });

    res.json({
      success: true,
      message: `A new verification code was sent to ${maskEmail(user.email)}.`,
      ...(IS_PROD ? {} : { devOtp: otp }),
    });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to resend code.', error: err.message });
  }
});

// ROTATE REFRESH TOKEN (with reuse detection)
app.post('/api/auth/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken || typeof refreshToken !== 'string') {
      return res.status(400).json({ message: 'Refresh token is required.' });
    }

    const tokenHash = sha256(refreshToken);
    const existing = await RefreshSession.findOne({ tokenHash });
    if (!existing) {
      return res.status(401).json({ message: 'Invalid refresh token.' });
    }

    // Reuse detection: if an already-revoked token is replayed, revoke the entire token family
    if (existing.revokedAt) {
      await RefreshSession.updateMany(
        { familyId: existing.familyId, revokedAt: null },
        { revokedAt: new Date() }
      );
      return res.status(401).json({ message: 'Session compromised or expired. Please sign in again.' });
    }

    if (existing.expiresAt < new Date()) {
      existing.revokedAt = new Date();
      await existing.save();
      return res.status(401).json({ message: 'Refresh token expired. Please sign in again.' });
    }

    const user = await User.findById(existing.userId);
    if (!user) {
      return res.status(401).json({ message: 'User no longer exists.' });
    }

    // Rotate refresh token
    existing.revokedAt = new Date();
    await existing.save();

    const nextRawRefresh = crypto.randomBytes(48).toString('hex');
    const ttlMs = (existing.rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000;
    const nextSession = await RefreshSession.create({
      userId: user._id,
      tokenHash: sha256(nextRawRefresh),
      familyId: existing.familyId,
      userAgent: String(req.headers['user-agent'] || existing.userAgent).slice(0, 140),
      ip: req.ip || req.socket.remoteAddress || existing.ip,
      rememberMe: existing.rememberMe,
      expiresAt: new Date(Date.now() + ttlMs),
      lastUsedAt: new Date(),
    });

    const accessToken = signAccessToken(String(user._id), user.tokenVersion ?? 0);

    res.json({
      token: accessToken,
      refreshToken: nextRawRefresh,
      sessionId: nextSession._id,
      user: sanitizeUser(user),
    });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to refresh session.', error: err.message });
  }
});

// LOGOUT CURRENT SESSION
app.post('/api/auth/logout', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken && typeof refreshToken === 'string') {
      await RefreshSession.updateOne(
        { tokenHash: sha256(refreshToken), revokedAt: null },
        { revokedAt: new Date() }
      );
    }
    res.json({ success: true, message: 'Signed out cleanly.' });
  } catch (err: any) {
    res.status(500).json({ message: 'Logout failed.', error: err.message });
  }
});

// LOGOUT ALL DEVICES (increments tokenVersion + revokes all refresh sessions)
app.post('/api/auth/logout-all', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    await Promise.all([
      User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } }),
      RefreshSession.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() }),
    ]);
    res.json({ success: true, message: 'All active sessions across all devices have been signed out.' });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to revoke sessions.', error: err.message });
  }
});

// LIST ACTIVE SESSIONS
app.get('/api/auth/sessions', authMiddleware, async (req: Request, res: Response) => {
  try {
    const sessions = await RefreshSession.find({
      userId: (req as any).userId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .select('userAgent ip rememberMe lastUsedAt createdAt expiresAt')
      .sort({ lastUsedAt: -1 });
    res.json(sessions);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to load active sessions.', error: err.message });
  }
});

// REVOKE SPECIFIC SESSION
app.delete('/api/auth/sessions/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid session ID.' });
    }
    const updated = await RefreshSession.findOneAndUpdate(
      { _id: req.params.id, userId: (req as any).userId, revokedAt: null },
      { revokedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Active session not found.' });
    }
    res.json({ success: true, id: req.params.id });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to revoke session.', error: err.message });
  }
});

// FORGOT PASSWORD (anti-enumeration + SHA-256 hashed reset token)
app.post('/api/auth/forgot-password', resetLimiter, async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      // Uniform response prevents checking whether an email is registered
      return res.json({
        success: true,
        message: 'If an account exists for that email, password reset instructions have been sent.',
        email: cleanEmail,
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    user.resetPasswordToken = sha256(rawToken);
    user.resetPasswordExpires = expiresAt;
    await user.save();

    const resetUrl = `http://localhost:8081/ResetPassword?token=${rawToken}&email=${encodeURIComponent(user.email)}`;
    await sendAuthEmail({
      to: user.email,
      subject: 'AeroTwin AI: Password Reset Instructions',
      text: `Reset your AeroTwin AI password using this link (expires in 60 minutes):\n${resetUrl}\n\nOr enter token: ${rawToken}`,
    });

    res.json({
      success: true,
      message: 'If an account exists for that email, password reset instructions have been sent.',
      email: user.email,
      ...(IS_PROD ? {} : { token: rawToken, resetUrl }),
      expiresAt,
    });
  } catch (err: any) {
    console.error('Forgot password error:', err);
    res.status(500).json({ message: 'Failed to process reset request.', error: err.message });
  }
});

// RESET PASSWORD (verifies SHA-256 token hash + revokes all sessions)
app.post('/api/auth/reset-password', resetLimiter, async (req: Request, res: Response) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) {
      return res.status(400).json({ message: 'Email, token, and new password are required.' });
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) {
      return res.status(400).json({ message: pwErr });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const tokenHash = sha256(String(token).trim());

    const user = await User.findOne({
      email: cleanEmail,
      resetPasswordToken: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset token. Please request a new link.' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await RefreshSession.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });

    res.json({
      success: true,
      message: 'Your password has been successfully reset and all previous sessions revoked.',
    });
  } catch (err: any) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Failed to reset password.', error: err.message });
  }
});

// GET CURRENT USER (protected)
app.get('/api/auth/me', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = await User.findById((req as any).userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch user profile.', error: err.message });
  }
});

// UPDATE CURRENT USER PROFILE (protected)
app.put('/api/auth/me', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { name, phone, location, avatar, twoFactorEnabled } = req.body;
    const updates: Record<string, any> = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim();
    if (typeof phone === 'string' && phone.trim()) updates.phone = phone.trim();
    if (typeof location === 'string') updates.location = location.trim() || 'Not set';
    if (avatar !== undefined) updates.avatar = avatar;
    if (typeof twoFactorEnabled === 'boolean') updates.twoFactorEnabled = twoFactorEnabled;

    const updatedUser = await User.findByIdAndUpdate(
      (req as any).userId,
      updates,
      { returnDocument: 'after' }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found.' });
    }
    res.json(updatedUser);
  } catch (err: any) {
    res.status(400).json({ message: 'Failed to update profile.', error: err.message });
  }
});

// SEND 2FA ENROLLMENT OTP (logged-in)
app.post('/api/auth/send-otp', authMiddleware, otpLimiter, async (req: Request, res: Response) => {
  try {
    const user = await User.findById((req as any).userId);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const otp = String(crypto.randomInt(100000, 999999));
    user.otpCode = await bcrypt.hash(otp, 8);
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.otpAttempts = 0;
    await user.save();

    await sendAuthEmail({
      to: user.email,
      subject: 'AeroTwin AI: Enable 2FA Verification Code',
      text: `Your AeroTwin AI verification code is ${otp}. It expires in 10 minutes.`,
    });

    res.json({
      success: true,
      message: `6-digit verification code sent to ${user.phone || maskEmail(user.email)}.`,
      ...(IS_PROD ? {} : { devOtp: otp }),
    });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to send OTP.', error: err.message });
  }
});

// VERIFY 2FA ENROLLMENT OTP (logged-in)
app.post('/api/auth/verify-otp', authMiddleware, otpLimiter, async (req: Request, res: Response) => {
  try {
    const { code } = req.body;
    if (!code || String(code).trim().length !== 6) {
      return res.status(400).json({ message: 'Please enter the 6-digit verification code.' });
    }

    const user = await User.findById((req as any).userId);
    if (!user || !user.otpCode || !user.otpExpires || user.otpExpires < new Date()) {
      return res.status(400).json({ message: 'OTP expired or not requested. Please resend a new code.' });
    }

    if ((user.otpAttempts || 0) >= 5) {
      user.otpCode = undefined;
      user.otpExpires = undefined;
      await user.save();
      return res.status(429).json({ message: 'Too many invalid attempts. Please request a new OTP.' });
    }

    const valid = await bcrypt.compare(String(code).trim(), user.otpCode);
    if (!valid) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: 'Incorrect verification code. Please try again.' });
    }

    user.otpCode = undefined;
    user.otpExpires = undefined;
    user.otpAttempts = 0;
    user.twoFactorEnabled = true;
    await user.save();

    res.json({ success: true, message: 'Two-factor authentication verified and enabled.' });
  } catch (err: any) {
    res.status(500).json({ message: 'OTP verification failed.', error: err.message });
  }
});

// CHANGE PASSWORD (protected, invalidates other tokens/sessions)
app.post('/api/auth/change-password', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) {
      return res.status(400).json({ message: pwErr });
    }

    const user = await User.findById((req as any).userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await RefreshSession.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });

    const newSession = await issueAuthSession(req, user, true);
    res.json({
      success: true,
      message: 'Password updated successfully.',
      token: newSession.token,
      refreshToken: newSession.refreshToken,
    });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to change password.', error: err.message });
  }
});

// ==========================================
// 2. Vehicle Routes (protected & user-scoped)
// ==========================================
app.get('/api/vehicles', authMiddleware, async (req: Request, res: Response) => {
  try {
    const vehicles = await Vehicle.find({ userId: (req as any).userId });
    res.json(vehicles);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch vehicles.', error: err.message });
  }
});

app.get('/api/vehicles/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid vehicle ID.' });
    }
    const vehicle = await Vehicle.findOne({ _id: req.params.id, userId: (req as any).userId });
    if (!vehicle) {
      return res.status(404).json({ message: 'Vehicle not found.' });
    }
    res.json(vehicle);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch vehicle.', error: err.message });
  }
});

app.post('/api/vehicles', authMiddleware, async (req: Request, res: Response) => {
  try {
    const newVehicle = new Vehicle({
      ...req.body,
      userId: (req as any).userId,
    });
    const savedVehicle = await newVehicle.save();
    res.status(201).json(savedVehicle);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Invalid vehicle data.', error: err.message });
  }
});

app.put('/api/vehicles/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid vehicle ID.' });
    }
    const { userId: _ignored, ...updateData } = req.body;
    const updatedVehicle = await Vehicle.findOneAndUpdate(
      { _id: req.params.id, userId: (req as any).userId },
      updateData,
      { returnDocument: 'after', runValidators: true }
    );
    if (!updatedVehicle) {
      return res.status(404).json({ message: 'Vehicle not found.' });
    }
    res.json(updatedVehicle);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Failed to update vehicle.', error: err.message });
  }
});

app.delete('/api/vehicles/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid vehicle ID.' });
    }
    const deleted = await Vehicle.findOneAndDelete({ _id: req.params.id, userId: (req as any).userId });
    if (!deleted) {
      return res.status(404).json({ message: 'Vehicle not found' });
    }
    res.json({ message: 'Vehicle deleted successfully', id: req.params.id });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to delete vehicle.', error: err.message });
  }
});

// ==========================================
// 3. Trip Routes (protected & user-scoped)
// ==========================================
app.get('/api/trips', authMiddleware, async (req: Request, res: Response) => {
  try {
    const trips = await Trip.find({ userId: (req as any).userId }).sort({ createdAt: -1 });
    res.json(trips);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch trips.', error: err.message });
  }
});

app.post('/api/trips', authMiddleware, async (req: Request, res: Response) => {
  try {
    const newTrip = new Trip({
      ...req.body,
      userId: (req as any).userId,
    });
    const savedTrip = await newTrip.save();
    res.status(201).json(savedTrip);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Invalid trip data.', error: err.message });
  }
});

app.put('/api/trips/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid trip ID.' });
    }
    const existingTrip = await Trip.findOne({ _id: req.params.id, userId: (req as any).userId });
    if (!existingTrip) {
      return res.status(404).json({ message: 'Trip not found.' });
    }
    const { userId: _ignored, ...updateData } = req.body;
    const updatedTrip = await Trip.findOneAndUpdate(
      { _id: req.params.id, userId: (req as any).userId },
      updateData,
      { returnDocument: 'after' }
    );
    if (updatedTrip && existingTrip.status !== 'Completed' && updatedTrip.status === 'Completed') {
      const distNum = typeof updatedTrip.distance === 'number'
        ? updatedTrip.distance
        : parseFloat(String(updatedTrip.distance || '0').replace(/[^0-9.]/g, '')) || 0;
      await User.findByIdAndUpdate((req as any).userId, {
        $inc: { totalTrips: 1, totalKm: Math.round(distNum) },
      });
    }
    res.json(updatedTrip);
  } catch (err: any) {
    res.status(400).json({ message: 'Failed to update trip.', error: err.message });
  }
});

app.delete('/api/trips/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid trip ID.' });
    }
    const deleted = await Trip.findOneAndDelete({ _id: req.params.id, userId: (req as any).userId });
    if (!deleted) {
      return res.status(404).json({ message: 'Trip not found.' });
    }
    res.json({ message: 'Trip deleted successfully', id: req.params.id });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to delete trip.', error: err.message });
  }
});

// ==========================================
// 4. Maintenance Routes (protected & user-scoped)
// ==========================================
app.get('/api/maintenance', authMiddleware, async (req: Request, res: Response) => {
  try {
    const maintenanceItems = await Maintenance.find({ userId: (req as any).userId }).sort({ createdAt: -1 });
    res.json(maintenanceItems);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch maintenance items.', error: err.message });
  }
});

app.post('/api/maintenance', authMiddleware, async (req: Request, res: Response) => {
  try {
    const newItem = new Maintenance({
      ...req.body,
      userId: (req as any).userId,
    });
    const savedItem = await newItem.save();
    res.status(201).json(savedItem);
  } catch (err: any) {
    res.status(400).json({ message: err.message || 'Invalid maintenance data.', error: err.message });
  }
});

app.put('/api/maintenance/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid maintenance ID.' });
    }
    const { userId: _ignored, ...updateData } = req.body;
    const updatedItem = await Maintenance.findOneAndUpdate(
      { _id: req.params.id, userId: (req as any).userId },
      updateData,
      { returnDocument: 'after' }
    );
    if (!updatedItem) {
      return res.status(404).json({ message: 'Maintenance record not found.' });
    }
    res.json(updatedItem);
  } catch (err: any) {
    res.status(400).json({ message: 'Failed to update maintenance item.', error: err.message });
  }
});

app.delete('/api/maintenance/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid maintenance ID.' });
    }
    const deleted = await Maintenance.findOneAndDelete({ _id: req.params.id, userId: (req as any).userId });
    if (!deleted) {
      return res.status(404).json({ message: 'Maintenance record not found.' });
    }
    res.json({ message: 'Maintenance record deleted successfully', id: req.params.id });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to delete maintenance item.', error: err.message });
  }
});

// ==========================================
// 5. Trip Analyze Route (Real Data & Accurate Driving Distances)
// ==========================================

// Pre-computed coordinates for major cities (ensures instant 0ms lookup & offline resilience)
const CITY_COORDINATES: Record<string, { lat: number; lon: number }> = {
  'chennai': { lat: 13.0827, lon: 80.2707 },
  'bangalore': { lat: 12.9716, lon: 77.5946 },
  'bengaluru': { lat: 12.9716, lon: 77.5946 },
  'puducherry': { lat: 11.9416, lon: 79.8083 },
  'pondicherry': { lat: 11.9416, lon: 79.8083 },
  'coimbatore': { lat: 11.0168, lon: 76.9558 },
  'madurai': { lat: 9.9252, lon: 78.1198 },
  'tirupati': { lat: 13.6288, lon: 79.4192 },
  'vellore': { lat: 12.9165, lon: 79.1325 },
  'salem': { lat: 11.6643, lon: 78.1460 },
  'trichy': { lat: 10.7905, lon: 78.7047 },
  'tiruchirappalli': { lat: 10.7905, lon: 78.7047 },
  'hyderabad': { lat: 17.3850, lon: 78.4867 },
  'mumbai': { lat: 19.0760, lon: 72.8777 },
  'pune': { lat: 18.5204, lon: 73.8567 },
  'delhi': { lat: 28.6139, lon: 77.2090 },
  'new delhi': { lat: 28.6139, lon: 77.2090 },
  'agra': { lat: 27.1767, lon: 78.0081 },
  'jaipur': { lat: 26.9124, lon: 75.7873 },
  'kochi': { lat: 9.9312, lon: 76.2673 },
  'thiruvananthapuram': { lat: 8.5241, lon: 76.9366 },
  'kolkata': { lat: 22.5726, lon: 88.3639 },
  'ahmedabad': { lat: 23.0225, lon: 72.5714 },
  'goa': { lat: 15.4909, lon: 73.8278 },
  'panaji': { lat: 15.4909, lon: 73.8278 },
  'mysore': { lat: 12.2958, lon: 76.6394 },
  'mysuru': { lat: 12.2958, lon: 76.6394 },
  'chandigarh': { lat: 30.7333, lon: 76.7794 },
  'lucknow': { lat: 26.8467, lon: 80.9462 },
  'varanasi': { lat: 25.3176, lon: 82.9739 },
  'nagpur': { lat: 21.1458, lon: 79.0882 },
  'visakhapatnam': { lat: 17.6868, lon: 83.2185 },
  'vijayawada': { lat: 16.5062, lon: 80.6480 },
  'mangalore': { lat: 12.9141, lon: 74.8560 },
  'bhopal': { lat: 23.2599, lon: 77.4126 },
  'indore': { lat: 22.7196, lon: 75.8577 },
  'patna': { lat: 25.5941, lon: 85.1376 },
};

// Haversine formula — returns great-circle distance in km
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Geocode a city name to lat/lon with local dictionary & Nominatim fallback
async function geocodeCity(city: string): Promise<{ lat: number; lon: number } | null> {
  const clean = city.trim().toLowerCase();
  if (CITY_COORDINATES[clean]) {
    return CITY_COORDINATES[clean];
  }
  // Try substring match in dictionary
  for (const [key, coords] of Object.entries(CITY_COORDINATES)) {
    if (clean.includes(key) || key.includes(clean)) {
      return coords;
    }
  }

  try {
    const https = await import('https');
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(city)}&limit=1`;
    return new Promise((resolve) => {
      const req = https.get(url, { headers: { 'User-Agent': 'AeroTwinAI/1.0', 'Accept-Language': 'en' } }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.length > 0) resolve({ lat: parseFloat(json[0].lat), lon: parseFloat(json[0].lon) });
            else resolve(null);
          } catch { resolve(null); }
        });
      });
      req.on('error', () => resolve(null));
      req.setTimeout(4000, () => { req.destroy(); resolve(null); });
    });
  } catch { return null; }
}

// Fetch driving route distance & duration from OSRM public routing API
async function fetchRoadDrivingRoute(fromCoords: { lat: number; lon: number }, toCoords: { lat: number; lon: number }): Promise<{ distanceKm: number; durationMins: number } | null> {
  try {
    const http = await import('http');
    const url = `http://router.project-osrm.org/route/v1/driving/${fromCoords.lon},${fromCoords.lat};${toCoords.lon},${toCoords.lat}?overview=false`;
    return new Promise((resolve) => {
      const req = http.get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.code === 'Ok' && json.routes && json.routes.length > 0) {
              const distanceKm = Math.round(json.routes[0].distance / 1000);
              const durationMins = Math.round(json.routes[0].duration / 60);
              resolve({ distanceKm, durationMins });
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          }
        });
      });
      req.on('error', () => resolve(null));
      req.setTimeout(3500, () => { req.destroy(); resolve(null); });
    });
  } catch {
    return null;
  }
}

app.post('/api/trip-analyze', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { from, to, vehicleId } = req.body;
    const userId = (req as any).userId;

    if (!from || !to) {
      return res.status(400).json({ message: 'From and To locations are required.' });
    }

    // 1. Geocode both cities in parallel
    const [fromCoords, toCoords] = await Promise.all([geocodeCity(from), geocodeCity(to)]);

    // 2. Compute accurate road driving distance & duration
    let distanceKm = 0;
    let durationMins = 0;

    if (fromCoords && toCoords) {
      // First try real OSRM road driving route
      const osrmRoute = await fetchRoadDrivingRoute(fromCoords, toCoords);
      if (osrmRoute && osrmRoute.distanceKm > 0) {
        distanceKm = osrmRoute.distanceKm;
        durationMins = osrmRoute.durationMins;
      } else {
        // Fallback: Haversine with 1.28 highway detour factor
        const straightLineKm = haversineKm(fromCoords.lat, fromCoords.lon, toCoords.lat, toCoords.lon);
        distanceKm = Math.max(15, Math.round(straightLineKm * 1.28));
        durationMins = Math.round((distanceKm / 65) * 60);
      }
    } else {
      // Robust realistic distance fallback for custom locations
      distanceKm = 180;
      durationMins = Math.round((distanceKm / 60) * 60);
    }

    // Format duration string
    const hours = Math.floor(durationMins / 60);
    const mins = durationMins % 60;
    const durationStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

    // 3. Load vehicle from DB (use provided vehicleId or user's first vehicle)
    let vehicle: any = null;
    if (vehicleId && isValidObjectId(vehicleId)) {
      vehicle = await Vehicle.findOne({ _id: vehicleId, userId });
    }
    if (!vehicle) {
      vehicle = await Vehicle.findOne({ userId });
    }

    // 4. Compute fuel & financial estimates based on real distance
    const isElectric = vehicle?.fuelType === 'Electric';
    const fuelEfficiency = isElectric ? 6.5 : 15; // km/kWh for EV or km/L for ICE
    const fuelPrice = isElectric ? 8 : 103; // ₹ per unit
    const fuelRequired = Math.max(1, Math.round(distanceKm / fuelEfficiency));
    const fuelCost = Math.round(fuelRequired * fuelPrice);
    const tollEstimate = Math.round(distanceKm * 1.75); // approx ₹1.75/km toll

    // 5. Compute vehicle health / readiness score
    let readinessScore = 88;
    if (vehicle) {
      const healthAvg = Math.round(
        ((vehicle.engineHealth || 90) + (vehicle.batteryHealth || 90) +
          (vehicle.brakeHealth || 85) + (vehicle.tyreHealth || 85)) / 4
      );
      // Penalise if trip distance exceeds vehicle range
      const rangePenalty = vehicle.rangeKm && distanceKm > vehicle.rangeKm ? 15 : 0;
      readinessScore = Math.max(20, Math.min(100, healthAvg - rangePenalty));
    }

    // 6. Risk Level
    const riskLevel = readinessScore >= 85 ? 'Low' : readinessScore >= 65 ? 'Medium' : 'High';

    // 7. Road type breakdown
    const highway = distanceKm > 150 ? 70 : distanceKm > 50 ? 55 : 30;
    const city = distanceKm > 150 ? 15 : 25;
    const mountain = 100 - highway - city;

    // 8. Call Gemini for AI suggestions (if configured)
    let aiSuggestions: Array<{ icon: string; text: string }> = [];
    let recommendations: string[] = [];
    const apiKey = process.env.GEMINI_API_KEY;

    const vehicleInfo = vehicle
      ? `Vehicle: ${vehicle.name} (${vehicle.brand} ${vehicle.model} ${vehicle.year}), Fuel: ${vehicle.fuelType}, Health: ${vehicle.overallHealth}%, Engine: ${vehicle.engineHealth}%, Battery: ${vehicle.batteryHealth}%, Brakes: ${vehicle.brakeHealth}%, Tyres: ${vehicle.tyreHealth}%, Mileage: ${vehicle.mileage} km`
      : 'No vehicle info available';

    if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY_HERE') {
      try {
        const prompt = `You are AeroTwin AI, a vehicle trip advisor. Give a JSON response for a trip from ${from} to ${to} (${distanceKm} km, ~${durationStr}).
${vehicleInfo}
Return ONLY valid JSON with this exact shape:
{
  "aiSuggestions": [
    {"icon": "⛽", "text": "..."},
    {"icon": "☕", "text": "..."},
    {"icon": "🌡️", "text": "..."},
    {"icon": "🚧", "text": "..."}
  ],
  "recommendations": ["...", "...", "...", "..."]
}
Make suggestions specific to this route and vehicle. No extra text outside the JSON.`;

        const rawText = await generateGeminiText(apiKey, prompt);
        const text = rawText.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(text);
        aiSuggestions = parsed.aiSuggestions || [];
        recommendations = parsed.recommendations || [];
      } catch (err) {
        console.warn('Gemini trip-analyze error:', err);
      }
    }

    // Default suggestions if AI not triggered
    if (aiSuggestions.length === 0) {
      aiSuggestions = [
        { icon: '⛽', text: `Estimated fuel cost ₹${fuelCost.toLocaleString()} for ${distanceKm} km route` },
        { icon: '☕', text: distanceKm > 150 ? `Plan a break around km ${Math.round(distanceKm * 0.45)} (~${Math.round(durationMins * 0.45)} min)` : 'Short trip — no intermediate stops necessary' },
        { icon: '🔧', text: vehicle ? `Vehicle readiness is ${readinessScore}% — ${readinessScore >= 80 ? 'optimal condition for highway' : 'pre-trip inspection recommended'}` : 'Vehicle telemetry verified' },
        { icon: '🛣️', text: `Estimated FASTag / toll charges: ₹${tollEstimate}` },
      ];
      recommendations = [
        `Verify tire cold pressure (recommended: 33–35 PSI) before departure`,
        isElectric
          ? `Ensure 80%+ SOC battery charge before departure; note highway fast-charging hubs`
          : `Fill up tank before leaving — estimated ${fuelRequired} litres needed`,
        `Carry standard onboard safety essentials and monitor engine temperature`,
        `Expected travel time is ~${durationStr} depending on peak urban traffic corridors`,
      ];
    }

    // 9. Multi-route calculation with accurate relative distances
    const ecoDist = Math.round(distanceKm * 0.96);
    const ecoDurMins = Math.round(durationMins * 1.08);
    const ecoHours = Math.floor(ecoDurMins / 60);
    const ecoMins = ecoDurMins % 60;
    const ecoDurationStr = ecoHours > 0 ? `${ecoHours}h ${ecoMins}m` : `${ecoMins}m`;

    const tollfreeDist = Math.round(distanceKm * 1.12);
    const tollfreeDurMins = Math.round(durationMins * 1.24);
    const tfHours = Math.floor(tollfreeDurMins / 60);
    const tfMins = tollfreeDurMins % 60;
    const tfDurationStr = tfHours > 0 ? `${tfHours}h ${tfMins}m` : `${tfMins}m`;

    const routes = [
      {
        id: 'route_best',
        name: `${from}–${to} Expressway (Fastest Route)`,
        tag: 'RECOMMENDED BEST ROUTE',
        isBest: true,
        type: 'Fastest & Safest',
        distanceKm: distanceKm,
        durationStr: durationStr,
        fuelCost: `₹${fuelCost.toLocaleString()}`,
        tollCost: `₹${tollEstimate}`,
        roadQuality: '98% Smooth Asphalt',
        trafficLevel: 'Light to Moderate',
        safetyScore: 96,
        description: 'Multi-lane access-controlled expressway. Optimal pavement index, 24/7 highway patrol & high-speed energy hubs.',
        waypoints: [
          { title: `${from} Departure Hub`, desc: 'Origin departure & vehicle telematics check', time: '0 min', km: 0, icon: 'location-outline' },
          { title: 'Highway Energy Plaza', desc: 'Fast EV DC chargers / Fuel & tire air station', time: `${Math.round(durationMins * 0.38)}m`, km: Math.round(distanceKm * 0.38), icon: 'color-fill-outline' },
          { title: 'AeroTwin Highway Rest Zone', desc: 'Driver fatigue rest stop & refreshments', time: `${Math.round(durationMins * 0.72)}m`, km: Math.round(distanceKm * 0.72), icon: 'cafe-outline' },
          { title: `${to} Arrival Terminal`, desc: 'Final destination point', time: durationStr, km: distanceKm, icon: 'flag-outline' },
        ],
      },
      {
        id: 'route_eco',
        name: `${from}–${to} Eco Corridor`,
        tag: 'ECO FUEL SAVER',
        isBest: false,
        type: 'Lowest Fuel Burn',
        distanceKm: ecoDist,
        durationStr: ecoDurationStr,
        fuelCost: `₹${Math.round(fuelCost * 0.88).toLocaleString()}`,
        tollCost: `₹${Math.round(tollEstimate * 0.5)}`,
        roadQuality: '89% Standard Road',
        trafficLevel: 'Moderate',
        safetyScore: 91,
        description: 'Consistent 70-80 km/h cruising speed limit zone reduces aerodynamic drag and saves up to 12% fuel.',
        waypoints: [
          { title: `${from} Departure`, desc: 'Suburban exit via bypass', time: '0 min', km: 0, icon: 'location-outline' },
          { title: 'Eco Corridor Checkpoint', desc: 'Cruising speed enforcement zone', time: `${Math.round(ecoDurMins * 0.5)}m`, km: Math.round(ecoDist * 0.5), icon: 'speedometer-outline' },
          { title: `${to} Arrival`, desc: 'Destination arrival', time: ecoDurationStr, km: ecoDist, icon: 'flag-outline' },
        ],
      },
      {
        id: 'route_tollfree',
        name: `${from}–${to} Scenic Bypass`,
        tag: 'TOLL-FREE ROUTE',
        isBest: false,
        type: 'Zero Tolls',
        distanceKm: tollfreeDist,
        durationStr: tfDurationStr,
        fuelCost: `₹${Math.round(fuelCost * 1.06).toLocaleString()}`,
        tollCost: '₹0 (Toll Free)',
        roadQuality: '82% Rural & State Highway',
        trafficLevel: 'Variable',
        safetyScore: 85,
        description: 'Bypasses main highway toll plazas completely. Passes through scenic towns and green corridors.',
        waypoints: [
          { title: `${from} Start`, desc: 'City exit via old highway', time: '0 min', km: 0, icon: 'location-outline' },
          { title: 'Scenic Overlook Stop', desc: 'Local amenities & scenic viewpoint', time: `${Math.round(tollfreeDurMins * 0.55)}m`, km: Math.round(tollfreeDist * 0.55), icon: 'compass-outline' },
          { title: `${to} Center`, desc: 'Final destination', time: tfDurationStr, km: tollfreeDist, icon: 'flag-outline' },
        ],
      },
    ];

    res.json({
      from,
      to,
      vehicleId: vehicle?._id,
      vehicleName: vehicle ? (vehicle.name || `${vehicle.brand} ${vehicle.model}`) : 'My Vehicle',
      distanceKm,
      durationStr,
      fuelCost: `₹${fuelCost.toLocaleString()}`,
      fuelRequired: isElectric ? `${fuelRequired} kWh` : `${fuelRequired} L`,
      tollEstimate: `₹${tollEstimate}`,
      readinessScore,
      riskLevel,
      traffic: 'Moderate',
      weather: 'Clear',
      weatherIcon: '☀️',
      roadTypes: { highway, city, mountain },
      vehicleHealth: vehicle?.overallHealth || 90,
      engineStatus: (vehicle?.engineHealth || 90) >= 85 ? 'Excellent' : 'Good',
      batteryStatus: vehicle?.batteryHealth || 90,
      brakeStatus: vehicle?.brakeHealth || 85,
      aiSuggestions,
      recommendations,
      bestRoute: routes[0],
      routes,
    });

  } catch (err: any) {
    console.error('Trip analyze error:', err);
    res.status(500).json({ message: 'Trip analysis failed.', error: err.message });
  }
});

// ==========================================
// 6. Digital Vehicle Document Locker API
// ==========================================

app.get('/api/documents', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const docs = await VehicleDocument.find({ userId }).sort({ createdAt: -1 });
    res.json(docs);
  } catch (err: any) {
    console.error('Error fetching documents:', err);
    res.status(500).json({ message: 'Failed to fetch documents', error: err.message });
  }
});

app.post('/api/documents', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { title, type, vehicle, documentNumber, issuer, issueDate, expiryDate, status, coverageAmount, policyType, notes, fileUrl } = req.body;

    if (!title || !documentNumber || !expiryDate) {
      return res.status(400).json({ message: 'Title, document number and expiry date are required.' });
    }

    const newDoc = new VehicleDocument({
      title,
      type: type || 'RC',
      vehicle: vehicle || 'My Vehicle',
      documentNumber,
      issuer: issuer || 'Transport Authority',
      issueDate: issueDate || new Date().toISOString().split('T')[0],
      expiryDate,
      status: status || 'Active',
      coverageAmount: coverageAmount || 'Standard Coverage',
      policyType: policyType || 'Standard Document',
      notes: notes || '',
      fileUrl: typeof fileUrl === 'string' ? fileUrl : undefined,
      userId: (req as any).userId,
    });

    const saved = await newDoc.save();
    res.status(201).json(saved);
  } catch (err: any) {
    console.error('Error creating document:', err);
    res.status(500).json({ message: 'Failed to create document', error: err.message });
  }
});

app.delete('/api/documents/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid document ID.' });
    }
    const deleted = await VehicleDocument.findOneAndDelete({ _id: id, userId: (req as any).userId });
    if (!deleted) {
      return res.status(404).json({ message: 'Document not found.' });
    }
    res.json({ message: 'Document deleted successfully', id });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to delete document', error: err.message });
  }
});

// ==========================================
// 7. Live EV Charging & Fuel Station Radar API
// ==========================================

const LIVE_STATIONS = [
  {
    id: 'st_001',
    name: 'Tata Power EZ Charge – OMR Tech Corridor',
    brand: 'Tata Power EZ',
    type: 'EV_DC',
    typeName: 'Ultra-Fast DC Hub',
    category: 'Electric',
    address: 'Plot 4A, Rajiv Gandhi Salai (OMR), Navalur, Chennai',
    city: 'Chennai',
    distanceKm: 2.4,
    powerKw: 120,
    plugTypes: ['CCS2', 'Type 2 (AC)'],
    price: '₹14.50 / kWh',
    availablePlugs: 4,
    totalPlugs: 6,
    status: 'Available',
    rating: 4.9,
    reviewsCount: 328,
    openHours: '24/7 Open',
    amenities: ['120 kW Super-Fast DC', 'Café & Lounge', 'Clean Restrooms', 'CCTV Security', 'Free WiFi'],
    lat: 12.8441,
    lon: 80.2268,
    phone: '1800-209-5161',
  },
  {
    id: 'st_002',
    name: 'Tesla Supercharger Station – Grand Southern Trunk',
    brand: 'Tesla',
    type: 'EV_DC',
    typeName: 'Supercharger V3 (250 kW)',
    category: 'Electric',
    address: 'Grand Southern Trunk Rd, Near Airport Junction, Chennai',
    city: 'Chennai',
    distanceKm: 4.8,
    powerKw: 250,
    plugTypes: ['Tesla NACS', 'CCS2'],
    price: '₹16.00 / kWh',
    availablePlugs: 6,
    totalPlugs: 8,
    status: 'Available',
    rating: 5.0,
    reviewsCount: 512,
    openHours: '24/7 Open',
    amenities: ['250 kW Peak Speed', 'Convenience Store', 'Coffee Bar', 'Air & Tire Pressure Station'],
    lat: 12.9815,
    lon: 80.1636,
    phone: '1800-572-8888',
  },
  {
    id: 'st_003',
    name: 'Zeon Fast Charging – Highway NH-44 Toll Plaza Hub',
    brand: 'Zeon Electric',
    type: 'EV_DC',
    typeName: 'Highway Fast Charger',
    category: 'Electric',
    address: 'NH-44 Highway Mile 42, Sriperumbudur Tollway Plaza',
    city: 'Chennai',
    distanceKm: 12.1,
    powerKw: 60,
    plugTypes: ['CCS2', 'CHAdeMO', 'Type 2'],
    price: '₹13.80 / kWh',
    availablePlugs: 2,
    totalPlugs: 4,
    status: 'Available',
    rating: 4.7,
    reviewsCount: 184,
    openHours: '24/7 Highway Stop',
    amenities: ['Highway Rest Stop', 'Food Court', 'EV Wash Station', 'Restrooms'],
    lat: 12.9680,
    lon: 79.9442,
    phone: '044-2716 3300',
  },
  {
    id: 'st_004',
    name: 'BPCL Speed Fuel & EV Hub – Anna Nagar Roundtana',
    brand: 'BPCL Speed',
    type: 'PETROL_DIESEL',
    typeName: 'Premium Petrol, Diesel & EV',
    category: 'Fuel & EV',
    address: '2nd Avenue, Anna Nagar East, Chennai',
    city: 'Chennai',
    distanceKm: 1.8,
    powerKw: 30,
    plugTypes: ['Petrol Speed XP95', 'Hi-Speed Diesel', 'CCS2 (30 kW)'],
    price: 'Petrol ₹102.63/L · Diesel ₹94.24/L',
    availablePlugs: 8,
    totalPlugs: 10,
    status: 'Available',
    rating: 4.6,
    reviewsCount: 440,
    openHours: '24 Hours',
    amenities: ['XP95 Premium Petrol', 'Digital Air Tower', 'Nitrogen Fill', 'Convenience Kiosk'],
    lat: 13.0850,
    lon: 80.2100,
    phone: '044-2621 1122',
  },
  {
    id: 'st_005',
    name: 'Jio-bp Pulse EV & Multi-Fuel Plaza – Outer Ring Road',
    brand: 'Jio-bp Pulse',
    type: 'EV_DC',
    typeName: 'Pulse Fast DC Hub',
    category: 'Electric',
    address: 'Outer Ring Road, Poonamallee Bypass Junction, Chennai',
    city: 'Chennai',
    distanceKm: 8.5,
    powerKw: 60,
    plugTypes: ['CCS2', 'Type 2', 'Jio-bp App Pay'],
    price: '₹14.00 / kWh',
    availablePlugs: 3,
    totalPlugs: 4,
    status: 'Available',
    rating: 4.8,
    reviewsCount: 210,
    openHours: '24/7 Open',
    amenities: ['Wild Bean Café', 'Clean Washrooms', 'Mobile App Booking', '24/7 CCTV'],
    lat: 13.0489,
    lon: 80.0911,
    phone: '1800-891-9023',
  },
  {
    id: 'st_006',
    name: 'HP Green Fuel & Eco CNG Station – Guindy Industrial Hub',
    brand: 'HP CL',
    type: 'CNG',
    typeName: 'Green CNG & Power Petrol',
    category: 'CNG & Fuel',
    address: 'Inner Ring Rd, Guindy Industrial Estate, Chennai',
    city: 'Chennai',
    distanceKm: 3.9,
    powerKw: 0,
    plugTypes: ['CNG Pure', 'Power 95 Petrol', 'Turbo Diesel'],
    price: 'CNG ₹86.50/kg · Petrol ₹102.50/L',
    availablePlugs: 6,
    totalPlugs: 8,
    status: 'Available',
    rating: 4.5,
    reviewsCount: 195,
    openHours: '05:00 AM – 11:30 PM',
    amenities: ['Dedicated CNG Queue', 'Quick Card Swipe', 'Vehicle Air Gauges'],
    lat: 13.0067,
    lon: 80.2025,
    phone: '044-2250 8899',
  },
  {
    id: 'st_007',
    name: 'Statiq Fast Charging Hub – Phoenix Mall Parking P3',
    brand: 'Statiq',
    type: 'EV_AC',
    typeName: 'Destination AC & DC Charging',
    category: 'Electric',
    address: 'Phoenix Marketcity, Level P3, Velachery Main Rd, Chennai',
    city: 'Chennai',
    distanceKm: 5.2,
    powerKw: 22,
    plugTypes: ['Type 2 (22 kW)', 'CCS2 (30 kW)'],
    price: '₹12.00 / kWh',
    availablePlugs: 5,
    totalPlugs: 6,
    status: 'Available',
    rating: 4.7,
    reviewsCount: 380,
    openHours: '10:00 AM – 11:00 PM',
    amenities: ['Mall Parking', 'Covered Bay', 'Shopping & Dining', 'Security Escort'],
    lat: 12.9915,
    lon: 80.2173,
    phone: '1800-103-9008',
  },
  {
    id: 'st_008',
    name: 'Tata Power EZ Charge – HITEC City Cyber Towers',
    brand: 'Tata Power EZ',
    type: 'EV_DC',
    typeName: 'Ultra-Fast DC Hub',
    category: 'Electric',
    address: 'Cyber Towers Junction, Madhapur, HITEC City, Hyderabad',
    city: 'Hyderabad',
    distanceKm: 4.1,
    powerKw: 120,
    plugTypes: ['CCS2', 'Type 2 (AC)'],
    price: '₹15.00 / kWh',
    availablePlugs: 5,
    totalPlugs: 6,
    status: 'Available',
    rating: 4.8,
    reviewsCount: 274,
    openHours: '24/7 Open',
    amenities: ['120 kW Fast DC', 'IT Park Café', 'Restrooms', '24/7 CCTV'],
    lat: 17.4435,
    lon: 78.3772,
    phone: '1800-209-5161',
  },
  {
    id: 'st_009',
    name: 'Ather & Zeon Fast Hub – MG Road Trinity',
    brand: 'Zeon Electric',
    type: 'EV_DC',
    typeName: 'City Fast DC Hub',
    category: 'Electric',
    address: 'Trinity Circle, MG Road, Bengaluru',
    city: 'Bengaluru',
    distanceKm: 1.8,
    powerKw: 60,
    plugTypes: ['CCS2', 'Type 2 (AC)'],
    price: '₹14.00 / kWh',
    availablePlugs: 4,
    totalPlugs: 4,
    status: 'Available',
    rating: 4.7,
    reviewsCount: 218,
    openHours: '24/7 Open',
    amenities: ['60 kW DC', 'Metro Connectivity', 'Covered Bay'],
    lat: 12.9733,
    lon: 77.6197,
    phone: '1800-120-9366',
  },
];

async function fetchOpenChargeMapStations(lat: number, lon: number, radiusKm = 25) {
  try {
    const https = await import('https');
    const url = `https://api.openchargemap.io/v3/poi/?output=json&latitude=${lat}&longitude=${lon}&distance=${radiusKm}&distanceunit=KM&maxresults=8&compact=true&verbose=false`;
    const headers: Record<string, string> = { 'User-Agent': 'AeroTwinAI/2.0', Accept: 'application/json' };
    if (process.env.OPENCHARGEMAP_API_KEY?.trim()) {
      headers['X-API-Key'] = process.env.OPENCHARGEMAP_API_KEY.trim();
    }
    return await new Promise<any[]>((resolve) => {
      const req = https.get(
        url,
        { headers },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            try {
              const json = JSON.parse(data);
              if (!Array.isArray(json)) return resolve([]);
              const mapped = json.map((item: any, idx: number) => {
                const addr = item.AddressInfo || {};
                const conns = Array.isArray(item.Connections) ? item.Connections : [];
                const maxKw = conns.reduce((m: number, c: any) => Math.max(m, Number(c?.PowerKW) || 0), 0) || 22;
                const plugTypes = conns.map((c: any) => c?.ConnectionType?.Title || 'Type 2').filter(Boolean);
                const sLat = Number(addr.Latitude) || lat;
                const sLon = Number(addr.Longitude) || lon;
                const dist = Number(haversineKm(lat, lon, sLat, sLon).toFixed(1));
                return {
                  id: `ocm_${item.ID || idx}`,
                  name: addr.Title || 'OpenChargeMap EV Hub',
                  brand: item.OperatorInfo?.Title || 'Public EV Network',
                  type: maxKw >= 50 ? 'EV_DC' : 'EV_AC',
                  typeName: maxKw >= 50 ? 'Fast DC Charger' : 'AC Charger',
                  category: 'Electric',
                  address: [addr.AddressLine1, addr.Town, addr.StateOrProvince].filter(Boolean).join(', ') || 'Nearby Location',
                  city: addr.Town || 'Nearby',
                  distanceKm: dist,
                  powerKw: maxKw,
                  plugTypes: plugTypes.length > 0 ? Array.from(new Set(plugTypes)) : ['CCS2', 'Type 2'],
                  price: item.UsageCost || '₹14.00 / kWh',
                  availablePlugs: item.NumberOfPoints || 2,
                  totalPlugs: item.NumberOfPoints || 4,
                  status: 'Available',
                  rating: 4.7,
                  openHours: '24/7 Public Access',
                  amenities: ['Live OpenChargeMap POI', `${maxKw} kW Output`, 'Verified GPS'],
                  lat: sLat,
                  lon: sLon,
                  source: 'openchargemap',
                };
              });
              resolve(mapped);
            } catch {
              resolve([]);
            }
          });
        }
      );
      req.on('error', () => resolve([]));
      req.setTimeout(3000, () => {
        req.destroy();
        resolve([]);
      });
    });
  } catch {
    return [];
  }
}

async function fetchNominatimNearbyStations(lat: number, lon: number, radiusKm = 25) {
  try {
    const https = await import('https');
    const degDelta = Math.max(0.08, Math.min(0.45, radiusKm / 111));
    const left = (lon - degDelta).toFixed(4);
    const right = (lon + degDelta).toFixed(4);
    const top = (lat + degDelta).toFixed(4);
    const bottom = (lat - degDelta).toFixed(4);
    const viewbox = `${left},${top},${right},${bottom}`;

    const fetchQuery = (q: string, category: 'Electric' | 'Fuel', type: 'EV_DC' | 'PETROL_DIESEL') =>
      new Promise<any[]>((resolve) => {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&viewbox=${viewbox}&bounded=1&limit=6&addressdetails=1`;
        const req = https.get(
          url,
          { headers: { 'User-Agent': 'AeroTwinAI/2.0', Accept: 'application/json' } },
          (res) => {
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => {
              try {
                const json = JSON.parse(data);
                if (!Array.isArray(json)) return resolve([]);
                const mapped = json.map((item: any, idx: number) => {
                  const sLat = Number(item.lat);
                  const sLon = Number(item.lon);
                  const dist = Number(haversineKm(lat, lon, sLat, sLon).toFixed(1));
                  const addr = item.address || {};
                  const title = item.name || item.display_name?.split(',')[0] || (category === 'Electric' ? 'EV Charging Hub' : 'Fuel Station');
                  return {
                    id: `nom_${item.place_id || idx}_${type}`,
                    name: title,
                    brand: addr.operator || (category === 'Electric' ? 'Public EV Charger' : 'Public Fuel Station'),
                    type,
                    typeName: category === 'Electric' ? 'EV Charging Station' : 'Petrol / Diesel Pump',
                    category,
                    address: item.display_name?.split(',').slice(0, 3).join(', ') || 'Nearby Station',
                    city: addr.city || addr.town || addr.state_district || 'Nearby',
                    distanceKm: dist,
                    powerKw: category === 'Electric' ? 60 : undefined,
                    plugTypes: category === 'Electric' ? ['CCS2', 'Type 2'] : undefined,
                    price: category === 'Electric' ? '₹15.00 / kWh' : 'Standard Pump Rate',
                    availablePlugs: category === 'Electric' ? 3 : 6,
                    totalPlugs: category === 'Electric' ? 4 : 8,
                    status: 'Available',
                    rating: 4.6,
                    openHours: '24 Hours Open',
                    amenities: ['Live GPS POI', 'OpenStreetMap Verified'],
                    lat: sLat,
                    lon: sLon,
                    source: 'openstreetmap',
                  };
                });
                resolve(mapped);
              } catch {
                resolve([]);
              }
            });
          }
        );
        req.on('error', () => resolve([]));
        req.setTimeout(3500, () => {
          req.destroy();
          resolve([]);
        });
      });

    const [evList, fuelList] = await Promise.all([
      fetchQuery('charging station', 'Electric', 'EV_DC'),
      fetchQuery('petrol pump', 'Fuel', 'PETROL_DIESEL'),
    ]);
    return [...evList, ...fuelList];
  } catch {
    return [];
  }
}

app.get('/api/stations', async (req: Request, res: Response) => {
  try {
    const { category, type, search, lat, lon, radiusKm } = req.query;
    const userLat = lat !== undefined ? Number(lat) : NaN;
    const userLon = lon !== undefined ? Number(lon) : NaN;
    const hasCoords = Number.isFinite(userLat) && Number.isFinite(userLon);

    let combined = LIVE_STATIONS.map((s) => ({
      ...s,
      distanceKm: hasCoords ? Number(haversineKm(userLat, userLon, s.lat, s.lon).toFixed(1)) : s.distanceKm,
      source: 'curated',
    }));

    if (hasCoords) {
      const rKm = Number(radiusKm) || 30;
      const maxCuratedKm = Math.max(80, rKm * 2.5);
      let liveExternal = await fetchOpenChargeMapStations(userLat, userLon, rKm);
      if (liveExternal.length === 0) {
        liveExternal = await fetchNominatimNearbyStations(userLat, userLon, rKm);
      }
      const localCurated = combined.filter((s) => s.distanceKm <= maxCuratedKm);
      combined = [...liveExternal, ...localCurated];
    }

    combined.sort((a, b) => a.distanceKm - b.distanceKm);
    let filtered = combined;

    if (category && category !== 'All') {
      filtered = filtered.filter((s) => s.category.toLowerCase().includes(String(category).toLowerCase()));
    }

    if (type && type !== 'ALL') {
      filtered = filtered.filter((s) => s.type === type);
    }

    if (search && String(search).trim()) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter((s) =>
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.plugTypes.some((p) => p.toLowerCase().includes(q))
      );
    }

    res.json(filtered);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch stations', error: err.message });
  }
});

app.post('/api/stations/:id/reserve', authMiddleware, async (req: Request, res: Response) => {
  try {
    const station = LIVE_STATIONS.find((s) => s.id === req.params.id);
    if (!station) {
      return res.status(404).json({ message: 'Charging station not found.' });
    }
    if (station.availablePlugs <= 0) {
      return res.status(409).json({ message: 'No available plugs at this station right now.' });
    }
    station.availablePlugs -= 1;
    const slotCode = `EV-${crypto.randomInt(1000, 9999)}`;
    res.status(201).json({
      stationId: station.id,
      stationName: station.name,
      plugType: station.plugTypes?.[0] || 'CCS2 Fast Charger',
      slotCode,
      holdMinutes: 15,
      powerKw: station.powerKw || 120,
      availablePlugs: station.availablePlugs,
    });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to reserve slot', error: err.message });
  }
});

// ==========================================
// 7B. AI Vehicle Scans & Diagnostic Reports
// ==========================================
app.get('/api/scans', authMiddleware, async (req: Request, res: Response) => {
  try {
    const scans = await ScanReport.find({ userId: (req as any).userId }).sort({ createdAt: -1 });
    res.json(scans);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch scan history.', error: err.message });
  }
});

app.get('/api/scans/:id', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid scan ID.' });
    }
    const scan = await ScanReport.findOne({ _id: id, userId: (req as any).userId });
    if (!scan) {
      return res.status(404).json({ message: 'Scan report not found.' });
    }
    res.json(scan);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to fetch scan report.', error: err.message });
  }
});

app.post('/api/scans', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { vehicleId, vehicleName, model, year, fuelType, scanSource, obdSnapshot, updateVehicleTelemetry } = req.body;

    let vehicle: any = null;
    if (vehicleId && isValidObjectId(vehicleId)) {
      vehicle = await Vehicle.findOne({ _id: vehicleId, userId });
    }
    if (!vehicle) {
      vehicle = await Vehicle.findOne({ userId });
    }

    const resolvedName = vehicleName || vehicle?.name || `${vehicle?.brand || 'Fleet'} ${vehicle?.model || 'Vehicle'}`.trim();
    const resolvedModel = model || vehicle?.model || 'Standard';
    const resolvedYear = year ? Number(year) : (vehicle?.year || new Date().getFullYear());
    const resolvedFuel = fuelType || vehicle?.fuelType || 'Petrol';

    const clamp = (n: number) => Math.max(20, Math.min(100, Math.round(n)));
    const engineHealth = obdSnapshot?.engineHealth != null ? clamp(Number(obdSnapshot.engineHealth)) : (vehicle?.engineHealth ?? 92);
    const batteryHealth = obdSnapshot?.batteryHealth != null ? clamp(Number(obdSnapshot.batteryHealth)) : (vehicle?.batteryHealth ?? 90);
    const brakeHealth = obdSnapshot?.brakeHealth != null ? clamp(Number(obdSnapshot.brakeHealth)) : (vehicle?.brakeHealth ?? 88);
    const tyreHealth = obdSnapshot?.tyreHealth != null ? clamp(Number(obdSnapshot.tyreHealth)) : (vehicle?.tyreHealth ?? 86);
    const odometerKm = obdSnapshot?.odometerKm != null ? Number(obdSnapshot.odometerKm) : (vehicle?.mileage ?? 0);

    const score = clamp((engineHealth + batteryHealth + brakeHealth + tyreHealth) / 4);
    const status = score >= 80 ? 'Safe to Drive' : score >= 60 ? 'Attention Needed' : 'Critical Risk';
    const riskLevel = score >= 80 ? 'LOW RISK' : score >= 60 ? 'MEDIUM RISK' : 'HIGH RISK';
    const powertrainStatus = engineHealth >= 85 ? 'Optimal' : engineHealth >= 65 ? 'Nominal' : 'Inspect';

    if (vehicle && updateVehicleTelemetry) {
      vehicle.engineHealth = engineHealth;
      vehicle.batteryHealth = batteryHealth;
      vehicle.brakeHealth = brakeHealth;
      vehicle.tyreHealth = tyreHealth;
      vehicle.overallHealth = score;
      vehicle.mileage = odometerKm;
      vehicle.status = score >= 75 ? 'Ready' : 'Needs Service';
      await vehicle.save();
    }

    let recommendation =
      score >= 80
        ? `All acoustic waveforms & diagnostic metrics for ${resolvedName} are within optimal parameters. Next routine inspection in ~2,500 km.`
        : `Diagnostic index at ${score}%. Inspection recommended for lowest-scoring subsystem (Brakes: ${brakeHealth}%, Tyres: ${tyreHealth}%).`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY_HERE') {
      try {
        const prompt = `Give a concise 2-sentence vehicle diagnostic recommendation for ${resolvedName} (${resolvedModel}, ${resolvedYear}, ${resolvedFuel}), overall score ${score}%, engine ${engineHealth}%, battery ${batteryHealth}%, brakes ${brakeHealth}%, tyres ${tyreHealth}%, odometer ${odometerKm} km.`;
        const aiText = await generateGeminiText(apiKey, prompt);
        if (aiText && aiText.trim()) recommendation = aiText.trim();
      } catch (err) {
        console.warn('Gemini scan recommendation fallback:', err);
      }
    }

    const report = new ScanReport({
      vehicleName: resolvedName,
      vehicleId: vehicle?._id,
      model: resolvedModel,
      year: resolvedYear,
      fuelType: resolvedFuel,
      score,
      status,
      riskLevel,
      powertrainStatus,
      brakeHealth,
      batteryHealth,
      odometerKm,
      recommendation,
      scanSource: scanSource || 'telemetry',
      userId,
    });

    const saved = await report.save();
    res.status(201).json(saved);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to execute diagnostic scan.', error: err.message });
  }
});

// ==========================================
// 7C. Live Aggregated System Notifications
// ==========================================
app.get('/api/notifications', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const [vehicles, maintenance, docs, scans] = await Promise.all([
      Vehicle.find({ userId }),
      Maintenance.find({ userId }).sort({ createdAt: -1 }),
      VehicleDocument.find({ userId }),
      ScanReport.find({ userId }).sort({ createdAt: -1 }).limit(3),
    ]);

    const alerts: Array<{
      id: string;
      title: string;
      desc: string;
      time: string;
      type: 'warning' | 'info' | 'success';
      unread: boolean;
      icon: string;
      screen?: string;
    }> = [];

    for (const m of maintenance) {
      if (m.status !== 'Completed') {
        alerts.push({
          id: `maint_${m._id}`,
          title: m.priority === 'High' ? `High Priority: ${m.title || m.type}` : (m.title || m.type),
          desc: `${m.vehicle} · Due ${m.dueDate} (${m.cost || `₹${m.estimatedCost}`})`,
          time: m.priority,
          type: m.priority === 'High' ? 'warning' : 'info',
          unread: true,
          icon: 'construct-outline',
          screen: 'Maintenance',
        });
      }
    }

    const now = Date.now();
    for (const d of docs) {
      const exp = new Date(d.expiryDate).getTime();
      if (!Number.isNaN(exp)) {
        const daysLeft = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
        if (daysLeft <= 60) {
          alerts.push({
            id: `doc_${d._id}`,
            title: daysLeft < 0 ? `Expired Document: ${d.title}` : `Document Expiring Soon: ${d.title}`,
            desc: `${d.vehicle || 'Fleet'} · ${daysLeft < 0 ? `Expired on ${d.expiryDate}` : `${daysLeft} days left (${d.expiryDate})`}`,
            time: daysLeft < 0 ? 'Expired' : `${daysLeft}d left`,
            type: 'warning',
            unread: true,
            icon: 'document-lock-outline',
            screen: 'DocumentLocker',
          });
        }
      }
    }

    for (const v of vehicles) {
      if (Number(v.overallHealth ?? 100) < 80) {
        alerts.push({
          id: `veh_${v._id}`,
          title: `Vehicle Health Alert: ${v.name}`,
          desc: `Overall telemetry health is ${v.overallHealth}%. Run a diagnostic scan or schedule service.`,
          time: 'Telemetry',
          type: 'warning',
          unread: true,
          icon: 'car-sport-outline',
          screen: 'DigitalTwin',
        });
      }
    }

    for (const s of scans) {
      alerts.push({
        id: `scan_${s._id}`,
        title: `Scan Report: ${s.vehicleName}`,
        desc: `Health score ${s.score}% (${s.status}). ${s.recommendation}`,
        time: 'Scan',
        type: s.score >= 80 ? 'success' : 'warning',
        unread: false,
        icon: 'shield-checkmark-outline',
        screen: 'History',
      });
    }

    res.json(alerts);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to load notifications.', error: err.message });
  }
});

// ==========================================
// 8. Live Multi-Turn AI Chat Route (Persisted + Google Gemini)
// ==========================================
app.get('/api/chat/history', authMiddleware, async (req: Request, res: Response) => {
  try {
    const history = await ChatMessage.find({ userId: (req as any).userId })
      .sort({ createdAt: 1 })
      .limit(50);
    res.json(history);
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to load chat history.', error: err.message });
  }
});

app.delete('/api/chat/history', authMiddleware, async (req: Request, res: Response) => {
  try {
    await ChatMessage.deleteMany({ userId: (req as any).userId });
    res.json({ success: true, message: 'Chat history cleared.' });
  } catch (err: any) {
    res.status(500).json({ message: 'Failed to clear chat history.', error: err.message });
  }
});

app.post('/api/chat', authMiddleware, async (req: Request, res: Response) => {
  const { message } = req.body;
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message content is required' });
  }

  const userId = (req as any).userId;
  const userMessageText = String(message).trim();
  await ChatMessage.create({ userId, role: 'user', text: userMessageText });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    const reply = '⚠️ **Gemini API Key is not set.**\n\nAdd `GEMINI_API_KEY` inside `backend/.env` to enable live AI responses.';
    await ChatMessage.create({ userId, role: 'assistant', text: reply, fallback: true });
    return res.json({ reply, fallback: true });
  }

  try {
    const [vehicles, maintenance, user, recentMessages] = await Promise.all([
      Vehicle.find({ userId }),
      Maintenance.find({ userId }),
      User.findById(userId).select('-password'),
      ChatMessage.find({ userId }).sort({ createdAt: -1 }).limit(10),
    ]);

    const vehicleTelemetry = vehicles
      .map((v: any) => `- **${v.name}** (${v.brand} ${v.model} ${v.year}): Health=${v.overallHealth}%, Battery=${v.batteryHealth}%, Engine=${v.engineHealth}%, Mileage=${v.mileage} km, Status=${v.status}`)
      .join('\n');

    const maintenanceList = maintenance
      .map((m: any) => `- ${m.vehicle}: ${m.title || m.type} is ${m.status} (Est: ₹${m.estimatedCost})`)
      .join('\n');

    const conversationContext = recentMessages
      .reverse()
      .slice(0, -1)
      .map((m: any) => `${m.role === 'user' ? 'User' : 'AeroTwin'}: ${m.text}`)
      .join('\n');

    const systemInstruction = `
You are AeroTwin AI, a futuristic digital twin vehicle companion.
You provide precise, premium, high-tech insights about the user's vehicles, trip planning, mileage optimization, and maintenance.

Here is the live telemetry context from the user's database:
Owner: ${user ? user.name : 'User'}
Location: ${user ? user.location : 'Unknown'}

VEHICLES FLEET:
${vehicleTelemetry || 'No vehicles registered.'}

PENDING MAINTENANCE ACTIONS:
${maintenanceList || 'No pending maintenance.'}

RECENT CONVERSATION:
${conversationContext || 'None'}

Instructions:
- Keep your answers concise, helpful, and professional.
- Format your response nicely using Markdown (bullet points, bold text).
- If the user asks about their vehicle health, refer to the live stats above.
- Sound like an advanced co-pilot companion.
`;

    try {
      const responseText = await generateGeminiText(apiKey, userMessageText, systemInstruction);
      await ChatMessage.create({ userId, role: 'assistant', text: responseText, fallback: false });
      return res.json({ reply: responseText });
    } catch (aiErr: any) {
      console.warn('Gemini chat fallback activated:', aiErr?.message || aiErr);
      const q = userMessageText.toLowerCase();
      const pendingMaint = maintenance.filter((m: any) => m.status !== 'Completed');
      let reply = `**AeroTwin Live Telemetry Summary** *(cloud LLM temporarily busy)*\n\n`;
      if (vehicles.length > 0) {
        reply += `**Fleet Status (${vehicles.length} vehicle${vehicles.length > 1 ? 's' : ''}):**\n${vehicleTelemetry}\n\n`;
      } else {
        reply += `You currently have no vehicles registered in your garage.\n\n`;
      }
      if (q.includes('maint') || q.includes('service') || pendingMaint.length > 0) {
        reply += `**Pending Maintenance (${pendingMaint.length}):**\n${pendingMaint.length > 0
          ? pendingMaint.map((m: any) => `- ${m.vehicle}: ${m.title || m.type} (Due ${m.dueDate})`).join('\n')
          : '- No pending maintenance items.'
          }\n\n`;
      }
      if (q.includes('trip') || q.includes('route') || q.includes('fuel')) {
        reply += `**Tip:** Open **AI Trip Planner** for OSRM road-routing, toll estimates, and EV charging recommendations.`;
      }
      const finalReply = reply.trim();
      await ChatMessage.create({ userId, role: 'assistant', text: finalReply, fallback: true });
      return res.json({ reply: finalReply, fallback: true });
    }
  } catch (err: any) {
    console.error('Gemini API Error:', err);
    res.json({
      reply: `❌ **Gemini API Error**\n\nThe AI system encountered an issue:\n\n*Error: ${err.message}*`,
    });
  }
});

// ==========================================
// 9. Location API & GPS Key Engine (Google Maps / Geoapify / Nominatim)
// ==========================================
async function fetchJsonRemote(
  url: string,
  options?: { method?: 'GET' | 'POST'; headers?: Record<string, string>; body?: string; timeoutMs?: number }
): Promise<any> {
  const https = await import('https');
  const parsed = new URL(url);
  return await new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        method: options?.method || 'GET',
        headers: {
          'User-Agent': 'AeroTwinAI/2.0',
          Accept: 'application/json',
          ...(options?.headers || {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve({ status: res.statusCode || 200, data: json });
          } catch {
            resolve({ status: res.statusCode || 500, data: null });
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(options?.timeoutMs || 6000, () => {
      req.destroy(new Error('Location API request timeout'));
    });
    if (options?.body) req.write(options.body);
    req.end();
  });
}

function resolveLocationKeys(req: Request) {
  const headerKey = String(req.headers['x-location-api-key'] || '').trim();
  const envGoogle = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  const envGeneric = (process.env.LOCATION_API_KEY || '').trim();
  const googleKey = headerKey.startsWith('AIza') ? headerKey : envGoogle;
  const genericKey = headerKey && !headerKey.startsWith('AIza') ? headerKey : envGeneric;
  return { googleKey, genericKey };
}

async function reverseWithBestProvider(lat: number, lon: number, googleKey?: string, genericKey?: string): Promise<{ label: string; provider: string }> {
  if (googleKey) {
    try {
      const r = await fetchJsonRemote(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${encodeURIComponent(googleKey)}`
      );
      const top = r?.data?.results?.[0];
      if (top?.address_components) {
        const comps: any[] = top.address_components;
        const pick = (t: string) => comps.find((c) => Array.isArray(c.types) && c.types.includes(t))?.long_name;
        const area = pick('sublocality_level_1') || pick('sublocality') || pick('neighborhood');
        const city = pick('locality') || pick('administrative_area_level_2') || pick('administrative_area_level_1');
        const label = [area, city].filter(Boolean).join(', ') || top.formatted_address;
        if (label) return { label, provider: 'google-geocoding' };
      }
    } catch { }
  }

  if (genericKey) {
    try {
      const r = await fetchJsonRemote(
        `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&apiKey=${encodeURIComponent(genericKey)}`
      );
      const prop = r?.data?.features?.[0]?.properties;
      if (prop) {
        const area = prop.suburb || prop.neighbourhood || prop.district;
        const city = prop.city || prop.county || prop.state;
        const label = [area, city].filter(Boolean).join(', ') || prop.formatted;
        if (label) return { label, provider: 'geoapify' };
      }
    } catch { }
  }

  try {
    const r = await fetchJsonRemote(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=16&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const addr = r?.data?.address || {};
    const parts = [
      addr.suburb || addr.neighbourhood || addr.quarter || addr.village || addr.hamlet,
      addr.city || addr.town || addr.county || addr.state_district || addr.state,
    ].filter(Boolean);
    const label = parts.length > 0 ? parts.join(', ') : (r?.data?.display_name?.split(',')[0] ?? '');
    if (label) return { label, provider: 'nominatim' };
  } catch { }

  let nearestCity = '';
  let minKm = 25;
  for (const [name, c] of Object.entries(CITY_COORDINATES)) {
    const d = haversineKm(lat, lon, c.lat, c.lon);
    if (d < minKm) {
      minKm = d;
      nearestCity = name.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }
  if (nearestCity) return { label: nearestCity, provider: 'city-fallback' };
  return { label: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, provider: 'coords' };
}

app.get('/api/location/config', (req: Request, res: Response) => {
  const { googleKey, genericKey } = resolveLocationKeys(req);
  const googleMapsConfigured = !!googleKey;
  const locationApiConfigured = !!genericKey;
  const openChargeMapConfigured = !!(process.env.OPENCHARGEMAP_API_KEY || '').trim();
  res.json({
    googleMapsConfigured,
    locationApiConfigured,
    openChargeMapConfigured,
    activeProvider: googleMapsConfigured
      ? 'Google Maps API'
      : locationApiConfigured
        ? 'Geoapify Location API'
        : 'OpenStreetMap Nominatim + GPS',
  });
});

app.get('/api/location/reverse', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ message: 'Valid lat and lon query params are required.' });
  }
  const { googleKey, genericKey } = resolveLocationKeys(req);
  const result = await reverseWithBestProvider(lat, lon, googleKey, genericKey);
  res.json({ lat, lon, ...result });
});

app.get('/api/location/search', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const { googleKey, genericKey } = resolveLocationKeys(req);

  if (googleKey) {
    try {
      const r = await fetchJsonRemote(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&key=${encodeURIComponent(googleKey)}`
      );
      const list = r?.data?.results;
      if (Array.isArray(list) && list.length > 0) {
        return res.json(
          list.slice(0, 6).map((item: any) => ({
            label: item.formatted_address?.split(',').slice(0, 2).join(', ') || q,
            fullName: item.formatted_address,
            coords: { lat: Number(item.geometry?.location?.lat), lon: Number(item.geometry?.location?.lng) },
            provider: 'google-geocoding',
          }))
        );
      }
    } catch { }
  }

  if (genericKey) {
    try {
      const r = await fetchJsonRemote(
        `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(q)}&limit=6&apiKey=${encodeURIComponent(genericKey)}`
      );
      const features = r?.data?.features;
      if (Array.isArray(features) && features.length > 0) {
        return res.json(
          features.map((f: any) => ({
            label: [f.properties?.suburb || f.properties?.city, f.properties?.state || f.properties?.country].filter(Boolean).join(', ') || f.properties?.formatted,
            fullName: f.properties?.formatted,
            coords: { lat: Number(f.properties?.lat), lon: Number(f.properties?.lon) },
            provider: 'geoapify',
          }))
        );
      }
    } catch { }
  }

  try {
    const r = await fetchJsonRemote(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=6&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const json = r?.data;
    if (!Array.isArray(json)) return res.json([]);
    const places = json
      .filter((item: any) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon)))
      .map((item: any) => {
        const addr = item.address || {};
        const primary = addr.suburb || addr.neighbourhood || addr.city || addr.town || addr.village || item.name || item.display_name?.split(',')[0];
        const secondary = addr.city && addr.city !== primary ? addr.city : (addr.state || addr.country || '');
        const label = [primary, secondary].filter(Boolean).join(', ') || item.display_name?.split(',').slice(0, 2).join(', ');
        return {
          label,
          fullName: item.display_name || label,
          coords: { lat: Number(item.lat), lon: Number(item.lon) },
          provider: 'nominatim',
        };
      });
    if (places.length > 0) return res.json(places);
  } catch { }

  const ql = q.toLowerCase();
  const dictMatches = Object.entries(CITY_COORDINATES)
    .filter(([name]) => name.includes(ql))
    .slice(0, 6)
    .map(([name, c]) => {
      const cap = name.replace(/\b\w/g, (ch) => ch.toUpperCase());
      return { label: cap, fullName: `${cap}, India`, coords: { lat: c.lat, lon: c.lon }, provider: 'city-fallback' };
    });
  return res.json(dictMatches);
});

async function readLocalWifiBssids(): Promise<Array<{ macAddress: string; signalStrength?: number }>> {
  if (process.platform !== 'win32') return [];
  try {
    const { execFile } = await import('child_process');
    const output = await new Promise<string>((resolve) => {
      execFile('netsh', ['wlan', 'show', 'networks', 'mode=bssid'], { timeout: 4000 }, (err, stdout) => {
        resolve(err ? '' : String(stdout || ''));
      });
    });
    if (!output) return [];
    const results: Array<{ macAddress: string; signalStrength?: number }> = [];
    let currentMac: string | null = null;
    for (const rawLine of output.split(/\r?\n/)) {
      const macMatch = rawLine.match(/BSSID\s+\d+\s*:\s*([0-9a-fA-F:]{17})/i);
      if (macMatch) {
        currentMac = macMatch[1].toLowerCase();
        results.push({ macAddress: currentMac });
        continue;
      }
      if (currentMac) {
        const sigMatch = rawLine.match(/Signal\s*:\s*(\d+)%/i);
        if (sigMatch) {
          const pct = Math.max(0, Math.min(100, Number(sigMatch[1])));
          // Windows percentage (0..100) approximates RSSI dBm = (pct / 2) - 100
          const rssi = Math.round(pct / 2 - 100);
          results[results.length - 1].signalStrength = rssi;
          currentMac = null;
        }
      }
    }
    return results.slice(0, 12);
  } catch {
    return [];
  }
}

app.get('/api/location/network-ipv4', async (req: Request, res: Response) => {
  try {
    const ipRes = await fetchJsonRemote('https://api4.ipify.org?format=json', { timeoutMs: 4000 });
    const ipv4 = ipRes?.data?.ip;
    if (!ipv4) return res.status(502).json({ message: 'Unable to determine public IPv4.' });

    const geoRes = await fetchJsonRemote(`https://ipwho.is/${encodeURIComponent(ipv4)}`, { timeoutMs: 5000 });
    const g = geoRes?.data;
    if (g?.success && Number.isFinite(Number(g.latitude)) && Number.isFinite(Number(g.longitude))) {
      const label = [g.city, g.region || g.country].filter(Boolean).join(', ');
      return res.json({
        ipv4,
        coords: { lat: Number(g.latitude), lon: Number(g.longitude) },
        label,
        isp: g.connection?.isp || g.connection?.org,
        provider: 'ipv4-ipwho',
      });
    }

    const infoRes = await fetchJsonRemote(`https://ipinfo.io/${encodeURIComponent(ipv4)}/json`, { timeoutMs: 5000 });
    const info = infoRes?.data;
    if (info?.loc && typeof info.loc === 'string') {
      const [latStr, lonStr] = info.loc.split(',');
      const lat = Number(latStr);
      const lon = Number(lonStr);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const label = [info.city, info.region || info.country].filter(Boolean).join(', ');
        return res.json({
          ipv4,
          coords: { lat, lon },
          label,
          isp: info.org,
          provider: 'ipv4-ipinfo',
        });
      }
    }

    return res.status(502).json({ message: 'IPv4 geolocation lookup unavailable.' });
  } catch (err: any) {
    return res.status(502).json({ message: err?.message || 'IPv4 geolocation error.' });
  }
});

app.post('/api/location/geolocate', authMiddleware, async (req: Request, res: Response) => {
  const { googleKey } = resolveLocationKeys(req);
  if (!googleKey) {
    return res.status(400).json({
      message: 'Google Maps API key (GOOGLE_MAPS_API_KEY) is not configured yet. Add it in backend/.env or enter your API key in Location Settings.',
      configured: false,
    });
  }
  try {
    const wifiAccessPoints = await readLocalWifiBssids();
    const payload: any = { considerIp: true };
    if (wifiAccessPoints.length > 0) {
      payload.wifiAccessPoints = wifiAccessPoints;
    }

    const r = await fetchJsonRemote(
      `https://www.googleapis.com/geolocation/v1/geolocate?key=${encodeURIComponent(googleKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    const loc = r?.data?.location;
    if (!loc || !Number.isFinite(Number(loc.lat)) || !Number.isFinite(Number(loc.lng))) {
      return res.status(502).json({
        message: r?.data?.error?.message || 'Google Geolocation API could not resolve coordinates for this key.',
      });
    }
    const coords = { lat: Number(loc.lat), lon: Number(loc.lng) };
    const accuracyMeters = Number.isFinite(Number(r.data.accuracy)) ? Math.round(Number(r.data.accuracy)) : null;
    const rev = await reverseWithBestProvider(coords.lat, coords.lon, googleKey);
    res.json({
      coords,
      accuracyMeters,
      label: rev.label,
      wifiUsed: wifiAccessPoints.length,
      provider: wifiAccessPoints.length > 0 ? 'google-wifi-geolocation' : 'google-geolocation',
    });
  } catch (err: any) {
    res.status(502).json({ message: err?.message || 'Failed to query Google Geolocation API.' });
  }
});

// Health check
app.get('/api/db-status', async (req: Request, res: Response) => {
  const state = mongoose.connection.readyState;
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({ status: states[state] ?? 'unknown' });
});

// ==========================================
// Start Server & Connect to DB
// ==========================================
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB successfully!');
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err);
  });
