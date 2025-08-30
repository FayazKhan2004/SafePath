/**
 * Utility functions for location-related calculations
 */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Calculate the distance between two coordinates using the Haversine formula
 * @param from - Starting coordinates
 * @param to - Destination coordinates
 * @returns Distance in kilometers
 */
export function calculateDistance(from: Coordinates, to: Coordinates): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRad(to.latitude - from.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.latitude)) *
      Math.cos(toRad(to.latitude)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  
  return Math.round(distance * 100) / 100; // Round to 2 decimal places
}

/**
 * Convert degrees to radians
 */
function toRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Format distance for display
 * @param distance - Distance in kilometers
 * @returns Formatted distance string
 */
export function formatDistance(distance: number): string {
  if (distance < 1) {
    return `${Math.round(distance * 1000)}m`;
  }
  return `${distance}km`;
}

/**
 * Calculate estimated travel time (assuming average walking speed of 5 km/h)
 * @param distance - Distance in kilometers
 * @returns Estimated time in minutes
 */
export function calculateTravelTime(distance: number): number {
  const walkingSpeedKmH = 5; // Average walking speed
  const timeInHours = distance / walkingSpeedKmH;
  return Math.round(timeInHours * 60); // Convert to minutes
}

/**
 * Format travel time for display
 * @param timeInMinutes - Time in minutes
 * @returns Formatted time string
 */
export function formatTravelTime(timeInMinutes: number): string {
  if (timeInMinutes < 60) {
    return `${timeInMinutes} min walk`;
  }
  const hours = Math.floor(timeInMinutes / 60);
  const minutes = timeInMinutes % 60;
  return `${hours}h ${minutes}m walk`;
}
