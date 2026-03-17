// frontend/js/transactions.js

/*
 * TRANSACTIONS LOGIC
 * Handles adding, viewing, editing, deleting transactions
 */

if (!requireAuth()) {
    // Will redirect if not logged in
}

// ============================================
// ADD TRANSACTION PAGE LOGIC
// ============================================
const transactionForm = document.getElementById('transactionForm');
if (transactionForm) {
    // Set today's date as default
    document.getElementById('transaction_date').value = new Date().toISOString().split('T')[0];
    
    // Load categories
    loadCategoriesForForm('expense');
    
    transactionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const type = document.getElementById('type').value;
        const amount = document.getElementById('amount').value;
        const category_id = document.getElementById('category_id').value;
        const description = document.getElementById('description').value;
        const transaction_date = document.getElementById('transaction_date').value;
        
        const result = await apiRequest('/transactions', 'POST', {
            type,
            amount: parseFloat(amount),
            category_id: parseInt(category_id),
            description,
            transaction_date,
        });
        
        if (result && result.success) {
            showMessage('message', result.message, 'success');
            transactionForm.reset();
            document.getElementById('transaction_date').value = new Date().toISOString().split('T')[0];
            // Keep the same type selected
            selectType(type);
        } else {
            showMessage('message', result ? result.message : 'Failed to add transaction', 'error');
        }
    });
}

function selectType(type) {
    document.getElementById('type').value = type;
    
    // Update UI
    document.querySelectorAll('.type-option').forEach(el => {
        el.classList.remove('active');
    });
    document.querySelector(`[data-type="${type}"]`).classList.add('active');
    
    // Load categories for selected type
    loadCategoriesForForm(type);
}

async function loadCategoriesForForm(type) {
    const select = document.getElementById('category_id');
    if (!select) return;
    
    const result = await apiRequest(`/categories?type=${type}`);
    
    if (result && result.success) {
        select.innerHTML = '<option value="">Select a category</option>';
        result.categories.forEach(cat => {
            select.innerHTML += `<option value="${cat.id}">${cat.icon} ${cat.name}</option>`;
        });
    }
}

// ============================================
// TRANSACTIONS LIST PAGE LOGIC
// ============================================
if (window.isTransactionsPage) {
    let currentPage = 1;
    
    // Load initial data
    loadTransactions();
    loadCategoryFilters();
    
    // Add filter event listeners
    document.getElementById('searchInput').addEventListener('input', debounce(loadTransactions, 500));
    document.getElementById('typeFilter').addEventListener('change', loadTransactions);
    document.getElementById('categoryFilter').addEventListener('change', loadTransactions);
    document.getElementById('monthFilter').addEventListener('change', loadTransactions);
    document.getElementById('sortFilter').addEventListener('change', loadTransactions);
    
    async function loadTransactions() {
        const spinner = document.getElementById('loadingSpinner');
        const content = document.getElementById('transactionsContent');
        const emptyState = document.getElementById('emptyState');
        const tbody = document.getElementById('transactionsList');
        
        spinner.style.display = 'flex';
        content.style.display = 'none';
        
        // Build query params
        const params = new URLSearchParams();
        
        const search = document.getElementById('searchInput').value;
        const type = document.getElementById('typeFilter').value;
        const category = document.getElementById('categoryFilter').value;
        const monthVal = document.getElementById('monthFilter').value;
        const sort = document.getElementById('sortFilter').value;
        
        if (search) params.append('search', search);
        if (type) params.append('type', type);
        if (category) params.append('category_id', category);
        if (monthVal) {
            const [year, month] = monthVal.split('-');
            params.append('month', parseInt(month));
            params.append('year', parseInt(year));
        }
        params.append('sort', sort);
        params.append('page', currentPage);
        params.append('limit', 15);
        
        const result = await apiRequest(`/transactions?${params.toString()}`);
        
        spinner.style.display = 'none';
        content.style.display = 'block';
        
        if (result && result.success) {
            if (result.transactions.length === 0) {
                tbody.innerHTML = '';
                emptyState.style.display = 'block';
                document.getElementById('pagination').innerHTML = '';
            } else {
                emptyState.style.display = 'none';
                tbody.innerHTML = result.transactions.map(t => `
                    <tr>
                        <td>${formatDate(t.transaction_date)}</td>
                        <td><span class="type-badge ${t.type}">${t.type}</span></td>
                        <td>${t.category_icon || '💰'} ${t.category_name || 'Uncategorized'}</td>
                        <td>${t.description || '-'}</td>
                        <td style="font-weight: 700; color: ${t.type === 'income' ? 'var(--success)' : 'var(--danger)'}">
                            ${t.type === 'income' ? '+' : '-'}${formatCurrency(t.amount)}
                        </td>
                        <td>
                            <div class="action-btns">
                                <button class="edit-btn" onclick="openEditModal(${JSON.stringify(t).replace(/"/g, '&quot;')})">✏️</button>
                                <button class="delete-btn" onclick="deleteTransaction(${t.id})">🗑️</button>
                            </div>
                        </td>
                    </tr>
                `).join('');
                
                // Render pagination
                renderPagination(result.pagination);
            }
        }
    }
    
    function renderPagination(pagination) {
        const container = document.getElementById('pagination');
        if (pagination.totalPages <= 1) {
            container.innerHTML = '';
            return;
        }
        
        let html = '';
        html += `<button ${pagination.page === 1 ? 'disabled' : ''} onclick="goToPage(${pagination.page - 1})">← Prev</button>`;
        
        for (let i = 1; i <= pagination.totalPages; i++) {
            html += `<button class="${i === pagination.page ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
        }
        
        html += `<button ${pagination.page === pagination.totalPages ? 'disabled' : ''} onclick="goToPage(${pagination.page + 1})">Next →</button>`;
        
        container.innerHTML = html;
    }
    
    window.goToPage = function(page) {
        currentPage = page;
        loadTransactions();
    };
    
    async function loadCategoryFilters() {
        const result = await apiRequest('/categories');
        if (result && result.success) {
            const select = document.getElementById('categoryFilter');
            result.categories.forEach(cat => {
                select.innerHTML += `<option value="${cat.id}">${cat.icon} ${cat.name}</option>`;
            });
        }
    }
    
    window.clearFilters = function() {
        document.getElementById('searchInput').value = '';
        document.getElementById('typeFilter').value = '';
        document.getElementById('categoryFilter').value = '';
        document.getElementById('monthFilter').value = '';
        document.getElementById('sortFilter').value = 'date_desc';
        currentPage = 1;
        loadTransactions();
    };
    
    // Edit Modal
    window.openEditModal = function(transaction) {
        document.getElementById('editModal').classList.add('active');
        document.getElementById('editId').value = transaction.id;
        document.getElementById('editType').value = transaction.type;
        document.getElementById('editAmount').value = transaction.amount;
        document.getElementById('editDescription').value = transaction.description || '';
        document.getElementById('editDate').value = transaction.transaction_date.split('T')[0];
        
        // Load categories for edit
        loadEditCategories(transaction.type, transaction.category_id);
    };
    
    async function loadEditCategories(type, selectedId) {
        const result = await apiRequest(`/categories?type=${type}`);
        const select = document.getElementById('editCategory');
        if (result && result.success) {
            select.innerHTML = result.categories.map(c => 
                `<option value="${c.id}" ${c.id === selectedId ? 'selected' : ''}>${c.icon} ${c.name}</option>`
            ).join('');
        }
    }
    
    window.closeEditModal = function() {
        document.getElementById('editModal').classList.remove('active');
    };
    
    document.getElementById('editType').addEventListener('change', function() {
        loadEditCategories(this.value);
    });
    
    document.getElementById('editForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('editId').value;
        
        const result = await apiRequest(`/transactions/${id}`, 'PUT', {
            type: document.getElementById('editType').value,
            amount: parseFloat(document.getElementById('editAmount').value),
            category_id: parseInt(document.getElementById('editCategory').value),
            description: document.getElementById('editDescription').value,
            transaction_date: document.getElementById('editDate').value,
        });
        
        if (result && result.success) {
            closeEditModal();
            loadTransactions();
        }
    });
    
    window.deleteTransaction = async function(id) {
        if (!confirm('Are you sure you want to delete this transaction?')) return;
        
        const result = await apiRequest(`/transactions/${id}`, 'DELETE');
        
        if (result && result.success) {
            loadTransactions();
        }
    };
}

// Debounce utility
function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}