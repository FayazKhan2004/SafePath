# Smart Guardian - Personal Safety Ecosystem Backend

A comprehensive Node.js backend API for the Smart Guardian personal safety application with AI-powered threat detection, real-time emergency response, and community safety features.

## 🚀 Features

### Core Safety Features
- **Intelligent Route Guidance** with crime data analysis
- **Emergency Detection & SOS Activation** with AI verification
- **Guardian Network** with real-time tracking
- **Community Safety Layer** with incident reporting
- **Offline Safety** with Bluetooth mesh networking support
- **AI-Powered Analysis** using OpenAI for threat assessment

### Technical Features
- **Real-time Communication** via Socket.IO
- **Machine Learning** crime prediction models
- **Geospatial Analysis** with MongoDB 2dsphere indexing
- **Microservices Architecture** ready for scaling
- **Comprehensive Security** with rate limiting and validation

## 📋 Prerequisites

- Node.js 18+ 
- MongoDB 5.0+
- OpenAI API Key (for AI features)
- Google Maps API Key (for routing)

## 🛠️ Installation

### Local Development

1. **Clone the repository**
```bash
git clone <your-repo-url>
cd smart-guardian-backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
cp .env.example .env
# Edit .env with your actual values
```

4. **Start MongoDB service**
```bash
# Make sure MongoDB is running locally
# Or use MongoDB Atlas for cloud database
```

5. **Run the development server**
```bash
npm run dev
```

### Production Deployment

1. **Using PM2 Process Manager**
```bash
# Install PM2 globally
npm install -g pm2

# Set up environment variables
cp .env.example .env
# Configure production values in .env

# Start the application with PM2
pm2 start ecosystem.config.js
```

2. **Import Crime Data**
```bash
# Import your crime data CSV files
npm run import-crime-data
```

## 📊 Data Import

Your crime data files should be placed in the `/data` directory:
- `bengaluru_crime_lighting.csv` - Location-based crime data with lighting scores
- `Benguluru_crime.csv` - Crime statistics by type and year
- `ka_ipc_crimes_district_2024.csv` - District-wise crime data

Run the import script:
```bash
node scripts/importCrimeData.js
```

## 🔧 API Endpoints

### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - User login
- `GET /api/v1/auth/me` - Get current user
- `PUT /api/v1/auth/update-password` - Update password

### Emergency Management
- `POST /api/v1/emergency` - Create emergency alert
- `GET /api/v1/emergency` - Get user emergencies
- `PUT /api/v1/emergency/:id/status` - Update emergency status
- `POST /api/v1/emergency/:id/media` - Add media for AI analysis

### Route Safety
- `POST /api/v1/routes/analyze` - Analyze route safety
- `POST /api/v1/routes/start` - Start journey tracking
- `PUT /api/v1/routes/:id/location` - Update location during journey
- `PUT /api/v1/routes/:id/complete` - Complete journey

### AI Services
- `POST /api/v1/ai/analyze-emergency` - AI emergency analysis
- `POST /api/v1/ai/safety-tips` - Get personalized safety tips
- `POST /api/v1/ai/crime-prediction` - Predict crime risk for location
- `POST /api/v1/ai/route-safety` - Analyze route safety

### Crime Data
- `GET /api/v1/crime/area` - Get crime data for area
- `GET /api/v1/crime/statistics` - Get crime statistics
- `GET /api/v1/crime/hotspots` - Get crime hotspots

### Guardian Network
- `GET /api/v1/guardians` - Get user's guardians
- `POST /api/v1/guardians/invite` - Invite guardian
- `DELETE /api/v1/guardians/:id` - Remove guardian

### Incident Reporting
- `POST /api/v1/reports` - Submit incident report
- `GET /api/v1/reports/nearby` - Get nearby incidents
- `POST /api/v1/reports/:id/vote` - Vote on incident credibility

## 🔌 Socket.IO Events

### Client to Server
- `update_location` - Update user location
- `create_emergency` - Create emergency alert
- `safety_check_response` - Response to safety verification
- `activate_sos` - Activate SOS emergency

### Server to Client
- `emergency_alert` - Emergency notification
- `location_update` - Guardian location updates
- `safety_check` - Safety verification request
- `nearby_emergency` - Nearby emergency notification

## 🧠 AI Integration

The system uses OpenAI GPT-4 for:
- **Emergency Analysis**: Audio/video analysis for threat detection
- **Safety Tips**: Personalized safety recommendations
- **Incident Validation**: Fake report detection
- **Route Optimization**: AI-enhanced route safety scoring

### Machine Learning Models
- **Crime Prediction**: TensorFlow.js model trained on historical crime data
- **Route Safety Scoring**: Multi-factor risk assessment
- **Behavioral Analysis**: Unusual pattern detection during journeys

## 🏗️ Architecture

```
├── src/
│   ├── config/         # Database and app configuration
│   ├── middleware/     # Auth, validation, error handling
│   ├── models/         # MongoDB schemas
│   ├── routes/         # API route handlers
│   ├── services/       # Business logic (AI, ML, notifications)
│   ├── socket/         # Socket.IO event handlers
│   ├── utils/          # Helper utilities
│   └── server.js       # Main application entry
├── scripts/            # Data import and utility scripts
└── data/              # Crime data CSV files
```

## 🔒 Security Features

- **JWT Authentication** with refresh tokens
- **Rate Limiting** on all endpoints
- **Input Validation** with express-validator
- **SQL Injection Protection** via MongoDB ODM
- **XSS Protection** with helmet.js
- **CORS Configuration** for secure cross-origin requests
- **Password Hashing** with bcrypt (12 rounds)

## 📈 Performance & Scaling

- **Database Indexing**: 2dsphere indexes for geospatial queries
- **Connection Pooling**: MongoDB connection optimization
- **Process Management**: PM2 for production scaling

## 🧪 Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test file
npm test tests/routes/auth.test.js
```

## 📝 Environment Variables

Key environment variables to configure:

```bash
# Core
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb://localhost:27017/smart-guardian

# Security
JWT_SECRET=your-super-secret-key
BCRYPT_SALT_ROUNDS=12

# AI Services
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4

# External APIs
GOOGLE_MAPS_API_KEY=your-google-maps-key
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token

# Email
EMAIL_HOST=smtp.gmail.com
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

## 🚀 Deployment

### Production Deployment with PM2
```bash
# Install production dependencies
npm ci --only=production

# Start with PM2
pm2 start ecosystem.config.js --env production

# Monitor
pm2 monit
```

## 📊 Monitoring & Logging

- **Winston Logging**: Structured JSON logs
- **Health Checks**: `/health` endpoint for monitoring
- **Error Tracking**: Comprehensive error handling
- **Performance Metrics**: Response time tracking

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Contact: your-email@domain.com

## 🗺️ Roadmap

- [ ] Mobile app integration (React Native)
- [ ] Advanced ML models for threat prediction
- [ ] Integration with IoT devices
- [ ] Blockchain-based incident verification
- [ ] Multi-language support
- [ ] Advanced analytics dashboard

---

Built with ❤️ for personal safety and community protection.
