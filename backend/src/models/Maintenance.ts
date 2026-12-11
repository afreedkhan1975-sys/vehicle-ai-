import mongoose, { Document, Schema } from 'mongoose';

export interface IMaintenance extends Document {
  title?: string;
  vehicle: string;
  type: string;
  icon?: string;
  dueDate: string;
  dueKm?: number;
  status: string;
  priority: string;
  estimatedCost: any;
  cost?: string;
  notes?: string;
  userId: mongoose.Types.ObjectId;
}

const MaintenanceSchema: Schema = new Schema({
  title: { type: String },
  vehicle: { type: String, required: true },
  type: { type: String, default: 'Routine' },
  icon: { type: String, default: 'construct-outline' },
  dueDate: { type: String, required: true },
  dueKm: { type: Number, default: 20000 },
  status: { type: String, default: 'Pending' },
  priority: { type: String, default: 'Medium' },
  estimatedCost: { type: Schema.Types.Mixed, default: 3500 },
  cost: { type: String },
  notes: { type: String },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
});

export default mongoose.model<IMaintenance>('Maintenance', MaintenanceSchema);
