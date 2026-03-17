// frontend/js/api.js

/*
 * API HELPER
 * This file handles all communication with the backend.
 * Every API call goes through this file.
 */

const API_BASE = 'http://localhost:3000/api';

// ============================================
// HELPER FUNCTION: Make API requests
// ============================================
async function apiRequest(endpoint, method = 'GET', body = null) {
    const token = localStorage.getItem('token');
    
    const headers = {
        'Content-Type': 'application/json',
    };
    
    // Add token if user is logged in
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    const options = {
        method: method,
        headers: headers,
    };
    
    // Add body for POST/PUT requests
    if (body && (method === 'POST' || method === 'PUT')) {
        options.body = JSON.stringify(body);
    }
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, options);
        const data = await response.json();
        
        // If unauthorized, redirect to login
        if (response.status === 401 || response.status === 403) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/pages/login.html';
            return null;
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        return { success: false, message: 'Network error. Is the server running?' };
    }
}

// ============================================
// AUTH FUNCTIONS
// ============================================
function isLoggedIn() {
    return localStorage.getItem('token') !== null;
}

function getUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/pages/login.html';
}

// Check if user is logged in on protected pages
function requireAuth() {
    if (!isLoggedIn()) {
        window.location.href = '/pages/login.html';
        return false;
    }
    
    // Set user name in navbar
    const user = getUser();
    const userNameEl = document.getElementById('userName');
    if (userNameEl && user) {
        userNameEl.textContent = `👤 ${user.full_name}`;
    }
    
    return true;
}

// ============================================
// FORMAT HELPERS
// ============================================
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount);
}

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

function showMessage(elementId, message, type = 'error') {
    const el = document.getElementById(elementId);
    if (el) {
        el.textContent = message;
        el.className = `message ${type}`;
        // Auto hide after 5 seconds
        setTimeout(() => {
            el.className = 'message';
        }, 5000);
    }
}