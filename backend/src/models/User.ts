import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  password: string;
  avatar: string | null;
  location: string;
  memberSince: string;
  plan: string;
  totalTrips: number;
  totalKm: number;
  co2Saved: string;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  otpCode?: string;
  otpExpires?: Date;
  otpAttempts: number;
  twoFactorEnabled: boolean;
  tokenVersion: number;
  failedLoginAttempts: number;
  lockUntil?: Date;
}

const UserSchema: Schema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, index: true },
  phone: { type: String, required: true },
  password: { type: String, required: true },
  avatar: { type: String, default: null },
  location: { type: String, default: 'Not set' },
  memberSince: { type: String, default: () => new Date().getFullYear().toString() },
  plan: { type: String, default: 'Basic' },
  totalTrips: { type: Number, default: 0 },
  totalKm: { type: Number, default: 0 },
  co2Saved: { type: String, default: '0 tons' },
  resetPasswordToken: { type: String },
  resetPasswordExpires: { type: Date },
  otpCode: { type: String },
  otpExpires: { type: Date },
  otpAttempts: { type: Number, default: 0 },
  twoFactorEnabled: { type: Boolean, default: false },
  tokenVersion: { type: Number, default: 0 },
  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date },
});

export default mongoose.model<IUser>('User', UserSchema);
