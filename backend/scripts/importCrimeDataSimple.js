const mongoose = require('mongoose');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const CrimeData = require('../src/models/CrimeData');
require('dotenv').config();

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-guardian');
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error);
    process.exit(1);
  }
};

// Parse and import Bengaluru crime lighting data
const importBengaluruLightingData = () => {
  return new Promise((resolve, reject) => {
    const results = [];
    const filePath = path.join(__dirname, '../data/bengaluru_crime_lighting.csv');
    
    if (!fs.existsSync(filePath)) {
      console.log('⚠️  File not found:', filePath);
      return resolve([]);
    }

    console.log('📊 Processing bengaluru_crime_lighting.csv...');
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => {
        try {
          const crimeData = {
            latitude: parseFloat(data.lat),
            longitude: parseFloat(data.lng),
            district: 'Bengaluru',
            area: 'Bengaluru City',
            crimeType: 'General Crime',
            crimeCount: parseInt(data.crime_count) || 1,
            lightingScore: parseInt(data.lighting_score) || 0,
            historicalIncidents: parseInt(data.historical_incidents) || 0,
            date: new Date(),
            riskScore: calculateRiskScore(data),
            source: 'bengaluru_crime_lighting'
          };

          if (crimeData.latitude && crimeData.longitude && 
              !isNaN(crimeData.latitude) && !isNaN(crimeData.longitude)) {
            results.push(crimeData);
          }
        } catch (error) {
          console.log('Error parsing row:', error.message);
        }
      })
      .on('end', () => {
        console.log(`✅ Parsed ${results.length} records from bengaluru_crime_lighting.csv`);
        resolve(results);
      })
      .on('error', reject);
  });
};

// Calculate risk score based on lighting and crime data
const calculateRiskScore = (data) => {
  let risk = (parseInt(data.crime_count) || 1) * 10;
  const lightingScore = parseInt(data.lighting_score) || 0;
  const historicalIncidents = parseInt(data.historical_incidents) || 0;
  
  // Poor lighting increases risk
  if (lightingScore <= 2) risk += 20;
  else if (lightingScore <= 4) risk += 10;
  
  // Historical incidents add to risk
  risk += historicalIncidents * 5;
  
  return Math.min(risk, 100); // Cap at 100
};

// Calculate risk score based on crime type
const calculateCrimeTypeRisk = (crimeType) => {
  if (!crimeType) return 20;
  
  const type = crimeType.toLowerCase();
  if (type.includes('murder')) return 100;
  if (type.includes('rape')) return 95;
  if (type.includes('robbery')) return 80;
  if (type.includes('dacoity')) return 85;
  if (type.includes('burglary')) return 60;
  if (type.includes('assault') || type.includes('attempt')) return 70;
  if (type.includes('theft')) return 40;
  if (type.includes('cyber')) return 30;
  if (type.includes('molestation')) return 75;
  
  return 50; // Default risk
};

// Main import function
const importAllData = async () => {
  try {
    console.log('🚀 Starting crime data import...');
    
    await connectDB();
    
    // Clear existing data
    console.log('🗑️  Clearing existing crime data...');
    await CrimeData.deleteMany({});
    
    // Import lighting data (this has actual coordinates)
    const lightingData = await importBengaluruLightingData();
    
    if (lightingData.length > 0) {
      console.log(`💾 Importing ${lightingData.length} crime records to database...`);
      
      // Insert in batches to avoid memory issues
      const batchSize = 1000;
      for (let i = 0; i < lightingData.length; i += batchSize) {
        const batch = lightingData.slice(i, i + batchSize);
        await CrimeData.insertMany(batch);
        console.log(`✅ Imported batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(lightingData.length/batchSize)}`);
      }
      
      console.log('✅ Crime data import completed successfully!');
      console.log(`📊 Total records imported: ${lightingData.length}`);
      
      // Display summary
      const summary = await CrimeData.aggregate([
        {
          $group: {
            _id: '$source',
            count: { $sum: 1 },
            avgRisk: { $avg: '$riskScore' },
            avgLighting: { $avg: '$lightingScore' }
          }
        }
      ]);
      
      console.log('\n📈 Import Summary:');
      summary.forEach(item => {
        console.log(`- ${item._id}: ${item.count} records`);
        console.log(`  Average Risk Score: ${Math.round(item.avgRisk)}`);
        console.log(`  Average Lighting Score: ${Math.round(item.avgLighting)}`);
      });
      
      // Create geospatial indexes for better performance
      await CrimeData.collection.createIndex({ location: "2dsphere" });
      console.log('✅ Created geospatial index');
      
    } else {
      console.log('⚠️  No data to import. Please check CSV files.');
    }
    
  } catch (error) {
    console.error('❌ Error importing crime data:', error);
  } finally {
    mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
};

// Run the import
importAllData();
