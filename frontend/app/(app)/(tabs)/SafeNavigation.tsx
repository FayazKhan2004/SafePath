"use client"

// Redesigned Safe/Balanced/Fast routing screen for Expo React Native.
// This creates a segmented control to surface three route modes and
// highlights the top route for each mode on the map. It keeps the same
// dependencies (expo-location, react-native-maps, reanimated).
import { Feather } from "@expo/vector-icons"
import { useMemo, useRef, useState, useEffect } from "react"
import {
  Dimensions,
  FlatList,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import MapView, { Marker, Polyline } from "react-native-maps"
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated"
import { SafeAreaView } from "react-native-safe-area-context"
import * as Location from "expo-location"
import { fetchSafeRoutes } from "../../../src/utils/api"

/**
 * Mock data (keep this as-is) - use your existing routesData here.
 * Ensure each route item has at least:
 * - id: number|string
 * - name: string
 * - duration: string (e.g., "24 min")
 * - distance: string (e.g., "12 km")
 * - safetyScore: number | string (e.g., 8 or "8/10")
 * - color: string (hex like "#0a7ea4" or named)
 * - path: { latitude: number, longitude: number }[]
 */

const { height } = Dimensions.get("window")

type Mode = "safe" | "balanced" | "fast"

export default function SafeNavigationRedesign() {
  const mapRef = useRef<MapView>(null)
  const [destination, setDestination] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [showRoutes, setShowRoutes] = useState(false)
  const [mode, setMode] = useState<Mode>("balanced")
  const [routesData, setRoutesData] = useState<any[]>([])
  const [currentLocation, setCurrentLocation] = useState<{latitude: number, longitude: number} | null>(null)
  const [destinationCoords, setDestinationCoords] = useState<{latitude: number, longitude: number} | null>(null)

  // Maintain previously selected route id per mode (so users can compare)
  const [selectedIds, setSelectedIds] = useState<Record<Mode, number | string | null>>({
    safe: null,
    balanced: null,
    fast: null,
  })

  // Bottom sheet animation
  const bottomSheetHeight = useSharedValue(height * 0.22)
  const animatedStyle = useAnimatedStyle(() => ({ height: bottomSheetHeight.value }))

  // Get initial location on component mount
  useEffect(() => {
    const getInitialLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync()
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({})
          setCurrentLocation({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude
          })
        }
      } catch (error) {
        console.error('Error getting initial location:', error)
      }
    }
    getInitialLocation()
  }, [])

  // Helpers to parse metrics in routesData without changing your mock format
  const parseMinutes = (duration: unknown) => {
    const m = String(duration || "").match(/\d+/)
    return m ? Number.parseInt(m[0], 10) : Number.MAX_SAFE_INTEGER
  }
  const parseSafety = (s: unknown) => {
    if (typeof s === "number") return s
    const m = String(s || "").match(/\d+/)
    return m ? Number.parseInt(m[0], 10) : 5
  }

  // Prepare scored list once
  const scored = useMemo(() => {
    const arr = routesData.map((r) => ({
      ...r,
      _minutes: parseMinutes(r.duration),
      _safety: parseSafety(r.safetyScore),
    }))
    const minMin = Math.min(...arr.map((r) => r._minutes || Number.MAX_SAFE_INTEGER))
    const maxMin = Math.max(...arr.map((r) => r._minutes || 0))
    const minSaf = Math.min(...arr.map((r) => r._safety || 0))
    const maxSaf = Math.max(...arr.map((r) => r._safety || 10))

    // Normalized helpers
    const n = {
      minutes: (m: number) => (maxMin === minMin ? 1 : (m - minMin) / (maxMin - minMin)),
      safety: (s: number) => (maxSaf === minSaf ? 1 : (s - minSaf) / (maxSaf - minSaf)),
    }

    const safeSorted = [...arr].sort((a, b) => b._safety - a._safety)
    const fastSorted = [...arr].sort((a, b) => a._minutes - b._minutes)
    // Balanced: weight safety and time equally (lower composite = better)
    const withBalanced = arr.map((r) => {
      const timeScore = n.minutes(r._minutes) // 0 best, 1 worst
      const safetyScore = 1 - n.safety(r._safety) // invert so 0 best, 1 worst
      return { ...r, _balanced: 0.5 * timeScore + 0.5 * safetyScore }
    })
    const balancedSorted = [...withBalanced].sort((a, b) => (a._balanced ?? 1) - (b._balanced ?? 1))

    return { safeSorted, fastSorted, balancedSorted }
  }, [routesData])

  const currentList = useMemo(() => {
    if (mode === "safe") return scored.safeSorted
    if (mode === "fast") return scored.fastSorted
    return scored.balancedSorted
  }, [mode, scored])

  const topRoute = currentList[0]

 const handleSearch = async () => {
  Keyboard.dismiss()
  if (!destination) return
  setIsLoading(true)

  try {
    // Get real current location
    const { status } = await Location.requestForegroundPermissionsAsync()
    if (status !== 'granted') {
      console.error('Location permission not granted')
      setIsLoading(false)
      return
    }

    const location = await Location.getCurrentPositionAsync({})
    const originCoords = { 
      latitude: location.coords.latitude, 
      longitude: location.coords.longitude 
    }

    // Store current location for map display
    setCurrentLocation(originCoords)

    const data = await fetchSafeRoutes(originCoords, destination)

    if (data?.success && data?.routes?.length) {
      setRoutesData(data.routes) // backend should return array of routes
      setShowRoutes(true)

      // Extract destination coordinates from the first route's last point
      const firstRoute = data.routes[0]
      if (firstRoute?.path?.length > 0) {
        const lastPoint = firstRoute.path[firstRoute.path.length - 1]
        setDestinationCoords(lastPoint)
      }

      bottomSheetHeight.value = withTiming(height * 0.5, { duration: 400 })

      if (mapRef.current) {
        mapRef.current.fitToCoordinates(
          [originCoords, ...data.routes.flatMap((r: any) => r.path)],
          {
            edgePadding: {
              top: 90,
              right: 50,
              bottom: Math.floor(height * 0.5),
              left: 50,
            },
            animated: true,
          },
        )
      }
    }
  } catch (e) {
    console.error("Error fetching routes", e)
  } finally {
    setIsLoading(false)
  }
}


  const handleRecenter = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status === "granted") {
        const loc = await Location.getCurrentPositionAsync({})
        const newLocation = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        }
        setCurrentLocation(newLocation)
        
        if (mapRef.current) {
          mapRef.current.animateToRegion(
            {
              ...newLocation,
              latitudeDelta: 0.005,
              longitudeDelta: 0.005,
            },
            800,
          )
        }
      }
    } catch (e) {
      console.log("Location error", e)
    }
  }

  const setSelectedForMode = (routeId: number | string) => {
    setSelectedIds((prev) => ({ ...prev, [mode]: routeId }))
  }

  const selectedIdForMode = selectedIds[mode]

  const renderRouteCard = ({ item }: { item: (typeof routesData)[0] & any }) => {
    const isSelected = item.id === selectedIdForMode || (!selectedIdForMode && topRoute && item.id === topRoute.id)
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Select ${item.name} route`}
        onPress={() => setSelectedForMode(item.id)}
        style={[styles.card, isSelected && { borderColor: item.color, borderWidth: 2 }]}
      >
        <View style={[styles.colorBar, { backgroundColor: item.color }]} />
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.name}
          </Text>

          <View style={styles.row}>
            <Feather name="clock" size={14} color="#52525b" />
            <Text style={styles.metaText}>{item.duration}</Text>
            <View style={{ width: 8 }} />
            <Feather name="navigation" size={14} color="#52525b" />
            <Text style={styles.metaText}>{item.distance}</Text>
          </View>

          <View style={[styles.badge, { borderColor: item.color }]}>
            <Feather name="shield" size={14} color={item.color} />
            <Text style={[styles.badgeText, { color: item.color }]}>{String(item.safetyScore)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    )
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: currentLocation?.latitude || 37.78825,
          longitude: currentLocation?.longitude || -122.4324,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        }}
        showsUserLocation
      >
        {currentLocation && (
          <Marker coordinate={currentLocation} title="Start" pinColor="green" />
        )}
        {destinationCoords && (
          <Marker coordinate={destinationCoords} title="End" pinColor="red" />
        )}
        {showRoutes &&
          routesData.map((route: any) => {
            const isTop = topRoute && route.id === topRoute.id
            const isSelected = selectedIdForMode ? route.id === selectedIdForMode : isTop
            return (
              <Polyline
                key={`${route.id}-${mode}`}
                coordinates={route.path}
                strokeColor={route.color}
                strokeWidth={isSelected ? 7 : 3}
                zIndex={isSelected ? 2 : 0}
              />
            )
          })}
      </MapView>

      {/* Top search bar */}
      <SafeAreaView style={styles.topOverlay}>
        <View style={styles.searchBar}>
          <Feather
            name="map-pin"
            size={18}
            color="#0a7ea4"
            style={{ marginHorizontal: 8 }}
            accessibilityElementsHidden
          />
          <TextInput
            style={styles.input}
            placeholder="Where to?"
            placeholderTextColor="#9ca3af"
            value={destination}
            onChangeText={setDestination}
            returnKeyType="search"
            onSubmitEditing={handleSearch}
          />
          <TouchableOpacity
            onPress={handleSearch}
            disabled={isLoading || !destination}
            style={[styles.cta, (!destination || isLoading) && { opacity: 0.5 }]}
          >
            {isLoading ? (
              <Feather name="loader" size={18} color="#fff" />
            ) : (
              <Feather name="search" size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Recenter floating button */}
      <TouchableOpacity
        style={styles.recenter}
        onPress={handleRecenter}
        accessibilityRole="button"
        accessibilityLabel="Recenter map"
      >
        <Feather name="crosshair" size={22} color="#18181b" />
      </TouchableOpacity>

      {/* Bottom sheet with segmented control */}
      <Animated.View style={[styles.sheet, animatedStyle]}>
        <View style={styles.grabber} accessible accessibilityLabel="Drag handle" />
        <View style={styles.segmented}>
          <SegmentButton icon="shield" label="Safe" active={mode === "safe"} onPress={() => setMode("safe")} />
          <SegmentButton
            icon="target"
            label="Balanced"
            active={mode === "balanced"}
            onPress={() => setMode("balanced")}
          />
          <SegmentButton icon="zap" label="Fast" active={mode === "fast"} onPress={() => setMode("fast")} />
        </View>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryTitle}>Top {mode} route</Text>
          {topRoute ? (
            <View style={styles.summaryChips}>
              <Chip icon="clock" text={topRoute.duration} />
              <Chip icon="navigation" text={topRoute.distance} />
              <Chip icon="shield" text={String(topRoute.safetyScore)} />
            </View>
          ) : (
            <Text style={styles.metaText}>No routes available</Text>
          )}
        </View>

        <FlatList
          data={currentList}
          keyExtractor={(item: any) => String(item.id)}
          renderItem={renderRouteCard}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12 }}
          style={{ flexGrow: 0 }}
        />

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => {
            // TODO: Integrate turn-by-turn. For now this selects and "starts"
            if (topRoute) setSelectedForMode(topRoute.id)
          }}
          accessibilityRole="button"
          accessibilityLabel={`Start ${mode} route`}
        >
          <Feather name={mode === "fast" ? "zap" : mode === "safe" ? "shield" : "target"} size={16} color="#fff" />
          <Text style={styles.primaryButtonText}>{`Start ${capitalize(mode)} Route`}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  )
}

function SegmentButton({
  icon,
  label,
  active,
  onPress,
}: {
  icon: any
  label: string
  active: boolean
  onPress: () => void
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.segment, active && styles.segmentActive]}
      accessibilityRole="button"
      accessibilityLabel={`${label} routes`}
    >
      <Feather name={icon} size={14} color={active ? "#fff" : "#0a7ea4"} />
      <Text style={[styles.segmentText, active && { color: "#fff" }]}>{label}</Text>
    </TouchableOpacity>
  )
}

function Chip({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={styles.chip}>
      <Feather name={icon} size={12} color="#0a7ea4" />
      <Text style={styles.chipText}>{text}</Text>
    </View>
  )
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { ...StyleSheet.absoluteFillObject },

  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === "ios" ? 50 : 18,
    zIndex: 2,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 12,
    paddingRight: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 4,
  },
  input: {
    flex: 1,
    height: 46,
    fontSize: 16,
    paddingHorizontal: 8,
  },
  cta: {
    backgroundColor: "#0a7ea4",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },

  recenter: {
    position: "absolute",
    right: 16,
    bottom: height * 0.22 + 16,
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 6,
    zIndex: 2,
  },

  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.97)",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 8,
    paddingBottom: 16,
    zIndex: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 12,
  },
  grabber: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#e4e4e7",
    marginBottom: 10,
  },

  segmented: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  segment: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#0a7ea4",
    backgroundColor: "#fff",
  },
  segmentActive: {
    backgroundColor: "#0a7ea4",
  },
  segmentText: {
    fontSize: 13,
    color: "#0a7ea4",
    fontWeight: "600",
  },

  summaryRow: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#18181b",
  },
  summaryChips: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "#e4e4e7",
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    color: "#0f172a",
    fontWeight: "600",
  },

  card: {
    width: 200,
    height: 120,
    backgroundColor: "#f4f4f5",
    borderRadius: 14,
    marginHorizontal: 6,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderWidth: 1,
    borderColor: "#e4e4e7",
  },
  colorBar: {
    width: 8,
    height: "100%",
    borderRadius: 4,
    marginRight: 10,
  },
  cardBody: { flex: 1 },
  cardTitle: { fontWeight: "700", fontSize: 16, color: "#0f172a" },
  row: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  metaText: { fontSize: 12, color: "#52525b", marginLeft: 4 },

  badge: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: "#fff",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 12, fontWeight: "700" },

  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
    marginHorizontal: 16,
    backgroundColor: "#0a7ea4",
    borderRadius: 12,
    paddingVertical: 14,
    justifyContent: "center",
  },
  primaryButtonText: { color: "#fff", fontWeight: "700" },
})
