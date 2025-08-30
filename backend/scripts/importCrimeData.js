const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const CrimeData = require('./src/models/CrimeData');
const connectDB = require('./src/config/database');
const logger = require('./src/utils/logger');

const importCrimeData = async () => {
  try {
    // Connect to database
    await connectDB();
    
    logger.info('🔄 Starting crime data import...');

    // Clear existing data (optional)
    // await CrimeData.deleteMany({});

    let importedCount = 0;

    // Import Bangalore crime data with lighting
    const bengaluruFile = path.join(__dirname, 'data/bengaluru_crime_lighting.csv');
    if (fs.existsSync(bengaluruFile)) {
      await new Promise((resolve, reject) => {
        fs.createReadStream(bengaluruFile)
          .pipe(csv())
          .on('data', async (row) => {
            try {
              const crimeData = new CrimeData({
                location: {
                  coordinates: [parseFloat(row.lng), parseFloat(row.lat)],
                  district: 'Bengaluru',
                  area: 'Bengaluru City'
                },
                crimeType: 'theft', // Default type, can be enhanced based on data
                crimeCount: parseInt(row.crime_count) || 1,
                severity: getCrimeSeverity(parseInt(row.crime_count)),
                timeOfDay: getRandomTimeOfDay(),
                dayOfWeek: getRandomDayOfWeek(),
                lightingScore: parseInt(row.lighting_score) || 5,
                historicalIncidents: parseInt(row.historical_incidents) || 0,
                source: 'historical_data',
                isVerified: true,
                verificationScore: 0.8,
                reportedDate: getRandomDateInPast(365)
              });

              await crimeData.save();
              importedCount++;
              
              if (importedCount % 100 === 0) {
                logger.info(`Imported ${importedCount} records...`);
              }
            } catch (error) {
              logger.error('Error importing row:', error);
            }
          })
          .on('end', () => {
            logger.info(`✅ Imported ${importedCount} records from bengaluru_crime_lighting.csv`);
            resolve();
          })
          .on('error', reject);
      });
    }

    // Import Bengaluru crime statistics
    const crimeStatsFile = path.join(__dirname, 'data/Benguluru_crime.csv');
    if (fs.existsSync(crimeStatsFile)) {
      await new Promise((resolve, reject) => {
        const crimeRows = [];
        fs.createReadStream(crimeStatsFile)
          .pipe(csv())
          .on('data', (row) => {
            crimeRows.push(row);
          })
          .on('end', async () => {
            try {
              for (const row of crimeRows) {
                const crimeType = mapCrimeType(row['Type of Crime']);
                const reported2023 = parseInt(row['2023 Reported']) || 0;
                
                if (reported2023 > 0) {
                  // Create multiple records based on reported count
                  const recordsToCreate = Math.min(reported2023, 50); // Limit for demo
                  
                  for (let i = 0; i < recordsToCreate; i++) {
                    const crimeData = new CrimeData({
                      location: {
                        coordinates: [
                          77.5946 + (Math.random() - 0.5) * 0.5, // Random within Bengaluru bounds
                          12.9716 + (Math.random() - 0.5) * 0.5
                        ],
                        district: 'Bengaluru',
                        area: 'Bengaluru City'
                      },
                      crimeType,
                      severity: getCrimeSeverityFromType(crimeType),
                      timeOfDay: getRandomTimeOfDay(),
                      dayOfWeek: getRandomDayOfWeek(),
                      lightingScore: Math.floor(Math.random() * 11),
                      crowdDensity: getRandomCrowdDensity(),
                      source: 'official',
                      isVerified: true,
                      verificationScore: 0.9,
                      reportedDate: getRandomDateInYear(2023)
                    });

                    await crimeData.save();
                    importedCount++;
                  }
                }
              }
              
              logger.info(`✅ Imported additional records from Benguluru_crime.csv`);
              resolve();
            } catch (error) {
              reject(error);
            }
          })
          .on('error', reject);
      });
    }

    // Import district-wise crime data
    const districtFile = path.join(__dirname, 'data/ka_ipc_crimes_district_2024.csv');
    if (fs.existsSync(districtFile)) {
      await new Promise((resolve, reject) => {
        const districtRows = [];
        fs.createReadStream(districtFile)
          .pipe(csv())
          .on('data', (row) => {
            districtRows.push(row);
          })
          .on('end', async () => {
            try {
              for (const row of districtRows) {
                if (!row['DISTRICT/UNITS'] || row['DISTRICT/UNITS'].includes('Commissionerates')) {
                  continue;
                }

                const district = row['DISTRICT/UNITS'];
                const crimeTypes = [
                  { type: 'murder', count: parseInt(row['MURDER']) || 0 },
                  { type: 'rape', count: parseInt(row['RAPE']) || 0 },
                  { type: 'robbery', count: parseInt(row['ROBBERY']) || 0 },
                  { type: 'theft', count: parseInt(row['THEFT']) || 0 },
                  { type: 'cyber_crime', count: parseInt(row['CYBER CRIME']) || 0 }
                ];

                for (const crimeTypeData of crimeTypes) {
                  if (crimeTypeData.count > 0) {
                    const recordsToCreate = Math.min(crimeTypeData.count, 10); // Limit for demo
                    
                    for (let i = 0; i < recordsToCreate; i++) {
                      const coordinates = getDistrictCoordinates(district);
                      
                      const crimeData = new CrimeData({
                        location: {
                          coordinates: [
                            coordinates.lng + (Math.random() - 0.5) * 0.1,
                            coordinates.lat + (Math.random() - 0.5) * 0.1
                          ],
                          district,
                          area: district
                        },
                        crimeType: crimeTypeData.type,
                        severity: getCrimeSeverityFromType(crimeTypeData.type),
                        timeOfDay: getRandomTimeOfDay(),
                        dayOfWeek: getRandomDayOfWeek(),
                        lightingScore: Math.floor(Math.random() * 11),
                        crowdDensity: getRandomCrowdDensity(),
                        source: 'official',
                        isVerified: true,
                        verificationScore: 0.95,
                        reportedDate: getRandomDateInYear(2024)
                      });

                      await crimeData.save();
                      importedCount++;
                    }
                  }
                }
              }
              
              logger.info(`✅ Imported district-wise crime data`);
              resolve();
            } catch (error) {
              reject(error);
            }
          })
          .on('error', reject);
      });
    }

    logger.info(`🎉 Crime data import completed! Total records imported: ${importedCount}`);
    process.exit(0);

  } catch (error) {
    logger.error('Error importing crime data:', error);
    process.exit(1);
  }
};

// Helper functions
function getCrimeSeverity(crimeCount) {
  if (crimeCount >= 8) return 'very_high';
  if (crimeCount >= 5) return 'high';
  if (crimeCount >= 2) return 'medium';
  return 'low';
}

function getCrimeSeverityFromType(crimeType) {
  const highSeverityTypes = ['murder', 'rape', 'attempt_to_murder', 'dacoity'];
  const mediumSeverityTypes = ['robbery', 'assault', 'harassment'];
  
  if (highSeverityTypes.includes(crimeType)) return 'very_high';
  if (mediumSeverityTypes.includes(crimeType)) return 'high';
  return 'medium';
}

function mapCrimeType(originalType) {
  const mapping = {
    'Murder': 'murder',
    'Murder (Gain)': 'murder',
    'Dacoity': 'dacoity',
    'Robbery': 'robbery',
    'Chain Snatching': 'chain_snatching',
    'HBT (Day)': 'burglary_day',
    'HBT( Night)': 'burglary_night',
    'House Thefts': 'house_theft',
    'Servant Thefts': 'servant_theft'
  };
  
  return mapping[originalType] || 'theft';
}

function getRandomTimeOfDay() {
  const times = ['morning', 'afternoon', 'evening', 'night'];
  return times[Math.floor(Math.random() * times.length)];
}

function getRandomDayOfWeek() {
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  return days[Math.floor(Math.random() * days.length)];
}

function getRandomCrowdDensity() {
  const densities = ['very_low', 'low', 'medium', 'high', 'very_high'];
  return densities[Math.floor(Math.random() * densities.length)];
}

function getRandomDateInPast(days) {
  const now = new Date();
  const pastDate = new Date(now.getTime() - Math.random() * days * 24 * 60 * 60 * 1000);
  return pastDate;
}

function getRandomDateInYear(year) {
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function getDistrictCoordinates(district) {
  // Approximate coordinates for major Karnataka districts
  const coordinates = {
    'Bengaluru City': { lat: 12.9716, lng: 77.5946 },
    'Mysuru City': { lat: 12.2958, lng: 76.6394 },
    'Hubballi Dharwad City': { lat: 15.3647, lng: 75.1240 },
    'Mangaluru City': { lat: 12.9141, lng: 74.8560 },
    'Belagavi City': { lat: 15.8497, lng: 74.4977 },
    'Kalaburagi City': { lat: 17.3297, lng: 76.8343 },
    'Bengaluru Dist': { lat: 12.9716, lng: 77.5946 }
  };
  
  return coordinates[district] || { lat: 12.9716, lng: 77.5946 }; // Default to Bengaluru
}

// Run the import
if (require.main === module) {
  importCrimeData();
}

module.exports = { importCrimeData };
