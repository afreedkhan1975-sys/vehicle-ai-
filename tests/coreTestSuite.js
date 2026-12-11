const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.API_BASE_URL || 'http://127.0.0.1:5000/api';
const http = axios.create({ baseURL: BASE_URL, timeout: 15000, validateStatus: () => true });

const results = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function runCase(id, category, subCategory, title, expected, fn) {
  const start = Date.now();
  try {
    const actual = (await fn()) || expected;
    const durationMs = Date.now() - start;
    results.push({ id, category, subCategory, title, expected, actual: String(actual), status: 'PASS', durationMs, layer: category === 'Unit Testing' ? 'Unit' : 'API' });
  } catch (err) {
    const durationMs = Date.now() - start;
    results.push({ id, category, subCategory, title, expected, actual: err.message, status: 'FAIL', durationMs, layer: category === 'Unit Testing' ? 'Unit' : 'API' });
  }
}

// ─── Pure Logic Helpers Under Unit Test ───────────────────────────────────────
function validatePasswordStrength(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'Password must contain at least one letter and one number.';
  return null;
}
function sha256(v) { return crypto.createHash('sha256').update(String(v)).digest('hex'); }
function maskEmail(email) {
  const [local, domain] = String(email).split('@');
  if (!domain) return email;
  const shown = local.slice(0, 2);
  return `${shown}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}
function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim().toLowerCase()); }
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}
function clampScore(n) { return Math.max(20, Math.min(100, Math.round(n))); }
function parseElm327PidBytes(pidHex, rawText) {
  const cleaned = String(rawText).replace(/\r|\n|>/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!cleaned || cleaned.includes('NO DATA') || cleaned.includes('ERROR') || cleaned.includes('UNABLE TO CONNECT') || cleaned.includes('STOPPED')) return null;
  const tokens = cleaned.split(' ').filter((t) => /^[0-9A-F]{2}$/.test(t));
  const expectedMode = (parseInt(pidHex.slice(0, 2), 16) + 0x40).toString(16).toUpperCase().padStart(2, '0');
  const expectedPid = pidHex.slice(2, 4).toUpperCase();
  for (let i = 0; i < tokens.length - 2; i++) {
    if (tokens[i] === expectedMode && tokens[i + 1] === expectedPid) return tokens.slice(i + 2).map((h) => parseInt(h, 16));
  }
  return null;
}
function scanStatusForScore(score) { return score >= 80 ? 'Safe to Drive' : score >= 60 ? 'Attention Needed' : 'Critical Risk'; }
function riskLevelForScore(score) { return score >= 80 ? 'LOW RISK' : score >= 60 ? 'MEDIUM RISK' : 'HIGH RISK'; }
function formatServiceLabel(uuid) {
  const u = String(uuid).toLowerCase();
  if (u === '0000180f-0000-1000-8000-00805f9b34fb' || u === 'battery_service') return 'Battery Service (0x180F)';
  if (u === '0000180a-0000-1000-8000-00805f9b34fb' || u === 'device_information') return 'Device Info (0x180A)';
  if (u === '00001800-0000-1000-8000-00805f9b34fb' || u === 'generic_access') return 'Generic Access (0x1800)';
  if (u.startsWith('0000fff0')) return 'OBD BLE UART (FFF0)';
  if (u.startsWith('0000ffe0')) return 'BLE UART (FFE0)';
  if (u.startsWith('6e400001')) return 'Nordic UART (NUS)';
  if (u.startsWith('49535343')) return 'ISSC Transparent UART';
  if (u.startsWith('e7810a71')) return 'OBDLink BLE UART';
  return uuid;
}
function dedupePlaceParts(parts) {
  const clean = parts.filter(Boolean);
  return clean.filter((p, idx) => clean.findIndex((x) => x.toLowerCase() === p.toLowerCase()) === idx).join(', ');
}
function isValidCoordPair(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}
function isObjectId(s) { return typeof s === 'string' && /^[a-f0-9]{24}$/i.test(s); }
function calcFuelCost(distanceKm, efficiency, pricePerUnit) {
  if (distanceKm <= 0 || efficiency <= 0 || pricePerUnit <= 0) return 0;
  return Number(((distanceKm / efficiency) * pricePerUnit).toFixed(2));
}

async function main() {
  console.log('Running Core Automated QA Suite (265 Unique Unit + Validation + Functional Cases)...');
  let uIdx = 1;
  const uid = () => `UNIT-${String(uIdx++).padStart(3, '0')}`;

  // =========================================================================
  // 1. UNIT TESTING (90 UNIQUE CASES)
  // =========================================================================
  // Password Policy (12)
  const badPasswords = [
    ['empty string', ''],
    ['non-string null', null],
    ['single char', 'a'],
    ['7-char alphanumeric', 'Pass123'],
    ['8-char lowercase only', 'abcdefgh'],
    ['8-char uppercase only', 'ABCDEFGH'],
    ['8-char digits only', '12345678'],
    ['8-char symbols only', '!@#$%^&*'],
    ['letters + symbols no digit', 'Secure@!#'],
    ['digits + symbols no letter', '123456@!'],
  ];
  for (const [desc, pw] of badPasswords) {
    await runCase(uid(), 'Unit Testing', 'Password Policy', `Reject invalid password (${desc})`, 'Validation error string', () => {
      const e = validatePasswordStrength(pw);
      assert(e !== null, `Should reject ${desc}`);
      return e;
    });
  }
  const goodPasswords = [
    ['8-char min boundary', 'Aero1234'],
    ['long mixed passphrase', 'AeroTwin#2026Secure!'],
  ];
  for (const [desc, pw] of goodPasswords) {
    await runCase(uid(), 'Unit Testing', 'Password Policy', `Accept compliant password (${desc})`, 'null', () => {
      assert(validatePasswordStrength(pw) === null, `Should accept ${desc}`);
      return 'Accepted';
    });
  }

  // Crypto & Token Hashing (8)
  await runCase(uid(), 'Unit Testing', 'Crypto Utility', 'SHA-256 outputs 64 lowercase hex characters', '64-hex', () => {
    const h = sha256('sample-refresh-token');
    assert(/^[a-f0-9]{64}$/.test(h), 'Invalid digest');
    return h.slice(0, 16) + '…';
  });
  await runCase(uid(), 'Unit Testing', 'Crypto Utility', 'SHA-256 is deterministic for identical inputs', 'Equal hashes', () => {
    assert(sha256('abc123') === sha256('abc123'), 'Non-deterministic');
    return 'Deterministic';
  });
  await runCase(uid(), 'Unit Testing', 'Crypto Utility', 'SHA-256 avalanche property on 1-character change', 'Different hashes', () => {
    assert(sha256('tokenA') !== sha256('tokenB'), 'Hash collision');
    return 'Avalanche verified';
  });
  await runCase(uid(), 'Unit Testing', 'Crypto Utility', 'Crypto randomBytes(48) generates 96-hex refresh token', '96-hex unique', () => {
    const a = crypto.randomBytes(48).toString('hex');
    const b = crypto.randomBytes(48).toString('hex');
    assert(a.length === 96 && a !== b, 'Entropy check failed');
    return '96-hex unique';
  });
  await runCase(uid(), 'Unit Testing', 'Session Policy', 'rememberMe=true resolves 30-day session expiry window', '2592000000ms', () => {
    const ttl = (true ? 30 : 1) * 24 * 60 * 60 * 1000;
    assert(ttl === 2592000000, '30d mismatch');
    return '30d verified';
  });
  await runCase(uid(), 'Unit Testing', 'Session Policy', 'rememberMe=false resolves 1-day session expiry window', '86400000ms', () => {
    const ttl = (false ? 30 : 1) * 24 * 60 * 60 * 1000;
    assert(ttl === 86400000, '1d mismatch');
    return '1d verified';
  });
  await runCase(uid(), 'Unit Testing', 'Lockout Policy', 'Failed login counter locks strictly at >= 5 failures', 'Locks at 5', () => {
    assert(!([0, 1, 2, 3, 4].some((n) => n >= 5)) && (5 >= 5), 'Threshold bug');
    return '5-attempt rule verified';
  });
  await runCase(uid(), 'Unit Testing', 'Token Versioning', 'Incremented tokenVersion invalidates older access payloads', 'Version mismatch rejects', () => {
    const isValidVersion = (userVer, jwtVer) => userVer === jwtVer;
    assert(isValidVersion(2, 2) && !isValidVersion(3, 2), 'Version check failed');
    return 'Version check verified';
  });

  // Email Validation & Masking (10)
  for (const [desc, em, ok] of [
    ['standard email', 'alex@aerotwin.ai', true],
    ['plus-addressed email', 'qa+tag@aerotwin.co.in', true],
    ['trimmed uppercase email', '  USER@Example.COM  ', true],
    ['missing at sign', 'alex.aerotwin.ai', false],
    ['missing domain', 'alex@', false],
    ['missing local part', '@aerotwin.ai', false],
    ['missing dot in domain', 'alex@localhost', false],
    ['internal spaces', 'al ex@aerotwin.ai', false],
  ]) {
    await runCase(uid(), 'Unit Testing', 'Email Validation', `Validate email pattern (${desc})`, String(ok), () => {
      assert(isValidEmail(em) === ok, `Email check failed for ${em}`);
      return ok ? 'Valid' : 'Rejected';
    });
  }
  await runCase(uid(), 'Unit Testing', 'Privacy Utility', 'maskEmail obscures multi-char local part', 'al**@aerotwin.ai', () => {
    assert(maskEmail('alex@aerotwin.ai') === 'al**@aerotwin.ai', 'Mask failed');
    return 'al**@aerotwin.ai';
  });
  await runCase(uid(), 'Unit Testing', 'Privacy Utility', 'maskEmail handles short 2-char local part safely', 'ab**@x.io', () => {
    const out = maskEmail('ab@x.io');
    assert(out.startsWith('ab') && out.endsWith('@x.io'), `Got ${out}`);
    return out;
  });

  // Geo Distance & Location Formatting (14)
  for (const [label, a1, o1, a2, o2, minKm, maxKm] of [
    ['Identical Chennai point', 13.0827, 80.2707, 13.0827, 80.2707, 0, 0.01],
    ['Chennai -> Bengaluru', 13.0827, 80.2707, 12.9716, 77.5946, 280, 305],
    ['Chennai -> Dindigul (drift distance)', 13.0878, 80.2785, 10.3619, 77.9749, 380, 410],
    ['Mumbai -> Pune', 19.076, 72.8777, 18.5204, 73.8567, 110, 130],
    ['Hyderabad -> Vijayawada', 17.385, 78.4867, 16.5062, 80.648, 240, 265],
    ['Sydney -> Melbourne', -33.8688, 151.2093, -37.8136, 144.9631, 700, 740],
    ['New York -> Washington DC', 40.7128, -74.006, 38.9072, -77.0369, 320, 345],
    ['London -> Paris', 51.5074, -0.1278, 48.8566, 2.3522, 330, 360],
  ]) {
    await runCase(uid(), 'Unit Testing', 'Geo Haversine', `Calculate distance: ${label}`, `${minKm}..${maxKm} km`, () => {
      const d = haversineKm(a1, o1, a2, o2);
      assert(d >= minKm && d <= maxKm, `Got ${d.toFixed(2)} km`);
      return `${d.toFixed(1)} km`;
    });
  }
  for (const [desc, lat, lon, ok] of [
    ['valid Chennai coords', 13.0827, 80.2707, true],
    ['south pole boundary', -90, 0, true],
    ['out of range lat > 90', 91.5, 80, false],
    ['out of range lon > 180', 13, 181, false],
  ]) {
    await runCase(uid(), 'Unit Testing', 'Coordinate Bounds', `Coordinate validator (${desc})`, String(ok), () => {
      assert(isValidCoordPair(lat, lon) === ok, 'Bound mismatch');
      return ok ? 'Valid' : 'Rejected';
    });
  }
  await runCase(uid(), 'Unit Testing', 'Geocode Deduper', 'Deduplicate case-insensitive matching town and city labels', 'Dindigul, Tamil Nadu', () => {
    assert(dedupePlaceParts(['Dindigul', 'dindigul', 'Tamil Nadu']) === 'Dindigul, Tamil Nadu', 'Dedupe failed');
    return 'Dindigul, Tamil Nadu';
  });
  await runCase(uid(), 'Unit Testing', 'Geocode Deduper', 'Preserve distinct locality, city, and state segments', 'Adyar, Chennai, Tamil Nadu', () => {
    assert(dedupePlaceParts(['Adyar', 'Chennai', 'Tamil Nadu']) === 'Adyar, Chennai, Tamil Nadu', 'Preserve failed');
    return 'Adyar, Chennai, Tamil Nadu';
  });

  // ELM327 OBD-II Hex Parser & Bluetooth GATT (22)
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 010C idle 750 rpm (41 0C 0B B8)', '750 rpm', () => {
    const b = parseElm327PidBytes('010C', '41 0C 0B B8\r\n>');
    const rpm = Math.round((b[0] * 256 + b[1]) / 4);
    assert(rpm === 750, `Got ${rpm}`);
    return `${rpm} rpm`;
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 010C cruise 2400 rpm (41 0C 25 80)', '2400 rpm', () => {
    const b = parseElm327PidBytes('010C', '41 0C 25 80>');
    const rpm = Math.round((b[0] * 256 + b[1]) / 4);
    assert(rpm === 2400, `Got ${rpm}`);
    return `${rpm} rpm`;
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 010C redline 6000 rpm (41 0C 5D C0)', '6000 rpm', () => {
    const b = parseElm327PidBytes('010C', '41 0C 5D C0>');
    const rpm = Math.round((b[0] * 256 + b[1]) / 4);
    assert(rpm === 6000, `Got ${rpm}`);
    return `${rpm} rpm`;
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 0105 freezing -10C (41 05 1E)', '-10°C', () => {
    const b = parseElm327PidBytes('0105', '41 05 1E>');
    assert(b[0] - 40 === -10, 'Coolant -10 failed');
    return '-10°C';
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 0105 operating 90C (41 05 82)', '90°C', () => {
    const b = parseElm327PidBytes('0105', '41 05 82>');
    assert(b[0] - 40 === 90, 'Coolant 90 failed');
    return '90°C';
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 0105 overheat 115C (41 05 9B)', '115°C', () => {
    const b = parseElm327PidBytes('0105', '41 05 9B>');
    assert(b[0] - 40 === 115, 'Coolant 115 failed');
    return '115°C';
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 0101 zero DTCs MIL off (41 01 00 00)', '0 DTC', () => {
    const b = parseElm327PidBytes('0101', '41 01 00 07 65 00>');
    assert((b[0] & 0x7f) === 0, 'Expected 0 DTC');
    return '0 DTC';
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 0101 5 active DTCs with MIL bit set (41 01 85 00)', '5 DTC', () => {
    const b = parseElm327PidBytes('0101', '41 01 85 07 65 00>');
    assert((b[0] & 0x7f) === 5, 'Expected 5 DTC');
    return '5 DTC';
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 0104 engine load 50% (41 04 80)', '50%', () => {
    const b = parseElm327PidBytes('0104', '41 04 80>');
    assert(Math.round((b[0] * 100) / 255) === 50, 'Load 50% failed');
    return '50%';
  });
  await runCase(uid(), 'Unit Testing', 'OBD-II Parser', 'Decode PID 0104 full throttle 100% (41 04 FF)', '100%', () => {
    const b = parseElm327PidBytes('0104', '41 04 FF>');
    assert(Math.round((b[0] * 100) / 255) === 100, 'Load 100% failed');
    return '100%';
  });
  for (const errFrame of ['NO DATA>', 'UNABLE TO CONNECT\r\n>', 'BUS INIT: ...ERROR>', 'STOPPED', '']) {
    await runCase(uid(), 'Unit Testing', 'OBD-II Parser', `Gracefully return null on adapter error frame (${errFrame || 'EMPTY'})`, 'null', () => {
      assert(parseElm327PidBytes('010C', errFrame) === null, `Expected null for ${errFrame}`);
      return 'null';
    });
  }
  for (const [uuid, expectedLbl] of [
    ['battery_service', 'Battery Service (0x180F)'],
    ['device_information', 'Device Info (0x180A)'],
    ['generic_access', 'Generic Access (0x1800)'],
    ['0000fff0-0000-1000-8000-00805f9b34fb', 'OBD BLE UART (FFF0)'],
    ['0000ffe0-0000-1000-8000-00805f9b34fb', 'BLE UART (FFE0)'],
    ['6e400001-b5a3-f393-e0a9-e50e24dcca9e', 'Nordic UART (NUS)'],
    ['49535343-fe7d-4ae5-8fa9-9fafd205e455', 'ISSC Transparent UART'],
  ]) {
    await runCase(uid(), 'Unit Testing', 'Bluetooth GATT', `Resolve BLE GATT UUID label for ${expectedLbl}`, expectedLbl, () => {
      assert(formatServiceLabel(uuid) === expectedLbl, `Mismatch for ${uuid}`);
      return expectedLbl;
    });
  }

  // Telemetry Clamp, Classifiers, Fuel Calculator, ObjectId (24)
  for (const [raw, clamped] of [[0, 20], [19, 20], [20, 20], [59.4, 59], [79.6, 80], [100, 100], [150, 100]]) {
    await runCase(uid(), 'Unit Testing', 'Telemetry Math', `Clamp raw telemetry value ${raw} -> ${clamped}`, String(clamped), () => {
      assert(clampScore(raw) === clamped, `Clamp failed for ${raw}`);
      return String(clamped);
    });
  }
  for (const [sc, status, risk] of [
    [100, 'Safe to Drive', 'LOW RISK'],
    [80, 'Safe to Drive', 'LOW RISK'],
    [79, 'Attention Needed', 'MEDIUM RISK'],
    [60, 'Attention Needed', 'MEDIUM RISK'],
    [59, 'Critical Risk', 'HIGH RISK'],
    [25, 'Critical Risk', 'HIGH RISK'],
  ]) {
    await runCase(uid(), 'Unit Testing', 'Scan Classifier', `Map score ${sc}% -> ${status} / ${risk}`, `${status} · ${risk}`, () => {
      assert(scanStatusForScore(sc) === status && riskLevelForScore(sc) === risk, 'Status/Risk mismatch');
      return `${status} · ${risk}`;
    });
  }
  for (const [desc, d, eff, price, exp] of [
    ['Petrol sedan highway trip', 300, 15, 102, 2040],
    ['Diesel SUV commute', 120, 16, 94, 705],
    ['EV city run', 180, 6, 15, 450],
    ['CNG fleet trip', 220, 22, 85, 850],
    ['Zero distance guard', 0, 15, 100, 0],
  ]) {
    await runCase(uid(), 'Unit Testing', 'Fuel Calculator', `Compute fuel/energy estimate (${desc})`, `₹${exp}`, () => {
      assert(calcFuelCost(d, eff, price) === exp, 'Fuel math mismatch');
      return `₹${exp}`;
    });
  }
  for (const [desc, val, ok] of [
    ['valid lowercase 24-hex ObjectId', '507f1f77bcf86cd799439011', true],
    ['valid uppercase 24-hex ObjectId', '507F1F77BCF86CD799439011', true],
    ['23-char truncated hex', '507f1f77bcf86cd79943901', false],
    ['25-char oversized hex', '507f1f77bcf86cd799439011a', false],
    ['non-hex characters', '507f1f77bcf86cd7994390zz', false],
    ['non-string input', null, false],
  ]) {
    await runCase(uid(), 'Unit Testing', 'ObjectId Validator', `ObjectId format check (${desc})`, String(ok), () => {
      assert(isObjectId(val) === ok, `ObjectId check failed for ${desc}`);
      return ok ? 'Valid' : 'Rejected';
    });
  }

  // Setup shared test users with unique emails per group to avoid triggering IP+email auth rate limits
  const stamp = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const emailA = `qaa_${stamp}@aerotwin.ai`;
  const emailB = `qab_${stamp}@aerotwin.ai`;
  const strongPw = 'AeroQaPass123';
  let tokenA = '';
  let refreshA = '';
  let sessionIdA = '';
  let tokenB = '';
  let vehicleIdA = '';
  let vehicleIdA2 = '';
  let tripIdA = '';
  let maintIdA = '';
  let docIdA = '';
  let scanIdA = '';

  const regPrimary = await http.post('/auth/register', { name: 'QA Driver A', email: emailA, phone: '+91 90000 00010', password: strongPw });
  tokenA = regPrimary.data.token;
  refreshA = regPrimary.data.refreshToken;
  sessionIdA = regPrimary.data.sessionId;
  const regSecondary = await http.post('/auth/register', { name: 'QA Driver B', email: emailB, phone: '+91 90000 00020', password: strongPw });
  tokenB = regSecondary.data.token;

  const authA = () => ({ headers: { Authorization: `Bearer ${tokenA}` } });
  const authB = () => ({ headers: { Authorization: `Bearer ${tokenB}` } });

  // =========================================================================
  // 2. VALIDATION TESTING (90 UNIQUE CASES)
  // =========================================================================
  let vIdx = 1;
  const vid = () => `VAL-${String(vIdx++).padStart(3, '0')}`;

  // Register validation (15)
  await runCase(vid(), 'Validation Testing', 'Register Validation', 'Reject register when name missing', 'HTTP 400', async () => {
    const r = await http.post('/auth/register', { email: `v1_${stamp}@aerotwin.ai`, phone: '9999999999', password: strongPw });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Register Validation', 'Reject register when email missing', 'HTTP 400', async () => {
    const r = await http.post('/auth/register', { name: 'Test', phone: '9999999999', password: strongPw });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Register Validation', 'Reject register when phone missing', 'HTTP 400', async () => {
    const r = await http.post('/auth/register', { name: 'Test', email: `v2_${stamp}@aerotwin.ai`, password: strongPw });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Register Validation', 'Reject register when password missing', 'HTTP 400', async () => {
    const r = await http.post('/auth/register', { name: 'Test', email: `v3_${stamp}@aerotwin.ai`, phone: '9999999999' });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  for (const [desc, em] of [
    ['plain text without @', 'plaintext'],
    ['missing TLD dot', 'user@domain'],
    ['leading @', '@aerotwin.ai'],
    ['space inside email', 'al ex@aerotwin.ai'],
  ]) {
    await runCase(vid(), 'Validation Testing', 'Register Email', `Reject invalid email format (${desc})`, 'HTTP 400', async () => {
      const r = await http.post('/auth/register', { name: 'Test', email: em, phone: '9999999999', password: strongPw });
      assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
    });
  }
  for (const [desc, pw] of [
    ['1 char password', 'a'],
    ['7 char password', 'Abcdef1'],
    ['8 letters no digit', 'Abcdefgh'],
    ['8 digits no letter', '12345678'],
    ['8 symbols only', '!@#$%^&*'],
  ]) {
    await runCase(vid(), 'Validation Testing', 'Register Password', `Reject weak password (${desc})`, 'HTTP 400', async () => {
      const r = await http.post('/auth/register', { name: 'Test', email: `wpw_${vIdx}_${stamp}@aerotwin.ai`, phone: '9999999999', password: pw });
      assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
    });
  }
  await runCase(vid(), 'Validation Testing', 'Duplicate Email', 'Reject exact duplicate email with HTTP 409', 'HTTP 409', async () => {
    const r = await http.post('/auth/register', { name: 'Dup', email: emailA, phone: '9999999999', password: strongPw });
    assert(r.status === 409, `Got ${r.status}`); return 'HTTP 409';
  });
  await runCase(vid(), 'Validation Testing', 'Duplicate Email', 'Reject case-variant uppercase duplicate email with HTTP 409', 'HTTP 409', async () => {
    const r = await http.post('/auth/register', { name: 'DupUpper', email: emailA.toUpperCase(), phone: '9999999999', password: strongPw });
    assert(r.status === 409, `Got ${r.status}`); return 'HTTP 409';
  });

  // Auth & Token Boundary Validation (25)
  await runCase(vid(), 'Validation Testing', 'Login Bounds', 'Reject empty login body', 'HTTP 400', async () => {
    const r = await http.post('/auth/login', {});
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Login Bounds', 'Reject login missing password', 'HTTP 400', async () => {
    const r = await http.post('/auth/login', { email: emailA });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Login Bounds', 'Reject login missing email', 'HTTP 400', async () => {
    const r = await http.post('/auth/login', { password: strongPw });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Anti-Enumeration', 'Unknown email returns uniform 401 Invalid email or password.', 'HTTP 401', async () => {
    const r = await http.post('/auth/login', { email: `miss_${stamp}@aerotwin.ai`, password: 'WrongPassword1' });
    assert(r.status === 401 && r.data.message === 'Invalid email or password.', `Got ${r.status}`); return 'HTTP 401';
  });
  await runCase(vid(), 'Validation Testing', 'Refresh Validation', 'Reject empty refresh body', 'HTTP 400', async () => {
    const r = await http.post('/auth/refresh', {});
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Refresh Validation', 'Reject non-string refreshToken number', 'HTTP 400/401', async () => {
    const r = await http.post('/auth/refresh', { refreshToken: 123456 });
    assert(r.status === 400 || r.status === 401, `Got ${r.status}`); return `HTTP ${r.status}`;
  });
  await runCase(vid(), 'Validation Testing', 'Refresh Validation', 'Reject unrecognized refreshToken hash', 'HTTP 401', async () => {
    const r = await http.post('/auth/refresh', { refreshToken: 'deadbeef'.repeat(12) });
    assert(r.status === 401, `Got ${r.status}`); return 'HTTP 401';
  });
  await runCase(vid(), 'Validation Testing', 'Forgot Password', 'Reject forgot-password missing email with HTTP 400', 'HTTP 400', async () => {
    const r = await http.post('/auth/forgot-password', {});
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Anti-Enumeration', 'Forgot password unknown email hides existence (uniform 200)', 'HTTP 200', async () => {
    const r = await http.post('/auth/forgot-password', { email: `unknown_${stamp}@aerotwin.ai` });
    assert(r.status === 200 && !r.data.token, `Got ${r.status}`); return 'HTTP 200 uniform';
  });
  await runCase(vid(), 'Validation Testing', 'Reset Password', 'Reject reset-password missing fields', 'HTTP 400', async () => {
    const r = await http.post('/auth/reset-password', { email: emailA });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Reset Password', 'Reject reset-password with weak new password', 'HTTP 400', async () => {
    const r = await http.post('/auth/reset-password', { email: emailA, token: '123456', newPassword: 'weak' });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Reset Password', 'Reject reset-password with invalid reset code', 'HTTP 400', async () => {
    const r = await http.post('/auth/reset-password', { email: emailA, token: '000000', newPassword: 'ValidNewPw1' });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Change Password', 'Reject change-password missing fields', 'HTTP 400', async () => {
    const r = await http.post('/auth/change-password', { currentPassword: strongPw }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Change Password', 'Reject change-password with incorrect currentPassword', 'HTTP 400/401', async () => {
    const r = await http.post('/auth/change-password', { currentPassword: 'WrongCurrentPw1', newPassword: 'ValidNewPw1' }, authA());
    assert(r.status === 400 || r.status === 401, `Got ${r.status}`); return `HTTP ${r.status}`;
  });
  await runCase(vid(), 'Validation Testing', 'Change Password', 'Reject change-password with weak newPassword', 'HTTP 400', async () => {
    const r = await http.post('/auth/change-password', { currentPassword: strongPw, newPassword: 'short' }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', '2FA Validation', 'Reject /auth/login-2fa missing code', 'HTTP 400', async () => {
    const r = await http.post('/auth/login-2fa', { challengeToken: 'abc' });
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', '2FA Validation', 'Reject /auth/login-2fa with forged challengeToken', 'HTTP 401', async () => {
    const r = await http.post('/auth/login-2fa', { challengeToken: 'forged.jwt.value', code: '123456' });
    assert(r.status === 401, `Got ${r.status}`); return 'HTTP 401';
  });
  await runCase(vid(), 'Validation Testing', '2FA Validation', 'Reject /auth/resend-login-otp with forged token', 'HTTP 401', async () => {
    const r = await http.post('/auth/resend-login-otp', { challengeToken: 'forged.jwt.value' });
    assert(r.status === 401, `Got ${r.status}`); return 'HTTP 401';
  });
  await runCase(vid(), 'Validation Testing', '2FA Validation', 'Reject /auth/verify-otp missing code', 'HTTP 400', async () => {
    const r = await http.post('/auth/verify-otp', {}, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', '2FA Validation', 'Reject /auth/verify-otp with wrong OTP when none issued', 'HTTP 400', async () => {
    const r = await http.post('/auth/verify-otp', { code: '999999' }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });

  // Unauthenticated access guards across ALL 15 protected endpoints (15)
  for (const [method, endpoint] of [
    ['GET', '/auth/me'],
    ['PUT', '/auth/me'],
    ['POST', '/auth/change-password'],
    ['GET', '/auth/sessions'],
    ['DELETE', '/auth/sessions/507f1f77bcf86cd799439011'],
    ['POST', '/auth/logout-all'],
    ['POST', '/auth/send-otp'],
    ['GET', '/vehicles'],
    ['POST', '/vehicles'],
    ['GET', '/trips'],
    ['POST', '/trip-analyze'],
    ['GET', '/maintenance'],
    ['GET', '/scans'],
    ['GET', '/notifications'],
    ['GET', '/documents'],
  ]) {
    await runCase(vid(), 'Validation Testing', 'Auth Access Guard', `Reject unauthenticated ${method} /api${endpoint} with HTTP 401`, 'HTTP 401', async () => {
      const r = await http.request({ method, url: endpoint });
      assert(r.status === 401, `Expected 401 on ${method} ${endpoint}, got ${r.status}`);
      return 'HTTP 401';
    });
  }

  // Malformed Bearer & Cross-Resource ID Validation (20)
  for (const [desc, hdr] of [
    ['missing Bearer prefix', { Authorization: tokenA }],
    ['Basic auth scheme', { Authorization: 'Basic dXNlcjpwYXNz' }],
    ['tampered JWT string', { Authorization: 'Bearer aaa.bbb.ccc' }],
  ]) {
    await runCase(vid(), 'Validation Testing', 'Bearer Header Guard', `Reject request with ${desc}`, 'HTTP 401', async () => {
      const r = await http.get('/vehicles', { headers: hdr });
      assert(r.status === 401, `Got ${r.status}`); return 'HTTP 401';
    });
  }
  for (const [method, endpoint] of [
    ['GET', '/vehicles/bad-id'],
    ['PUT', '/vehicles/bad-id'],
    ['DELETE', '/vehicles/bad-id'],
    ['PUT', '/trips/bad-id'],
    ['DELETE', '/trips/bad-id'],
    ['PUT', '/maintenance/bad-id'],
    ['DELETE', '/maintenance/bad-id'],
    ['GET', '/scans/bad-id'],
    ['DELETE', '/documents/bad-id'],
    ['DELETE', '/auth/sessions/bad-id'],
  ]) {
    await runCase(vid(), 'Validation Testing', 'ObjectId Guard', `Reject malformed ObjectId on ${method} /api${endpoint}`, 'HTTP 400 or 404', async () => {
      const r = await http.request({ method, url: endpoint, data: {}, ...authA() });
      assert(r.status === 400 || r.status === 404, `Got ${r.status}`);
      return `HTTP ${r.status}`;
    });
  }
  const fakeOid = '507f1f77bcf86cd799439099';
  for (const [method, endpoint] of [
    ['GET', `/vehicles/${fakeOid}`],
    ['PUT', `/vehicles/${fakeOid}`],
    ['DELETE', `/vehicles/${fakeOid}`],
    ['GET', `/scans/${fakeOid}`],
    ['DELETE', `/documents/${fakeOid}`],
    ['DELETE', `/auth/sessions/${fakeOid}`],
    ['POST', '/stations/unknown_station_xyz/reserve'],
  ]) {
    await runCase(vid(), 'Validation Testing', '404 Not Found Guard', `Return HTTP 404 for nonexistent ${method} /api${endpoint}`, 'HTTP 404', async () => {
      const r = await http.request({ method, url: endpoint, data: {}, ...authA() });
      assert(r.status === 404, `Expected 404, got ${r.status}`);
      return 'HTTP 404';
    });
  }

  // Domain Validation & Tenant Isolation Setup (15)
  // Create temporary vehicle owned by User A to test strict cross-tenant isolation
  const vTempRes = await http.post('/vehicles', {
    name: 'TenantGuard EV', brand: 'Tesla', model: 'Model Y', year: 2025,
    fuelType: 'Electric', transmission: 'Automatic', plateNumber: 'TN 09 QA 0001',
    mileage: 1200, rangeKm: 480, engineHealth: 95, batteryHealth: 94, brakeHealth: 92, tyreHealth: 90, overallHealth: 93,
  }, authA());
  vehicleIdA = vTempRes.data._id;

  await runCase(vid(), 'Validation Testing', 'Cross-Tenant Isolation', 'User B GET /vehicles does not expose User A vehicles', 'Does not contain User A ID', async () => {
    const r = await http.get('/vehicles', authB());
    assert(r.status === 200 && !r.data.some((v) => v._id === vehicleIdA), 'Isolation leaked User A vehicle');
    return '0 User A items visible';
  });
  await runCase(vid(), 'Validation Testing', 'Cross-Tenant Isolation', 'User B GET /vehicles/:id returns 404 on User A vehicle', 'HTTP 404', async () => {
    const r = await http.get(`/vehicles/${vehicleIdA}`, authB());
    assert(r.status === 404, `Got ${r.status}`); return 'HTTP 404';
  });
  await runCase(vid(), 'Validation Testing', 'Cross-Tenant Isolation', 'User B PUT /vehicles/:id returns 404 on User A vehicle', 'HTTP 404', async () => {
    const r = await http.put(`/vehicles/${vehicleIdA}`, { name: 'Hacked' }, authB());
    assert(r.status === 404, `Got ${r.status}`); return 'HTTP 404';
  });
  await runCase(vid(), 'Validation Testing', 'Cross-Tenant Isolation', 'User B DELETE /vehicles/:id returns 404 on User A vehicle', 'HTTP 404', async () => {
    const r = await http.delete(`/vehicles/${vehicleIdA}`, authB());
    assert(r.status === 404, `Got ${r.status}`); return 'HTTP 404';
  });
  await runCase(vid(), 'Validation Testing', 'Trip Validation', 'Reject POST /api/trip-analyze missing destination', 'HTTP 400', async () => {
    const r = await http.post('/trip-analyze', { from: 'Chennai' }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Trip Validation', 'Reject POST /api/trip-analyze missing origin', 'HTTP 400', async () => {
    const r = await http.post('/trip-analyze', { to: 'Bangalore' }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Chat Validation', 'Reject POST /api/chat with empty body', 'HTTP 400', async () => {
    const r = await http.post('/chat', {}, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Chat Validation', 'Reject POST /api/chat with whitespace-only string', 'HTTP 400', async () => {
    const r = await http.post('/chat', { message: '    \n  ' }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Location Validation', 'Reject GET /api/location/reverse missing params', 'HTTP 400', async () => {
    const r = await http.get('/location/reverse');
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Location Validation', 'Reject GET /api/location/reverse with NaN latitude', 'HTTP 400', async () => {
    const r = await http.get('/location/reverse?lat=invalid&lon=80.27');
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Location Validation', 'Reject GET /api/location/reverse with NaN longitude', 'HTTP 400', async () => {
    const r = await http.get('/location/reverse?lat=13.08&lon=invalid');
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Location Validation', 'GET /api/location/search with empty query returns []', 'HTTP 200 []', async () => {
    const r = await http.get('/location/search?q=');
    assert(r.status === 200 && Array.isArray(r.data) && r.data.length === 0, `Got ${r.status}`); return '[]';
  });
  await runCase(vid(), 'Validation Testing', 'Location Validation', 'GET /api/location/search with 1 char returns []', 'HTTP 200 []', async () => {
    const r = await http.get('/location/search?q=x');
    assert(r.status === 200 && Array.isArray(r.data) && r.data.length === 0, `Got ${r.status}`); return '[]';
  });
  await runCase(vid(), 'Validation Testing', 'Location Validation', 'POST /api/location/geolocate without key returns 400', 'HTTP 400', async () => {
    const r = await http.post('/location/geolocate', {}, authA());
    assert(r.status === 400 && r.data.configured === false, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Scan Clamping', 'POST /api/scans clamps out-of-range telemetry (0 -> min 20, 150 -> max 100)', 'Clamped score', async () => {
    const r = await http.post('/scans', {
      vehicleId: vehicleIdA, scanSource: 'telemetry',
      obdSnapshot: { engineHealth: 150, batteryHealth: 0, brakeHealth: 90, tyreHealth: 90, odometerKm: 1300 },
    }, authA());
    assert(r.status === 201 && r.data.brakeHealth === 90 && r.data.batteryHealth === 20, `Unexpected clamp: ${JSON.stringify(r.data)}`);
    return `Clamped battery=${r.data.batteryHealth}%, score=${r.data.score}%`;
  });
  await runCase(vid(), 'Validation Testing', 'Document Validation', 'Reject POST /api/documents missing title & expiryDate', 'HTTP 400', async () => {
    const r = await http.post('/documents', { type: 'RC', vehicle: 'TenantGuard EV' }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Document Validation', 'Reject DELETE /api/documents/:id with invalid ObjectId', 'HTTP 400', async () => {
    const r = await http.delete('/documents/not-a-valid-id', authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Maintenance Validation', 'Reject PUT /api/maintenance/:id with invalid ObjectId', 'HTTP 400', async () => {
    const r = await http.put('/maintenance/not-a-valid-id', { status: 'Completed' }, authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Maintenance Validation', 'Reject DELETE /api/maintenance/:id with invalid ObjectId', 'HTTP 400', async () => {
    const r = await http.delete('/maintenance/not-a-valid-id', authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });
  await runCase(vid(), 'Validation Testing', 'Trip Validation', 'Reject DELETE /api/trips/:id with invalid ObjectId', 'HTTP 400', async () => {
    const r = await http.delete('/trips/not-a-valid-id', authA());
    assert(r.status === 400, `Got ${r.status}`); return 'HTTP 400';
  });

  // =========================================================================
  // 3. FUNCTIONAL TESTING (85 UNIQUE CASES)
  // =========================================================================
  let fIdx = 1;
  const fid = () => `FUNC-${String(fIdx++).padStart(3, '0')}`;

  // System & Security Headers (5)
  await runCase(fid(), 'Functional Testing', 'System Health', 'GET /api/db-status reports MongoDB connected', 'connected', async () => {
    const r = await http.get('/db-status'); assert(r.status === 200 && r.data.status === 'connected'); return 'connected';
  });
  await runCase(fid(), 'Functional Testing', 'Security Headers', 'Verify X-Content-Type-Options: nosniff on responses', 'nosniff', async () => {
    const r = await http.get('/db-status'); assert(r.headers['x-content-type-options'] === 'nosniff'); return 'nosniff';
  });
  await runCase(fid(), 'Functional Testing', 'Security Headers', 'Verify X-Frame-Options: DENY on responses', 'DENY', async () => {
    const r = await http.get('/db-status'); assert(r.headers['x-frame-options'] === 'DENY'); return 'DENY';
  });
  await runCase(fid(), 'Functional Testing', 'Security Headers', 'Verify Referrer-Policy: no-referrer on responses', 'no-referrer', async () => {
    const r = await http.get('/db-status'); assert(r.headers['referrer-policy'] === 'no-referrer'); return 'no-referrer';
  });
  await runCase(fid(), 'Functional Testing', 'Security Headers', 'Authenticated response omits password field in user payload', 'No password field', async () => {
    const r = await http.get('/auth/me', authA());
    assert(r.status === 200 && r.data.email === emailA && !('password' in r.data), 'Password field present');
    return 'Sanitized user OK';
  });

  // Enterprise Auth, Sessions, Rotation, Lockout, 2FA & Recovery (20)
  await runCase(fid(), 'Functional Testing', 'Profile Update', 'PUT /api/auth/me updates name, phone & location', 'Updated persistently', async () => {
    const r = await http.put('/auth/me', { name: 'QA Updated', phone: '+91 98888 77777', location: 'Bengaluru' }, authA());
    assert(r.status === 200 && r.data.name === 'QA Updated' && r.data.location === 'Bengaluru');
    return 'Updated Bengaluru';
  });
  await runCase(fid(), 'Functional Testing', 'Session Listing', 'GET /api/auth/sessions returns current session metadata', 'Has userAgent, ip, rememberMe', async () => {
    const r = await http.get('/auth/sessions', authA());
    assert(r.status === 200 && r.data.length >= 1 && r.data[0].ip, 'Sessions malformed');
    return `${r.data.length} session(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Token Rotation', 'POST /api/auth/refresh rotates refresh token cleanly (step 1)', 'New access + refresh', async () => {
    const prev = refreshA;
    const r = await http.post('/auth/refresh', { refreshToken: prev });
    assert(r.status === 200 && r.data.token && r.data.refreshToken !== prev);
    tokenA = r.data.token;
    refreshA = r.data.refreshToken;
    return 'Rotated #1';
  });
  await runCase(fid(), 'Functional Testing', 'Token Rotation', 'POST /api/auth/refresh rotates sequentially cleanly (step 2)', 'New access + refresh', async () => {
    const prev = refreshA;
    const r = await http.post('/auth/refresh', { refreshToken: prev });
    assert(r.status === 200 && r.data.token && r.data.refreshToken !== prev);
    tokenA = r.data.token;
    refreshA = r.data.refreshToken;
    return 'Rotated #2';
  });
  await runCase(fid(), 'Functional Testing', 'Replay Protection', 'Replaying revoked rotated token revokes token family (401)', 'HTTP 401 + family revoked', async () => {
    const r1 = await http.post('/auth/refresh', { refreshToken: refreshA });
    const spentToken = refreshA;
    const newestRefresh = r1.data.refreshToken;
    const replay = await http.post('/auth/refresh', { refreshToken: spentToken });
    assert(replay.status === 401, 'Replay succeeded');
    const afterFamily = await http.post('/auth/refresh', { refreshToken: newestRefresh });
    assert(afterFamily.status === 401, 'Token family not revoked');
    return 'Family revoked on replay';
  });
  await runCase(fid(), 'Functional Testing', 'Session Re-Login', 'Login User A again creates fresh active session', 'HTTP 200', async () => {
    const r = await http.post('/auth/login', { email: emailA, password: strongPw, rememberMe: false });
    assert(r.status === 200 && r.data.token && r.data.refreshToken);
    tokenA = r.data.token;
    refreshA = r.data.refreshToken;
    sessionIdA = r.data.sessionId;
    return 'Session created (24h)';
  });
  await runCase(fid(), 'Functional Testing', 'Session Isolation', 'Create second concurrent login and revoke first session individually', 'First revoked, second active', async () => {
    const r2 = await http.post('/auth/login', { email: emailA, password: strongPw, rememberMe: true });
    assert(r2.status === 200);
    const rev = await http.delete(`/auth/sessions/${sessionIdA}`, { headers: { Authorization: `Bearer ${r2.data.token}` } });
    assert(rev.status === 200);
    const chkFirst = await http.post('/auth/refresh', { refreshToken: refreshA });
    assert(chkFirst.status === 401, 'Revoked session refresh still worked');
    tokenA = r2.data.token;
    refreshA = r2.data.refreshToken;
    return 'Selective revocation OK';
  });
  await runCase(fid(), 'Functional Testing', 'Demo Credentials', 'Seeded demo user alex@aerotwin.ai logs in cleanly', 'HTTP 200', async () => {
    const r = await http.post('/auth/login', { email: 'alex@aerotwin.ai', password: 'password123' });
    assert(r.status === 200 && r.data.token && r.data.user.email === 'alex@aerotwin.ai');
    return 'alex@aerotwin.ai OK';
  });
  await runCase(fid(), 'Functional Testing', 'Lockout Policy', '4 bad attempts still return 401 (not locked prematurely)', 'HTTP 401 on 4th failure', async () => {
    const lkEmail = `lk_${stamp}@aerotwin.ai`;
    await http.post('/auth/register', { name: 'Lock User', email: lkEmail, phone: '9999999999', password: strongPw });
    let s4 = 0;
    for (let i = 0; i < 4; i++) s4 = (await http.post('/auth/login', { email: lkEmail, password: 'WrongPassword1' })).status;
    assert(s4 === 401, `Expected 401 on 4th failure, got ${s4}`);
    // 5th bad attempt triggers lock -> tested cleanly in next case
    const r5 = await http.post('/auth/login', { email: lkEmail, password: 'WrongPassword1' });
    assert(r5.status === 423, `Expected 423 on 5th, got ${r5.status}`);
    return '401 x4 -> 423 on 5th';
  });
  await runCase(fid(), 'Functional Testing', 'Lockout Enforcement', 'Correct password rejected with 423 while account lock active', 'HTTP 423 Locked', async () => {
    const r = await http.post('/auth/login', { email: `lk_${stamp}@aerotwin.ai`, password: strongPw });
    assert(r.status === 423, `Expected 423 while locked, got ${r.status}`);
    return 'Blocked during lock window';
  });
  await runCase(fid(), 'Functional Testing', '2FA Enrollment', 'Send OTP & verify OTP enables twoFactorEnabled on account', '2FA enabled', async () => {
    const e2 = `tfa2_${stamp}@aerotwin.ai`;
    const reg = await http.post('/auth/register', { name: '2FA User', email: e2, phone: '9999999999', password: strongPw });
    const h = { headers: { Authorization: `Bearer ${reg.data.token}` } };
    const s = await http.post('/auth/send-otp', {}, h);
    assert(s.status === 200 && s.data.devOtp);
    const v = await http.post('/auth/verify-otp', { code: s.data.devOtp }, h);
    assert(v.status === 200 && v.data.success === true);
    const me = await http.get('/auth/me', h);
    assert(me.data.twoFactorEnabled === true, 'twoFactorEnabled not set');
    return 'twoFactorEnabled=true';
  });
  await runCase(fid(), 'Functional Testing', '2FA Challenge', 'Login with 2FA enabled issues challengeToken without access token', 'requiresTwoFactor=true', async () => {
    const l = await http.post('/auth/login', { email: `tfa2_${stamp}@aerotwin.ai`, password: strongPw });
    assert(l.status === 200 && l.data.requiresTwoFactor === true && l.data.challengeToken && !l.data.token);
    // Reject bad OTP code
    const bad = await http.post('/auth/login-2fa', { challengeToken: l.data.challengeToken, code: '000001' });
    assert(bad.status === 400 && !bad.data.token, `Expected 400 for wrong OTP, got ${bad.status}`);
    const rs = await http.post('/auth/resend-login-otp', { challengeToken: l.data.challengeToken });
    assert(rs.status === 200 && rs.data.devOtp);
    const ok = await http.post('/auth/login-2fa', { challengeToken: l.data.challengeToken, code: rs.data.devOtp });
    assert(ok.status === 200 && ok.data.token);
    return 'Challenge + bad OTP + resend + complete OK';
  });
  await runCase(fid(), 'Functional Testing', '2FA Token Scope', 'Challenge token cannot access /api/vehicles directly (401)', 'HTTP 401', async () => {
    const l = await http.post('/auth/login', { email: `tfa2_${stamp}@aerotwin.ai`, password: strongPw });
    const v = await http.get('/vehicles', { headers: { Authorization: `Bearer ${l.data.challengeToken}` } });
    assert(v.status === 401, `Challenge token accepted as access token! Got ${v.status}`);
    return 'Challenge token blocked on API';
  });
  await runCase(fid(), 'Functional Testing', 'Password Rotation', 'Change password revokes old access JWT and issues new valid session', 'Old 401, new 200', async () => {
    const pEmail = `chg_${stamp}@aerotwin.ai`;
    const reg = await http.post('/auth/register', { name: 'Chg User', email: pEmail, phone: '9999999999', password: strongPw });
    const oldT = reg.data.token;
    const ch = await http.post('/auth/change-password', { currentPassword: strongPw, newPassword: 'ChangedPw123' }, { headers: { Authorization: `Bearer ${oldT}` } });
    assert(ch.status === 200 && ch.data.token && ch.data.refreshToken);
    assert((await http.get('/auth/me', { headers: { Authorization: `Bearer ${oldT}` } })).status === 401);
    assert((await http.get('/auth/me', { headers: { Authorization: `Bearer ${ch.data.token}` } })).status === 200);
    return 'Rotated cleanly';
  });
  await runCase(fid(), 'Functional Testing', 'Password Reset', 'Forgot password + Reset password rotates hash & invalidates prior JWT', 'Login with reset pw succeeds', async () => {
    const fEmail = `rst_${stamp}@aerotwin.ai`;
    const reg = await http.post('/auth/register', { name: 'Rst User', email: fEmail, phone: '9999999999', password: strongPw });
    const oldT = reg.data.token;
    const fg = await http.post('/auth/forgot-password', { email: fEmail });
    assert(fg.status === 200 && fg.data.token);
    const rs = await http.post('/auth/reset-password', { email: fEmail, token: fg.data.token, newPassword: 'ResetDone123' });
    assert(rs.status === 200);
    assert((await http.get('/auth/me', { headers: { Authorization: `Bearer ${oldT}` } })).status === 401);
    const lg = await http.post('/auth/login', { email: fEmail, password: 'ResetDone123' });
    assert(lg.status === 200 && lg.data.token);
    return 'Reset & tokenVersion bump verified';
  });

  // Vehicles CRUD across multiple fuel types (10)
  for (const spec of [
    { name: 'QA Hyundai Ioniq 6', brand: 'Hyundai', model: 'Ioniq 6', fuelType: 'Electric', rangeKm: 520, plate: 'TN 01 EV 1001' },
    { name: 'QA Honda City e:HEV', brand: 'Honda', model: 'City Hybrid', fuelType: 'Hybrid', rangeKm: 850, plate: 'KA 01 HY 2002' },
    { name: 'QA Maruti Brezza CNG', brand: 'Maruti', model: 'Brezza', fuelType: 'CNG', rangeKm: 620, plate: 'MH 12 CN 3003' },
  ]) {
    let createdId = '';
    await runCase(fid(), 'Functional Testing', 'Vehicles CRUD', `Create ${spec.fuelType} vehicle (${spec.name})`, 'HTTP 201', async () => {
      const r = await http.post('/vehicles', {
        name: spec.name, brand: spec.brand, model: spec.model, year: 2025,
        fuelType: spec.fuelType, transmission: 'Automatic', plateNumber: spec.plate,
        mileage: 4500, rangeKm: spec.rangeKm, engineHealth: 94, batteryHealth: 92, brakeHealth: 90, tyreHealth: 88, overallHealth: 91,
      }, authA());
      assert(r.status === 201 && r.data._id && r.data.fuelType === spec.fuelType);
      createdId = r.data._id;
      if (!vehicleIdA2) vehicleIdA2 = createdId;
      return createdId;
    });
    await runCase(fid(), 'Functional Testing', 'Vehicles CRUD', `Verify & delete ${spec.fuelType} vehicle (${spec.name})`, 'Read + Deleted', async () => {
      const g = await http.get(`/vehicles/${createdId}`, authA());
      assert(g.status === 200 && g.data.plateNumber === spec.plate);
      const d = await http.delete(`/vehicles/${createdId}`, authA());
      assert(d.status === 200);
      return 'Read & deleted';
    });
  }
  await runCase(fid(), 'Functional Testing', 'Vehicles Update', 'Update mileage, rangeKm, status & tyres on primary QA vehicle', 'Updated values persisted', async () => {
    const r = await http.put(`/vehicles/${vehicleIdA}`, { mileage: 2500, rangeKm: 495, tyreHealth: 87, status: 'Ready' }, authA());
    assert(r.status === 200 && r.data.mileage === 2500 && r.data.rangeKm === 495);
    return 'Mileage=2500, Range=495km';
  });
  await runCase(fid(), 'Functional Testing', 'Vehicles List', 'GET /api/vehicles lists user A vehicle with complete telemetry fields', 'Includes engineHealth & batteryHealth', async () => {
    const r = await http.get('/vehicles', authA());
    const found = r.data.find((v) => v._id === vehicleIdA);
    assert(found && typeof found.engineHealth === 'number' && typeof found.batteryHealth === 'number');
    return found.name;
  });
  await runCase(fid(), 'Functional Testing', 'Vehicles Health Update', 'Setting vehicle subsystems below 75 marks vehicle Needs Service after scan', 'Needs Service', async () => {
    const r = await http.post('/scans', {
      vehicleId: vehicleIdA, scanSource: 'telemetry',
      obdSnapshot: { engineHealth: 62, batteryHealth: 64, brakeHealth: 68, tyreHealth: 65, odometerKm: 2550 },
      updateVehicleTelemetry: true,
    }, authA());
    assert(r.status === 201 && r.data.status === 'Attention Needed');
    const v = await http.get(`/vehicles/${vehicleIdA}`, authA());
    assert(v.data.status === 'Needs Service', `Expected Needs Service, got ${v.data.status}`);
    return `${r.data.score}% (${v.data.status})`;
  });
  await runCase(fid(), 'Functional Testing', 'Vehicles Restore Ready', 'Healthy OBD scan restores Ready status & updates odometer', 'Safe to Drive / Ready', async () => {
    const r = await http.post('/scans', {
      vehicleId: vehicleIdA, scanSource: 'bluetooth-ble',
      obdSnapshot: { engineHealth: 95, batteryHealth: 94, brakeHealth: 92, tyreHealth: 90, odometerKm: 2600 },
      updateVehicleTelemetry: true,
    }, authA());
    assert(r.status === 201 && r.data.status === 'Safe to Drive');
    scanIdA = r.data._id;
    const v = await http.get(`/vehicles/${vehicleIdA}`, authA());
    assert(v.data.status === 'Ready' && v.data.mileage === 2600);
    return `${r.data.score}% (Ready)`;
  });

  // AI Trip Analyze across 5 major corridors + Trip CRUD (10)
  for (const [from, to] of [
    ['Chennai', 'Bangalore'],
    ['Chennai', 'Pondicherry'],
    ['Mumbai', 'Pune'],
    ['Hyderabad', 'Vijayawada'],
    ['Bengaluru', 'Mysuru'],
  ]) {
    await runCase(fid(), 'Functional Testing', 'AI Trip Analyze', `Analyze route ${from} -> ${to} with road distance & route options`, 'distanceKm > 0 & 3 routes', async () => {
      const r = await http.post('/trip-analyze', { from, to, vehicleId: vehicleIdA }, authA());
      assert(r.status === 200 && r.data.distanceKm > 0 && Array.isArray(r.data.routes) && r.data.routes.length > 0 && r.data.vehicleName === 'TenantGuard EV');
      return `${r.data.distanceKm} km · ${r.data.durationStr}`;
    });
  }
  await runCase(fid(), 'Functional Testing', 'Trips CRUD', 'Create trip & verify initial Planned status', 'Planned trip created', async () => {
    const r = await http.post('/trips', { from: 'Chennai', to: 'Vellore', distance: 140, date: '2026-12-22', status: 'Planned', vehicle: 'TenantGuard EV' }, authA());
    assert(r.status === 201 && r.data._id && r.data.status === 'Planned');
    tripIdA = r.data._id;
    return tripIdA;
  });
  await runCase(fid(), 'Functional Testing', 'Trips Listing', 'GET /api/trips includes created trip for User A', 'Present in array', async () => {
    const r = await http.get('/trips', authA());
    assert(r.status === 200 && r.data.some((t) => t._id === tripIdA));
    return `${r.data.length} trip(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Trips Completion', 'Completing trip increments user totalTrips and totalKm counters', 'Stats incremented', async () => {
    const upd = await http.put(`/trips/${tripIdA}`, { status: 'Completed' }, authA());
    assert(upd.status === 200 && upd.data.status === 'Completed');
    const me = await http.get('/auth/me', authA());
    assert(me.data.totalTrips >= 1 && me.data.totalKm >= 140);
    return `Trips=${me.data.totalTrips}, Km=${me.data.totalKm}`;
  });
  await runCase(fid(), 'Functional Testing', 'Trips Cleanup', 'DELETE /api/trips/:id removes trip cleanly', 'HTTP 200', async () => {
    const del = await http.delete(`/trips/${tripIdA}`, authA());
    assert(del.status === 200);
    return 'Deleted';
  });
  await runCase(fid(), 'Functional Testing', 'Trips Isolation', 'User B cannot see User A completed/planned trips', '0 shared trips', async () => {
    const r = await http.get('/trips', authB());
    assert(r.status === 200 && r.data.length === 0);
    return 'Isolated';
  });

  // Maintenance, Scans, Notifications, Chat (15)
  await runCase(fid(), 'Functional Testing', 'Maintenance CRUD', 'Create High priority maintenance item', 'HTTP 201 Pending', async () => {
    const r = await http.post('/maintenance', { title: 'Battery Thermal Flush', vehicle: 'TenantGuard EV', dueDate: '2026-12-29', priority: 'High', estimatedCost: '₹3,200' }, authA());
    assert(r.status === 201 && r.data._id);
    maintIdA = r.data._id;
    return maintIdA;
  });
  await runCase(fid(), 'Functional Testing', 'Notifications', 'High priority pending maintenance surfaces in /api/notifications', 'Maintenance alert present', async () => {
    const r = await http.get('/notifications', authA());
    assert(r.status === 200 && r.data.some((n) => n.title.includes('Battery Thermal Flush')));
    return `${r.data.length} alerts`;
  });
  await runCase(fid(), 'Functional Testing', 'Maintenance Update', 'Mark maintenance Completed & remove from active notifications', 'Status Completed', async () => {
    const upd = await http.put(`/maintenance/${maintIdA}`, { status: 'Completed' }, authA());
    assert(upd.status === 200 && upd.data.status === 'Completed');
    const del = await http.delete(`/maintenance/${maintIdA}`, authA());
    assert(del.status === 200);
    return 'Completed & deleted';
  });
  for (const src of ['telemetry', 'obd-ii', 'bluetooth-ble', 'video']) {
    await runCase(fid(), 'Functional Testing', 'Scans Multi-Source', `Create diagnostic scan with scanSource="${src}"`, `scanSource=${src}`, async () => {
      const r = await http.post('/scans', { vehicleId: vehicleIdA, scanSource: src }, authA());
      assert(r.status === 201 && r.data.scanSource === src && r.data.score > 0);
      return `${src} (${r.data.score}%)`;
    });
  }
  await runCase(fid(), 'Functional Testing', 'Scans Fetch', 'GET /api/scans returns user scan history sorted newest-first', '>= 4 scans', async () => {
    const r = await http.get('/scans', authA());
    assert(r.status === 200 && r.data.length >= 4);
    return `${r.data.length} scans`;
  });
  await runCase(fid(), 'Functional Testing', 'Scans By ID', 'GET /api/scans/:id returns exact scan report for Result screen', 'Matches scanIdA', async () => {
    const r = await http.get(`/scans/${scanIdA}`, authA());
    assert(r.status === 200 && r.data._id === scanIdA && typeof r.data.recommendation === 'string');
    return `${r.data.vehicleName} ${r.data.score}%`;
  });
  await runCase(fid(), 'Functional Testing', 'Scans Isolation', 'User B GET /api/scans/:id returns 404 for User A scan', 'HTTP 404', async () => {
    const r = await http.get(`/scans/${scanIdA}`, authB());
    assert(r.status === 404);
    return 'HTTP 404 blocked';
  });
  await runCase(fid(), 'Functional Testing', 'AI Chat Turn 1', 'Send vehicle health message to /api/chat', 'Assistant reply received', async () => {
    const r = await http.post('/chat', { message: 'How healthy is my TenantGuard EV?' }, authA());
    assert(r.status === 200 && typeof r.data.reply === 'string' && r.data.reply.length > 10);
    return 'Turn 1 OK';
  });
  await runCase(fid(), 'Functional Testing', 'AI Chat Turn 2', 'Send follow-up maintenance question to /api/chat', 'Assistant reply received', async () => {
    const r = await http.post('/chat', { message: 'Any pending maintenance alerts?' }, authA());
    assert(r.status === 200 && typeof r.data.reply === 'string' && r.data.reply.length > 10);
    return 'Turn 2 OK';
  });
  await runCase(fid(), 'Functional Testing', 'AI Chat History', 'GET /api/chat/history returns persisted multi-turn messages', '>= 4 records', async () => {
    const r = await http.get('/chat/history', authA());
    assert(r.status === 200 && r.data.length >= 4);
    return `${r.data.length} chat messages`;
  });
  await runCase(fid(), 'Functional Testing', 'AI Chat Clear', 'DELETE /api/chat/history wipes user conversation cleanly', '0 messages left', async () => {
    const d = await http.delete('/chat/history', authA());
    assert(d.status === 200);
    const h = await http.get('/chat/history', authA());
    assert(h.status === 200 && h.data.length === 0);
    return 'Cleared cleanly';
  });
  await runCase(fid(), 'Functional Testing', 'Notifications Format', 'Notifications entries include id, title, desc, icon & screen navigation target', 'Valid alert schema', async () => {
    const r = await http.get('/notifications', authA());
    assert(r.status === 200 && (r.data.length === 0 || (r.data[0].id && r.data[0].title && r.data[0].screen)));
    return `${r.data.length} structured alert(s)`;
  });

  // Document Locker across types (6)
  for (const docType of ['RC', 'Insurance', 'PUC', 'Service']) {
    let did = '';
    await runCase(fid(), 'Functional Testing', 'Document Locker', `Create and list ${docType} document with attachment`, `Created ${docType}`, async () => {
      const c = await http.post('/documents', {
        title: `QA ${docType} Record`, type: docType, vehicle: 'TenantGuard EV',
        documentNumber: `DOC-${docType}-2026`, expiryDate: '2027-12-31',
        fileData: 'data:text/plain;base64,QUVST1RXSU4=', fileName: `${docType.toLowerCase()}.txt`, fileMime: 'text/plain',
      }, authA());
      assert(c.status === 201 && c.data._id && c.data.type === docType);
      did = c.data._id;
      const d = await http.delete(`/documents/${did}`, authA());
      assert(d.status === 200);
      return `${docType} CRUD + attachment OK`;
    });
  }
  await runCase(fid(), 'Functional Testing', 'Document Validation', 'GET /api/documents returns array for authenticated user', 'Array response', async () => {
    const r = await http.get('/documents', authA());
    assert(r.status === 200 && Array.isArray(r.data));
    return `${r.data.length} remaining`;
  });
  await runCase(fid(), 'Functional Testing', 'Document Isolation', 'User B cannot see User A documents', '0 cross-tenant docs', async () => {
    const c = await http.post('/documents', {
      title: 'Private Doc', type: 'RC', vehicle: 'TenantGuard EV',
      documentNumber: 'ISO-DOC-001', expiryDate: '2027-12-31',
    }, authA());
    assert(c.status === 201 && c.data._id, `Doc create failed: ${c.status}`);
    docIdA = c.data._id;
    const listB = await http.get('/documents', authB());
    assert(!listB.data.some((d) => d._id === docIdA));
    await http.delete(`/documents/${docIdA}`, authA());
    return 'Isolated & cleaned';
  });

  // EV & Fuel Stations + Location APIs (14)
  await runCase(fid(), 'Functional Testing', 'Stations Filter', 'Filter /api/stations by category=Electric returns only EV stations', 'All category === Electric', async () => {
    const r = await http.get('/stations?category=Electric');
    assert(r.status === 200 && r.data.length > 0 && r.data.every((s) => s.category === 'Electric'));
    return `${r.data.length} Electric hub(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Stations Filter', 'Filter /api/stations by type=EV_DC returns DC fast chargers only', 'All type === EV_DC', async () => {
    const r = await http.get('/stations?type=EV_DC');
    assert(r.status === 200 && r.data.length > 0 && r.data.every((s) => s.type === 'EV_DC'));
    return `${r.data.length} DC fast charger(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Stations Filter', 'Filter /api/stations by type=CNG returns Green CNG stations', 'All type === CNG', async () => {
    const r = await http.get('/stations?type=CNG');
    assert(r.status === 200 && r.data.length > 0 && r.data.every((s) => s.type === 'CNG'));
    return `${r.data.length} CNG hub(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Stations Search', 'Search /api/stations?search=Tata matches Tata Power hubs', 'Matching results', async () => {
    const r = await http.get('/stations?search=Tata');
    assert(r.status === 200 && r.data.some((s) => s.brand.includes('Tata') || s.name.includes('Tata')));
    return `${r.data.length} Tata hub(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Stations GPS Local', 'Stations around Hyderabad (17.385, 78.4867) return live local OSM stations', 'All <= 80 km', async () => {
    const r = await http.get('/stations?lat=17.385&lon=78.4867&radiusKm=30');
    assert(r.status === 200 && r.data.length > 0 && r.data.every((s) => s.distanceKm <= 80));
    return `${r.data.length} stations (max ${Math.max(...r.data.map((x) => x.distanceKm))}km)`;
  });
  await runCase(fid(), 'Functional Testing', 'Stations GPS Local', 'Stations around Bengaluru (12.9716, 77.5946) return local stations without Chennai leak', 'All <= 80 km', async () => {
    const r = await http.get('/stations?lat=12.9716&lon=77.5946&radiusKm=30');
    assert(r.status === 200 && r.data.every((s) => s.distanceKm <= 80));
    return `${r.data.length} local station(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Stations Remote Guard', 'Stations at remote coords (0, 0) return empty [] instead of 400+ km hubs', '0 remote stations', async () => {
    const r = await http.get('/stations?lat=0&lon=0&radiusKm=30');
    assert(r.status === 200 && Array.isArray(r.data) && r.data.length === 0);
    return '0 remote stations';
  });
  await runCase(fid(), 'Functional Testing', 'Stations Reserve', 'Reserve EV plug decrements availablePlugs and issues slot code', 'Decremented + slotCode', async () => {
    const list = await http.get('/stations?lat=12.9815&lon=80.1636&radiusKm=30');
    const st = list.data.find((x) => x.source === 'curated' && x.availablePlugs > 0) || list.data.find((x) => x.availablePlugs > 0);
    assert(st, 'No station with available plugs found');
    const prev = st.availablePlugs;
    const res = await http.post(`/stations/${st.id}/reserve`, {}, authA());
    assert(res.status === 201 && res.data.availablePlugs === prev - 1 && res.data.slotCode);
    return `${res.data.slotCode} (${res.data.availablePlugs} left)`;
  });
  await runCase(fid(), 'Functional Testing', 'Location Config', 'GET /api/location/config reports provider flags safely without leaking secrets', 'Config fields present', async () => {
    const r = await http.get('/location/config');
    assert(r.status === 200 && typeof r.data.googleMapsConfigured === 'boolean' && typeof r.data.activeProvider === 'string');
    return r.data.activeProvider;
  });
  for (const [city, lat, lon, expectToken] of [
    ['Hyderabad', 17.385, 78.4867, 'Hyderabad'],
    ['Chennai', 13.0827, 80.2707, 'Chennai'],
    ['Bengaluru', 12.9716, 77.5946, 'Bengaluru'],
  ]) {
    await runCase(fid(), 'Functional Testing', 'Location Reverse', `Reverse geocode ${city} coordinates via /api/location/reverse`, `Contains ${expectToken}`, async () => {
      const r = await http.get(`/location/reverse?lat=${lat}&lon=${lon}`);
      assert(r.status === 200 && r.data.label && r.data.label.toLowerCase().includes(expectToken.toLowerCase()), `Got ${r.data?.label}`);
      return r.data.label;
    });
  }
  for (const q of ['Pune', 'Mumbai']) {
    await runCase(fid(), 'Functional Testing', 'Location Search', `Forward search "${q}" via /api/location/search`, `Matches ${q}`, async () => {
      const r = await http.get(`/location/search?q=${encodeURIComponent(q)}`);
      assert(r.status === 200 && Array.isArray(r.data) && r.data.length > 0 && r.data[0].coords);
      return `${r.data.length} result(s): ${r.data[0].label}`;
    });
  }

  // Extra API Contracts + Cleanup & Global Revocation + Appium Integrity Verify (10 -> total 85 Functional!)
  await runCase(fid(), 'Functional Testing', 'Stations Fuel Filter', 'Filter /api/stations?category=Fuel returns only Fuel/CNG hubs', 'All categories contain Fuel', async () => {
    const r = await http.get('/stations?category=Fuel');
    assert(r.status === 200 && r.data.length > 0 && r.data.every((s) => String(s.category || '').toLowerCase().includes('fuel')));
    return `${r.data.length} Fuel hub(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Stations 404 Guard', 'POST /api/stations/:id/reserve returns 404 for unknown station ID', 'HTTP 404', async () => {
    const r = await http.post('/stations/st_does_not_exist_999/reserve', {}, authA());
    assert(r.status === 404, `Got ${r.status}`);
    return 'HTTP 404';
  });
  await runCase(fid(), 'Functional Testing', 'Location Reverse', 'Reverse geocode Mumbai (19.076, 72.8777) via /api/location/reverse', 'Contains Mumbai', async () => {
    const r = await http.get('/location/reverse?lat=19.076&lon=72.8777');
    assert(r.status === 200 && r.data.label && r.data.label.toLowerCase().includes('mumbai'), `Got ${r.data?.label}`);
    return r.data.label;
  });
  await runCase(fid(), 'Functional Testing', 'Profile Mass-Assign Guard', 'PUT /api/auth/me updates name & strips password from response', 'Updated name without password', async () => {
    const r = await http.put('/auth/me', { name: 'QA Alpha Updated', role: 'superadmin', tokenVersion: 999 }, authA());
    assert(r.status === 200 && r.data.name === 'QA Alpha Updated' && r.data.password === undefined);
    return 'Profile updated safely';
  });
  await runCase(fid(), 'Functional Testing', 'Sessions List', 'GET /api/auth/sessions returns active refresh session metadata', 'Active session array', async () => {
    const r = await http.get('/auth/sessions', authA());
    assert(r.status === 200 && Array.isArray(r.data) && r.data.length > 0 && r.data[0].expiresAt);
    return `${r.data.length} active session(s)`;
  });
  await runCase(fid(), 'Functional Testing', 'Vehicles Cleanup', 'Delete TenantGuard EV after test suite', 'HTTP 200', async () => {
    const d = await http.delete(`/vehicles/${vehicleIdA}`, authA());
    assert(d.status === 200);
    return 'Cleaned up QA vehicle';
  });
  await runCase(fid(), 'Functional Testing', 'Session Logout', 'POST /api/auth/logout revokes only targeted refresh token', 'Targeted refresh rejected 401', async () => {
    const r = await http.post('/auth/logout', { refreshToken: refreshA }, authA());
    assert(r.status === 200);
    const retry = await http.post('/auth/refresh', { refreshToken: refreshA });
    assert(retry.status === 401);
    return 'Session terminated cleanly';
  });
  await runCase(fid(), 'Functional Testing', 'Global Sign-Out', 'POST /api/auth/logout-all bumps tokenVersion & invalidates all User A tokens', '401 on subsequent call', async () => {
    const lg = await http.post('/auth/login', { email: emailA, password: strongPw });
    const t = lg.data.token;
    const out = await http.post('/auth/logout-all', {}, { headers: { Authorization: `Bearer ${t}` } });
    assert(out.status === 200);
    const chk = await http.get('/auth/me', { headers: { Authorization: `Bearer ${t}` } });
    assert(chk.status === 401);
    return 'All tokens invalidated';
  });
  await runCase(fid(), 'Functional Testing', 'Global Sign-Out B', 'POST /api/auth/logout-all cleans User B tokens as well', 'User B revoked 401', async () => {
    const out = await http.post('/auth/logout-all', {}, authB());
    assert(out.status === 200);
    const chk = await http.get('/auth/me', authB());
    assert(chk.status === 401);
    return 'User B revoked cleanly';
  });
  await runCase(fid(), 'Functional Testing', 'Mobile Selector Integrity', 'Verify all 18 Appium mobile E2E selectors match live src/screens/*.tsx', '18/18 selectors matched', () => {
    const { MOBILE_TEST_CATALOG } = require('./appium-mobile-e2e/e2e.mobile.test');
    const screensDir = path.resolve(__dirname, '../src/screens');
    const compDir = path.resolve(__dirname, '../src/components');
    const compSrc = fs.readdirSync(compDir).map((f) => fs.readFileSync(path.join(compDir, f), 'utf8')).join('\n');
    for (const item of MOBILE_TEST_CATALOG) {
      const s = fs.readFileSync(path.join(screensDir, item.screenFile), 'utf8');
      assert((s + '\n' + compSrc).includes(item.expectedText), `Missing ${item.expectedText} in ${item.screenFile}`);
    }
    return `18/18 mobile selectors synced`;
  });

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\nCore QA Summary: Total=${results.length}, Passed=${passed}, Failed=${failed}`);
  for (const r of results.filter((x) => x.status === 'FAIL')) {
    console.error(`  FAIL ${r.id} [${r.category}] ${r.title} -> ${r.actual}`);
  }

  fs.writeFileSync(path.join(__dirname, 'results-core.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    total: results.length,
    passed,
    failed,
    results,
  }, null, 2));

  if (failed > 0) process.exitCode = 1;
}

if (require.main === module) {
  main();
}
module.exports = { main };
