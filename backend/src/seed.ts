import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import User from './models/User';
import Vehicle from './models/Vehicle';
import Trip from './models/Trip';
import Maintenance from './models/Maintenance';
import VehicleDocument from './models/Document';
import ScanReport from './models/ScanReport';

// Self-contained seed data
const USER = {
  name: 'Alex Mercer',
  email: 'alex@aerotwin.ai',
  password: 'password123',
  phone: '+91 98765 43210',
  plan: 'Pro Plan',
  memberSince: '2023',
  totalTrips: 142,
  totalKm: 18540,
  co2Saved: '420 kg',
};

const VEHICLES = [
  {
    name: 'My Tesla Model 3',
    brand: 'Tesla',
    model: 'Model 3',
    year: 2023,
    fuelType: 'Electric',
    transmission: 'Automatic',
    mileage: 18500,
    fuelTankCapacity: 60,
    batteryHealth: 94,
    brakeHealth: 88,
    tyreHealth: 78,
    engineHealth: 97,
    overallHealth: 89,
    status: 'Ready',
    plateNumber: 'TN 09 AB 1234',
    rangeKm: 450,
    insuranceExpiry: '2025-12-31',
    lastService: '2025-03-15',
  },
  {
    name: 'Family Honda City',
    brand: 'Honda',
    model: 'City ZX',
    year: 2021,
    fuelType: 'Petrol',
    transmission: 'CVT',
    mileage: 34200,
    fuelTankCapacity: 40,
    batteryHealth: 82,
    brakeHealth: 64,
    tyreHealth: 80,
    engineHealth: 91,
    overallHealth: 79,
    status: 'Needs Service',
    plateNumber: 'TN 07 CD 5678',
    rangeKm: 620,
    insuranceExpiry: '2025-08-20',
    lastService: '2024-11-10',
  },
];

const RECENT_TRIPS = [
  {
    from: 'Chennai',
    to: 'Puducherry',
    vehicle: 'Tesla Model 3',
    distance: 150,
    duration: '2h 45m',
    score: 94,
    fuelCost: 1250,
    cost: '₹1,250',
    status: 'Completed',
    date: '2025-05-10',
  },
];

const UPCOMING_TRIPS = [
  {
    from: 'Chennai',
    to: 'Bangalore',
    vehicle: 'Tesla Model 3',
    distance: 347,
    duration: '5h 15m',
    score: 88,
    fuelCost: 3850,
    cost: '₹3,850',
    status: 'Planned',
    date: '2025-06-01',
  },
];

const MAINTENANCE_ITEMS = [
  {
    title: 'Oil & Filter Change',
    vehicle: 'Honda City ZX',
    priority: 'High',
    status: 'Pending',
    dueDate: '2025-05-25',
    dueKm: 22000,
    icon: 'water-outline',
    estimatedCost: 3500,
    cost: '₹3,500',
    type: 'Routine',
  },
  {
    title: 'Brake Pad & Rotor Inspection',
    vehicle: 'Tesla Model 3',
    priority: 'Medium',
    status: 'Pending',
    dueDate: '2025-06-15',
    dueKm: 25000,
    icon: 'disc-outline',
    estimatedCost: 4500,
    cost: '₹4,500',
    type: 'Safety',
  },
];

const SEED_DOCUMENTS = [
  {
    title: 'Registration Certificate (RC)',
    type: 'RC',
    vehicle: 'Tesla Model 3',
    documentNumber: 'TN09AB1234/RC/2024',
    issuer: 'Ministry of Road Transport & Highways (MoRTH)',
    issueDate: '2024-01-15',
    expiryDate: '2039-01-14',
    status: 'Active',
    coverageAmount: 'Valid 15 Years',
    policyType: 'Private EV Registration',
    icon: 'car-outline',
    notes: 'Fitness verified & HSRP smart chip installed.',
  },
  {
    title: 'Comprehensive Zero-Dep Insurance',
    type: 'Insurance',
    vehicle: 'Tesla Model 3',
    documentNumber: 'POL-HDFC-9928120',
    issuer: 'HDFC ERGO General Insurance',
    issueDate: '2025-06-10',
    expiryDate: '2026-06-09',
    status: 'Active',
    coverageAmount: '₹42,50,000 (IDV)',
    policyType: 'Bumper-to-Bumper + Roadside Assistance',
    icon: 'shield-checkmark-outline',
    notes: '24/7 unlimited towing, zero-depreciation glass and battery cover included.',
  },
  {
    title: 'Pollution Under Control (PUC)',
    type: 'PUC',
    vehicle: 'Honda City ZX',
    documentNumber: 'PUCC-TN-2025-7881',
    issuer: 'Transport Department of Tamil Nadu',
    issueDate: '2025-03-01',
    expiryDate: '2025-09-01',
    status: 'Expiring Soon',
    coverageAmount: 'BS-VI Compliant',
    policyType: 'Annual Emission Check',
    icon: 'leaf-outline',
    notes: 'Emission parameters within 0.12% CO standard limit.',
  },
  {
    title: 'Commercial Driving License (DL)',
    type: 'License',
    vehicle: 'All Registered Vehicles',
    documentNumber: 'DL-0420110098765',
    issuer: 'Regional Transport Office, Chennai West',
    issueDate: '2020-04-12',
    expiryDate: '2035-04-11',
    status: 'Active',
    coverageAmount: 'LMV-NT / Transport Class',
    policyType: 'Smart Card Chip DL',
    icon: 'card-outline',
    notes: 'DigiLocker verified & linked with Aadhaar identity.',
  },
  {
    title: 'National FASTag Electronic Pass',
    type: 'Fastag',
    vehicle: 'Tesla Model 3',
    documentNumber: 'NETC-ICICI-607182903',
    issuer: 'National Highways Authority of India (NHAI)',
    issueDate: '2024-02-01',
    expiryDate: '2029-01-31',
    status: 'Active',
    coverageAmount: '₹2,450 Balance',
    policyType: 'RFID Auto-Toll Pass',
    icon: 'pricetag-outline',
    notes: 'Auto-recharge enabled on minimum balance below ₹500.',
  },
];

const SEED_SCANS = [
  {
    vehicleName: 'My Tesla Model 3',
    model: 'Model 3',
    year: 2023,
    fuelType: 'Electric',
    score: 94,
    status: 'Safe to Drive',
    riskLevel: 'LOW RISK',
    powertrainStatus: 'Optimal',
    brakeHealth: 88,
    batteryHealth: 94,
    odometerKm: 18500,
    recommendation: 'All powertrain & battery cell delta-voltage signatures are within optimal thresholds.',
    scanSource: 'telemetry',
  },
  {
    vehicleName: 'Family Honda City',
    model: 'City ZX',
    year: 2021,
    fuelType: 'Petrol',
    score: 79,
    status: 'Attention Needed',
    riskLevel: 'MEDIUM RISK',
    powertrainStatus: 'Nominal',
    brakeHealth: 64,
    batteryHealth: 82,
    odometerKm: 34200,
    recommendation: 'Brake pad wear detected at 64%. Schedule inspection and oil change within 1,000 km.',
    scanSource: 'video',
  },
];

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/vehicle-ai';

const seedDatabase = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Vehicle.deleteMany({});
    await Trip.deleteMany({});
    await Maintenance.deleteMany({});
    await VehicleDocument.deleteMany({});
    await ScanReport.deleteMany({});
    console.log('🗑️ Cleared existing data');

    // Insert User with hashed password
    const hashedPassword = await bcrypt.hash(USER.password, 12);
    const userDoc = new User({ ...USER, password: hashedPassword });
    const savedUser = await userDoc.save();
    console.log('👤 Inserted User (hashed password)');

    // Insert Vehicles
    const vehiclesWithUserId = VEHICLES.map((v) => ({ ...v, userId: savedUser._id }));
    const savedVehicles = await Vehicle.insertMany(vehiclesWithUserId);
    console.log(`🚗 Inserted ${VEHICLES.length} Vehicles`);

    // Insert Trips (Combine recent and upcoming)
    const allTrips = [...RECENT_TRIPS, ...UPCOMING_TRIPS].map((t) => ({ ...t, userId: savedUser._id }));
    await Trip.insertMany(allTrips);
    console.log(`🛣️ Inserted ${allTrips.length} Trips`);

    // Insert Maintenance Items
    const maintenanceItems = MAINTENANCE_ITEMS.map((m) => ({ ...m, userId: savedUser._id }));
    await Maintenance.insertMany(maintenanceItems);
    console.log(`🔧 Inserted ${MAINTENANCE_ITEMS.length} Maintenance Items`);

    // Insert Documents
    const documentsWithUserId = SEED_DOCUMENTS.map((d) => ({ ...d, userId: savedUser._id }));
    await VehicleDocument.insertMany(documentsWithUserId);
    console.log(`📄 Inserted ${SEED_DOCUMENTS.length} Vehicle Documents`);

    // Insert Scan Reports
    const scansWithUserId = SEED_SCANS.map((s, idx) => ({
      ...s,
      vehicleId: savedVehicles[idx]?._id,
      userId: savedUser._id,
    }));
    await ScanReport.insertMany(scansWithUserId);
    console.log(`🩺 Inserted ${SEED_SCANS.length} Scan Reports`);

    console.log('🎉 Database seeding complete!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  }
};

seedDatabase();
