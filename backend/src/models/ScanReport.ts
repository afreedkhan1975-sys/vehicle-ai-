import mongoose, { Schema } from 'mongoose';

export interface IScanReport {
  vehicleName: string;
  vehicleId?: mongoose.Types.ObjectId;
  model?: string;
  year?: number;
  fuelType?: string;
  score: number;
  status: string; // 'Safe to Drive' | 'Attention Needed' | 'Critical Risk'
  riskLevel: string; // 'LOW RISK' | 'MEDIUM RISK' | 'HIGH RISK'
  powertrainStatus: string;
  brakeHealth: number;
  batteryHealth: number;
  odometerKm: number;
  recommendation: string;
  scanSource: string; // 'video' | 'telemetry' | 'manual'
  userId: mongoose.Types.ObjectId;
  createdAt?: Date;
}

const ScanReportSchema: Schema = new Schema(
  {
    vehicleName: { type: String, required: true },
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle' },
    model: { type: String },
    year: { type: Number },
    fuelType: { type: String },
    score: { type: Number, required: true, min: 0, max: 100 },
    status: { type: String, default: 'Safe to Drive' },
    riskLevel: { type: String, default: 'LOW RISK' },
    powertrainStatus: { type: String, default: 'Operational' },
    brakeHealth: { type: Number, default: 88 },
    batteryHealth: { type: Number, default: 92 },
    odometerKm: { type: Number, default: 0 },
    recommendation: { type: String, required: true },
    scanSource: { type: String, default: 'telemetry' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model<IScanReport>('ScanReport', ScanReportSchema);
