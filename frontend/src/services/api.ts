import ApiClient from './apiClient';
import { API_CONFIG } from '../config/api';

// Create singleton instance
const apiClient = new ApiClient(API_CONFIG.BASE_URL, API_CONFIG.TIMEOUT);

export default apiClient;
