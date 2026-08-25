import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User';
import Vehicle from './models/Vehicle';
import Trip from './models/Trip';
import Maintenance from './models/Maintenance';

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
    distance: '150 km',
    duration: '2h 45m',
    score: 94,
    cost: '₹1,250',
    status: 'Completed',
    date: '2025-05-10',
  },
];

const UPCOMING_TRIPS = [
  {
    from: 'Chennai',
    to: 'Bangalore',
    distance: '347 km',
    duration: '6h 15m',
    score: 88,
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
    estimatedCost: '₹3,500',
    type: 'Routine',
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
    console.log('🗑️ Cleared existing data');

    // Insert User
    const userDoc = new User(USER);
    const savedUser = await userDoc.save();
    console.log('👤 Inserted User');

    // Insert Vehicles
    const vehiclesWithUserId = VEHICLES.map((v) => ({ ...v, userId: savedUser._id }));
    await Vehicle.insertMany(vehiclesWithUserId);
    console.log(`🚗 Inserted ${VEHICLES.length} Vehicles`);

    // Insert Trips (Combine recent and upcoming)
    const allTrips = [...RECENT_TRIPS, ...UPCOMING_TRIPS].map((t) => ({ ...t, userId: savedUser._id }));
    await Trip.insertMany(allTrips);
    console.log(`🛣️ Inserted ${allTrips.length} Trips`);

    // Insert Maintenance Items
    const maintenanceItems = MAINTENANCE_ITEMS.map((m) => ({ ...m, userId: savedUser._id }));
    await Maintenance.insertMany(maintenanceItems);
    console.log(`🔧 Inserted ${MAINTENANCE_ITEMS.length} Maintenance Items`);

    console.log('🎉 Database seeding complete!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  }
};

seedDatabase();
