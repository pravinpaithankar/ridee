import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import * as Location from 'expo-location';
import { Platform, AppState } from 'react-native';

interface LocationData {
  latitude: number;
  longitude: number;
  altitude: number | null;
  speed: number | null; // m/s
  heading: number | null;
  accuracy: number | null;
  timestamp: number;
}

interface LocationContextType {
  location: LocationData | null;
  speed: number; // km/h
  heading: number;
  altitude: number;
  hasPermission: boolean;
  isTracking: boolean;
  routePoints: LocationData[];
  totalDistance: number; // km
  maxSpeed: number; // km/h
  avgSpeed: number; // km/h
  requestPermission: () => Promise<boolean>;
  startTracking: () => Promise<void>;
  stopTracking: () => LocationData[];
  resetRoute: () => void;
  getCurrentLocation: () => Promise<LocationData | null>;
}

const LocationContext = createContext<LocationContextType>({
  location: null,
  speed: 0,
  heading: 0,
  altitude: 0,
  hasPermission: false,
  isTracking: false,
  routePoints: [],
  totalDistance: 0,
  maxSpeed: 0,
  avgSpeed: 0,
  requestPermission: async () => false,
  startTracking: async () => {},
  stopTracking: () => [],
  resetRoute: () => {},
  getCurrentLocation: async () => null,
});

export const useLocation = () => useContext(LocationContext);

// Haversine formula to calculate distance between two GPS points in km
function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Get compass direction from heading degrees
export function getCompassDirection(heading: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(heading / 45) % 8;
  return dirs[index];
}

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState<LocationData | null>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [routePoints, setRoutePoints] = useState<LocationData[]>([]);
  const [totalDistance, setTotalDistance] = useState(0);
  const [maxSpeed, setMaxSpeed] = useState(0);
  const [speedSamples, setSpeedSamples] = useState<number[]>([]);

  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const lastPointRef = useRef<LocationData | null>(null);

  const speedKmh = location?.speed != null && location.speed >= 0
    ? Math.round(location.speed * 3.6)
    : 0;

  const heading = location?.heading ?? 0;
  const altitude = location?.altitude ?? 0;
  const avgSpeed = speedSamples.length > 0
    ? Math.round(speedSamples.reduce((a, b) => a + b, 0) / speedSamples.length)
    : 0;

  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
      if (fgStatus !== 'granted') {
        setHasPermission(false);
        return false;
      }
      setHasPermission(true);

      // Try background permission too (non-blocking)
      if (Platform.OS !== 'web') {
        try {
          await Location.requestBackgroundPermissionsAsync();
        } catch {}
      }
      return true;
    } catch (e) {
      console.log('Permission error:', e);
      return false;
    }
  }, []);

  const getCurrentLocation = useCallback(async (): Promise<LocationData | null> => {
    try {
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted) return null;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const data: LocationData = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        altitude: loc.coords.altitude,
        speed: loc.coords.speed,
        heading: loc.coords.heading,
        accuracy: loc.coords.accuracy,
        timestamp: loc.timestamp,
      };
      setLocation(data);
      return data;
    } catch (e) {
      console.log('Get location error:', e);
      return null;
    }
  }, [hasPermission, requestPermission]);

  const startTracking = useCallback(async () => {
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) return;
    }

    // Reset tracking data
    setRoutePoints([]);
    setTotalDistance(0);
    setMaxSpeed(0);
    setSpeedSamples([]);
    lastPointRef.current = null;

    try {
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1000,    // Update every 1 second
          distanceInterval: 2,   // Or every 2 meters
        },
        (loc) => {
          const data: LocationData = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            altitude: loc.coords.altitude,
            speed: loc.coords.speed,
            heading: loc.coords.heading,
            accuracy: loc.coords.accuracy,
            timestamp: loc.timestamp,
          };

          setLocation(data);

          // Calculate distance from last point
          const lastPt = lastPointRef.current;
          if (lastPt) {
            const dist = haversineDistance(
              lastPt.latitude, lastPt.longitude,
              data.latitude, data.longitude
            );
            // Only count movement > 3m to filter GPS noise
            if (dist > 0.003) {
              setTotalDistance(prev => prev + dist);
              lastPointRef.current = data;
            }
          } else {
            lastPointRef.current = data;
          }

          // Track route points (every point)
          setRoutePoints(prev => [...prev, data]);

          // Track speed
          const currentSpeed = data.speed != null && data.speed >= 0
            ? Math.round(data.speed * 3.6)
            : 0;

          if (currentSpeed > 0) {
            setSpeedSamples(prev => [...prev, currentSpeed]);
            setMaxSpeed(prev => Math.max(prev, currentSpeed));
          }
        }
      );

      subscriptionRef.current = sub;
      setIsTracking(true);
    } catch (e) {
      console.log('Start tracking error:', e);
    }
  }, [hasPermission, requestPermission]);

  const stopTracking = useCallback((): LocationData[] => {
    if (subscriptionRef.current) {
      subscriptionRef.current.remove();
      subscriptionRef.current = null;
    }
    setIsTracking(false);
    const points = [...routePoints];
    return points;
  }, [routePoints]);

  const resetRoute = useCallback(() => {
    setRoutePoints([]);
    setTotalDistance(0);
    setMaxSpeed(0);
    setSpeedSamples([]);
    lastPointRef.current = null;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
      }
    };
  }, []);

  // Request permission on mount
  useEffect(() => {
    requestPermission();
  }, []);

  return (
    <LocationContext.Provider value={{
      location,
      speed: speedKmh,
      heading,
      altitude,
      hasPermission,
      isTracking,
      routePoints,
      totalDistance,
      maxSpeed,
      avgSpeed,
      requestPermission,
      startTracking,
      stopTracking,
      resetRoute,
      getCurrentLocation,
    }}>
      {children}
    </LocationContext.Provider>
  );
}
