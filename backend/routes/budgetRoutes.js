// backend/routes/budgetRoutes.js

const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

// =============================================
// GET /api/budgets
// Get all budgets for current month or specified month/year
// =============================================
router.get('/', async (req, res) => {
    try {
        const now = new Date();
        const month = req.query.month || now.getMonth() + 1;
        const year = req.query.year || now.getFullYear();

        // Get budgets with actual spending
        const result = await pool.query(
            `SELECT 
                b.id,
                b.amount_limit,
                b.month,
                b.year,
                c.id as category_id,
                c.name as category_name,
                c.icon as category_icon,
                COALESCE(SUM(t.amount), 0) as spent
            FROM budgets b
            JOIN categories c ON b.category_id = c.id
            LEFT JOIN transactions t ON t.category_id = b.category_id 
                AND t.user_id = b.user_id 
                AND t.type = 'expense'
                AND EXTRACT(MONTH FROM t.transaction_date) = b.month
                AND EXTRACT(YEAR FROM t.transaction_date) = b.year
            WHERE b.user_id = $1 AND b.month = $2 AND b.year = $3
            GROUP BY b.id, c.id, c.name, c.icon
            ORDER BY c.name`,
            [req.user.id, month, year]
        );

        // Calculate summary
        const budgets = result.rows.map(b => ({
            ...b,
            spent: parseFloat(b.spent),
            amount_limit: parseFloat(b.amount_limit),
            remaining: parseFloat(b.amount_limit) - parseFloat(b.spent),
            percentage: Math.round((parseFloat(b.spent) / parseFloat(b.amount_limit)) * 100),
            is_over_budget: parseFloat(b.spent) > parseFloat(b.amount_limit)
        }));

        res.json({
            success: true,
            month: parseInt(month),
            year: parseInt(year),
            budgets: budgets,
            summary: {
                total_budget: budgets.reduce((sum, b) => sum + b.amount_limit, 0),
                total_spent: budgets.reduce((sum, b) => sum + b.spent, 0),
                categories_over_budget: budgets.filter(b => b.is_over_budget).length
            }
        });

    } catch (error) {
        console.error('Get budgets error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// POST /api/budgets
// Create or update a budget
// =============================================
router.post('/', async (req, res) => {
    try {
        const { category_id, amount_limit, month, year } = req.body;

        if (!category_id || !amount_limit) {
            return res.status(400).json({
                success: false,
                message: 'Please provide category and budget amount.'
            });
        }

        const now = new Date();
        const budgetMonth = month || now.getMonth() + 1;
        const budgetYear = year || now.getFullYear();

        // Check if budget already exists for this category/month/year
        const existing = await pool.query(
            'SELECT id FROM budgets WHERE user_id = $1 AND category_id = $2 AND month = $3 AND year = $4',
            [req.user.id, category_id, budgetMonth, budgetYear]
        );

        let result;
        if (existing.rows.length > 0) {
            // Update existing budget
            result = await pool.query(
                'UPDATE budgets SET amount_limit = $1 WHERE id = $2 RETURNING *',
                [amount_limit, existing.rows[0].id]
            );
        } else {
            // Create new budget
            result = await pool.query(
                'INSERT INTO budgets (user_id, category_id, amount_limit, month, year) VALUES ($1, $2, $3, $4, $5) RETURNING *',
                [req.user.id, category_id, amount_limit, budgetMonth, budgetYear]
            );
        }

        res.status(201).json({
            success: true,
            message: 'Budget saved successfully!',
            budget: result.rows[0]
        });

    } catch (error) {
        console.error('Create budget error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// DELETE /api/budgets/:id
// Delete a budget
// =============================================
router.delete('/:id', async (req, res) => {
    try {
        const result = await pool.query(
            'DELETE FROM budgets WHERE id = $1 AND user_id = $2 RETURNING *',
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Budget not found.'
            });
        }

        res.json({
            success: true,
            message: 'Budget deleted successfully!'
        });

    } catch (error) {
        console.error('Delete budget error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;