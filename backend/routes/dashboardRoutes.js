// backend/routes/dashboardRoutes.js

const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');

router.use(authenticateToken);

// =============================================
// GET /api/dashboard
// Get complete dashboard data
// =============================================
router.get('/', async (req, res) => {
    try {
        const userId = req.user.id;
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();

        // 1. TOTAL INCOME (all time)
        const totalIncomeResult = await pool.query(
            `SELECT COALESCE(SUM(amount), 0) as total 
             FROM transactions 
             WHERE user_id = $1 AND type = 'income'`,
            [userId]
        );

        // 2. TOTAL EXPENSES (all time)
        const totalExpenseResult = await pool.query(
            `SELECT COALESCE(SUM(amount), 0) as total 
             FROM transactions 
             WHERE user_id = $1 AND type = 'expense'`,
            [userId]
        );

        // 3. CURRENT MONTH INCOME
        const monthIncomeResult = await pool.query(
            `SELECT COALESCE(SUM(amount), 0) as total 
             FROM transactions 
             WHERE user_id = $1 AND type = 'income' 
             AND EXTRACT(MONTH FROM transaction_date) = $2 
             AND EXTRACT(YEAR FROM transaction_date) = $3`,
            [userId, currentMonth, currentYear]
        );

        // 4. CURRENT MONTH EXPENSES
        const monthExpenseResult = await pool.query(
            `SELECT COALESCE(SUM(amount), 0) as total 
             FROM transactions 
             WHERE user_id = $1 AND type = 'expense' 
             AND EXTRACT(MONTH FROM transaction_date) = $2 
             AND EXTRACT(YEAR FROM transaction_date) = $3`,
            [userId, currentMonth, currentYear]
        );

        // 5. EXPENSE BY CATEGORY (current month)
        const categorySpendingResult = await pool.query(
            `SELECT 
                c.name as category_name, 
                c.icon as category_icon,
                COALESCE(SUM(t.amount), 0) as total,
                COUNT(t.id) as transaction_count
             FROM categories c
             LEFT JOIN transactions t ON t.category_id = c.id 
                AND t.type = 'expense'
                AND EXTRACT(MONTH FROM t.transaction_date) = $2
                AND EXTRACT(YEAR FROM t.transaction_date) = $3
             WHERE c.user_id = $1 AND c.type = 'expense'
             GROUP BY c.id, c.name, c.icon
             HAVING COALESCE(SUM(t.amount), 0) > 0
             ORDER BY total DESC`,
            [userId, currentMonth, currentYear]
        );

        // 6. RECENT TRANSACTIONS (last 5)
        const recentTransactionsResult = await pool.query(
            `SELECT t.*, c.name as category_name, c.icon as category_icon
             FROM transactions t
             LEFT JOIN categories c ON t.category_id = c.id
             WHERE t.user_id = $1
             ORDER BY t.transaction_date DESC, t.created_at DESC
             LIMIT 5`,
            [userId]
        );

        // 7. MONTHLY TREND (last 6 months)
        const monthlyTrendResult = await pool.query(
            `SELECT 
                EXTRACT(MONTH FROM transaction_date) as month,
                EXTRACT(YEAR FROM transaction_date) as year,
                type,
                COALESCE(SUM(amount), 0) as total
             FROM transactions
             WHERE user_id = $1 
                AND transaction_date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months'
             GROUP BY EXTRACT(MONTH FROM transaction_date), EXTRACT(YEAR FROM transaction_date), type
             ORDER BY year, month`,
            [userId]
        );

        // 8. BUDGET ALERTS (categories over 80% budget)
        const budgetAlertsResult = await pool.query(
            `SELECT 
                c.name as category_name,
                c.icon as category_icon,
                b.amount_limit,
                COALESCE(SUM(t.amount), 0) as spent
             FROM budgets b
             JOIN categories c ON b.category_id = c.id
             LEFT JOIN transactions t ON t.category_id = b.category_id 
                AND t.user_id = b.user_id 
                AND t.type = 'expense'
                AND EXTRACT(MONTH FROM t.transaction_date) = b.month
                AND EXTRACT(YEAR FROM t.transaction_date) = b.year
             WHERE b.user_id = $1 AND b.month = $2 AND b.year = $3
             GROUP BY c.name, c.icon, b.amount_limit
             HAVING COALESCE(SUM(t.amount), 0) >= b.amount_limit * 0.8`,
            [userId, currentMonth, currentYear]
        );

        // Process monthly trend data
        const monthNames = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                           'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const trendData = {};
        monthlyTrendResult.rows.forEach(row => {
            const key = `${row.year}-${row.month}`;
            if (!trendData[key]) {
                trendData[key] = {
                    month: monthNames[parseInt(row.month)],
                    year: parseInt(row.year),
                    income: 0,
                    expense: 0
                };
            }
            trendData[key][row.type] = parseFloat(row.total);
        });

        const totalIncome = parseFloat(totalIncomeResult.rows[0].total);
        const totalExpense = parseFloat(totalExpenseResult.rows[0].total);
        const monthIncome = parseFloat(monthIncomeResult.rows[0].total);
        const monthExpense = parseFloat(monthExpenseResult.rows[0].total);

        res.json({
            success: true,
            dashboard: {
                overview: {
                    total_income: totalIncome,
                    total_expenses: totalExpense,
                    balance: totalIncome - totalExpense,
                    month_income: monthIncome,
                    month_expenses: monthExpense,
                    month_balance: monthIncome - monthExpense,
                    savings_rate: monthIncome > 0 
                        ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100) 
                        : 0
                },
                category_spending: categorySpendingResult.rows.map(r => ({
                    ...r,
                    total: parseFloat(r.total)
                })),
                recent_transactions: recentTransactionsResult.rows,
                monthly_trend: Object.values(trendData),
                budget_alerts: budgetAlertsResult.rows.map(r => ({
                    ...r,
                    amount_limit: parseFloat(r.amount_limit),
                    spent: parseFloat(r.spent),
                    percentage: Math.round((parseFloat(r.spent) / parseFloat(r.amount_limit)) * 100)
                }))
            }
        });

    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// =============================================
// GET /api/dashboard/monthly-report
// Get detailed monthly report
// =============================================
router.get('/monthly-report', async (req, res) => {
    try {
        const userId = req.user.id;
        const now = new Date();
        const month = req.query.month || now.getMonth() + 1;
        const year = req.query.year || now.getFullYear();

        // Income by category
        const incomeByCategory = await pool.query(
            `SELECT c.name, c.icon, SUM(t.amount) as total, COUNT(*) as count
             FROM transactions t
             JOIN categories c ON t.category_id = c.id
             WHERE t.user_id = $1 AND t.type = 'income'
             AND EXTRACT(MONTH FROM t.transaction_date) = $2
             AND EXTRACT(YEAR FROM t.transaction_date) = $3
             GROUP BY c.name, c.icon
             ORDER BY total DESC`,
            [userId, month, year]
        );

        // Expense by category
        const expenseByCategory = await pool.query(
            `SELECT c.name, c.icon, SUM(t.amount) as total, COUNT(*) as count
             FROM transactions t
             JOIN categories c ON t.category_id = c.id
             WHERE t.user_id = $1 AND t.type = 'expense'
             AND EXTRACT(MONTH FROM t.transaction_date) = $2
             AND EXTRACT(YEAR FROM t.transaction_date) = $3
             GROUP BY c.name, c.icon
             ORDER BY total DESC`,
            [userId, month, year]
        );

        // Daily spending trend
        const dailyTrend = await pool.query(
            `SELECT 
                transaction_date as date,
                SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
                SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense
             FROM transactions
             WHERE user_id = $1
             AND EXTRACT(MONTH FROM transaction_date) = $2
             AND EXTRACT(YEAR FROM transaction_date) = $3
             GROUP BY transaction_date
             ORDER BY transaction_date`,
            [userId, month, year]
        );

        // Top 5 largest expenses
        const topExpenses = await pool.query(
            `SELECT t.*, c.name as category_name, c.icon as category_icon
             FROM transactions t
             LEFT JOIN categories c ON t.category_id = c.id
             WHERE t.user_id = $1 AND t.type = 'expense'
             AND EXTRACT(MONTH FROM t.transaction_date) = $2
             AND EXTRACT(YEAR FROM t.transaction_date) = $3
             ORDER BY t.amount DESC
             LIMIT 5`,
            [userId, month, year]
        );

        res.json({
            success: true,
            report: {
                month: parseInt(month),
                year: parseInt(year),
                income_by_category: incomeByCategory.rows,
                expense_by_category: expenseByCategory.rows,
                daily_trend: dailyTrend.rows,
                top_expenses: topExpenses.rows
            }
        });

    } catch (error) {
        console.error('Monthly report error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;