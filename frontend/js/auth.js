// frontend/js/auth.js

/*
 * AUTHENTICATION LOGIC
 * Handles login and signup form submissions
 */

// Redirect if already logged in
if (isLoggedIn()) {
    window.location.href = '/pages/dashboard.html';
}

// ============================================
// LOGIN
// ============================================
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault(); // Prevent page reload
        
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const btn = document.getElementById('loginBtn');
        
        // Disable button during request
        btn.textContent = 'Logging in...';
        btn.disabled = true;
        
        const result = await apiRequest('/auth/login', 'POST', {
            email,
            password,
        });
        
        if (result && result.success) {
            // Save token and user info
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            
            showMessage('message', 'Login successful! Redirecting...', 'success');
            
            // Redirect to dashboard
            setTimeout(() => {
                window.location.href = '/pages/dashboard.html';
            }, 1000);
        } else {
            showMessage('message', result ? result.message : 'Login failed', 'error');
            btn.textContent = 'Login';
            btn.disabled = false;
        }
    });
}

// ============================================
// SIGNUP
// ============================================
const signupForm = document.getElementById('signupForm');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const full_name = document.getElementById('full_name').value.trim();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const confirm_password = document.getElementById('confirm_password').value;
        const btn = document.getElementById('signupBtn');
        
        // Validate passwords match
        if (password !== confirm_password) {
            showMessage('message', 'Passwords do not match!', 'error');
            return;
        }
        
        btn.textContent = 'Creating account...';
        btn.disabled = true;
        
        const result = await apiRequest('/auth/signup', 'POST', {
            full_name,
            email,
            password,
        });
        
        if (result && result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            
            showMessage('message', 'Account created! Redirecting...', 'success');
            
            setTimeout(() => {
                window.location.href = '/pages/dashboard.html';
            }, 1000);
        } else {
            showMessage('message', result ? result.message : 'Signup failed', 'error');
            btn.textContent = 'Create Account';
            btn.disabled = false;
        }
    });
}