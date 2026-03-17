// frontend/js/dashboard.js

/*
 * DASHBOARD LOGIC
 * Loads and displays all dashboard data
 */

// Check authentication
if (!requireAuth()) {
    // requireAuth will redirect if not logged in
}

// Set current date
document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
});

// Load dashboard data
loadDashboard();

async function loadDashboard() {
    const spinner = document.getElementById('loadingSpinner');
    const content = document.getElementById('dashboardContent');
    
    const result = await apiRequest('/dashboard');
    
    spinner.style.display = 'none';
    content.style.display = 'block';
    
    if (result && result.success) {
        const data = result.dashboard;
        
        // Update stat cards
        document.getElementById('monthIncome').textContent = formatCurrency(data.overview.month_income);
        document.getElementById('monthExpenses').textContent = formatCurrency(data.overview.month_expenses);
        document.getElementById('totalBalance').textContent = formatCurrency(data.overview.balance);
        document.getElementById('savingsRate').textContent = `${data.overview.savings_rate}%`;
        
        // Render recent transactions
        renderRecentTransactions(data.recent_transactions);
        
        // Render category spending
        renderCategorySpending(data.category_spending);
        
        // Render monthly trend chart
        renderMonthlyChart(data.monthly_trend);
        
        // Render budget alerts
        renderBudgetAlerts(data.budget_alerts);
    }
}

function renderRecentTransactions(transactions) {
    const container = document.getElementById('recentTransactions');
    
    if (!transactions || transactions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📝</span>
                <h3>No transactions yet</h3>
                <p>Add your first transaction to get started</p>
                <a href="add-transaction.html" class="btn btn-primary">Add Transaction</a>
            </div>
        `;
        return;
    }
    
    container.innerHTML = transactions.map(t => `
        <div class="transaction-item">
            <div class="transaction-left">
                <div class="transaction-icon">${t.category_icon || '💰'}</div>
                <div class="transaction-info">
                    <div class="transaction-name">${t.description || t.category_name || 'Transaction'}</div>
                    <div class="transaction-category">${t.category_name || 'Uncategorized'}</div>
                </div>
            </div>
            <div class="transaction-right">
                <div class="transaction-amount ${t.type}">
                    ${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
                </div>
                <div class="transaction-date">${formatDate(t.transaction_date)}</div>
            </div>
        </div>
    `).join('');
}

function renderCategorySpending(categories) {
    const container = document.getElementById('categorySpending');
    
    if (!categories || categories.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📊</span>
                <p>No spending data this month</p>
            </div>
        `;
        return;
    }
    
    const maxAmount = Math.max(...categories.map(c => c.total));
    
    container.innerHTML = categories.map(c => {
        const percentage = Math.round((c.total / maxAmount) * 100);
        return `
            <div class="category-item">
                <div class="category-header">
                    <span class="category-name">${c.category_icon} ${c.category_name}</span>
                    <span class="category-amount">${formatCurrency(c.total)}</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${percentage}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderMonthlyChart(trendData) {
    const container = document.getElementById('monthlyChart');
    
    if (!trendData || trendData.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>Not enough data for chart</p></div>';
        return;
    }
    
    const maxValue = Math.max(
        ...trendData.map(d => Math.max(d.income || 0, d.expense || 0)),
        1 // Prevent division by zero
    );
    
    container.innerHTML = trendData.map(d => {
        const incomeHeight = ((d.income || 0) / maxValue) * 150;
        const expenseHeight = ((d.expense || 0) / maxValue) * 150;
        return `
            <div class="bar-group">
                <div style="display: flex; gap: 4px; align-items: flex-end; height: 160px;">
                    <div class="bar income-bar" style="height: ${Math.max(incomeHeight, 4)}px;" title="Income: ${formatCurrency(d.income || 0)}"></div>
                    <div class="bar expense-bar" style="height: ${Math.max(expenseHeight, 4)}px;" title="Expenses: ${formatCurrency(d.expense || 0)}"></div>
                </div>
                <div class="bar-label">${d.month}</div>
            </div>
        `;
    }).join('');
}

function renderBudgetAlerts(alerts) {
    const container = document.getElementById('budgetAlerts');
    
    if (!alerts || alerts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">✅</span>
                <p>All budgets on track!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = alerts.map(a => {
        const isOver = a.percentage >= 100;
        return `
            <div class="alert-item ${isOver ? '' : 'warning'}">
                ${a.category_icon} <strong>${a.category_name}</strong>: 
                ${formatCurrency(a.spent)} / ${formatCurrency(a.amount_limit)} 
                (${a.percentage}%) 
                ${isOver ? '🔴 OVER BUDGET!' : '⚠️ Near limit'}
            </div>
        `;
    }).join('');
}