import mongoose, { Document, Schema } from 'mongoose';

export interface IDocument extends Document {
  title: string;
  type: string; // 'RC' | 'Insurance' | 'PUC' | 'License' | 'Fastag' | 'Warranty'
  vehicle?: string;
  vehicleId?: mongoose.Types.ObjectId;
  documentNumber: string;
  issuer: string;
  issueDate?: string;
  expiryDate: string;
  status: string; // 'Active' | 'Expiring Soon' | 'Expired'
  coverageAmount?: string;
  policyType?: string;
  icon?: string;
  fileUrl?: string;
  notes?: string;
  userId: mongoose.Types.ObjectId;
}

const DocumentSchema: Schema = new Schema({
  title: { type: String, required: true },
  type: { type: String, required: true },
  vehicle: { type: String },
  vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle' },
  documentNumber: { type: String, required: true },
  issuer: { type: String, required: true },
  issueDate: { type: String },
  expiryDate: { type: String, required: true },
  status: { type: String, default: 'Active' },
  coverageAmount: { type: String },
  policyType: { type: String },
  icon: { type: String },
  fileUrl: { type: String },
  notes: { type: String },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model<IDocument>('VehicleDocument', DocumentSchema);
