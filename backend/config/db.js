// backend/config/db.js

const { Pool } = require('pg');
require('dotenv').config();

// Print connection info to verify
console.log('Database Config:');
console.log('  User:', process.env.DB_USER);
console.log('  Host:', process.env.DB_HOST);
console.log('  Database:', process.env.DB_NAME);
console.log('  Port:', process.env.DB_PORT);
console.log('  Password:', process.env.DB_PASSWORD ? 'SET' : 'NOT SET');

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: String(process.env.DB_PASSWORD),
    port: parseInt(process.env.DB_PORT),
});

// Test connection
pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.log('❌ Database connection failed:', err.message);
    } else {
        console.log('✅ Database connected at:', res.rows[0].now);
    }
});

module.exports = pool;