/**
 * Vercel Serverless Function for FlowVeda Backend
 * This file handles all API routes for the FlowVeda water monitoring system
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Initialize SQLite database connection
const dbPath = path.join(__dirname, 'db.sqlite3');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('❌ Error connecting to SQLite database:', err.message);
    } else {
        console.log('✅ Connected to SQLite database successfully');
    }
});

// Create tables if they don't exist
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
    `);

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
    `);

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
    `);

    // Insert sample household user for testing
    db.run(`
        INSERT OR IGNORE INTO users (username, email, password, user_type, mobile_number, device_id, location)
        VALUES ('household_user', 'user@example.com', 'password123', 'household', '+919876543210', 'DEVICE001', 'Sample Location')
    `);
});

// Helper function to handle CORS
function setCORSHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

// Helper function to parse JSON body
function parseJSONBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });
        req.on('end', () => {
            try {
                resolve(JSON.parse(body));
            } catch (error) {
                reject(error);
            }
        });
    });
}

module.exports = async (req, res) => {
    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
        setCORSHeaders(res);
        res.status(200).end();
        return;
    }

    setCORSHeaders(res);
    
    const { method, url } = req;
    const path = url.split('?')[0];

    try {
        // Health Check
        if (method === 'GET' && path === '/api/health') {
            res.status(200).json({
                status: "ok",
                timestamp: new Date().toISOString(),
                database: "connected"
            });
            return;
        }

        // User Registration
        if (method === 'POST' && path === '/api/auth/register') {
            const body = await parseJSONBody(req);
            const { username, email, password, user_type, mobile_number, device_id, location } = body;
            
            if (!username || !password) {
                res.status(400).json({ error: 'Username and password are required' });
                return;
            }
            
            const checkQuery = `SELECT id FROM users WHERE username = ? OR email = ? OR device_id = ?`;
            db.get(checkQuery, [username, email, device_id], (err, row) => {
                if (err) {
                    res.status(500).json({ error: 'Database error during registration' });
                    return;
                }
                
                if (row) {
                    res.status(400).json({ error: 'User already exists' });
                    return;
                }
                
                const insertQuery = `
                    INSERT INTO users (username, email, password, user_type, mobile_number, device_id, location)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `;
                
                db.run(insertQuery, [username, email, password, user_type || 'household', mobile_number, device_id, location], function(err) {
                    if (err) {
                        res.status(500).json({ error: 'Failed to create user account' });
                        return;
                    }
                    
                    res.status(201).json({
                        success: true,
                        message: 'User registered successfully',
                        user_id: this.lastID,
                        username: username
                    });
                });
            });
            return;
        }

        // User Login
        if (method === 'POST' && path === '/api/auth/login') {
            const body = await parseJSONBody(req);
            const { username, password, device_id, mobile_number } = body;
            
            let query, params;
            if (device_id && mobile_number) {
                query = `SELECT * FROM users WHERE device_id = ? AND mobile_number = ?`;
                params = [device_id, mobile_number];
            } else if (username && password) {
                query = `SELECT * FROM users WHERE username = ? AND password = ?`;
                params = [username, password];
            } else {
                res.status(400).json({ error: 'Invalid login credentials provided' });
                return;
            }
            
            db.get(query, params, (err, row) => {
                if (err) {
                    res.status(500).json({ error: 'Database error during login' });
                    return;
                }
                
                if (!row) {
                    res.status(401).json({ error: 'Invalid credentials' });
                    return;
                }
                
                const { password, ...userData } = row;
                res.json({
                    success: true,
                    message: 'Login successful',
                    user: userData,
                    token: `mock_token_${row.id}_${Date.now()}`
                });
            });
            return;
        }

        // Get Sensors
        if (method === 'GET' && path === '/api/sensors') {
            const query = `
                SELECT id, ts, ph, tds, turbidity, flowrate, leakage 
                FROM sensors 
                ORDER BY ts DESC 
                LIMIT 200
            `;
            
            db.all(query, [], (err, rows) => {
                if (err) {
                    res.status(500).json({ error: 'Failed to fetch sensor readings' });
                    return;
                }
                
                res.json({
                    success: true,
                    count: rows.length,
                    data: rows
                });
            });
            return;
        }

        // Add Sensor Reading
        if (method === 'POST' && path === '/api/sensors') {
            const body = await parseJSONBody(req);
            const { ts, ph, tds, turbidity, flowrate, leakage } = body;
            
            if (!ts) {
                res.status(400).json({ error: 'Timestamp (ts) is required' });
                return;
            }
            
            const query = `
                INSERT INTO sensors (ts, ph, tds, turbidity, flowrate, leakage)
                VALUES (?, ?, ?, ?, ?, ?)
            `;
            
            db.run(query, [ts, ph, tds, turbidity, flowrate, leakage || 0], function(err) {
                if (err) {
                    res.status(500).json({ error: 'Failed to insert sensor reading' });
                    return;
                }
                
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
            return;
        }

        // Get Devices (Mock)
        if (method === 'GET' && path === '/api/devices') {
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
            
            res.json(mockDevices);
            return;
        }

        // Get Readings
        if (method === 'GET' && path === '/api/readings') {
            const query = `
                SELECT id, ts, ph, tds, turbidity, flowrate, leakage 
                FROM sensors 
                ORDER BY ts DESC 
                LIMIT 10
            `;
            
            db.all(query, [], (err, rows) => {
                if (err) {
                    res.status(500).json({ error: 'Failed to fetch readings' });
                    return;
                }
                
                res.json(rows);
            });
            return;
        }

        // Get Forecast (Mock)
        if (method === 'GET' && path === '/api/forecast') {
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
            
            res.json({ forecast });
            return;
        }

        // Get Anomalies (Mock)
        if (method === 'GET' && path === '/api/anomalies') {
            const anomalies = [
                {
                    device: "Water Sensor 001",
                    type: "flow_spike",
                    latest: 3.2,
                    avg_prev: 2.1,
                    message: "Recent spike in flow detected. Possible leak or blockage."
                }
            ];
            
            res.json({ anomalies });
            return;
        }

        // Get Bills (Mock)
        if (method === 'GET' && path === '/api/bills') {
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
            
            res.json(bills);
            return;
        }

        // Subscribe (Mock)
        if (method === 'POST' && path === '/api/subscribe') {
            const body = await parseJSONBody(req);
            const { plan = 'premium' } = body;
            
            const subscription = {
                id: 1,
                plan: plan,
                active: true,
                started_at: new Date().toISOString(),
                expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
            };
            
            res.json(subscription);
            return;
        }

        // Pay Bill (Mock)
        if (method === 'POST' && path.startsWith('/api/bills/') && path.endsWith('/pay')) {
            const billId = path.split('/')[3];
            
            const payment = {
                bill_id: billId,
                status: 'PAID',
                payment_date: new Date().toISOString(),
                transaction_id: `TXN_${billId}_${Date.now()}`
            };
            
            res.json(payment);
            return;
        }

        // 404 for unmatched routes
        res.status(404).json({
            error: 'Route not found',
            method: method,
            url: url
        });

    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
};
