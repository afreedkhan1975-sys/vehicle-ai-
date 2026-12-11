import mongoose, { Document, Schema } from 'mongoose';

export interface ITrip extends Document {
  from: string;
  to: string;
  date: string;
  time?: string;
  distance?: any;
  duration?: string;
  fuelCost?: any;
  cost?: string;
  vehicle: string;
  score: number;
  status: string;
  weather?: string;
  routeSelected?: string;
  userId: mongoose.Types.ObjectId;
}

const TripSchema: Schema = new Schema({
  from: { type: String, required: true },
  to: { type: String, required: true },
  date: { type: String, required: true },
  time: { type: String },
  distance: { type: Schema.Types.Mixed },
  duration: { type: String },
  fuelCost: { type: Schema.Types.Mixed },
  cost: { type: String },
  vehicle: { type: String, default: 'My Vehicle' },
  score: { type: Number, default: 85 },
  status: { type: String, default: 'Planned' },
  weather: { type: String },
  routeSelected: { type: String },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
});

export default mongoose.model<ITrip>('Trip', TripSchema);
