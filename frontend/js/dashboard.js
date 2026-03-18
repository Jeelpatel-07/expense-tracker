// frontend/js/dashboard.js

if (!requireAuth()) {}

// Set current date
document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
});

// Chart color palette
const COLORS = {
    primary: '#6366f1',
    success: '#22c55e',
    danger: '#ef4444',
    warning: '#f59e0b',
    purple: '#a855f7',
    pink: '#ec4899',
    cyan: '#06b6d4',
    orange: '#f97316',
    lime: '#84cc16',
    teal: '#14b8a6',
    rose: '#f43f5e',
    sky: '#0ea5e9',
    amber: '#d97706',
    emerald: '#10b981',
    violet: '#8b5cf6',
};

const CHART_COLORS = [
    '#6366f1', '#22c55e', '#ef4444', '#f59e0b', '#a855f7',
    '#ec4899', '#06b6d4', '#f97316', '#84cc16', '#14b8a6',
    '#f43f5e', '#0ea5e9', '#d97706', '#10b981', '#8b5cf6',
];

// Store chart instances for cleanup
let charts = {};

// Load everything
loadDashboard();

async function loadDashboard() {
    const spinner = document.getElementById('loadingSpinner');
    const content = document.getElementById('dashboardContent');

    try {
        // Load dashboard data
        const dashResult = await apiRequest('/dashboard');

        // Load monthly report
        const reportResult = await apiRequest('/dashboard/monthly-report');

        // Load budgets
        const budgetResult = await apiRequest('/budgets');

        spinner.style.display = 'none';
        content.style.display = 'block';

        if (dashResult && dashResult.success) {
            const data = dashResult.dashboard;

            // Update stat cards
            document.getElementById('monthIncome').textContent = formatCurrency(data.overview.month_income);
            document.getElementById('monthExpenses').textContent = formatCurrency(data.overview.month_expenses);
            document.getElementById('totalBalance').textContent = formatCurrency(data.overview.balance);
            document.getElementById('savingsRate').textContent = `${data.overview.savings_rate}%`;

            // Render all components
            renderRecentTransactions(data.recent_transactions);
            renderBarChart(data.monthly_trend);
            renderPieChart(data.category_spending);
            renderBudgetAlerts(data.budget_alerts);
            generateInsights(data);

            // Render report charts
            if (reportResult && reportResult.success) {
                renderLineChart(reportResult.report.daily_trend);
                renderIncomeChart(reportResult.report.income_by_category);
                renderTopExpenses(reportResult.report.top_expenses);
            }

            // Render budget chart
            if (budgetResult && budgetResult.success) {
                renderBudgetChart(budgetResult.budgets);
            }
        }
    } catch (error) {
        console.error('Dashboard error:', error);
        spinner.style.display = 'none';
        content.style.display = 'block';
    }
}

// ============================================
// BAR CHART - Monthly Income vs Expenses
// ============================================
function renderBarChart(trendData) {
    const ctx = document.getElementById('barChart');
    if (!ctx) return;

    if (charts.barChart) charts.barChart.destroy();

    if (!trendData || trendData.length === 0) {
        trendData = [{ month: 'No Data', income: 0, expense: 0 }];
    }

    charts.barChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: trendData.map(d => d.month),
            datasets: [
                {
                    label: 'Income',
                    data: trendData.map(d => d.income || 0),
                    backgroundColor: 'rgba(34, 197, 94, 0.8)',
                    borderColor: '#22c55e',
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false,
                },
                {
                    label: 'Expenses',
                    data: trendData.map(d => d.expense || 0),
                    backgroundColor: 'rgba(239, 68, 68, 0.8)',
                    borderColor: '#ef4444',
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false,
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: '#94a3b8', font: { size: 12 }, usePointStyle: true, pointStyle: 'circle' }
                },
                tooltip: {
                    backgroundColor: '#1e293b',
                    titleColor: '#f8fafc',
                    bodyColor: '#94a3b8',
                    borderColor: '#475569',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatCurrency(context.raw);
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(71, 85, 105, 0.3)' },
                    ticks: { color: '#94a3b8' }
                },
                y: {
                    grid: { color: 'rgba(71, 85, 105, 0.3)' },
                    ticks: {
                        color: '#94a3b8',
                        callback: function(value) { return '₹' + value.toLocaleString('en-IN'); }
                    }
                }
            }
        }
    });
}

// ============================================
// PIE CHART - Spending by Category
// ============================================
function renderPieChart(categoryData) {
    const ctx = document.getElementById('pieChart');
    if (!ctx) return;

    if (charts.pieChart) charts.pieChart.destroy();

    if (!categoryData || categoryData.length === 0) {
        charts.pieChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['No Data'],
                datasets: [{ data: [1], backgroundColor: ['#334155'] }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#64748b' } }
                }
            }
        });
        return;
    }

    charts.pieChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: categoryData.map(c => c.category_icon + ' ' + c.category_name),
            datasets: [{
                data: categoryData.map(c => c.total),
                backgroundColor: CHART_COLORS.slice(0, categoryData.length),
                borderColor: '#1e293b',
                borderWidth: 3,
                hoverOffset: 10,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '60%',
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: '#94a3b8',
                        font: { size: 11 },
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 12,
                    }
                },
                tooltip: {
                    backgroundColor: '#1e293b',
                    titleColor: '#f8fafc',
                    bodyColor: '#94a3b8',
                    borderColor: '#475569',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = Math.round((context.raw / total) * 100);
                            return formatCurrency(context.raw) + ' (' + percentage + '%)';
                        }
                    }
                }
            }
        }
    });
}

// ============================================
// LINE CHART - Daily Spending Trend
// ============================================
function renderLineChart(dailyData) {
    const ctx = document.getElementById('lineChart');
    if (!ctx) return;

    if (charts.lineChart) charts.lineChart.destroy();

    if (!dailyData || dailyData.length === 0) {
        dailyData = [{ date: new Date().toISOString().split('T')[0], income: 0, expense: 0 }];
    }

    charts.lineChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dailyData.map(d => {
                const date = new Date(d.date);
                return date.getDate() + ' ' + date.toLocaleString('en-IN', { month: 'short' });
            }),
            datasets: [
                {
                    label: 'Income',
                    data: dailyData.map(d => parseFloat(d.income) || 0),
                    borderColor: '#22c55e',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4,
                    pointBackgroundColor: '#22c55e',
                    pointBorderColor: '#1e293b',
                    pointBorderWidth: 2,
                },
                {
                    label: 'Expenses',
                    data: dailyData.map(d => parseFloat(d.expense) || 0),
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4,
                    pointBackgroundColor: '#ef4444',
                    pointBorderColor: '#1e293b',
                    pointBorderWidth: 2,
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#94a3b8', usePointStyle: true, pointStyle: 'circle' }
                },
                tooltip: {
                    backgroundColor: '#1e293b',
                    borderColor: '#475569',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatCurrency(context.raw);
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(71, 85, 105, 0.2)' },
                    ticks: { color: '#64748b', font: { size: 10 }, maxRotation: 45 }
                },
                y: {
                    grid: { color: 'rgba(71, 85, 105, 0.2)' },
                    ticks: {
                        color: '#64748b',
                        callback: function(value) { return '₹' + value.toLocaleString('en-IN'); }
                    }
                }
            }
        }
    });
}

// ============================================
// DOUGHNUT CHART - Income Sources
// ============================================
function renderIncomeChart(incomeData) {
    const ctx = document.getElementById('incomeChart');
    if (!ctx) return;

    if (charts.incomeChart) charts.incomeChart.destroy();

    if (!incomeData || incomeData.length === 0) {
        charts.incomeChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['No Income Data'],
                datasets: [{ data: [1], backgroundColor: ['#334155'] }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#64748b' } } } }
        });
        return;
    }

    charts.incomeChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: incomeData.map(i => (i.icon || '💰') + ' ' + i.name),
            datasets: [{
                data: incomeData.map(i => parseFloat(i.total)),
                backgroundColor: ['#22c55e', '#4ade80', '#86efac', '#bbf7d0', '#dcfce7'],
                borderColor: '#1e293b',
                borderWidth: 3,
                hoverOffset: 10,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '55%',
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#94a3b8', font: { size: 11 }, usePointStyle: true, pointStyle: 'circle', padding: 12 }
                },
                tooltip: {
                    backgroundColor: '#1e293b',
                    borderColor: '#475569',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            return formatCurrency(context.raw);
                        }
                    }
                }
            }
        }
    });
}

// ============================================
// HORIZONTAL BAR CHART - Budget Overview
// ============================================
function renderBudgetChart(budgets) {
    const ctx = document.getElementById('budgetChart');
    if (!ctx) return;

    if (charts.budgetChart) charts.budgetChart.destroy();

    if (!budgets || budgets.length === 0) {
        charts.budgetChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['No Budgets Set'],
                datasets: [{ data: [0], backgroundColor: ['#334155'] }]
            },
            options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } } }
        });
        return;
    }

    charts.budgetChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: budgets.map(b => b.category_icon + ' ' + b.category_name),
            datasets: [
                {
                    label: 'Spent',
                    data: budgets.map(b => b.spent),
                    backgroundColor: budgets.map(b =>
                        b.percentage >= 100 ? 'rgba(239, 68, 68, 0.8)' :
                        b.percentage >= 80 ? 'rgba(245, 158, 11, 0.8)' :
                        'rgba(34, 197, 94, 0.8)'
                    ),
                    borderRadius: 4,
                },
                {
                    label: 'Budget Limit',
                    data: budgets.map(b => b.amount_limit),
                    backgroundColor: 'rgba(71, 85, 105, 0.3)',
                    borderRadius: 4,
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            plugins: {
                legend: { labels: { color: '#94a3b8', usePointStyle: true } },
                tooltip: {
                    backgroundColor: '#1e293b',
                    borderColor: '#475569',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatCurrency(context.raw);
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(71, 85, 105, 0.2)' },
                    ticks: {
                        color: '#64748b',
                        callback: function(value) { return '₹' + value.toLocaleString('en-IN'); }
                    }
                },
                y: {
                    grid: { display: false },
                    ticks: { color: '#94a3b8', font: { size: 11 } }
                }
            }
        }
    });
}

// ============================================
// RECENT TRANSACTIONS
// ============================================
function renderRecentTransactions(transactions) {
    const container = document.getElementById('recentTransactions');

    if (!transactions || transactions.length === 0) {
        container.innerHTML = '<div class="empty-state"><span class="empty-icon">📝</span><p>No transactions yet</p><a href="add-transaction.html" class="btn btn-primary btn-sm">Add First Transaction</a></div>';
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

// ============================================
// TOP EXPENSES
// ============================================
function renderTopExpenses(expenses) {
    const container = document.getElementById('topExpenses');

    if (!expenses || expenses.length === 0) {
        container.innerHTML = '<div class="empty-state"><span class="empty-icon">📊</span><p>No expenses this month</p></div>';
        return;
    }

    container.innerHTML = expenses.map((e, i) => `
        <div class="top-expense-item">
            <div class="top-expense-left">
                <div class="top-expense-rank ${i < 3 ? 'expense-rank-' + (i+1) : ''}">${i + 1}</div>
                <div>
                    <div style="font-weight: 600; font-size: 14px;">${e.description || e.category_name || 'Expense'}</div>
                    <div style="font-size: 12px; color: var(--text-muted);">${e.category_icon || ''} ${e.category_name || ''} • ${formatDate(e.transaction_date)}</div>
                </div>
            </div>
            <div style="font-weight: 700; color: #f87171; font-size: 15px;">${formatCurrency(e.amount)}</div>
        </div>
    `).join('');
}

// ============================================
// BUDGET ALERTS
// ============================================
function renderBudgetAlerts(alerts) {
    const container = document.getElementById('budgetAlerts');

    if (!alerts || alerts.length === 0) {
        container.innerHTML = '<div class="empty-state"><span class="empty-icon">✅</span><h3 style="color: #4ade80;">All Good!</h3><p>All budgets are on track</p></div>';
        return;
    }

    container.innerHTML = alerts.map(a => {
        const isOver = a.percentage >= 100;
        return `
            <div class="insight-item ${isOver ? 'alert' : 'warning'}">
                <span class="insight-icon">${isOver ? '🔴' : '⚠️'}</span>
                <div class="insight-content">
                    <h4>${a.category_icon} ${a.category_name}</h4>
                    <p>${formatCurrency(a.spent)} of ${formatCurrency(a.amount_limit)} (${a.percentage}%)
                    ${isOver ? ' - OVER BUDGET!' : ' - Approaching limit'}</p>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// AI SPENDING INSIGHTS
// ============================================
function generateInsights(data) {
    const container = document.getElementById('insightsList');
    const insights = [];
    const overview = data.overview;

    // Insight 1: Spending vs Income
    if (overview.month_expenses > overview.month_income && overview.month_income > 0) {
        const overspend = overview.month_expenses - overview.month_income;
        insights.push({
            type: 'alert',
            icon: '🚨',
            title: 'Overspending Alert!',
            message: `You've spent ${formatCurrency(overspend)} more than you earned this month. Consider reducing non-essential expenses.`
        });
    }

    // Insight 2: Great savings
    if (overview.savings_rate > 30) {
        insights.push({
            type: 'positive',
            icon: '🎉',
            title: 'Excellent Savings!',
            message: `You're saving ${overview.savings_rate}% of your income. That's above the recommended 20%. Keep it up!`
        });
    } else if (overview.savings_rate > 0 && overview.savings_rate <= 15) {
        insights.push({
            type: 'warning',
            icon: '💡',
            title: 'Savings Tip',
            message: `Your savings rate is ${overview.savings_rate}%. Try to save at least 20% of your income for a healthy financial future.`
        });
    }

    // Insight 3: Top spending category
    if (data.category_spending && data.category_spending.length > 0) {
        const topCat = data.category_spending[0];
        const percentage = overview.month_expenses > 0
            ? Math.round((topCat.total / overview.month_expenses) * 100)
            : 0;
        insights.push({
            type: 'info',
            icon: '📊',
            title: 'Biggest Expense Category',
            message: `"${topCat.category_name}" takes up ${percentage}% of your expenses at ${formatCurrency(topCat.total)} this month.`
        });
    }

    // Insight 4: No income
    if (overview.month_income === 0) {
        insights.push({
            type: 'warning',
            icon: '📝',
            title: 'No Income Recorded',
            message: 'You haven\'t recorded any income this month. Add your salary or other income to track your finances accurately.'
        });
    }

    // Insight 5: Budget alerts count
    if (data.budget_alerts && data.budget_alerts.length > 0) {
        insights.push({
            type: 'alert',
            icon: '⚠️',
            title: `${data.budget_alerts.length} Budget Warning${data.budget_alerts.length > 1 ? 's' : ''}`,
            message: `${data.budget_alerts.length} of your budget categories are near or over the limit. Check your budgets page.`
        });
    }

    // Insight 6: Balanced spending
    if (data.category_spending && data.category_spending.length >= 3 && overview.month_expenses > 0) {
        const topPercentage = (data.category_spending[0].total / overview.month_expenses) * 100;
        if (topPercentage < 40) {
            insights.push({
                type: 'positive',
                icon: '⚖️',
                title: 'Balanced Spending',
                message: 'Your spending is well-distributed across categories. No single category dominates your expenses.'
            });
        }
    }

    if (insights.length === 0) {
        insights.push({
            type: 'info',
            icon: '🚀',
            title: 'Getting Started',
            message: 'Add more transactions to receive personalized spending insights and recommendations!'
        });
    }

    container.innerHTML = insights.map(i => `
        <div class="insight-item ${i.type}">
            <span class="insight-icon">${i.icon}</span>
            <div class="insight-content">
                <h4>${i.title}</h4>
                <p>${i.message}</p>
            </div>
        </div>
    `).join('');
}

// ============================================
// EXPORT CSV
// ============================================
async function exportCSV() {
    try {
        const result = await apiRequest('/transactions?limit=10000');

        if (!result || !result.success || result.transactions.length === 0) {
            alert('No transactions to export!');
            return;
        }

        let csv = 'Date,Type,Category,Description,Amount\n';

        result.transactions.forEach(t => {
            const date = new Date(t.transaction_date).toLocaleDateString('en-IN');
            const category = (t.category_name || 'Uncategorized').replace(/,/g, ' ');
            const description = (t.description || '').replace(/,/g, ' ').replace(/"/g, "'");
            csv += `${date},${t.type},${category},"${description}",${t.amount}\n`;
        });

        // Download the CSV file
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `expense-tracker-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

    } catch (error) {
        console.error('Export error:', error);
        alert('Export failed. Please try again.');
    }
}