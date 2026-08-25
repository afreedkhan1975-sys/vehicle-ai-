import mongoose, { Document, Schema } from 'mongoose';

export interface ITrip extends Document {
  from: string;
  to: string;
  date: string;
  time?: string;
  distance?: number;
  duration?: string;
  fuelCost?: number;
  vehicle: string;
  score: number;
  status: string;
  weather?: string;
  userId: mongoose.Types.ObjectId;
}

const TripSchema: Schema = new Schema({
  from: { type: String, required: true },
  to: { type: String, required: true },
  date: { type: String, required: true },
  time: { type: String },
  distance: { type: Number },
  duration: { type: String },
  fuelCost: { type: Number },
  vehicle: { type: String, required: true },
  score: { type: Number, required: true },
  status: { type: String, default: 'Planned' },
  weather: { type: String },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
});

export default mongoose.model<ITrip>('Trip', TripSchema);
