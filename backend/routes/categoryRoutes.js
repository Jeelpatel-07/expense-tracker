// backend/routes/categoryRoutes.js

const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');

// All routes here require authentication
router.use(authenticateToken);

// =============================================
// GET /api/categories
// Get all categories for the logged-in user
// Optional query param: ?type=income or ?type=expense
// =============================================
router.get('/', async (req, res) => {
    try {
        const { type } = req.query;
        let query = 'SELECT * FROM categories WHERE user_id = $1';
        let params = [req.user.id];

        if (type && (type === 'income' || type === 'expense')) {
            query += ' AND type = $2';
            params.push(type);
        }

        query += ' ORDER BY name ASC';

        const result = await pool.query(query, params);

        res.json({
            success: true,
            categories: result.rows
        });

    } catch (error) {
        console.error('Get categories error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// POST /api/categories
// Create a new category
// =============================================
router.post('/', async (req, res) => {
    try {
        const { name, type, icon } = req.body;

        if (!name || !type) {
            return res.status(400).json({
                success: false,
                message: 'Please provide category name and type.'
            });
        }

        if (type !== 'income' && type !== 'expense') {
            return res.status(400).json({
                success: false,
                message: 'Type must be either "income" or "expense".'
            });
        }

        // Check if category already exists for this user
        const existing = await pool.query(
            'SELECT id FROM categories WHERE user_id = $1 AND name = $2 AND type = $3',
            [req.user.id, name, type]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'This category already exists.'
            });
        }

        const result = await pool.query(
            'INSERT INTO categories (user_id, name, type, icon) VALUES ($1, $2, $3, $4) RETURNING *',
            [req.user.id, name, type, icon || '💰']
        );

        res.status(201).json({
            success: true,
            message: 'Category created successfully!',
            category: result.rows[0]
        });

    } catch (error) {
        console.error('Create category error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// DELETE /api/categories/:id
// Delete a category
// =============================================
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            'DELETE FROM categories WHERE id = $1 AND user_id = $2 RETURNING *',
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Category not found.'
            });
        }

        res.json({
            success: true,
            message: 'Category deleted successfully!'
        });

    } catch (error) {
        console.error('Delete category error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;