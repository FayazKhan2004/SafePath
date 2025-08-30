import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Dimensions, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Button } from '../../../src/ui';
// Mock data based on the web version
const routesData = [
    {
      id: 1,
      name: 'Safest Route',
      duration: '22 min',
      distance: '1.2 miles',
      safetyScore: 92,
      type: 'safest',
      color: '#22c55e', // green
      path: [
        { latitude: 37.78825, longitude: -122.4324 },
        { latitude: 37.789, longitude: -122.434 },
        { latitude: 37.786, longitude: -122.436 },
        { latitude: 37.784, longitude: -122.433 },
        { latitude: 37.782, longitude: -122.431 },
        { latitude: 37.7749, longitude: -122.4194 },
      ]
    },
    {
      id: 2,
      name: 'Fastest Route',
      duration: '18 min',
      distance: '1.0 miles',
      safetyScore: 78,
      type: 'fastest',
      color: '#3b82f6', // blue
      path: [
        { latitude: 37.78825, longitude: -122.4324 },
        { latitude: 37.785, longitude: -122.428 },
        { latitude: 37.780, longitude: -122.425 },
        { latitude: 37.7749, longitude: -122.4194 },
      ]
    },
    {
      id: 3,
      name: 'Balanced Route',
      duration: '20 min',
      distance: '1.1 miles',
      safetyScore: 85,
      type: 'balanced',
      color: '#8b5cf6', // purple
      path: [
        { latitude: 37.78825, longitude: -122.4324 },
        { latitude: 37.787, longitude: -122.430 },
        { latitude: 37.782, longitude: -122.422 },
        { latitude: 37.778, longitude: -122.420 },
        { latitude: 37.7749, longitude: -122.4194 },
      ]
    },
];

const { height } = Dimensions.get('window');

export default function SafeNavigation() {
  const [destination, setDestination] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState(routesData[0]);
  
  const origin = { latitude: 37.78825, longitude: -122.4324 };
  const destinationCoords = { latitude: 37.7749, longitude: -122.4194 };

  const bottomSheetHeight = useSharedValue(height * 0.1);
  const animatedStyle = useAnimatedStyle(() => {
    return {
      height: bottomSheetHeight.value,
    };
  });

  const handleSearch = () => {
    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
      setShowRoutes(true);
      bottomSheetHeight.value = withTiming(height * 0.4);
    }, 1500);
  };

  type Route = {
    id: number;
    name: string;
    duration: string;
    distance: string;
    safetyScore: number;
    type: string;
    color: string;
    path: { latitude: number; longitude: number }[];
  };

  const renderRouteCard = ({ item }: { item: Route }) => {
    const isSelected = selectedRoute.id === item.id;
    return (
      <TouchableOpacity onPress={() => setSelectedRoute(item)}>
        <Animated.View style={[styles.routeCard, isSelected && {borderColor: item.color, borderWidth: 2}]}>
          <View style={[styles.routeColorBar, {backgroundColor: item.color}]} />
          <View style={styles.routeInfo}>
            <Text style={styles.routeName}>{item.name}</Text>
            <Text style={styles.routeDetails}>{item.duration} ({item.distance})</Text>
          </View>
          <View style={styles.safetyInfo}>
            <Feather name="shield" size={16} color={item.color} />
            <Text style={[styles.safetyScore, {color: item.color}]}>{item.safetyScore}</Text>
          </View>
        </Animated.View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Temporary placeholder for MapView */}
      <View style={[styles.map, { backgroundColor: '#e5e7eb', justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ fontSize: 18, color: '#6b7280' }}>Map View (Coming Soon)</Text>
        <Text style={{ fontSize: 14, color: '#9ca3af', marginTop: 5 }}>Setting up react-native-maps...</Text>
      </View>
      
      <MapView
        style={styles.map}
        initialRegion={{
          ...origin,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        }}
      >
        <Marker coordinate={origin} title="Start" pinColor="green" />
        <Marker coordinate={destinationCoords} title="End" pinColor="red" />
        {showRoutes && routesData.map(route => (
          <Polyline
            key={route.id}
            coordinates={route.path}
            strokeColor={route.color}
            strokeWidth={selectedRoute.id === route.id ? 6 : 3}
            zIndex={selectedRoute.id === route.id ? 1 : 0}
          />
        ))}
      </MapView>
     

      <Animated.View style={[styles.bottomSheet, animatedStyle]}>
        {!showRoutes ? (
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.input}
              placeholder="Where to?"
              value={destination}
              onChangeText={setDestination}
            />
            <Button 
              title={isLoading ? 'Searching...' : 'Search'}
              onPress={handleSearch} 
              disabled={isLoading}
            />
          </View>
        ) : (
          <>
            <FlatList
              data={routesData}
              renderItem={renderRouteCard}
              keyExtractor={item => item.id.toString()}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 10, paddingVertical: 20 }}
            />
            <Button 
              title="Start Navigation"
              onPress={() => {/* TODO: Implement navigation start */}}
              style={styles.startButton}
            />
          </>
        )}
        {isLoading && (
          <View style={styles.lottie}>
            <Text>Loading...</Text>
          </View>
          // <LottieView
            // source={require('../../../assets/animations/loading.json')} // Make sure to add a lottie file here
          //   autoPlay
          //   loop
          //   style={styles.lottie}
          // />
          
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { ...StyleSheet.absoluteFillObject },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 10,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 40,
    borderColor: '#e4e4e7',
    borderWidth: 1,
    borderRadius: 8,
    marginRight: 10,
    paddingLeft: 12,
    backgroundColor: '#f4f4f5'
  },
  lottie: {
    width: 100,
    height: 100,
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    marginTop: -50,
  },
  routeCard: {
    width: 180,
    height: 100,
    backgroundColor: '#f4f4f5',
    borderRadius: 15,
    marginHorizontal: 5,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  routeColorBar: {
    width: 10,
  },
  routeInfo: {
    padding: 10,
    flex: 1,
  },
  routeName: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  routeDetails: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 5,
  },
  safetyInfo: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  safetyScore: {
    marginLeft: 4,
    fontWeight: 'bold',
    fontSize: 12,
  },
  startButton: {
    marginTop: 20,
  }
});
