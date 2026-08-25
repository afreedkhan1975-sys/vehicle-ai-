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
}

const UserSchema: Schema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String, required: true },
  password: { type: String, required: true },
  avatar: { type: String, default: null },
  location: { type: String, default: 'Not set' },
  memberSince: { type: String, default: () => new Date().getFullYear().toString() },
  plan: { type: String, default: 'Basic' },
  totalTrips: { type: Number, default: 0 },
  totalKm: { type: Number, default: 0 },
  co2Saved: { type: String, default: '0 tons' },
});

export default mongoose.model<IUser>('User', UserSchema);
