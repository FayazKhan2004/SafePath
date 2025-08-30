/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Latitude of first point
 * @param {number} lon1 - Longitude of first point  
 * @param {number} lat2 - Latitude of second point
 * @param {number} lon2 - Longitude of second point
 * @returns {number} Distance in kilometers
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Check if a point is within a radius of another point
 * @param {number} lat1 - Latitude of center point
 * @param {number} lon1 - Longitude of center point
 * @param {number} lat2 - Latitude of test point
 * @param {number} lon2 - Longitude of test point
 * @param {number} radius - Radius in kilometers
 * @returns {boolean} True if within radius
 */
const isWithinRadius = (lat1, lon1, lat2, lon2, radius) => {
  return calculateDistance(lat1, lon1, lat2, lon2) <= radius;
};

/**
 * Generate a random point within a radius of a center point
 * @param {number} centerLat - Center latitude
 * @param {number} centerLon - Center longitude
 * @param {number} radiusKm - Radius in kilometers
 * @returns {Object} Object with lat and lng properties
 */
const getRandomPointInRadius = (centerLat, centerLon, radiusKm) => {
  const R = 6371; // Earth's radius in km
  const radiusInDegrees = radiusKm / R;
  
  const u = Math.random();
  const v = Math.random();
  const w = radiusInDegrees * Math.sqrt(u);
  const t = 2 * Math.PI * v;
  const x = w * Math.cos(t);
  const y = w * Math.sin(t);
  
  const newLat = centerLat + (y * 180) / Math.PI;
  const newLon = centerLon + (x * 180) / Math.PI / Math.cos(centerLat * Math.PI / 180);
  
  return { lat: newLat, lng: newLon };
};

/**
 * Find nearby locations using MongoDB geospatial query
 * @param {Object} model - Mongoose model
 * @param {number} longitude - Longitude of center point
 * @param {number} latitude - Latitude of center point
 * @param {number} maxDistance - Maximum distance in meters
 * @param {number} limit - Maximum number of results
 * @returns {Promise<Array>} Array of nearby locations
 */
const findNearbyLocations = async (model, longitude, latitude, maxDistance = 5000, limit = 50) => {
  return await model.aggregate([
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [longitude, latitude]
        },
        distanceField: "distance",
        maxDistance: maxDistance,
        spherical: true
      }
    },
    { $limit: limit }
  ]);
};

/**
 * Calculate bounding box coordinates for a center point and radius
 * @param {number} centerLat - Center latitude
 * @param {number} centerLon - Center longitude
 * @param {number} radiusKm - Radius in kilometers
 * @returns {Object} Bounding box with min/max lat/lng
 */
const getBoundingBox = (centerLat, centerLon, radiusKm) => {
  const R = 6371; // Earth's radius in km
  const radLat = centerLat * Math.PI / 180;
  const radLon = centerLon * Math.PI / 180;
  
  const deltaLat = radiusKm / R;
  const deltaLon = radiusKm / (R * Math.cos(radLat));
  
  const minLat = centerLat - deltaLat * 180 / Math.PI;
  const maxLat = centerLat + deltaLat * 180 / Math.PI;
  const minLon = centerLon - deltaLon * 180 / Math.PI;
  const maxLon = centerLon + deltaLon * 180 / Math.PI;
  
  return { minLat, maxLat, minLon, maxLon };
};

module.exports = {
  calculateDistance,
  isWithinRadius,
  getRandomPointInRadius,
  findNearbyLocations,
  getBoundingBox
};
