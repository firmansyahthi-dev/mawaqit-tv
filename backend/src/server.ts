import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import tenantRoutes from './routes/tenantRoutes.js';
import displayRoutes from './routes/displayRoutes.js';
import prayerRoutes from './routes/prayerRoutes.js';
import authRoutes from './routes/authRoutes.js';

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = [
  'https://mawaqit-tv-frontend.vercel.app',
  'http://localhost:5173',
];

app.use(
  cors({
    origin: allowedOrigins,
  })
);

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/display', displayRoutes);
app.use('/api/prayer', prayerRoutes);

// API Health Check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Masjid Display API is running',
    application: 'Masjid Display System',
    timestamp: new Date().toISOString(),
  });
});

// Server configuration
const PORT = Number(process.env.PORT || 3001);

app.listen(PORT, '0.0.0.0', () => {
  console.log('--------------------------------');
  console.log('MASJID DISPLAY SYSTEM API');
  console.log('--------------------------------');
  console.log(`Server running on port ${PORT}`);
  console.log('Health: /api/health');
});
