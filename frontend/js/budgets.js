// frontend/js/budgets.js

/*
 * BUDGETS LOGIC
 * Handles budget management
 */

if (!requireAuth()) {
    // Will redirect if not logged in
}

// Load budgets
loadBudgets();
loadBudgetCategories();

async function loadBudgets() {
    const spinner = document.getElementById('loadingSpinner');
    const grid = document.getElementById('budgetsGrid');
    const emptyState = document.getElementById('emptyBudgets');
    
    spinner.style.display = 'flex';
    grid.style.display = 'none';
    emptyState.style.display = 'none';
    
    const result = await apiRequest('/budgets');
    
    spinner.style.display = 'none';
    
    if (result && result.success) {
        // Update summary
        document.getElementById('totalBudget').textContent = formatCurrency(result.summary.total_budget);
        document.getElementById('totalSpent').textContent = formatCurrency(result.summary.total_spent);
        document.getElementById('totalRemaining').textContent = formatCurrency(result.summary.total_budget - result.summary.total_spent);
        
        if (result.budgets.length === 0) {
            emptyState.style.display = 'block';
        } else {
            grid.style.display = 'grid';
            grid.innerHTML = result.budgets.map(b => {
                const percentage = Math.min(b.percentage, 100);
                let colorClass = 'var(--success)';
                if (b.percentage >= 100) colorClass = 'var(--danger)';
                else if (b.percentage >= 80) colorClass = 'var(--warning)';
                
                return `
                    <div class="budget-card">
                        <div class="budget-card-header">
                            <div class="budget-category">
                                <span>${b.category_icon}</span>
                                <span>${b.category_name}</span>
                            </div>
                            <button class="delete-btn" onclick="deleteBudget(${b.id})" style="padding: 4px 8px; font-size: 14px;">🗑️</button>
                        </div>
                        <div class="budget-amounts">
                            <span class="budget-spent">Spent: ${formatCurrency(b.spent)}</span>
                            <span class="budget-limit">Limit: ${formatCurrency(b.amount_limit)}</span>
                        </div>
                        <div class="budget-progress">
                            <div class="budget-progress-fill" style="width: ${percentage}%; background: ${colorClass};"></div>
                        </div>
                        <div class="budget-percentage ${b.is_over_budget ? 'over' : ''}">
                            ${b.percentage}% used ${b.is_over_budget ? '- OVER BUDGET! 🔴' : ''}
                            ${!b.is_over_budget ? `- ${formatCurrency(b.remaining)} remaining` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        }
    }
}

async function loadBudgetCategories() {
    const result = await apiRequest('/categories?type=expense');
    if (result && result.success) {
        const select = document.getElementById('budgetCategory');
        result.categories.forEach(cat => {
            select.innerHTML += `<option value="${cat.id}">${cat.icon} ${cat.name}</option>`;
        });
    }
}

function openBudgetModal() {
    document.getElementById('budgetModal').classList.add('active');
}

function closeBudgetModal() {
    document.getElementById('budgetModal').classList.remove('active');
}

document.getElementById('budgetForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const category_id = document.getElementById('budgetCategory').value;
    const amount_limit = document.getElementById('budgetAmount').value;
    
    const result = await apiRequest('/budgets', 'POST', {
        category_id: parseInt(category_id),
        amount_limit: parseFloat(amount_limit),
    });
    
    if (result && result.success) {
        closeBudgetModal();
        document.getElementById('budgetForm').reset();
        loadBudgets();
    }
});

async function deleteBudget(id) {
    if (!confirm('Delete this budget?')) return;
    
    const result = await apiRequest(`/budgets/${id}`, 'DELETE');
    if (result && result.success) {
        loadBudgets();
    }
}