/**
 * Test file for location utilities
 * This file can be run to verify the distance calculations work correctly
 */

import {
    calculateDistance,
    calculateTravelTime,
    formatDistance,
    formatTravelTime,
} from '../src/utils/locationUtils';

// Test coordinates (Delhi area)
const userLocation = { latitude: 28.6139, longitude: 77.2090 };
const hospital = { latitude: 28.6189, longitude: 77.2120 };
const policeStation = { latitude: 28.6089, longitude: 77.2170 };

console.log('=== Distance Calculation Tests ===');

// Test 1: Distance to hospital
const distanceToHospital = calculateDistance(userLocation, hospital);
console.log(`Distance to hospital: ${formatDistance(distanceToHospital)}`);
console.log(`Travel time to hospital: ${formatTravelTime(calculateTravelTime(distanceToHospital))}`);

// Test 2: Distance to police station
const distanceToPolice = calculateDistance(userLocation, policeStation);
console.log(`Distance to police station: ${formatDistance(distanceToPolice)}`);
console.log(`Travel time to police station: ${formatTravelTime(calculateTravelTime(distanceToPolice))}`);

// Test 3: Short distance (should show in meters)
const nearbyLocation = { latitude: 28.6144, longitude: 77.2095 };
const shortDistance = calculateDistance(userLocation, nearbyLocation);
console.log(`Short distance: ${formatDistance(shortDistance)}`);
console.log(`Short travel time: ${formatTravelTime(calculateTravelTime(shortDistance))}`);

console.log('=== Tests Complete ===');
