/**
 * FlowVeda IoT Water Monitoring Backend Server
 * 
 * This is a Node.js Express server that provides REST API endpoints
 * for the FlowVeda water monitoring system. It uses SQLite as the database
 * and provides endpoints for sensor data management.
 * 
 * Author: FlowVeda Team
 * Version: 1.0.0
 */

// Import required modules
const express = require('express');           // Express.js web framework
const sqlite3 = require('sqlite3').verbose(); // SQLite database driver
const cors = require('cors');                 // Cross-Origin Resource Sharing middleware
const bodyParser = require('body-parser');    // Parse incoming request bodies
require('dotenv').config();                   // Load environment variables from .env file

// Create Express application instance
const app = express();

// Get configuration from environment variables (with fallback defaults)
const PORT = process.env.PORT || 5000;                    // Server port (default: 5000)
const DB_PATH = process.env.DB_PATH || './db.sqlite3';    // Database file path

// Initialize SQLite database connection
// verbose() enables detailed error messages for debugging
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('❌ Error connecting to SQLite database:', err.message);
        process.exit(1); // Exit the application if database connection fails
    } else {
        console.log('✅ Connected to SQLite database successfully');
        console.log(`📁 Database file: ${DB_PATH}`);
    }
});

// Middleware configuration
// CORS allows frontend (React app) to make requests to this backend
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'], // React dev server URLs
    credentials: true // Allow cookies and authentication headers
}));

// Parse JSON request bodies (for POST/PUT requests)
app.use(bodyParser.json());

// Parse URL-encoded request bodies (for form data)
app.use(bodyParser.urlencoded({ extended: true }));

// Create tables if they don't exist
// This runs when the server starts up
db.serialize(() => {
    // Create sensors table
    db.run(`
        CREATE TABLE IF NOT EXISTS sensors (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ts TEXT NOT NULL,
            ph REAL,
            tds REAL,
            turbidity REAL,
            flowrate REAL,
            leakage INTEGER DEFAULT 0
        )
    `, (err) => {
        if (err) {
            console.error('❌ Error creating sensors table:', err.message);
        } else {
            console.log('✅ Sensors table ready');
        }
    });

    // Create users table for authentication
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE,
            password TEXT NOT NULL,
            user_type TEXT DEFAULT 'household',
            mobile_number TEXT,
            municipality_name TEXT,
            location TEXT,
            household_size INTEGER DEFAULT 1,
            device_id TEXT UNIQUE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `, (err) => {
        if (err) {
            console.error('❌ Error creating users table:', err.message);
        } else {
            console.log('✅ Users table ready');
        }
    });

    // Create devices table
    db.run(`
        CREATE TABLE IF NOT EXISTS devices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            name TEXT NOT NULL,
            location TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    `, (err) => {
        if (err) {
            console.error('❌ Error creating devices table:', err.message);
        } else {
            console.log('✅ Devices table ready');
        }
    });

    // Insert sample household user for testing
    db.run(`
        INSERT OR IGNORE INTO users (username, email, password, user_type, mobile_number, device_id, location)
        VALUES ('household_user', 'user@example.com', 'password123', 'household', '+919876543210', 'DEVICE001', 'Sample Location')
    `, (err) => {
        if (err) {
            console.error('❌ Error inserting sample user:', err.message);
        } else {
            console.log('✅ Sample household user ready');
        }
    });
});

// ============================================================================
// API ROUTES
// ============================================================================

/**
 * Health Check Endpoint
 * GET /api/health
 * 
 * Simple endpoint to check if the server is running
 * Returns: { status: "ok" }
 */
app.get('/api/health', (req, res) => {
    console.log('🏥 Health check requested');
    res.json({ 
        status: "ok",
        timestamp: new Date().toISOString(),
        database: "connected"
    });
});

/**
 * User Registration Endpoint
 * POST /api/auth/register
 * 
 * Registers a new user account
 * Expected body: { username, email, password, user_type, mobile_number, device_id, location }
 */
app.post('/api/auth/register', (req, res) => {
    console.log('📝 User registration requested');
    
    const { username, email, password, user_type, mobile_number, device_id, location } = req.body;
    
    // Validate required fields
    if (!username || !password) {
        return res.status(400).json({ 
            error: 'Username and password are required' 
        });
    }
    
    // Check if user already exists
    const checkQuery = `SELECT id FROM users WHERE username = ? OR email = ? OR device_id = ?`;
    db.get(checkQuery, [username, email, device_id], (err, row) => {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Database error during registration',
                details: err.message 
            });
        }
        
        if (row) {
            return res.status(400).json({ 
                error: 'User already exists with this username, email, or device ID' 
            });
        }
        
        // Insert new user
        const insertQuery = `
            INSERT INTO users (username, email, password, user_type, mobile_number, device_id, location)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;
        
        db.run(insertQuery, [username, email, password, user_type || 'household', mobile_number, device_id, location], function(err) {
            if (err) {
                console.error('❌ Database error:', err.message);
                return res.status(500).json({ 
                    error: 'Failed to create user account',
                    details: err.message 
                });
            }
            
            console.log(`✅ User registered with ID: ${this.lastID}`);
            res.status(201).json({
                success: true,
                message: 'User registered successfully',
                user_id: this.lastID,
                username: username
            });
        });
    });
});

/**
 * User Login Endpoint
 * POST /api/auth/login
 * 
 * Authenticates a user and returns user information
 * Expected body: { username, password } or { device_id, mobile_number }
 */
app.post('/api/auth/login', (req, res) => {
    console.log('🔐 User login requested');
    
    const { username, password, device_id, mobile_number } = req.body;
    
    // Determine login method
    let query, params;
    if (device_id && mobile_number) {
        // Household login with device ID and mobile number
        query = `SELECT * FROM users WHERE device_id = ? AND mobile_number = ?`;
        params = [device_id, mobile_number];
    } else if (username && password) {
        // Standard login with username and password
        query = `SELECT * FROM users WHERE username = ? AND password = ?`;
        params = [username, password];
    } else {
        return res.status(400).json({ 
            error: 'Invalid login credentials provided' 
        });
    }
    
    db.get(query, params, (err, row) => {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Database error during login',
                details: err.message 
            });
        }
        
        if (!row) {
            console.log('❌ Login failed: Invalid credentials');
            return res.status(401).json({ 
                error: 'Invalid credentials' 
            });
        }
        
        console.log(`✅ User logged in: ${row.username}`);
        
        // Return user data (excluding password)
        const { password, ...userData } = row;
        res.json({
            success: true,
            message: 'Login successful',
            user: userData,
            token: `mock_token_${row.id}_${Date.now()}` // Simple mock token
        });
    });
});

/**
 * Get Recent Sensor Readings
 * GET /api/sensors
 * 
 * Retrieves the most recent 200 sensor readings from the database
 * Returns: Array of sensor reading objects
 */
app.get('/api/sensors', (req, res) => {
    console.log('📊 Fetching recent sensor readings...');
    
    // SQL query to get the 200 most recent readings, ordered by timestamp descending
    const query = `
        SELECT id, ts, ph, tds, turbidity, flowrate, leakage 
        FROM sensors 
        ORDER BY ts DESC 
        LIMIT 200
    `;
    
    db.all(query, [], (err, rows) => {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Failed to fetch sensor readings',
                details: err.message 
            });
        }
        
        console.log(`✅ Retrieved ${rows.length} sensor readings`);
        res.json({
            success: true,
            count: rows.length,
            data: rows
        });
    });
});

/**
 * Add New Sensor Reading
 * POST /api/sensors
 * 
 * Inserts a new sensor reading into the database
 * Expected body: { ts, ph, tds, turbidity, flowrate, leakage }
 */
app.post('/api/sensors', (req, res) => {
    console.log('📝 Adding new sensor reading...');
    
    // Extract data from request body
    const { ts, ph, tds, turbidity, flowrate, leakage } = req.body;
    
    // Validate required fields
    if (!ts) {
        return res.status(400).json({ 
            error: 'Timestamp (ts) is required' 
        });
    }
    
    // SQL query to insert new sensor reading
    const query = `
        INSERT INTO sensors (ts, ph, tds, turbidity, flowrate, leakage)
        VALUES (?, ?, ?, ?, ?, ?)
    `;
    
    // Execute the insert query
    db.run(query, [ts, ph, tds, turbidity, flowrate, leakage || 0], function(err) {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Failed to insert sensor reading',
                details: err.message 
            });
        }
        
        console.log(`✅ Inserted sensor reading with ID: ${this.lastID}`);
        res.status(201).json({
            success: true,
            message: 'Sensor reading added successfully',
            id: this.lastID,
            data: {
                id: this.lastID,
                ts, ph, tds, turbidity, flowrate, leakage: leakage || 0
            }
        });
    });
});

/**
 * Get Sensor Reading by ID
 * GET /api/sensors/:id
 * 
 * Retrieves a specific sensor reading by its ID
 */
app.get('/api/sensors/:id', (req, res) => {
    const sensorId = req.params.id;
    console.log(`🔍 Fetching sensor reading ID: ${sensorId}`);
    
    const query = `
        SELECT id, ts, ph, tds, turbidity, flowrate, leakage 
        FROM sensors 
        WHERE id = ?
    `;
    
    db.get(query, [sensorId], (err, row) => {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Failed to fetch sensor reading',
                details: err.message 
            });
        }
        
        if (!row) {
            return res.status(404).json({ 
                error: 'Sensor reading not found' 
            });
        }
        
        console.log(`✅ Retrieved sensor reading ID: ${sensorId}`);
        res.json({
            success: true,
            data: row
        });
    });
});

/**
 * Delete Sensor Reading
 * DELETE /api/sensors/:id
 * 
 * Deletes a specific sensor reading by its ID
 */
app.delete('/api/sensors/:id', (req, res) => {
    const sensorId = req.params.id;
    console.log(`🗑️ Deleting sensor reading ID: ${sensorId}`);
    
    const query = `DELETE FROM sensors WHERE id = ?`;
    
    db.run(query, [sensorId], function(err) {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Failed to delete sensor reading',
                details: err.message 
            });
        }
        
        if (this.changes === 0) {
            return res.status(404).json({ 
                error: 'Sensor reading not found' 
            });
        }
        
        console.log(`✅ Deleted sensor reading ID: ${sensorId}`);
        res.json({
            success: true,
            message: 'Sensor reading deleted successfully'
        });
    });
});

/**
 * Get Sensor Statistics
 * GET /api/sensors/stats/summary
 * 
 * Returns basic statistics about sensor readings
 */
app.get('/api/sensors/stats/summary', (req, res) => {
    console.log('📈 Calculating sensor statistics...');
    
    const query = `
        SELECT 
            COUNT(*) as total_readings,
            AVG(ph) as avg_ph,
            AVG(tds) as avg_tds,
            AVG(turbidity) as avg_turbidity,
            AVG(flowrate) as avg_flowrate,
            SUM(leakage) as total_leaks,
            MIN(ts) as earliest_reading,
            MAX(ts) as latest_reading
        FROM sensors
    `;
    
    db.get(query, [], (err, row) => {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Failed to calculate statistics',
                details: err.message 
            });
        }
        
        console.log('✅ Calculated sensor statistics');
        res.json({
            success: true,
            statistics: row
        });
    });
});

/**
 * Get User Devices
 * GET /api/devices
 * 
 * Returns devices associated with a user (mock implementation)
 */
app.get('/api/devices', (req, res) => {
    console.log('📱 Fetching user devices...');
    
    // Mock device data for now
    const mockDevices = [
        {
            id: 1,
            name: "Water Sensor 001",
            location: "Kitchen",
            created_at: "2025-01-10T08:00:00Z"
        },
        {
            id: 2,
            name: "Water Sensor 002", 
            location: "Bathroom",
            created_at: "2025-01-10T09:00:00Z"
        }
    ];
    
    console.log(`✅ Retrieved ${mockDevices.length} devices`);
    res.json(mockDevices);
});

/**
 * Get Latest Readings
 * GET /api/readings
 * 
 * Returns latest sensor readings for user's devices
 */
app.get('/api/readings', (req, res) => {
    console.log('📊 Fetching latest readings...');
    
    const query = `
        SELECT id, ts, ph, tds, turbidity, flowrate, leakage 
        FROM sensors 
        ORDER BY ts DESC 
        LIMIT 10
    `;
    
    db.all(query, [], (err, rows) => {
        if (err) {
            console.error('❌ Database error:', err.message);
            return res.status(500).json({ 
                error: 'Failed to fetch readings',
                details: err.message 
            });
        }
        
        console.log(`✅ Retrieved ${rows.length} latest readings`);
        res.json(rows);
    });
});

/**
 * Get Forecast Data
 * GET /api/forecast
 * 
 * Returns simple forecast data (mock implementation)
 */
app.get('/api/forecast', (req, res) => {
    console.log('🔮 Generating forecast data...');
    
    // Simple mock forecast for next 7 days
    const forecast = [];
    const today = new Date();
    
    for (let i = 1; i <= 7; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        
        forecast.push({
            date: date.toISOString().split('T')[0],
            predicted: {
                "Water Sensor 001": Math.round((2.5 + Math.random() * 0.5) * 100) / 100,
                "Water Sensor 002": Math.round((2.3 + Math.random() * 0.4) * 100) / 100
            }
        });
    }
    
    console.log('✅ Generated forecast data');
    res.json({ forecast });
});

/**
 * Get Anomalies
 * GET /api/anomalies
 * 
 * Returns detected anomalies (mock implementation)
 */
app.get('/api/anomalies', (req, res) => {
    console.log('⚠️ Checking for anomalies...');
    
    // Mock anomaly data
    const anomalies = [
        {
            device: "Water Sensor 001",
            type: "flow_spike",
            latest: 3.2,
            avg_prev: 2.1,
            message: "Recent spike in flow detected. Possible leak or blockage."
        }
    ];
    
    console.log(`✅ Found ${anomalies.length} anomalies`);
    res.json({ anomalies });
});

/**
 * Get Bills
 * GET /api/bills
 * 
 * Returns user bills (mock implementation)
 */
app.get('/api/bills', (req, res) => {
    console.log('💰 Fetching user bills...');
    
    // Mock bill data
    const bills = [
        {
            id: 1,
            amount: 150.50,
            consumption: 2500,
            due_date: "2025-02-15",
            status: "UNPAID",
            created_at: "2025-01-01T00:00:00Z"
        },
        {
            id: 2,
            amount: 120.75,
            consumption: 2100,
            due_date: "2025-01-15",
            status: "PAID",
            created_at: "2024-12-01T00:00:00Z"
        }
    ];
    
    console.log(`✅ Retrieved ${bills.length} bills`);
    res.json(bills);
});

/**
 * Subscribe to Premium
 * POST /api/subscribe
 * 
 * Handles premium subscription (mock implementation)
 */
app.post('/api/subscribe', (req, res) => {
    console.log('💎 Premium subscription requested');
    
    const { plan = 'premium' } = req.body;
    
    // Mock subscription response
    const subscription = {
        id: 1,
        plan: plan,
        active: true,
        started_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days from now
    };
    
    console.log(`✅ Premium subscription activated: ${plan}`);
    res.json(subscription);
});

/**
 * Pay Bill
 * POST /api/bills/:id/pay
 * 
 * Processes bill payment (mock implementation)
 */
app.post('/api/bills/:id/pay', (req, res) => {
    const billId = req.params.id;
    console.log(`💳 Processing payment for bill ID: ${billId}`);
    
    // Mock payment response
    const payment = {
        bill_id: billId,
        status: 'PAID',
        payment_date: new Date().toISOString(),
        transaction_id: `TXN_${billId}_${Date.now()}`
    };
    
    console.log(`✅ Payment processed for bill ID: ${billId}`);
    res.json(payment);
});

// ============================================================================
// ERROR HANDLING MIDDLEWARE
// ============================================================================

/**
 * 404 Handler - Catch requests to non-existent routes
 */
app.use('*', (req, res) => {
    console.log(`❌ Route not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({
        error: 'Route not found',
        method: req.method,
        url: req.originalUrl,
        availableRoutes: [
            'GET /api/health',
            'GET /api/sensors',
            'POST /api/sensors',
            'GET /api/sensors/:id',
            'DELETE /api/sensors/:id',
            'GET /api/sensors/stats/summary'
        ]
    });
});

/**
 * Global Error Handler - Catch any unhandled errors
 */
app.use((err, req, res, next) => {
    console.error('💥 Unhandled error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: err.message,
        timestamp: new Date().toISOString()
    });
});

// ============================================================================
// SERVER STARTUP
// ============================================================================

/**
 * Start the server and listen for incoming connections
 */
app.listen(PORT, () => {
    console.log('🚀 FlowVeda Backend Server Started!');
    console.log('=====================================');
    console.log(`🌐 Server running on: http://localhost:${PORT}`);
    console.log(`📊 API Base URL: http://localhost:${PORT}/api`);
    console.log(`🏥 Health Check: http://localhost:${PORT}/api/health`);
    console.log(`📈 Sensor Data: http://localhost:${PORT}/api/sensors`);
    console.log('=====================================');
    console.log('💡 Available endpoints:');
    console.log('   GET  /api/health                    - Health check');
    console.log('   POST /api/auth/register             - User registration');
    console.log('   POST /api/auth/login                - User login');
    console.log('   GET  /api/sensors                  - Get recent readings');
    console.log('   POST /api/sensors                   - Add new reading');
    console.log('   GET  /api/sensors/:id               - Get specific reading');
    console.log('   DELETE /api/sensors/:id             - Delete reading');
    console.log('   GET  /api/sensors/stats/summary     - Get statistics');
    console.log('   GET  /api/devices                   - Get user devices');
    console.log('   GET  /api/readings                  - Get latest readings');
    console.log('   GET  /api/forecast                  - Get forecast data');
    console.log('   GET  /api/anomalies                 - Get anomalies');
    console.log('   GET  /api/bills                     - Get user bills');
    console.log('   POST /api/subscribe                 - Subscribe to premium');
    console.log('   POST /api/bills/:id/pay             - Pay bill');
    console.log('=====================================');
});

/**
 * Graceful shutdown handler
 * Closes database connection when the server is terminated
 */
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    db.close((err) => {
        if (err) {
            console.error('❌ Error closing database:', err.message);
        } else {
            console.log('✅ Database connection closed');
        }
        process.exit(0);
    });
});

// Export the app for testing purposes (if needed)
module.exports = app;
