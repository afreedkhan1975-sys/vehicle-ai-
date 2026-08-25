import mongoose, { Document, Schema } from 'mongoose';

export interface IMaintenance extends Document {
  vehicle: string;
  type: string;
  icon: string;
  dueDate: string;
  dueKm: number;
  status: string;
  priority: string;
  estimatedCost: number;
  notes?: string;
  userId: mongoose.Types.ObjectId;
}

const MaintenanceSchema: Schema = new Schema({
  vehicle: { type: String, required: true },
  type: { type: String, required: true },
  icon: { type: String, required: true },
  dueDate: { type: String, required: true },
  dueKm: { type: Number, required: true },
  status: { type: String, required: true },
  priority: { type: String, required: true },
  estimatedCost: { type: Number, required: true },
  notes: { type: String },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
});

export default mongoose.model<IMaintenance>('Maintenance', MaintenanceSchema);
