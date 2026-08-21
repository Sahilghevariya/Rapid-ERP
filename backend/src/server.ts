import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import { initDb } from './db/index.js';
import authRoutes from './modules/auth/auth.routes.js';
import customerRoutes from './modules/customer/customer.routes.js';
import productRoutes from './modules/product/product.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import stockMovementRoutes from './modules/inventory/stockMovement.routes.js';
import challanRoutes from './modules/challan/challan.routes.js';
import auditRoutes from './modules/audit/audit.routes.js';
import userRoutes from './modules/user/user.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import workOrderRoutes from './modules/work-order/work-order.routes.js';
import transferRoutes from './modules/transfer/transfer.routes.js';
import customerOrderRoutes from './modules/customer-order/customer-order.routes.js';

const app = express();

// Trust reverse proxy (Render, Heroku, Nginx) for secure httpOnly cookies over HTTPS
app.set('trust proxy', 1);

const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://localhost:5000',
  'http://localhost:5001',
  'https://sahil-erp-frontend.vercel.app',
  'https://rapiderp-pi.vercel.app',
];

if (process.env.FRONTEND_URL) {
  allowedOrigins.push(process.env.FRONTEND_URL.trim().replace(/\/$/, ''));
}
if (process.env.ALLOWED_ORIGINS) {
  const envOrigins = process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim().replace(/\/$/, ''));
  allowedOrigins.push(...envOrigins);
}

app.use(cors({
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin) {
      callback(null, true);
      return;
    }
    const isAllowed = allowedOrigins.includes(origin) || origin.endsWith('.vercel.app');
    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
  optionsSuccessStatus: 200,
}));

app.use(express.json());
app.use(cookieParser());

app.get('/', (req: Request, res: Response) => {
  res.json({
    message: '🚀 Mini-ERP Backend Server is running successfully!',
    status: 'online',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/auth', authRoutes);
app.use('/api/login', authRoutes);
app.use('/login', authRoutes);

app.use('/api/customers', customerRoutes);
app.use('/customers', customerRoutes);

app.use('/api/products', productRoutes);
app.use('/products', productRoutes);

app.use('/api/inventory', inventoryRoutes);
app.use('/inventory', inventoryRoutes);

app.use('/api/stock-movements', stockMovementRoutes);
app.use('/stock-movements', stockMovementRoutes);

app.use('/api/challans', challanRoutes);
app.use('/challans', challanRoutes);

app.use('/api/audit-log', auditRoutes);
app.use('/audit-log', auditRoutes);

app.use('/api/users', userRoutes);
app.use('/users', userRoutes);

app.use('/api/dashboard', dashboardRoutes);
app.use('/dashboard', dashboardRoutes);

app.use('/api/work-orders', workOrderRoutes);
app.use('/work-orders', workOrderRoutes);

app.use('/api/transfers', transferRoutes);
app.use('/transfers', transferRoutes);

app.use('/api/customer-orders', customerOrderRoutes);
app.use('/customer-orders', customerOrderRoutes);

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('[Server Error]', err.stack || err.message || err);
  res.status(500).json({
    message: err.message || 'Internal Server Error',
  });
});

export const startServer = async (): Promise<void> => {
  try {
    await initDb();
    app.listen(config.port, () => {
      console.log(`====================================================`);
      console.log(`🚀 Mini-ERP Backend (TypeScript) running on http://localhost:${config.port}`);
      console.log(`🔐 Auth API base URL: http://localhost:${config.port}/api/auth`);
      console.log(`====================================================`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== 'test' && process.argv[1]?.includes('server')) {
  startServer();
}

export default app;
