// backend/server.js

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');

// Import routes
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARE
// ============================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// LOGGING - Shows every request in terminal
app.use((req, res, next) => {
    console.log(`📨 ${req.method} ${req.url}`);
    next();
});

// ============================================
// FIND THE CORRECT FRONTEND PATH
// ============================================
// __dirname = where this server.js file is (backend folder)
// We need to go UP one level (..) then into frontend folder

const frontendPath = path.join(__dirname, '..', 'frontend');
console.log('Frontend path:', frontendPath);

// Serve static files (CSS, JS, images)
app.use('/css', express.static(path.join(frontendPath, 'css')));
app.use('/js', express.static(path.join(frontendPath, 'js')));
app.use('/pages', express.static(path.join(frontendPath, 'pages')));

// ============================================
// API ROUTES (these must come BEFORE the HTML routes)
// ============================================
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/dashboard', dashboardRoutes);

// ============================================
// HTML PAGE ROUTES
// ============================================

// Home page
app.get('/', (req, res) => {
    const filePath = path.join(frontendPath, 'index.html');
    console.log('Serving:', filePath);
    res.sendFile(filePath, (err) => {
        if (err) {
            console.log('❌ Cannot find index.html at:', filePath);
            res.status(404).send(`
                <h1>index.html not found!</h1>
                <p>Looking for: ${filePath}</p>
                <p>Make sure the file exists at that location.</p>
            `);
        }
    });
});

// Login page
app.get('/pages/login.html', (req, res) => {
    res.sendFile(path.join(frontendPath, 'pages', 'login.html'));
});

// Signup page
app.get('/pages/signup.html', (req, res) => {
    res.sendFile(path.join(frontendPath, 'pages', 'signup.html'));
});

// Dashboard page
app.get('/pages/dashboard.html', (req, res) => {
    res.sendFile(path.join(frontendPath, 'pages', 'dashboard.html'));
});

// Add transaction page
app.get('/pages/add-transaction.html', (req, res) => {
    res.sendFile(path.join(frontendPath, 'pages', 'add-transaction.html'));
});

// Transactions page
app.get('/pages/transactions.html', (req, res) => {
    res.sendFile(path.join(frontendPath, 'pages', 'transactions.html'));
});

// Budgets page
app.get('/pages/budgets.html', (req, res) => {
    res.sendFile(path.join(frontendPath, 'pages', 'budgets.html'));
});

// ============================================
// 404 HANDLER
// ============================================
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route ${req.url} not found.`
    });
});

// ============================================
// ERROR HANDLER
// ============================================
app.use((err, req, res, next) => {
    console.error('');
    console.error('💥 SERVER ERROR:');
    console.error('URL:', req.url);
    console.error('Error:', err.message);
    console.error('');

    res.status(500).json({
        success: false,
        message: 'Server error: ' + err.message
    });
});

// ============================================
// START SERVER
// ============================================
app.listen(PORT, () => {
    console.log('');
    console.log('╔═══════════════════════════════════════╗');
    console.log('║   💰 Expense Tracker Server          ║');
    console.log(`║   Running on: http://localhost:${PORT}  ║`);
    console.log('║   Status: ✅ Active                  ║');
    console.log('╚═══════════════════════════════════════╝');
    console.log('');
    console.log('Frontend folder:', frontendPath);
    console.log('');
});