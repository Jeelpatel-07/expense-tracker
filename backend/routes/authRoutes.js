// backend/routes/authRoutes.js

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Database connection
const { Pool } = require('pg');
let pool;

if (process.env.DATABASE_URL) {
    pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });
} else {
    pool = new Pool({
        user: process.env.DB_USER,
        host: process.env.DB_HOST,
        database: process.env.DB_NAME,
        password: String(process.env.DB_PASSWORD),
        port: parseInt(process.env.DB_PORT),
    });
}

// Google Auth
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const defaultCategories = [
    { name: 'Salary', type: 'income', icon: '💼' },
    { name: 'Freelance', type: 'income', icon: '💻' },
    { name: 'Investments', type: 'income', icon: '📈' },
    { name: 'Other Income', type: 'income', icon: '💵' },
    { name: 'Food & Dining', type: 'expense', icon: '🍔' },
    { name: 'Transportation', type: 'expense', icon: '🚗' },
    { name: 'Housing & Rent', type: 'expense', icon: '🏠' },
    { name: 'Utilities', type: 'expense', icon: '💡' },
    { name: 'Entertainment', type: 'expense', icon: '🎬' },
    { name: 'Shopping', type: 'expense', icon: '🛍' },
    { name: 'Healthcare', type: 'expense', icon: '🏥' },
    { name: 'Education', type: 'expense', icon: '📚' },
    { name: 'Travel', type: 'expense', icon: '✈' },
    { name: 'Groceries', type: 'expense', icon: '🛒' },
    { name: 'Other Expense', type: 'expense', icon: '💸' },
];

// Helper: Create default categories for new user
async function createDefaultCategories(userId) {
    for (const cat of defaultCategories) {
        await pool.query(
            'INSERT INTO categories (user_id, name, type, icon) VALUES ($1, $2, $3, $4)',
            [userId, cat.name, cat.type, cat.icon]
        );
    }
}

// Helper: Create JWT token
function createToken(user) {
    return jwt.sign(
        { id: user.id, email: user.email, full_name: user.full_name },
        process.env.JWT_SECRET || 'fallback_secret_key',
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
}

// =============================================
// POST /api/auth/signup
// =============================================
router.post('/signup', async (req, res) => {
    console.log('=== SIGNUP REQUEST ===');

    try {
        const { full_name, email, password } = req.body;

        if (!full_name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide full name, email, and password.'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters.'
            });
        }

        const existingUser = await pool.query(
            'SELECT id FROM users WHERE email = $1', [email]
        );

        if (existingUser.rows.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Email already exists.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await pool.query(
            'INSERT INTO users (full_name, email, password) VALUES ($1, $2, $3) RETURNING id, full_name, email, created_at',
            [full_name, email, hashedPassword]
        );

        const userId = newUser.rows[0].id;
        await createDefaultCategories(userId);

        const token = createToken(newUser.rows[0]);

        console.log('=== SIGNUP SUCCESS ===');

        res.status(201).json({
            success: true,
            message: 'Account created successfully!',
            token,
            user: newUser.rows[0]
        });

    } catch (error) {
        console.log('SIGNUP ERROR:', error.message);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// =============================================
// POST /api/auth/login
// =============================================
router.post('/login', async (req, res) => {
    console.log('=== LOGIN REQUEST ===');

    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password.'
            });
        }

        const userResult = await pool.query(
            'SELECT * FROM users WHERE email = $1', [email]
        );

        if (userResult.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const user = userResult.rows[0];
        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const token = createToken(user);

        console.log('=== LOGIN SUCCESS ===');

        res.status(200).json({
            success: true,
            message: 'Login successful!',
            token,
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email
            }
        });

    } catch (error) {
        console.log('LOGIN ERROR:', error.message);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// =============================================
// POST /api/auth/google
// Google Sign-In
// =============================================
router.post('/google', async (req, res) => {
    console.log('=== GOOGLE SIGNIN REQUEST ===');

    try {
        const { credential } = req.body;

        if (!credential) {
            return res.status(400).json({
                success: false,
                message: 'Google credential is required.'
            });
        }

        // Verify the Google token
        console.log('Verifying Google token...');
        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });

        const payload = ticket.getPayload();
        console.log('Google user:', payload.name, payload.email);

        const googleEmail = payload.email;
        const googleName = payload.name;
        const googlePicture = payload.picture;

        // Check if user already exists in our database
        const existingUser = await pool.query(
            'SELECT * FROM users WHERE email = $1', [googleEmail]
        );

        let user;

        if (existingUser.rows.length > 0) {
            // USER EXISTS → Log them in
            user = existingUser.rows[0];
            console.log('Existing user logged in via Google:', user.email);
        } else {
            // USER DOES NOT EXIST → Create new account
            // Generate a random password (user won't need it, they'll use Google)
            const randomPassword = await bcrypt.hash(
                Math.random().toString(36) + Date.now().toString(), 10
            );

            const newUser = await pool.query(
                'INSERT INTO users (full_name, email, password) VALUES ($1, $2, $3) RETURNING id, full_name, email, created_at',
                [googleName, googleEmail, randomPassword]
            );

            user = newUser.rows[0];

            // Create default categories for new user
            await createDefaultCategories(user.id);

            console.log('New user created via Google:', user.email);
        }

        // Create JWT token
        const token = createToken(user);

        console.log('=== GOOGLE SIGNIN SUCCESS ===');

        res.status(200).json({
            success: true,
            message: 'Google sign-in successful!',
            token,
            user: {
                id: user.id,
                full_name: user.full_name || googleName,
                email: user.email,
                picture: googlePicture
            }
        });

    } catch (error) {
        console.log('GOOGLE SIGNIN ERROR:', error.message);
        res.status(500).json({
            success: false,
            message: 'Google sign-in failed: ' + error.message
        });
    }
});

// =============================================
// GET /api/auth/google-client-id
// Send Client ID to frontend
// =============================================
router.get('/google-client-id', (req, res) => {
    res.json({
        success: true,
        clientId: process.env.GOOGLE_CLIENT_ID
    });
});

// =============================================
// GET /api/auth/profile
// =============================================
router.get('/profile', require('../middleware/auth'), async (req, res) => {
    try {
        const userResult = await pool.query(
            'SELECT id, full_name, email, created_at FROM users WHERE id = $1',
            [req.user.id]
        );

        res.json({
            success: true,
            user: userResult.rows[0]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error.'
        });
    }
});

module.exports = router;