import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

// Import UI components and theme
import {
  darkMapStyle,
  lightMapStyle,
  useTheme,
  SafetyInfo,
} from '../../../src/ui';

import { useSafetyData } from '../../../src/hooks/useSafety';
import { testBackendConnection, testCrimeAPI } from '../../../src/utils/apiTest';

// Import location utilities
import {
  calculateDistance,
  calculateTravelTime,
  formatDistance,
  formatTravelTime,
} from '../../../src/utils/locationUtils';

const { width, height } = Dimensions.get('window');

interface LocationData {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface SearchResult {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distance?: number;
  travelTime?: number;
}

export default function Dashboard() {
  const mapRef = useRef<MapView>(null);
  const theme = useTheme();

  const [userLocation, setUserLocation] = useState<LocationData | null>(null);
  const [currentRegion, setCurrentRegion] = useState<LocationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<SearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Add safety data hook
  const { safetyData, error: safetyError, refreshSafetyData } = useSafetyData(userLocation);

  useEffect(() => {
    initializeLocation();
    
    // Test API connection
    testBackendConnection().then(result => {
      console.log('Backend connection test:', result);
    });
  }, []);

  const initializeLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Location permission is required to show your current location and provide safety features.',
          [
            { text: 'OK', onPress: () => setLoading(false) }
          ]
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const initialRegion: LocationData = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };

      setUserLocation(initialRegion);
      setCurrentRegion(initialRegion);

    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Error', 'Unable to get your current location.');
    } finally {
      setLoading(false);
    }
  };

  const handleLocationSelect = (result: SearchResult) => {
    const newRegion: LocationData = {
      latitude: result.latitude,
      longitude: result.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
    
    // Calculate distance and travel time if user location is available
    let updatedResult = { ...result };
    if (userLocation) {
      const distance = calculateDistance(
        { latitude: userLocation.latitude, longitude: userLocation.longitude },
        { latitude: result.latitude, longitude: result.longitude }
      );
      const travelTime = calculateTravelTime(distance);
      
      updatedResult = {
        ...result,
        distance,
        travelTime,
      };
    }
    
    setCurrentRegion(newRegion);
    mapRef.current?.animateToRegion(newRegion, 1000);
    setSearchQuery(result.name);
    setShowSearchResults(false);
    setSelectedPlace(updatedResult);
    Keyboard.dismiss();
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    
    if (query.length < 2) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    setIsSearching(true);
    
    try {
      // Use Google Places API Text Search
      const apiKey = 'AIzaSyAA42wFnr70JDX28ml0mhsDl7Q_gbrCzu4';
      const location = userLocation ? `${userLocation.latitude},${userLocation.longitude}` : '28.6139,77.2090';
      const radius = '50000'; // 50km radius
      
      const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&location=${location}&radius=${radius}&key=${apiKey}`;
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK' && data.results) {
        const places: SearchResult[] = data.results.slice(0, 5).map((place: any, index: number) => {
          const placeLocation = {
            latitude: place.geometry.location.lat,
            longitude: place.geometry.location.lng,
          };
          
          let distance = 0;
          let travelTime = 0;
          
          if (userLocation) {
            distance = calculateDistance(
              { latitude: userLocation.latitude, longitude: userLocation.longitude },
              placeLocation
            );
            travelTime = calculateTravelTime(distance);
          }
          
          return {
            id: place.place_id || `place-${index}`,
            name: place.name,
            address: place.formatted_address || place.vicinity || '',
            latitude: placeLocation.latitude,
            longitude: placeLocation.longitude,
            distance,
            travelTime,
          };
        });
        
        setSearchResults(places);
        setShowSearchResults(places.length > 0);
      } else {
        // Fallback to mock data if API fails
        const mockResults: SearchResult[] = [
          {
            id: '1',
            name: 'Hospital',
            address: 'Emergency Medical Center, City Hospital',
            latitude: userLocation?.latitude ? userLocation.latitude + 0.005 : 28.6189,
            longitude: userLocation?.longitude ? userLocation.longitude + 0.003 : 77.2120,
          },
          {
            id: '2',
            name: 'Police Station',
            address: 'Central Police Station, Downtown',
            latitude: userLocation?.latitude ? userLocation.latitude - 0.008 : 28.6089,
            longitude: userLocation?.longitude ? userLocation.longitude + 0.008 : 77.2170,
          },
          {
            id: '3',
            name: 'Fire Station',
            address: 'Fire Department Station 1',
            latitude: userLocation?.latitude ? userLocation.latitude + 0.012 : 28.6259,
            longitude: userLocation?.longitude ? userLocation.longitude - 0.005 : 77.2040,
          },
        ].filter(place => 
          place.name.toLowerCase().includes(query.toLowerCase()) ||
          place.address.toLowerCase().includes(query.toLowerCase())
        );

        // Add distance calculations for mock data
        const placesWithDistance = mockResults.map(place => {
          let distance = 0;
          let travelTime = 0;
          
          if (userLocation) {
            distance = calculateDistance(
              { latitude: userLocation.latitude, longitude: userLocation.longitude },
              { latitude: place.latitude, longitude: place.longitude }
            );
            travelTime = calculateTravelTime(distance);
          }
          
          return {
            ...place,
            distance,
            travelTime,
          };
        });

        setSearchResults(placesWithDistance);
        setShowSearchResults(placesWithDistance.length > 0);
      }
    } catch (error) {
      console.error('Search error:', error);
      setSearchResults([]);
      setShowSearchResults(false);
    } finally {
      setIsSearching(false);
    }
  };

  const returnToUserLocation = () => {
    if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion(userLocation, 1000);
      setCurrentRegion(userLocation);
    }
  };

  const resetMapOrientation = () => {
    if (mapRef.current && currentRegion) {
      mapRef.current.animateToRegion(currentRegion, 1000);
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.tint} />
        <Text style={[styles.loadingText, { color: theme.colors.text.primary }]}>
          Getting your location...
        </Text>
      </View>
    );
  }

  const mapStyle = theme.dark ? darkMapStyle : lightMapStyle;

  return (
    <View style={styles.container}>
      {/* Map View */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        customMapStyle={mapStyle}
        initialRegion={userLocation || {
          latitude: 28.6139,
          longitude: 77.2090,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        loadingEnabled
        onRegionChangeComplete={(region) => setCurrentRegion(region)}
        onUserLocationChange={(event) => {
          if (event.nativeEvent.coordinate) {
            const { latitude, longitude } = event.nativeEvent.coordinate;
            const newLocation = {
              latitude,
              longitude,
              latitudeDelta: 0.02,
              longitudeDelta: 0.02,
            };
            setUserLocation(newLocation);
          }
        }}
      >
        {selectedPlace && (
          <Marker
            coordinate={{
              latitude: selectedPlace.latitude,
              longitude: selectedPlace.longitude,
            }}
            title={selectedPlace.name}
            description={selectedPlace.address}
          />
        )}
      </MapView>

      {/* Overlay UI */}
      <SafeAreaView style={styles.overlayContainer}>
        {/* Top Section with Search and Compass */}
        <View style={[styles.topSection, { 
          backgroundColor: theme.colors.background + '00',
          backdropFilter: 'blur(10px)',
        }]}>
          <View style={styles.topRow}>
            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <View style={[styles.searchInputContainer, {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
                ...theme.shadows.sm,
              }]}>
                <Ionicons name="search" size={20} color={theme.colors.text.secondary} style={styles.searchIcon} />
                <TextInput
                  style={[styles.searchInput, {
                    color: theme.colors.text.primary,
                  }]}
                  placeholder="Search places..."
                  placeholderTextColor={theme.colors.text.secondary}
                  value={searchQuery}
                  onChangeText={handleSearch}
                  onFocus={() => setShowSearchResults(searchResults.length > 0)}
                  onBlur={() => setTimeout(() => setShowSearchResults(false), 150)}
                  returnKeyType="search"
                />
                {isSearching ? (
                  <ActivityIndicator size="small" color={theme.colors.tint} style={styles.searchLoading} />
                ) : searchQuery.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                      setShowSearchResults(false);
                      setSelectedPlace(null);
                    }}
                    style={styles.clearButton}
                  >
                    <Ionicons name="close-circle" size={20} color={theme.colors.text.secondary} />
                  </TouchableOpacity>
                ) : null}
              </View>
              
              {/* Search Results */}
              {showSearchResults && searchResults.length > 0 && (
                <View style={[styles.searchResultsContainer, {
                  backgroundColor: theme.colors.card,
                  borderColor: theme.colors.border,
                  ...theme.shadows.md,
                }]}>
                  <FlatList
                    data={searchResults}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={[styles.searchResultItem, {
                          borderBottomColor: theme.colors.border + '50',
                        }]}
                        onPress={() => handleLocationSelect(item)}
                        activeOpacity={0.7}
                      >
                        <View style={[styles.searchResultIcon, {
                          backgroundColor: theme.colors.tint + '15',
                        }]}>
                          <Ionicons name="location-outline" size={16} color={theme.colors.tint} />
                        </View>
                        <View style={styles.searchResultText}>
                          <Text style={[styles.searchResultName, { color: theme.colors.text.primary }]}>
                            {item.name}
                          </Text>
                          <Text style={[styles.searchResultAddress, { color: theme.colors.text.secondary }]}>
                            {item.address}
                          </Text>
                          {item.distance !== undefined && item.distance > 0 && (
                            <View style={styles.distanceContainer}>
                              <Ionicons name="walk" size={12} color={theme.colors.tint} />
                              <Text style={[styles.distanceText, { color: theme.colors.tint }]}>
                                {formatDistance(item.distance)} • {formatTravelTime(item.travelTime || 0)}
                              </Text>
                            </View>
                          )}
                        </View>
                      </TouchableOpacity>
                    )}
                    scrollEnabled={false}
                    nestedScrollEnabled={false}
                  />
                </View>
              )}
            </View>

            {/* Compass Button - Always visible for north orientation */}
            <TouchableOpacity
              style={[styles.compassButton, {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
                ...theme.shadows.sm,
              }]}
              onPress={resetMapOrientation}
              activeOpacity={0.7}
            >
              <Ionicons 
                name="compass" 
                size={24} 
                color={theme.colors.text.primary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Safety Information Panel - Below Search Bar */}
        <SafetyInfo 
          safetyData={safetyData} 
          style={styles.safetyInfoPanel} 
        />

        {/* Location Button */}
        {userLocation && (
          <TouchableOpacity
            style={[styles.locationButton, {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.border,
              ...theme.shadows.md,
            }]}
            onPress={returnToUserLocation}
            activeOpacity={0.7}
          >
            <Ionicons name="locate" size={24} color={theme.colors.tint} />
          </TouchableOpacity>
        )}

        {/* Selected Place Info Panel */}
        {selectedPlace && (
          <View style={[styles.placeInfoPanel, {
            backgroundColor: theme.colors.card,
            borderColor: theme.colors.border,
            ...theme.shadows.lg,
          }]}>
            <View style={styles.placeInfoHeader}>
              <View style={styles.placeInfoContent}>
                <Text style={[styles.placeInfoName, { color: theme.colors.text.primary }]}>
                  {selectedPlace.name}
                </Text>
                <Text style={[styles.placeInfoAddress, { color: theme.colors.text.secondary }]}>
                  {selectedPlace.address}
                </Text>
                {selectedPlace.distance !== undefined && selectedPlace.distance > 0 && (
                  <View style={styles.placeInfoDistance}>
                    <Ionicons name="location" size={16} color={theme.colors.tint} />
                    <Text style={[styles.placeInfoDistanceText, { color: theme.colors.tint }]}>
                      {formatDistance(selectedPlace.distance)} away • {formatTravelTime(selectedPlace.travelTime || 0)}
                    </Text>
                  </View>
                )}
              </View>
              <TouchableOpacity
                onPress={() => {
                  setSelectedPlace(null);
                  setSearchQuery('');
                }}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={20} color={theme.colors.text.secondary} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    width,
    height,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  overlayContainer: {
    position: 'absolute',
    top: -10,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'box-none',
  },
  topSection: {
    paddingHorizontal: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  searchContainer: {
    flex: 1,
    position: 'relative',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    height: 48,
    paddingHorizontal: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    height: '100%',
  },
  clearButton: {
    marginLeft: 8,
  },
  searchLoading: {
    marginLeft: 8,
  },
  searchResultsContainer: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    borderRadius: 12,
    borderWidth: 1,
    maxHeight: 200,
    zIndex: 1000,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  searchResultIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchResultText: {
    flex: 1,
    marginLeft: 12,
  },
  searchResultName: {
    fontSize: 16,
    fontWeight: '500',
  },
  searchResultAddress: {
    fontSize: 14,
    marginTop: 2,
  },
  distanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  distanceText: {
    fontSize: 12,
    marginLeft: 4,
    fontWeight: '500',
  },
  compassButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
  },

  locationButton: {
    position: 'absolute',
    right: 16,
    bottom: 15, // Above the tab bar
    width: 50,
    height: 50,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'auto',
  },

  // Place Info Panel Styles
  placeInfoPanel: {
    position: 'absolute',
    bottom: 80, // Above the location button
    left: 16,
    right: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    pointerEvents: 'auto',
  },
  placeInfoHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  placeInfoContent: {
    flex: 1,
  },
  placeInfoName: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  placeInfoAddress: {
    fontSize: 14,
    marginBottom: 8,
    lineHeight: 20,
  },
  placeInfoDistance: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeInfoDistanceText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },

  // Safety Info Panel Styles
  safetyInfoPanel: {
    position: 'absolute',
    top: 120, // Below the search bar
    left: 16,
    right: 16,
    pointerEvents: 'auto',
  },
});