// backend/routes/transactionRoutes.js

const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// =============================================
// GET /api/transactions
// Get all transactions with filtering, searching, pagination
// Query params: ?type=income&category_id=1&search=salary&month=1&year=2024&page=1&limit=10&sort=date_desc
// =============================================
router.get('/', async (req, res) => {
    try {
        const {
            type,
            category_id,
            search,
            month,
            year,
            start_date,
            end_date,
            page = 1,
            limit = 20,
            sort = 'date_desc'
        } = req.query;

        let query = `
            SELECT t.*, c.name as category_name, c.icon as category_icon 
            FROM transactions t 
            LEFT JOIN categories c ON t.category_id = c.id 
            WHERE t.user_id = $1
        `;
        let countQuery = `
            SELECT COUNT(*) FROM transactions t WHERE t.user_id = $1
        `;
        let params = [req.user.id];
        let paramCount = 1;

        // Filter by type
        if (type && (type === 'income' || type === 'expense')) {
            paramCount++;
            query += ` AND t.type = $${paramCount}`;
            countQuery += ` AND t.type = $${paramCount}`;
            params.push(type);
        }

        // Filter by category
        if (category_id) {
            paramCount++;
            query += ` AND t.category_id = $${paramCount}`;
            countQuery += ` AND t.category_id = $${paramCount}`;
            params.push(category_id);
        }

        // Search by description
        if (search) {
            paramCount++;
            query += ` AND t.description ILIKE $${paramCount}`;
            countQuery += ` AND t.description ILIKE $${paramCount}`;
            params.push(`%${search}%`); // ILIKE = case-insensitive search
        }

        // Filter by month and year
        if (month && year) {
            paramCount++;
            query += ` AND EXTRACT(MONTH FROM t.transaction_date) = $${paramCount}`;
            countQuery += ` AND EXTRACT(MONTH FROM t.transaction_date) = $${paramCount}`;
            params.push(month);
            paramCount++;
            query += ` AND EXTRACT(YEAR FROM t.transaction_date) = $${paramCount}`;
            countQuery += ` AND EXTRACT(YEAR FROM t.transaction_date) = $${paramCount}`;
            params.push(year);
        }

        // Filter by date range
        if (start_date && end_date) {
            paramCount++;
            query += ` AND t.transaction_date >= $${paramCount}`;
            countQuery += ` AND t.transaction_date >= $${paramCount}`;
            params.push(start_date);
            paramCount++;
            query += ` AND t.transaction_date <= $${paramCount}`;
            countQuery += ` AND t.transaction_date <= $${paramCount}`;
            params.push(end_date);
        }

        // Get total count for pagination
        const totalResult = await pool.query(countQuery, params);
        const totalRecords = parseInt(totalResult.rows[0].count);

        // Sorting
        switch (sort) {
            case 'date_asc':
                query += ' ORDER BY t.transaction_date ASC';
                break;
            case 'amount_desc':
                query += ' ORDER BY t.amount DESC';
                break;
            case 'amount_asc':
                query += ' ORDER BY t.amount ASC';
                break;
            default:
                query += ' ORDER BY t.transaction_date DESC, t.created_at DESC';
        }

        // Pagination
        const offset = (parseInt(page) - 1) * parseInt(limit);
        paramCount++;
        query += ` LIMIT $${paramCount}`;
        params.push(parseInt(limit));
        paramCount++;
        query += ` OFFSET $${paramCount}`;
        params.push(offset);

        const result = await pool.query(query, params);

        res.json({
            success: true,
            transactions: result.rows,
            pagination: {
                total: totalRecords,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(totalRecords / parseInt(limit))
            }
        });

    } catch (error) {
        console.error('Get transactions error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// POST /api/transactions
// Add a new transaction (income or expense)
// =============================================
router.post('/', async (req, res) => {
    try {
        const { type, category_id, amount, description, transaction_date } = req.body;

        // --- VALIDATION ---
        if (!type || !amount) {
            return res.status(400).json({
                success: false,
                message: 'Please provide type and amount.'
            });
        }

        if (type !== 'income' && type !== 'expense') {
            return res.status(400).json({
                success: false,
                message: 'Type must be "income" or "expense".'
            });
        }

        if (parseFloat(amount) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Amount must be greater than 0.'
            });
        }

        // Verify category belongs to user (if provided)
        if (category_id) {
            const categoryCheck = await pool.query(
                'SELECT id FROM categories WHERE id = $1 AND user_id = $2',
                [category_id, req.user.id]
            );
            if (categoryCheck.rows.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid category.'
                });
            }
        }

        // --- INSERT TRANSACTION ---
        const result = await pool.query(
            `INSERT INTO transactions (user_id, category_id, type, amount, description, transaction_date) 
             VALUES ($1, $2, $3, $4, $5, $6) 
             RETURNING *`,
            [
                req.user.id,
                category_id || null,
                type,
                parseFloat(amount),
                description || '',
                transaction_date || new Date().toISOString().split('T')[0]
            ]
        );

        // Get category info for response
        let transaction = result.rows[0];
        if (category_id) {
            const catResult = await pool.query(
                'SELECT name, icon FROM categories WHERE id = $1',
                [category_id]
            );
            if (catResult.rows.length > 0) {
                transaction.category_name = catResult.rows[0].name;
                transaction.category_icon = catResult.rows[0].icon;
            }
        }

        res.status(201).json({
            success: true,
            message: `${type === 'income' ? 'Income' : 'Expense'} added successfully!`,
            transaction: transaction
        });

    } catch (error) {
        console.error('Add transaction error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// PUT /api/transactions/:id
// Update a transaction
// =============================================
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { type, category_id, amount, description, transaction_date } = req.body;

        // Check transaction exists and belongs to user
        const existing = await pool.query(
            'SELECT * FROM transactions WHERE id = $1 AND user_id = $2',
            [id, req.user.id]
        );

        if (existing.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Transaction not found.'
            });
        }

        const result = await pool.query(
            `UPDATE transactions 
             SET type = $1, category_id = $2, amount = $3, description = $4, transaction_date = $5 
             WHERE id = $6 AND user_id = $7 
             RETURNING *`,
            [
                type || existing.rows[0].type,
                category_id || existing.rows[0].category_id,
                amount || existing.rows[0].amount,
                description !== undefined ? description : existing.rows[0].description,
                transaction_date || existing.rows[0].transaction_date,
                id,
                req.user.id
            ]
        );

        res.json({
            success: true,
            message: 'Transaction updated successfully!',
            transaction: result.rows[0]
        });

    } catch (error) {
        console.error('Update transaction error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// DELETE /api/transactions/:id
// Delete a transaction
// =============================================
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            'DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING *',
            [id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Transaction not found.'
            });
        }

        res.json({
            success: true,
            message: 'Transaction deleted successfully!'
        });

    } catch (error) {
        console.error('Delete transaction error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;