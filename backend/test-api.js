const axios = require('axios');

const API_BASE = 'http://localhost:3000/api/v1';

// Test configuration
const testUser = {
  name: 'Test User',
  email: 'testuser@example.com',
  password: 'password123',
  phone: '+91-9876543210'
};

let authToken = '';

// Helper function for API calls
const apiCall = async (method, endpoint, data = null, headers = {}) => {
  try {
    const config = {
      method,
      url: `${API_BASE}${endpoint}`,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    return { 
      success: false, 
      error: error.response?.data || error.message,
      status: error.response?.status || 0
    };
  }
};

// Test functions
const testHealthCheck = async () => {
  console.log('\n🏥 Testing Health Check...');
  const result = await apiCall('GET', '/health');
  console.log('Result:', result);
  return result.success;
};

const testUserRegistration = async () => {
  console.log('\n👤 Testing User Registration...');
  const result = await apiCall('POST', '/auth/register', testUser);
  console.log('Result:', result);
  return result.success;
};

const testUserLogin = async () => {
  console.log('\n🔐 Testing User Login...');
  const result = await apiCall('POST', '/auth/login', {
    email: testUser.email,
    password: testUser.password
  });
  
  if (result.success && result.data.token) {
    authToken = result.data.token;
    console.log('✅ Login successful, token saved');
  }
  console.log('Result:', result);
  return result.success;
};

const testCrimeStats = async () => {
  console.log('\n📊 Testing Crime Statistics...');
  const result = await apiCall('GET', '/crime/stats');
  console.log('Result:', result);
  return result.success;
};

const testRiskAnalysis = async () => {
  console.log('\n⚠️ Testing Risk Analysis...');
  const result = await apiCall('POST', '/crime/risk', {
    latitude: 12.9716,
    longitude: 77.5946,
    radius: 2
  });
  console.log('Result:', result);
  return result.success;
};

const testRouteAnalysis = async () => {
  console.log('\n🛣️ Testing Route Analysis...');
  if (!authToken) {
    console.log('❌ No auth token available');
    return false;
  }

  const result = await apiCall('POST', '/routes/analyze', {
    waypoints: [
      { latitude: 12.9716, longitude: 77.5946 },
      { latitude: 12.9800, longitude: 77.6000 }
    ]
  }, {
    'Authorization': `Bearer ${authToken}`
  });
  console.log('Result:', result);
  return result.success;
};

const testAIAnalysis = async () => {
  console.log('\n🤖 Testing AI Analysis...');
  if (!authToken) {
    console.log('❌ No auth token available');
    return false;
  }

  const result = await apiCall('POST', '/ai/analyze', {
    context: 'Walking alone at night near MG Road, Bangalore',
    location: {
      latitude: 12.9716,
      longitude: 77.5946
    },
    timeOfDay: 'night',
    scenario: 'walking_alone'
  }, {
    'Authorization': `Bearer ${authToken}`
  });
  console.log('Result:', result);
  return result.success;
};

const testEmergencyAlert = async () => {
  console.log('\n🚨 Testing Emergency Alert...');
  if (!authToken) {
    console.log('❌ No auth token available');
    return false;
  }

  const result = await apiCall('POST', '/emergency/alert', {
    location: {
      latitude: 12.9716,
      longitude: 77.5946
    },
    emergencyType: 'personal_threat',
    message: 'Test emergency alert'
  }, {
    'Authorization': `Bearer ${authToken}`
  });
  console.log('Result:', result);
  return result.success;
};

// Main test runner
const runAllTests = async () => {
  console.log('🚀 Starting Smart Guardian API Tests...\n');
  console.log('='.repeat(50));

  const tests = [
    { name: 'Health Check', fn: testHealthCheck },
    { name: 'User Registration', fn: testUserRegistration },
    { name: 'User Login', fn: testUserLogin },
    { name: 'Crime Statistics', fn: testCrimeStats },
    { name: 'Risk Analysis', fn: testRiskAnalysis },
    { name: 'Route Analysis', fn: testRouteAnalysis },
    { name: 'AI Analysis', fn: testAIAnalysis },
    { name: 'Emergency Alert', fn: testEmergencyAlert }
  ];

  let passed = 0;
  let failed = 0;

  for (const test of tests) {
    try {
      const result = await test.fn();
      if (result) {
        console.log(`✅ ${test.name} - PASSED`);
        passed++;
      } else {
        console.log(`❌ ${test.name} - FAILED`);
        failed++;
      }
    } catch (error) {
      console.log(`❌ ${test.name} - ERROR:`, error.message);
      failed++;
    }
    
    // Wait between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log('\n' + '='.repeat(50));
  console.log(`📊 Test Results: ${passed} passed, ${failed} failed`);
  console.log(`🎯 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`);

  if (passed === tests.length) {
    console.log('🎉 All tests passed! Smart Guardian API is working perfectly!');
  } else {
    console.log('⚠️ Some tests failed. Check the logs above for details.');
  }
};

// Run the tests
runAllTests().catch(console.error);
