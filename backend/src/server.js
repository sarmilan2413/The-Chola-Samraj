import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Import routes
import authRoutes from './routes/auth.js';
import menuRoutes from './routes/menu.js';
import orderRoutes from './routes/orders.js';
import reservationRoutes from './routes/reservations.js';
import reviewRoutes from './routes/reviews.js';
import userRoutes from './routes/users.js';
import analyticsRoutes from './routes/analytics.js';
import staffRoutes from './routes/staff.js';
import promotionsRoutes from './routes/promotions.js';
import settingsRoutes from './routes/settings.js';
import rewardsRoutes from './routes/rewards.js';
import feedbackRoutes from './routes/feedback.js';
import notificationsRoutes from './routes/notifications.js';
import notificationSettingsRoutes from './routes/notificationSettings.js';
import orderTrackingRoutes from './routes/orderTracking.js';
import qrOrdersRoutes from './routes/qrOrders.js';
import enhancedRewardsRoutes from './routes/enhancedRewards.js';

// Import middleware
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet());
app.use(compression());

// Rate limiting - More lenient for development
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 1000, // Increased to 1000 requests per windowMs for development
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks and development
    return req.path === '/health' || process.env.NODE_ENV === 'development';
  }
});
app.use(limiter);

// CORS configuration - Allow frontend requests from localhost and network devices
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000', 
  'http://127.0.0.1:5173',
  // Add common local network IP ranges
  /^http:\/\/192\.168\.\d+\.\d+:5173$/,
  /^http:\/\/10\.\d+\.\d+\.\d+:5173$/,
  /^http:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+:5173$/,
  // Allow any local network IP for development
  /^http:\/\/\d+\.\d+\.\d+\.\d+:5173$/
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // Check if origin is in allowed origins
    const isAllowed = allowedOrigins.some(allowedOrigin => {
      if (typeof allowedOrigin === 'string') {
        return origin === allowedOrigin;
      } else if (allowedOrigin instanceof RegExp) {
        return allowedOrigin.test(origin);
      }
      return false;
    });
    
    if (isAllowed) {
      callback(null, true);
    } else {
      console.log(`CORS blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  preflightContinue: false,
  optionsSuccessStatus: 204
}));

// Handle preflight requests explicitly
app.options('*', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.sendStatus(204);
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
app.use(morgan('combined'));

// Static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res, path) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'CHOLA Backend API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Test endpoint for default images
app.get('/test-image/:filename', (req, res) => {
  const filename = req.params.filename;
  const imagePath = path.join(__dirname, 'uploads', 'feedback', 'default', filename);
  
  if (fs.existsSync(imagePath)) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'image/png');
    res.sendFile(imagePath);
  } else {
    res.status(404).json({ error: 'Image not found' });
  }
});

// Debug order creation endpoint
app.post('/api/orders/debug', async (req, res) => {
  try {
    const { executeQuery, executeTransaction } = await import('./config/mysql.js');
    const { randomUUID } = await import('crypto');
    
    const { items, type, payment_method, delivery_address } = req.body;
    const customer_id = 'guest-user-001';
    const customer_name = 'Test Customer';
    
    // Generate order ID
    const orderId = randomUUID();
    
    // Get menu item details
    const menuResult = await executeQuery(
      'SELECT id, name, price FROM menu_items WHERE id = ? AND is_available = 1',
      [items[0].menu_item_id]
    );
    
    if (!menuResult.success || menuResult.data.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Menu item ${items[0].menu_item_id} not found or not available`
      });
    }
    
    const menuItem = menuResult.data[0];
    const total = menuItem.price * items[0].quantity;
    
    // Test transaction
    const transactionResult = await executeTransaction(async (connection) => {
      // Create order
      await connection.execute(
        `INSERT INTO orders (id, customer_id, customer_name, total, type, payment_method, status) 
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
        [orderId, customer_id, customer_name, total, type, payment_method]
      );
      
      // Create order item
      const itemId = randomUUID();
      await connection.execute(
        `INSERT INTO order_items (id, order_id, menu_item_id, menu_item_name, price, quantity) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [itemId, orderId, menuItem.id, menuItem.name, menuItem.price, items[0].quantity]
      );
      
      return { orderId, total };
    });
    
    if (!transactionResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to create order',
        error: transactionResult.error
      });
    }
    
    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: transactionResult.data
    });
    
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});

// Working order creation endpoint
app.post('/api/orders/working', async (req, res) => {
  try {
    const { executeQuery } = await import('./config/mysql.js');
    const { randomUUID } = await import('crypto');
    
    const { items, type, payment_method, delivery_address } = req.body;
    const customer_id = 'guest-user-001';
    const customer_name = 'Test Customer';
    
    // Generate order ID
    const orderId = randomUUID();
    
    // Get menu item details
    const menuResult = await executeQuery(
      'SELECT id, name, price FROM menu_items WHERE id = ? AND is_available = 1',
      [items[0].menu_item_id]
    );
    
    if (!menuResult.success || menuResult.data.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Menu item ${items[0].menu_item_id} not found or not available`
      });
    }
    
    const menuItem = menuResult.data[0];
    const total = menuItem.price * items[0].quantity;
    
    // Create order directly
    const orderResult = await executeQuery(
      `INSERT INTO orders (id, customer_id, customer_name, total, type, status, payment_method, delivery_address, created_at) 
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, NOW())`,
      [orderId, customer_id, customer_name, total, type, payment_method, delivery_address || null]
    );
    
    if (!orderResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to create order',
        error: orderResult.error
      });
    }
    
    // Create order item
    const itemId = randomUUID();
    const itemResult = await executeQuery(
      `INSERT INTO order_items (id, order_id, menu_item_id, menu_item_name, price, quantity) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [itemId, orderId, menuItem.id, menuItem.name, menuItem.price, items[0].quantity]
    );
    
    if (!itemResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to create order item',
        error: itemResult.error
      });
    }
    
    // Create order tracking entry
    const trackingId = randomUUID();
    await executeQuery(
      `INSERT INTO order_tracking (id, order_id, status, status_message) 
       VALUES (?, ?, 'pending', 'Order received and is being processed')`,
      [trackingId, orderId]
    );
    
    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: {
        order: {
          id: orderId,
          customer_id,
          customer_name,
          total,
          type,
          status: 'pending',
          payment_method,
          delivery_address,
          items: [{
            id: itemId,
            order_id: orderId,
            menu_item_id: menuItem.id,
            menu_item_name: menuItem.name,
            price: menuItem.price,
            quantity: items[0].quantity
          }]
        }
      }
    });
    
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
});


// API routes
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/promotions', promotionsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/rewards', rewardsRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/notification-settings', notificationSettingsRoutes);
app.use('/api/order-tracking', orderTrackingRoutes);
app.use('/api/qr-orders', qrOrdersRoutes);
app.use('/api/enhanced-rewards', enhancedRewardsRoutes);

// 404 handler
app.use(notFound);

// Error handling middleware
app.use(errorHandler);

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 CHOLA Backend Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🌐 CORS Origin: ${process.env.CORS_ORIGIN || 'http://localhost:5173'}`);
  console.log(`🌍 Network Access: Available on all network interfaces (0.0.0.0:${PORT})`);
  console.log(`📅 Started at: ${new Date().toISOString()}`);
});

export default app;