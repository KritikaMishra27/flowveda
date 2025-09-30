
# FlowVeda Backend (Node.js)

This is a Node.js Express backend for the FlowVeda IoT water monitoring project. It provides REST API endpoints for sensor data management using SQLite as the database.

## Features

- **Express.js** web framework
- **SQLite** database for local data storage
- **CORS** support for frontend integration
- **Environment variables** configuration
- **Nodemon** for development hot-reloading
- **Comprehensive logging** and error handling

## Setup

1. **Install Node.js** (if not already installed):
   - Download from [nodejs.org](https://nodejs.org/)
   - Verify installation: `node --version` and `npm --version`

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment** (optional):
   - Edit `.env` file to customize settings
   - Default values work for local development

4. **Run the server**:
   ```bash
   # Development mode (with auto-restart)
   npm run dev
   
   # Production mode
   npm start
   ```

5. **Verify installation**:
   - Open browser: `http://localhost:5000/api/health`
   - Should return: `{"status": "ok"}`

## API Endpoints

### Health Check
- `GET /api/health` - Server health status

### Sensor Data
- `GET /api/sensors` - Get recent 200 sensor readings
- `POST /api/sensors` - Add new sensor reading
- `GET /api/sensors/:id` - Get specific sensor reading
- `DELETE /api/sensors/:id` - Delete sensor reading
- `GET /api/sensors/stats/summary` - Get sensor statistics

### Example Usage

**Add a sensor reading:**
```bash
curl -X POST http://localhost:5000/api/sensors \
  -H "Content-Type: application/json" \
  -d '{
    "ts": "2025-01-10T10:30:00Z",
    "ph": 7.2,
    "tds": 150.5,
    "turbidity": 0.8,
    "flowrate": 2.5,
    "leakage": 0
  }'
```

**Get recent readings:**
```bash
curl http://localhost:5000/api/sensors
```

## Database Schema

The `sensors` table structure:
- `id` (INTEGER, PRIMARY KEY, AUTOINCREMENT)
- `ts` (TEXT) - Timestamp
- `ph` (REAL) - pH level
- `tds` (REAL) - Total Dissolved Solids
- `turbidity` (REAL) - Water turbidity
- `flowrate` (REAL) - Flow rate
- `leakage` (INTEGER) - Leakage detection (0/1)

## Development

- **Hot reload**: Use `npm run dev` for automatic server restart on file changes
- **Logging**: All requests and database operations are logged to console
- **Error handling**: Comprehensive error responses with details
- **CORS**: Configured for React frontend on localhost:3000

## Frontend Integration

This backend is designed to work with the React frontend in the `../frontend/` directory. The frontend can make API calls to:

```javascript
// Example frontend API call
fetch('http://localhost:5000/api/sensors')
  .then(response => response.json())
  .then(data => console.log(data));
```
