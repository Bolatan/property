import express, { type Request, type Response } from 'express';
import { Properties, Inquiries, type PropertyDoc } from './models';

/** Express API. Run as a standalone Node service with `npm run start:api`. */

const app = express();
app.use(express.json({ limit: '16kb' }));

// The API is intended for a separately deployed frontend. Set FRONTEND_ORIGIN
// in production to restrict browser access to the trusted frontend origin.
app.use((req, res, next) => {
  const allowedOrigin = process.env.FRONTEND_ORIGIN || '*';
  res.header('Access-Control-Allow-Origin', allowedOrigin);
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

const seedProperties: PropertyDoc[] = [
  {
    title: 'The Grand Plains Estate',
    location: 'Ajah, Lagos',
    state: 'Lagos',
    type: 'land',
    status: 'for-sale',
    price: 15000000,
    bedrooms: 0,
    bathrooms: 0,
    areaSqm: 600,
    image: 'https://images.pexels.com/photos/27062931/pexels-photo-27062931.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Serviced plots in a gated estate with documented title, paved access roads and 24/7 security — minutes from the Lekki corridor.',
    featured: true,
  },
  {
    title: 'Palmview Smart Homes',
    location: 'Ogun State',
    state: 'Ogun',
    type: 'house',
    status: 'for-sale',
    price: 30000000,
    bedrooms: 4,
    bathrooms: 4,
    areaSqm: 320,
    image: 'https://images.pexels.com/photos/8082328/pexels-photo-8082328.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Detached 4-bedroom smart homes with private compound, borehole water and solar backup in a fast-growing satellite estate.',
    featured: true,
  },
  {
    title: 'Lekki Skyline Residences',
    location: 'Lekki Phase 1, Lagos',
    state: 'Lagos',
    type: 'apartment',
    status: 'for-sale',
    price: 120000000,
    bedrooms: 3,
    bathrooms: 3,
    areaSqm: 210,
    image: 'https://images.pexels.com/photos/14998334/pexels-photo-14998334.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Luxury 3-bedroom apartments with concierge, gym and rooftop lounge, overlooking the Lekki waterfront.',
    featured: true,
  },
  {
    title: 'Ibeju-Lekki Growth Plots',
    location: 'Ibeju-Lekki, Lagos',
    state: 'Lagos',
    type: 'land',
    status: 'for-sale',
    price: 8500000,
    bedrooms: 0,
    bathrooms: 0,
    areaSqm: 648,
    image: 'https://images.pexels.com/photos/30557705/pexels-photo-30557705.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Affordable plots in the heart of the new industrial corridor, near the Dangote refinery and deep sea port.',
    featured: false,
  },
  {
    title: 'The Courtyard Villas',
    location: 'Magodo, Lagos',
    state: 'Lagos',
    type: 'house',
    status: 'for-sale',
    price: 185000000,
    bedrooms: 5,
    bathrooms: 6,
    areaSqm: 480,
    image: 'https://images.pexels.com/photos/7031406/pexels-photo-7031406.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Fully detached villas with BQ, smart-home fittings and premium finishes in a secure, tree-lined enclave.',
    featured: false,
  },
  {
    title: 'Ilorin Central Commercial Hub',
    location: 'Ilorin, Kwara',
    state: 'Kwara',
    type: 'commercial',
    status: 'rent',
    price: 4500000,
    priceLabel: 'per year',
    bedrooms: 0,
    bathrooms: 2,
    areaSqm: 750,
    image: 'https://images.pexels.com/photos/11631278/pexels-photo-11631278.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Open-plan commercial space on a high-traffic artery, suitable for showroom, office or retail conversion.',
    featured: false,
  },
  {
    title: 'Twin Courts Duplexes',
    location: 'Mowe, Ogun',
    state: 'Ogun',
    type: 'house',
    status: 'for-sale',
    price: 42000000,
    bedrooms: 4,
    bathrooms: 4,
    areaSqm: 280,
    image: 'https://images.pexels.com/photos/30580640/pexels-photo-30580640.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Semi-detached duplexes in a fenced estate with tarred roads, drainage and a robust buyers title pack.',
    featured: false,
  },
  {
    title: 'Coastal Breeze Apartments',
    location: 'Victoria Island, Lagos',
    state: 'Lagos',
    type: 'apartment',
    status: 'rent',
    price: 12000000,
    priceLabel: 'per year',
    bedrooms: 2,
    bathrooms: 2,
    areaSqm: 140,
    image: 'https://images.pexels.com/photos/9170385/pexels-photo-9170385.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    description: 'Serviced 2-bedroom apartments with standby power, treated water and proximity to the business district.',
    featured: false,
  },
];

let seedPromise: Promise<void> | undefined;
async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const properties = await Properties();
      if ((await properties.countDocuments()) === 0) {
        await properties.insertMany(seedProperties);
      }
    })();
  }
  await seedPromise;
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'oik-api' });
});

app.get('/api/properties', async (_req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const properties = await Properties();
    const docs = await properties.find().sort({ featured: -1 }).toArray();
    res.json({ properties: docs.map((doc) => ({ ...doc, _id: doc._id.toHexString() })) });
  } catch (err) {
    console.error('GET /api/properties failed', err);
    res.status(500).json({ error: 'Unable to load properties right now.' });
  }
});

app.post('/api/inquiries', async (req: Request, res: Response) => {
  try {
    const { name, email, phone, message, propertyId } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof phone !== 'string' ||
      !phone.trim() ||
      typeof message !== 'string' ||
      !message.trim()
    ) {
      res.status(400).json({ error: 'Please fill in all fields with a valid email address.' });
      return;
    }

    const inquiries = await Inquiries();
    await inquiries.insertOne({
      name: name.trim().slice(0, 200),
      email: email.trim().slice(0, 320),
      phone: phone.trim().slice(0, 50),
      message: message.trim().slice(0, 4000),
      propertyId: typeof propertyId === 'string' ? propertyId : null,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('POST /api/inquiries failed', err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

export default app;
