import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { prisma } from './lib/prisma';
import { asyncWrapper } from './utils/asyncWrapper';
import { errorHandler } from './middleware/errorHandler';
import { requireAuth } from './middleware/authMiddleware';
import authRoutes from './routes/authRoutes';
import ownerRoutes from './routes/ownerRoutes';
import availabilityRoutes from './routes/availabilityRoutes';
import appointmentRoutes from './routes/appointmentRoutes';
import seedRoutes from './routes/seedRoutes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

const corsOrigin = process.env.CORS_ORIGIN;
app.use(cors(corsOrigin ? { origin: corsOrigin } : {}));
app.use(express.json());

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', message: 'Booking API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/appointments', appointmentRoutes);
app.get('/api/services', asyncWrapper(async (_req: Request, res: Response) => {
  const services = await prisma.service.findMany();
  res.json(services);
}));

app.get('/api/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.user });
});
app.use('/api/seed', seedRoutes);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});