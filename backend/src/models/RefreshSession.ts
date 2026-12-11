import mongoose, { Schema } from 'mongoose';

export interface IRefreshSession {
  userId: mongoose.Types.ObjectId;
  tokenHash: string;
  familyId: string;
  userAgent: string;
  ip: string;
  rememberMe: boolean;
  expiresAt: Date;
  revokedAt?: Date;
  lastUsedAt: Date;
  createdAt?: Date;
}

const RefreshSessionSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    familyId: { type: String, required: true, index: true },
    userAgent: { type: String, default: 'Unknown Device' },
    ip: { type: String, default: 'Unknown' },
    rememberMe: { type: Boolean, default: true },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

export default mongoose.model<IRefreshSession>('RefreshSession', RefreshSessionSchema);
