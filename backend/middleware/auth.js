// backend/middleware/auth.js

// This middleware checks if a user is logged in before allowing access to routes
// It verifies the JWT token sent with each request

const jwt = require('jsonwebtoken');
require('dotenv').config();

const authenticateToken = (req, res, next) => {
    // Get the Authorization header from the request
    // Format: "Bearer eyJhbGciOiJIUzI1NiIs..."
    const authHeader = req.headers['authorization'];
    
    // Extract the token (remove "Bearer " prefix)
    const token = authHeader && authHeader.split(' ')[1];
    
    // If no token provided, user is not logged in
    if (!token) {
        return res.status(401).json({ 
            success: false,
            message: 'Access denied. No token provided. Please log in.' 
        });
    }
    
    try {
        // Verify the token using our secret key
        // If valid, it returns the data we stored in the token (user id, email)
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // Attach user info to the request object
        // Now all route handlers can access req.user
        req.user = decoded;
        
        // Move to the next middleware/route handler
        next();
    } catch (error) {
        // Token is invalid or expired
        return res.status(403).json({ 
            success: false,
            message: 'Invalid or expired token. Please log in again.' 
        });
    }
};

module.exports = authenticateToken;

/*
HOW THIS WORKS:

1. User logs in → server creates a JWT token → sends to frontend
2. Frontend stores token in localStorage
3. For every API request, frontend sends token in headers
4. This middleware checks if token is valid
5. If valid → allows access to the route
6. If invalid → returns error

USAGE IN ROUTES:
router.get('/dashboard', authenticateToken, (req, res) => {
    // Only reaches here if user is authenticated
    const userId = req.user.id; // Access user info from token
});
*/