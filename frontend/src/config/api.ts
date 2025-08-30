// API Configuration
export const API_CONFIG = {
  BASE_URL: __DEV__ ? 'http://10.20.2.120:3000' : 'https://your-production-url.com',
  API_VERSION: 'v1',
  TIMEOUT: 10000,
};

export const API_ENDPOINTS = {
  // Auth endpoints
  AUTH: {
    REGISTER: `/api/${API_CONFIG.API_VERSION}/auth/register`,
    LOGIN: `/api/${API_CONFIG.API_VERSION}/auth/login`,
    LOGOUT: `/api/${API_CONFIG.API_VERSION}/auth/logout`,
    REFRESH: `/api/${API_CONFIG.API_VERSION}/auth/refresh`,
    PROFILE: `/api/${API_CONFIG.API_VERSION}/auth/profile`,
  },
  
  // User endpoints
  USERS: {
    PROFILE: `/api/${API_CONFIG.API_VERSION}/users/profile`,
    UPDATE: `/api/${API_CONFIG.API_VERSION}/users/profile`,
    DELETE: `/api/${API_CONFIG.API_VERSION}/users/profile`,
  },
  
  // Route endpoints
  ROUTES: {
    ANALYZE: `/api/${API_CONFIG.API_VERSION}/routes/analyze`,
    SAFE: `/api/${API_CONFIG.API_VERSION}/routes/safe`,
    HISTORY: `/api/${API_CONFIG.API_VERSION}/routes/history`,
    START: `/api/${API_CONFIG.API_VERSION}/routes/start`,
    STOP: `/api/${API_CONFIG.API_VERSION}/routes/stop`,
  },
  
  // Emergency endpoints
  EMERGENCY: {
    TRIGGER: `/api/${API_CONFIG.API_VERSION}/emergency/trigger`,
    STATUS: `/api/${API_CONFIG.API_VERSION}/emergency/status`,
    CONTACTS: `/api/${API_CONFIG.API_VERSION}/emergency/contacts`,
  },
  
  // Crime endpoints
  CRIME: {
    DATA: `/api/${API_CONFIG.API_VERSION}/crime/data`,
    HOTSPOTS: `/api/${API_CONFIG.API_VERSION}/crime/hotspots`,
    REPORT: `/api/${API_CONFIG.API_VERSION}/crime/report`,
    ANALYSIS: `/api/${API_CONFIG.API_VERSION}/crime/analysis`,
  },
  
  // Guardian endpoints
  GUARDIANS: {
    LIST: `/api/${API_CONFIG.API_VERSION}/guardians`,
    ADD: `/api/${API_CONFIG.API_VERSION}/guardians`,
    REMOVE: `/api/${API_CONFIG.API_VERSION}/guardians`,
    LOCATIONS: `/api/${API_CONFIG.API_VERSION}/guardians/locations`,
  },
  
  // Report endpoints
  REPORTS: {
    CREATE: `/api/${API_CONFIG.API_VERSION}/reports`,
    LIST: `/api/${API_CONFIG.API_VERSION}/reports`,
    DETAILS: `/api/${API_CONFIG.API_VERSION}/reports`,
  },
  
  // AI endpoints
  AI: {
    ANALYZE: `/api/${API_CONFIG.API_VERSION}/ai/analyze`,
    PREDICT: `/api/${API_CONFIG.API_VERSION}/ai/predict`,
    SUGGESTIONS: `/api/${API_CONFIG.API_VERSION}/ai/suggestions`,
  },
};

// Build full URL
export const buildApiUrl = (endpoint: string): string => {
  return `${API_CONFIG.BASE_URL}${endpoint}`;
};
