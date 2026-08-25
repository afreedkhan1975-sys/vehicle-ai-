import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Import Models
import User from './models/User';
import Vehicle from './models/Vehicle';
import Trip from './models/Trip';
import Maintenance from './models/Maintenance';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/vehicle-ai';
const JWT_SECRET = process.env.JWT_SECRET || 'aerotwin_fallback_secret';

app.use(cors());
app.use(express.json());

// ==========================================
// JWT Middleware
// ==========================================
function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided. Please log in.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    (req as any).userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token. Please log in again.' });
  }
}

// ==========================================
// 1. Auth Routes
// ==========================================

// REGISTER
app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'All fields are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = new User({
      name,
      email: email.toLowerCase(),
      phone,
      password: hashedPassword,
      memberSince: new Date().getFullYear().toString(),
    });
    await user.save();

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '30d' });

    res.status(201).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        plan: user.plan,
        memberSince: user.memberSince,
        totalTrips: user.totalTrips,
        totalKm: user.totalKm,
        co2Saved: user.co2Saved,
        avatar: user.avatar,
        location: user.location,
      },
    });
  } catch (err: any) {
    res.status(500).json({ message: 'Server error. Please try again.', error: err.message });
  }
});

// LOGIN
app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Incorrect password. Please try again.' });
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '30d' });

    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        plan: user.plan,
        memberSince: user.memberSince,
        totalTrips: user.totalTrips,
        totalKm: user.totalKm,
        co2Saved: user.co2Saved,
        avatar: user.avatar,
        location: user.location,
      },
    });
  } catch (err: any) {
    res.status(500).json({ message: 'Server error. Please try again.', error: err.message });
  }
});

// GET CURRENT USER (protected)
app.get('/api/auth/me', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = await User.findById((req as any).userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 2. Vehicle Routes
// ==========================================
app.get('/api/vehicles', async (req: Request, res: Response) => {
  try {
    const vehicles = await Vehicle.find();
    res.json(vehicles);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/vehicles', async (req: Request, res: Response) => {
  try {
    const newVehicle = new Vehicle(req.body);
    const savedVehicle = await newVehicle.save();
    res.status(201).json(savedVehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/vehicles/:id', async (req: Request, res: Response) => {
  try {
    const updatedVehicle = await Vehicle.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updatedVehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/vehicles/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await Vehicle.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Vehicle not found' });
    }
    res.json({ message: 'Vehicle deleted successfully', id: req.params.id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 3. Trip Routes
// ==========================================
app.get('/api/trips', async (req: Request, res: Response) => {
  try {
    const trips = await Trip.find().sort({ createdAt: -1 });
    res.json(trips);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/trips', async (req: Request, res: Response) => {
  try {
    const newTrip = new Trip(req.body);
    const savedTrip = await newTrip.save();
    res.status(201).json(savedTrip);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// 4. Maintenance Routes
// ==========================================
app.get('/api/maintenance', async (req: Request, res: Response) => {
  try {
    const maintenanceItems = await Maintenance.find().sort({ createdAt: -1 });
    res.json(maintenanceItems);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/maintenance', async (req: Request, res: Response) => {
  try {
    const newItem = new Maintenance(req.body);
    const savedItem = await newItem.save();
    res.status(201).json(savedItem);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// 5. Trip Analyze Route (Real Data)
// ==========================================

// Haversine formula — returns distance in km
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Geocode a city name to lat/lon using Nominatim
async function geocodeCity(city: string): Promise<{ lat: number; lon: number } | null> {
  try {
    const https = await import('https');
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(city)}&limit=1`;
    return new Promise((resolve) => {
      const req = https.get(url, { headers: { 'User-Agent': 'AeroTwinAI/1.0', 'Accept-Language': 'en' } }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.length > 0) resolve({ lat: parseFloat(json[0].lat), lon: parseFloat(json[0].lon) });
            else resolve(null);
          } catch { resolve(null); }
        });
      });
      req.on('error', () => resolve(null));
      req.setTimeout(8000, () => { req.destroy(); resolve(null); });
    });
  } catch { return null; }
}

app.post('/api/trip-analyze', async (req: Request, res: Response) => {
  try {
    const { from, to, vehicleId } = req.body;

    if (!from || !to) {
      return res.status(400).json({ message: 'From and To locations are required.' });
    }

    // 1. Geocode both cities in parallel
    const [fromCoords, toCoords] = await Promise.all([geocodeCity(from), geocodeCity(to)]);

    // 2. Compute real distance
    let distanceKm = 0;
    if (fromCoords && toCoords) {
      // Road distance ≈ Haversine × 1.35 factor (accounts for road detours)
      distanceKm = Math.round(haversineKm(fromCoords.lat, fromCoords.lon, toCoords.lat, toCoords.lon) * 1.35);
    }

    // 3. Load vehicle from DB (use provided vehicleId or first vehicle)
    let vehicle: any = null;
    if (vehicleId) {
      vehicle = await Vehicle.findById(vehicleId);
    }
    if (!vehicle) {
      vehicle = await Vehicle.findOne();
    }

    // 4. Compute estimates
    const avgSpeedKmh = 65; // avg Indian highway speed
    const durationMins = distanceKm > 0 ? Math.round((distanceKm / avgSpeedKmh) * 60) : 0;
    const durationStr = durationMins > 0
      ? `${Math.floor(durationMins / 60)}h ${durationMins % 60}m`
      : 'Unknown';

    // Fuel cost estimate
    const fuelEfficiency = vehicle?.fuelType === 'Electric' ? 6 : 15; // km/litre or km/kWh
    const fuelPrice = vehicle?.fuelType === 'Electric' ? 8 : 103; // ₹ per unit
    const fuelRequired = distanceKm > 0 ? Math.round(distanceKm / fuelEfficiency) : 0;
    const fuelCost = Math.round(fuelRequired * fuelPrice);
    const tollEstimate = Math.round(distanceKm * 1.8); // approx ₹1.8/km toll

    // 5. Compute vehicle health / readiness score
    let readinessScore = 70; // default
    if (vehicle) {
      const healthAvg = Math.round(
        ((vehicle.engineHealth || 0) + (vehicle.batteryHealth || 0) +
         (vehicle.brakeHealth || 0) + (vehicle.tyreHealth || 0)) / 4
      );
      // Penalise for low fuel range vs distance
      const rangePenalty = vehicle.rangeKm && distanceKm > vehicle.rangeKm ? 10 : 0;
      readinessScore = Math.max(0, Math.min(100, healthAvg - rangePenalty));
    }

    // 6. Risk Level
    const riskLevel = readinessScore >= 85 ? 'Low' : readinessScore >= 65 ? 'Medium' : 'High';

    // 7. Road type breakdown (rough heuristic based on distance)
    const highway = distanceKm > 150 ? 70 : distanceKm > 50 ? 55 : 30;
    const city = distanceKm > 150 ? 15 : 25;
    const mountain = 100 - highway - city;

    // 8. Call Gemini for AI suggestions (if key exists)
    let aiSuggestions: Array<{ icon: string; text: string }> = [];
    let recommendations: string[] = [];
    const apiKey = process.env.GEMINI_API_KEY;

    const vehicleInfo = vehicle
      ? `Vehicle: ${vehicle.name} (${vehicle.brand} ${vehicle.model} ${vehicle.year}), Fuel: ${vehicle.fuelType}, Health: ${vehicle.overallHealth}%, Engine: ${vehicle.engineHealth}%, Battery: ${vehicle.batteryHealth}%, Brakes: ${vehicle.brakeHealth}%, Tyres: ${vehicle.tyreHealth}%, Mileage: ${vehicle.mileage} km`
      : 'No vehicle info available';

    if (apiKey && apiKey !== 'YOUR_GEMINI_API_KEY_HERE') {
      try {
        const { GoogleGenerativeAI } = await import('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const prompt = `You are AeroTwin AI, a vehicle trip advisor. Give a JSON response for a trip from ${from} to ${to} (${distanceKm} km, ~${durationStr}).
${vehicleInfo}
Return ONLY valid JSON with this exact shape:
{
  "aiSuggestions": [
    {"icon": "⛽", "text": "..."},
    {"icon": "☕", "text": "..."},
    {"icon": "🌡️", "text": "..."},
    {"icon": "🚧", "text": "..."}
  ],
  "recommendations": ["...", "...", "...", "..."]
}
Make suggestions specific to this route and vehicle. No extra text outside the JSON.`;

        const result = await model.generateContent(prompt);
        const text = result.response.text().replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(text);
        aiSuggestions = parsed.aiSuggestions || [];
        recommendations = parsed.recommendations || [];
      } catch (err) {
        console.warn('Gemini trip-analyze error:', err);
      }
    }

    // Fallback suggestions if Gemini not set
    if (aiSuggestions.length === 0) {
      aiSuggestions = [
        { icon: '⛽', text: `Estimated fuel cost ₹${fuelCost.toLocaleString()} for ${distanceKm} km trip` },
        { icon: '☕', text: distanceKm > 200 ? `Plan a break around km ${Math.round(distanceKm * 0.4)} for fatigue prevention` : 'Short trip — no planned breaks needed' },
        { icon: '🔧', text: vehicle ? `Vehicle health is ${vehicle.overallHealth}% — ${vehicle.overallHealth >= 80 ? 'good to go' : 'consider a checkup before travel'}` : 'Add a vehicle to get personalised insights' },
        { icon: '🛣️', text: `Estimated toll charges: ₹${tollEstimate}` },
      ];
      recommendations = [
        `Check tyre pressure before departure (recommended: 32–35 PSI)`,
        vehicle?.fuelType === 'Electric'
          ? `Ensure charging stations are available along the ${from}–${to} route`
          : `Fill up fuel before leaving — estimated ${fuelRequired} litres needed`,
        `Carry emergency kit: first aid, jumper cables, and water`,
        `Expected travel time is ~${durationStr} — factor in traffic near city zones`,
      ];
    }

    res.json({
      from,
      to,
      distanceKm,
      durationStr,
      fuelCost: `₹${fuelCost.toLocaleString()}`,
      fuelRequired: vehicle?.fuelType === 'Electric' ? `${fuelRequired} kWh` : `${fuelRequired} L`,
      tollEstimate: `₹${tollEstimate}`,
      readinessScore,
      riskLevel,
      traffic: 'Moderate',
      weather: 'Clear',
      weatherIcon: '☀️',
      roadTypes: { highway, city, mountain },
      vehicleHealth: vehicle?.overallHealth || 0,
      engineStatus: vehicle?.engineHealth >= 85 ? 'Excellent' : vehicle?.engineHealth >= 70 ? 'Good' : 'Fair',
      batteryStatus: vehicle?.batteryHealth || 0,
      brakeStatus: vehicle?.brakeHealth || 0,
      aiSuggestions,
      recommendations,
    });

  } catch (err: any) {
    console.error('Trip analyze error:', err);
    res.status(500).json({ message: 'Trip analysis failed.', error: err.message });
  }
});

// ==========================================
// 6. Live AI Chat Route (Google Gemini)
// ==========================================
app.post('/api/chat', async (req: Request, res: Response) => {
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Message content is required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    return res.json({
      reply: '⚠️ **Gemini API Key is not set.**\n\nTo get live AI responses, please create a Gemini API key at **Google AI Studio** and paste it into the `backend/.env` file:\n`GEMINI_API_KEY=your_key_here`\n\n*(Currently falling back to local simulation mode)*',
    });
  }

  try {
    const vehicles = await Vehicle.find();
    const maintenance = await Maintenance.find();
    const user = await User.findOne().select('-password');

    const vehicleTelemetry = vehicles
      .map((v: any) => `- **${v.name}** (${v.brand} ${v.model} ${v.year}): Health=${v.overallHealth}%, Battery=${v.batteryHealth}%, Engine=${v.engineHealth}%, Mileage=${v.mileage} km, Status=${v.status}`)
      .join('\n');

    const maintenanceList = maintenance
      .map((m: any) => `- ${m.vehicle}: ${m.type} is ${m.status} (Est: ₹${m.estimatedCost})`)
      .join('\n');

    const systemInstruction = `
You are AeroTwin AI, a futuristic digital twin vehicle companion.
You provide precise, premium, high-tech insights about the user's vehicles, trip planning, mileage optimization, and maintenance.

Here is the live telemetry context from the user's database:
Owner: ${user ? user.name : 'User'}
Location: ${user ? user.location : 'Unknown'}

VEHICLES FLEET:
${vehicleTelemetry || 'No vehicles registered.'}

PENDING MAINTENANCE ACTIONS:
${maintenanceList || 'No pending maintenance.'}

Instructions:
- Keep your answers concise, helpful, and professional.
- Format your response nicely using Markdown (bullet points, bold text).
- If the user asks about their vehicle health, refer to the live stats above.
- Sound like an advanced co-pilot companion.
`;

    const genAI = new GoogleGenerativeAI(apiKey);
    let modelName = 'gemini-1.5-flash';
    let responseText = '';

    try {
      const model = genAI.getGenerativeModel({ model: modelName, systemInstruction });
      const result = await model.generateContent(message);
      responseText = result.response.text();
    } catch (modelErr: any) {
      console.warn(`Failed with ${modelName}, trying fallback...`, modelErr.message);
      const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
      const result = await model.generateContent(`${systemInstruction}\n\nUser Question: ${message}`);
      responseText = result.response.text();
    }

    res.json({ reply: responseText });
  } catch (err: any) {
    console.error('Gemini API Error:', err);
    res.json({
      reply: `❌ **Gemini API Error**\n\nThe AI system encountered an issue:\n\n*Error: ${err.message}*`,
    });
  }
});

// Health check
app.get('/api/db-status', async (req: Request, res: Response) => {
  const state = mongoose.connection.readyState;
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({ status: states[state] ?? 'unknown' });
});

// ==========================================
// Start Server & Connect to DB
// ==========================================
mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB successfully!');
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err);
  });
