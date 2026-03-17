// backend/routes/authRoutes.js

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
require('dotenv').config();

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
    { name: 'Shopping', type: 'expense', icon: '🛍️' },
    { name: 'Healthcare', type: 'expense', icon: '🏥' },
    { name: 'Education', type: 'expense', icon: '📚' },
    { name: 'Travel', type: 'expense', icon: '✈️' },
    { name: 'Groceries', type: 'expense', icon: '🛒' },
    { name: 'Other Expense', type: 'expense', icon: '💸' },
];

// =============================================
// POST /api/auth/signup
// =============================================
router.post('/signup', async (req, res) => {
    console.log('');
    console.log('=== SIGNUP REQUEST RECEIVED ===');
    console.log('Body:', JSON.stringify(req.body));

    try {
        const { full_name, email, password } = req.body;

        // Validation
        if (!full_name || !email || !password) {
            console.log('❌ Missing fields');
            return res.status(400).json({
                success: false,
                message: 'Please provide full name, email, and password.'
            });
        }

        if (password.length < 6) {
            console.log('❌ Password too short');
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long.'
            });
        }

        // Check if email exists
        console.log('Checking if email exists...');
        const existingUser = await pool.query(
            'SELECT id FROM users WHERE email = $1',
            [email]
        );

        if (existingUser.rows.length > 0) {
            console.log('❌ Email already exists');
            return res.status(400).json({
                success: false,
                message: 'An account with this email already exists.'
            });
        }

        // Hash password
        console.log('Hashing password...');
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        console.log('✅ Password hashed');

        // Insert user
        console.log('Inserting user into database...');
        const newUser = await pool.query(
            'INSERT INTO users (full_name, email, password) VALUES ($1, $2, $3) RETURNING id, full_name, email, created_at',
            [full_name, email, hashedPassword]
        );
        console.log('✅ User inserted, ID:', newUser.rows[0].id);

        const userId = newUser.rows[0].id;

        // Create default categories
        console.log('Creating default categories...');
        for (const category of defaultCategories) {
            await pool.query(
                'INSERT INTO categories (user_id, name, type, icon) VALUES ($1, $2, $3, $4)',
                [userId, category.name, category.type, category.icon]
            );
        }
        console.log('✅ Categories created');

        // Create JWT token
        console.log('Creating JWT token...');
        const token = jwt.sign(
            { id: userId, email: email, full_name: full_name },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );
        console.log('✅ Token created');

        console.log('=== SIGNUP SUCCESSFUL ===');
        console.log('');

        res.status(201).json({
            success: true,
            message: 'Account created successfully!',
            token: token,
            user: {
                id: newUser.rows[0].id,
                full_name: newUser.rows[0].full_name,
                email: newUser.rows[0].email,
                created_at: newUser.rows[0].created_at
            }
        });

    } catch (error) {
        console.log('');
        console.log('💥 SIGNUP ERROR:');
        console.log('Error Message:', error.message);
        console.log('Error Detail:', error.detail || 'none');
        console.log('Error Code:', error.code || 'none');
        console.log('Full Error:', error);
        console.log('');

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
    console.log('');
    console.log('=== LOGIN REQUEST RECEIVED ===');
    console.log('Email:', req.body.email);

    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password.'
            });
        }

        console.log('Looking up user...');
        const userResult = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (userResult.rows.length === 0) {
            console.log('❌ User not found');
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        const user = userResult.rows[0];
        console.log('✅ User found, ID:', user.id);

        console.log('Comparing passwords...');
        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            console.log('❌ Wrong password');
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.'
            });
        }

        console.log('✅ Password correct');

        const token = jwt.sign(
            { id: user.id, email: user.email, full_name: user.full_name },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        console.log('=== LOGIN SUCCESSFUL ===');
        console.log('');

        res.status(200).json({
            success: true,
            message: 'Login successful!',
            token: token,
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email
            }
        });

    } catch (error) {
        console.log('');
        console.log('💥 LOGIN ERROR:');
        console.log('Error Message:', error.message);
        console.log('Error Detail:', error.detail || 'none');
        console.log('Full Error:', error);
        console.log('');

        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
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

        if (userResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found.'
            });
        }

        res.json({
            success: true,
            user: userResult.rows[0]
        });

    } catch (error) {
        console.error('Profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error.'
        });
    }
});

module.exports = router;