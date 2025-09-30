# FlowVeda - IoT Water Monitoring System

FlowVeda is a comprehensive IoT water monitoring system that provides real-time water quality monitoring, leak detection, and consumption tracking for both household and municipal users.

## 🌟 Features

- **Real-time Water Quality Monitoring**: pH, TDS, Turbidity, Flow Rate
- **Leak Detection**: Advanced algorithms to detect water leaks
- **User Management**: Separate dashboards for household and municipal users
- **Data Visualization**: Interactive charts and graphs
- **Forecasting**: Predictive analytics for water consumption
- **Billing System**: Automated billing and payment processing
- **Mobile Responsive**: Works on all devices

## 🏗️ Architecture

- **Frontend**: React.js with Tailwind CSS
- **Backend**: Node.js with Express
- **Database**: SQLite
- **Deployment**: Vercel (Frontend + API)

## 🚀 Quick Start

### Local Development

1. **Clone the repository**
   ```bash
   git clone https://github.com/KritikaMishra27/flowveda.git
   cd flowveda
   ```

2. **Start Backend**
   ```bash
   cd backend
   npm install
   npm start
   ```

3. **Start Frontend**
   ```bash
   cd frontend
   npm install
   npm start
   ```

4. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000/api

### Sample Login Credentials

**Household User:**
- Device ID: `DEVICE001`
- Mobile Number: `+919876543210`

**Authority User:**
- Email: `admin@municipality.gov.in`
- Password: `admin123`

## 📱 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login

### Sensor Data
- `GET /api/sensors` - Get sensor readings
- `POST /api/sensors` - Add sensor reading
- `GET /api/sensors/stats/summary` - Get statistics

### User Management
- `GET /api/devices` - Get user devices
- `GET /api/readings` - Get latest readings
- `GET /api/forecast` - Get forecast data
- `GET /api/anomalies` - Get anomalies
- `GET /api/bills` - Get user bills

## 🌐 Deployment

This project is deployed on Vercel:

- **Live Demo**: [https://flowveda.vercel.app](https://flowveda.vercel.app)
- **API**: [https://flowveda-api.vercel.app](https://flowveda-api.vercel.app)

## 🛠️ Technology Stack

- **Frontend**: React 18, Tailwind CSS, Chart.js, Recharts
- **Backend**: Node.js, Express.js, SQLite3
- **Deployment**: Vercel
- **Version Control**: Git, GitHub

## 📊 Database Schema

### Users Table
- `id` (INTEGER, PRIMARY KEY)
- `username` (TEXT, UNIQUE)
- `email` (TEXT, UNIQUE)
- `password` (TEXT)
- `user_type` (TEXT) - 'household' or 'official'
- `mobile_number` (TEXT)
- `device_id` (TEXT, UNIQUE)
- `location` (TEXT)

### Sensors Table
- `id` (INTEGER, PRIMARY KEY)
- `ts` (TEXT) - Timestamp
- `ph` (REAL) - pH level
- `tds` (REAL) - Total Dissolved Solids
- `turbidity` (REAL) - Water turbidity
- `flowrate` (REAL) - Flow rate
- `leakage` (INTEGER) - Leakage detection (0/1)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👨‍💻 Author

**Kritika Mishra**
- GitHub: [@KritikaMishra27](https://github.com/KritikaMishra27)

## 🙏 Acknowledgments

- React.js community for excellent documentation
- Vercel for seamless deployment platform
- Chart.js and Recharts for data visualization
- Tailwind CSS for beautiful UI components

---

**FlowVeda** - Making water monitoring smart and accessible! 💧🌊
