import mongoose, { Schema } from 'mongoose';

export interface IVehicle {
  name: string;
  brand: string;
  model: string;
  year: number;
  fuelType: string;
  transmission: string;
  mileage: number;
  color: string;
  image: string;
  batteryHealth: number;
  brakeHealth: number;
  tyreHealth: number;
  engineHealth: number;
  fuelTankCapacity: number | null;
  batteryCapacity: number | null;
  rangeKm: number;
  status: string;
  insuranceExpiry: string;
  lastService: string;
  nextService: string;
  overallHealth: number;
  plateNumber: string;
  userId: mongoose.Types.ObjectId; // Reference to owner
}

const VehicleSchema: Schema = new Schema({
  name: { type: String, required: true },
  brand: { type: String, required: true },
  model: { type: String, required: true },
  year: { type: Number, required: true },
  fuelType: { type: String, required: true },
  transmission: { type: String, required: true },
  mileage: { type: Number, required: true },
  color: { type: String, default: '#06B6D4' },
  image: { type: String, default: '🚗' },
  batteryHealth: { type: Number, default: 100 },
  brakeHealth: { type: Number, default: 100 },
  tyreHealth: { type: Number, default: 100 },
  engineHealth: { type: Number, default: 100 },
  fuelTankCapacity: { type: Number, default: null },
  batteryCapacity: { type: Number, default: null },
  rangeKm: { type: Number, required: true },
  status: { type: String, default: 'Ready' },
  insuranceExpiry: { type: String },
  lastService: { type: String },
  nextService: { type: String },
  overallHealth: { type: Number, default: 100 },
  plateNumber: { type: String },
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
});

export default mongoose.model('Vehicle', VehicleSchema);
