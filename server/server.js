const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();

// ==================== CORS Configuration ====================
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:5002',
  'http://localhost:80',
  'http://localhost',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5002',
  'http://127.0.0.1:80',
  'http://43.204.188.46:3000',
  'http://43.204.188.46:5002',
  'http://43.204.188.46:80',
  'https://api.adihuman.com',
  'https://adihuman.com',
  'https://catalog.adihuman.com'
];

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.log('Blocked origin:', origin);
      callback(null, true); // Allow all origins for testing (remove in production)
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Allow-Origin',
    'Access-Control-Allow-Headers',
    'Access-Control-Allow-Methods',
    'Access-Control-Allow-Credentials'
  ],
  exposedHeaders: ['Content-Length', 'X-Content-Range', 'X-Total-Count'],
  credentials: true,
  optionsSuccessStatus: 200,
  maxAge: 86400 // 24 hours
};

// Apply CORS middleware
app.use(cors(corsOptions));

// Handle preflight requests explicitly
app.options('*', cors(corsOptions));

// ==================== Middleware ====================
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Add CORS headers to all responses
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
  }
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// ==================== Static Files ====================
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ==================== MongoDB Connection ====================
console.log('=== Starting Server ===');
console.log('Environment variables:');
console.log('MONGODB_URI:', process.env.MONGODB_URI ? '✅ Set' : '❌ NOT SET');
console.log('PORT:', process.env.PORT || '5002');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? '✅ Set' : '❌ NOT SET');

if (!process.env.MONGODB_URI) {
  console.error('❌ ERROR: MONGODB_URI environment variable is not set!');
  process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
})
.then(() => {
  console.log('✅ MongoDB connected successfully');
  console.log('Connected to:', process.env.MONGODB_URI.replace(/\/\/.*@/, '//<credentials>@'));
  require('./services/shopPricing').syncShopPrices()
    .then((r) => console.log(`Shop prices synced from price list: ${r.updated} updated, ${r.matched} matched`))
    .catch((e) => console.error('Shop price sync failed:', e.message));
})
.catch((err) => {
  console.error('❌ MongoDB connection error:', err.message);
  console.error('Please check your MONGODB_URI and network connectivity');
});

// ==================== Routes ====================
// Import routes
const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const categoryRoutes = require('./routes/category');
const adminRoutes = require('./routes/admin');
const vendorRoutes = require('./routes/vendor');
const contactRoutes = require('./routes/contact');
const catalogRequestRoutes = require('./routes/catalogRequest');
const pdfAnalysisRoutes = require('./routes/pdfAnalysis');
const announcementRoutes = require('./routes/announcement');
const productExtractionRoutes = require('./routes/productExtraction');
const publicProductsRoutes = require('./routes/publicProducts');
const priceListRoutes = require('./routes/priceList');
const shopPriceImportRoutes = require('./routes/shopPriceImport');
const billingRoutes = require('./routes/billing');

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/category', categoryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/catalog-request', catalogRequestRoutes);
app.use('/api/pdf-analysis', pdfAnalysisRoutes);
app.use('/api/announcement', announcementRoutes);
app.use('/api/product-extraction', productExtractionRoutes);
app.use('/api/products', publicProductsRoutes);
app.use('/api/price-list', priceListRoutes);
app.use('/api/shop-price-import', shopPriceImportRoutes);
app.use('/api/billing', billingRoutes);

// ==================== Health Check ====================
app.get('/api/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({ 
    status: 'ok', 
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    database: dbStatus,
    uptime: process.uptime()
  });
});

// ==================== Error Handler ====================
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.stack);
  res.status(500).json({ 
    error: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// ==================== Start Server ====================
const PORT = process.env.PORT || 5002;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server is running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
  console.log(`📍 API URL: http://localhost:${PORT}/api/catalog`);
});