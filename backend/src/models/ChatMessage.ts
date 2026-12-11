import mongoose, { Schema } from 'mongoose';

export interface IChatMessage {
  userId: mongoose.Types.ObjectId;
  role: 'user' | 'assistant';
  text: string;
  fallback?: boolean;
  createdAt?: Date;
}

const ChatMessageSchema: Schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, required: true },
    fallback: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
