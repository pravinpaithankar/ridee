import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Platform, Dimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withRepeat, withSequence } from 'react-native-reanimated';
import { useAuth } from '../../src/context/AuthContext';
import { useLocation, getCompassDirection } from '../../src/context/LocationContext';
import { api } from '../../src/services/api';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

// Conditionally import MapView to avoid web crashes
let MapView: any = null;
let Marker: any = null;
let Polyline: any = null;
if (Platform.OS !== 'web') {
  const Maps = require('react-native-maps');
  MapView = Maps.default;
  Marker = Maps.Marker;
  Polyline = Maps.Polyline;
}

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

// Dark map style for Google Maps (Android)
const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2c2c2c' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

export default function HUDScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const {
    location, speed, heading, altitude,
    hasPermission, isTracking,
    totalDistance, maxSpeed, avgSpeed,
    requestPermission, startTracking, stopTracking, resetRoute, routePoints,
    getCurrentLocation
  } = useLocation();

  const [isRiding, setIsRiding] = useState(false);
  const [activeTrip, setActiveTrip] = useState<any>(null);
  const [elapsed, setElapsed] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<'searching' | 'locked' | 'none'>('none');
  const [startCoord, setStartCoord] = useState<{lat: number; lng: number} | null>(null);
  const timerRef = useRef<any>(null);
  const startTimeRef = useRef<number>(0);
  const mapRef = useRef<any>(null);

  const pulseScale = useSharedValue(1);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(withTiming(1.06, { duration: 800 }), withTiming(1, { duration: 800 })),
      -1
    );
  }, []);

  useEffect(() => { checkActiveTrip(); initGPS(); }, []);

  useEffect(() => {
    if (location) {
      setGpsStatus(location.accuracy != null && location.accuracy < 20 ? 'locked' : 'searching');
    }
  }, [location]);

  // Timer
  useEffect(() => {
    if (isRiding) {
      startTimeRef.current = Date.now() - (elapsed * 1000);
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRiding]);

  // Animate map to follow user during ride
  useEffect(() => {
    if (isRiding && location && mapRef.current) {
      mapRef.current.animateToRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      }, 500);
    }
  }, [location?.latitude, location?.longitude, isRiding]);

  const initGPS = async () => {
    const granted = await requestPermission();
    if (granted) {
      setGpsStatus('searching');
      await getCurrentLocation();
    }
  };

  const checkActiveTrip = async () => {
    try {
      const trip = await api.getActiveTrip();
      if (trip) {
        setActiveTrip(trip);
        setIsRiding(true);
        setStartCoord({ lat: trip.start_lat, lng: trip.start_lng });
        const startedAt = new Date(trip.started_at).getTime();
        setElapsed(Math.floor((Date.now() - startedAt) / 1000));
        startTracking();
      }
    } catch (e) {}
  };

  const startRide = async () => {
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) {
        Alert.alert('Location Required', 'Ridee needs GPS access to track your ride. Please enable location in settings.');
        return;
      }
    }
    try {
      const loc = await getCurrentLocation();
      const startLat = loc?.latitude ?? 0;
      const startLng = loc?.longitude ?? 0;

      const trip = await api.startTrip({ start_lat: startLat, start_lng: startLng });
      setActiveTrip(trip);
      setIsRiding(true);
      setStartCoord({ lat: startLat, lng: startLng });
      setElapsed(0);
      resetRoute();
      await startTracking();
    } catch (e: any) {
      Alert.alert('Error', 'Could not start ride. Please try again.');
    }
  };

  const endRide = async () => {
    if (!activeTrip) return;
    try {
      const finalPoints = stopTracking();
      const loc = await getCurrentLocation();
      const endLat = loc?.latitude ?? location?.latitude ?? 0;
      const endLng = loc?.longitude ?? location?.longitude ?? 0;

      const routeData = finalPoints.map(p => ({
        lat: p.latitude, lng: p.longitude,
        alt: p.altitude ?? 0,
        speed: p.speed != null ? Math.round(p.speed * 3.6) : 0,
        heading: p.heading ?? 0, ts: p.timestamp,
      }));

      await api.endTrip(activeTrip.id, {
        end_lat: endLat, end_lng: endLng,
        distance_km: parseFloat(totalDistance.toFixed(2)),
        avg_speed_kmh: avgSpeed, max_speed_kmh: maxSpeed,
        elevation_gain: calcElevGain(finalPoints),
        route_points: routeData.slice(-500),
      });

      setIsRiding(false);
      setActiveTrip(null);
      setStartCoord(null);
      setElapsed(0);
      resetRoute();
    } catch (e: any) {
      Alert.alert('Error', 'Could not end ride. Please try again.');
    }
  };

  const calcElevGain = (pts: any[]) => {
    let g = 0;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1].altitude ?? 0;
      const c = pts[i].altitude ?? 0;
      if (c > p) g += (c - p);
    }
    return Math.round(g);
  };

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulseScale.value }] }));
  const compassDir = getCompassDirection(heading);
  const gpsColor = gpsStatus === 'locked' ? COLORS.primary : gpsStatus === 'searching' ? COLORS.warning : COLORS.textTertiary;

  // Build polyline coords from route points
  const polylineCoords = useMemo(() => {
    return routePoints.map(p => ({ latitude: p.latitude, longitude: p.longitude }));
  }, [routePoints.length]);

  const currentRegion = location ? {
    latitude: location.latitude,
    longitude: location.longitude,
    latitudeDelta: 0.012,
    longitudeDelta: 0.012,
  } : {
    latitude: 40.7128,
    longitude: -74.0060,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  const renderMap = () => {
    if (Platform.OS === 'web' || !MapView) {
      // Web fallback - visual map placeholder
      return (
        <View style={styles.mapFallback}>
          <View style={styles.mapGrid}>
            {/* Grid lines for a map feel */}
            {[...Array(6)].map((_, i) => (
              <View key={`h${i}`} style={[styles.gridLine, styles.gridH, { top: `${(i + 1) * 14.28}%` }]} />
            ))}
            {[...Array(6)].map((_, i) => (
              <View key={`v${i}`} style={[styles.gridLine, styles.gridV, { left: `${(i + 1) * 14.28}%` }]} />
            ))}
          </View>
          {/* Center crosshair */}
          <View style={styles.crosshairWrap}>
            <MaterialCommunityIcons name="crosshairs-gps" size={32} color={COLORS.primary} />
          </View>
          {location ? (
            <View style={styles.coordOverlay}>
              <Text style={styles.coordLat}>{location.latitude.toFixed(6)}</Text>
              <Text style={styles.coordLng}>{location.longitude.toFixed(6)}</Text>
            </View>
          ) : (
            <View style={styles.coordOverlay}>
              <Text style={styles.noGpsMap}>Waiting for GPS signal...</Text>
            </View>
          )}
          {/* Route indicator */}
          {isRiding && routePoints.length > 0 && (
            <View style={styles.routeIndicator}>
              <MaterialCommunityIcons name="map-marker-path" size={16} color={COLORS.primary} />
              <Text style={styles.routeIndText}>{routePoints.length} GPS points recorded</Text>
            </View>
          )}
        </View>
      );
    }

    // Native map
    return (
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={currentRegion}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        userInterfaceStyle="dark"
        customMapStyle={DARK_MAP_STYLE}
        mapType="standard"
      >
        {/* Start marker */}
        {startCoord && (
          <Marker
            coordinate={{ latitude: startCoord.lat, longitude: startCoord.lng }}
            title="Start"
          >
            <View style={styles.startMarker}>
              <MaterialCommunityIcons name="flag-checkered" size={18} color={COLORS.primaryText} />
            </View>
          </Marker>
        )}

        {/* Route polyline */}
        {polylineCoords.length > 1 && (
          <Polyline
            coordinates={polylineCoords}
            strokeColor={COLORS.primary}
            strokeWidth={4}
          />
        )}

        {/* Current position marker during ride */}
        {isRiding && location && (
          <Marker
            coordinate={{ latitude: location.latitude, longitude: location.longitude }}
            title="You"
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.currentMarker}>
              <View style={styles.currentMarkerInner} />
            </View>
          </Marker>
        )}
      </MapView>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Map Area */}
      <View style={styles.mapContainer}>
        {renderMap()}

        {/* GPS Status Pill - top right */}
        <View style={[styles.gpsPill, { top: insets.top + 8 }]}>
          <View style={[styles.gpsDot, { backgroundColor: gpsColor }]} />
          <Text style={[styles.gpsText, { color: gpsColor }]}>
            {gpsStatus === 'locked' ? 'GPS' : gpsStatus === 'searching' ? 'ACQUIRING' : 'NO GPS'}
          </Text>
        </View>

        {/* Compass - top left */}
        <View style={[styles.compassPill, { top: insets.top + 8 }]}>
          <Text style={styles.compassText}>{compassDir}</Text>
          <Text style={styles.compassDeg}>{Math.round(heading)}°</Text>
        </View>

        {/* Floating Speed Display */}
        <View style={styles.speedOverlay}>
          <Animated.View style={[styles.speedBubble, pulseStyle, isRiding && styles.speedBubbleActive]}>
            <Text testID="hud-speed" style={styles.speedValue}>{speed}</Text>
            <Text style={styles.speedUnit}>KM/H</Text>
          </Animated.View>
        </View>

        {/* My Location Button */}
        {!isRiding && (
          <TouchableOpacity
            testID="center-location-btn"
            style={styles.myLocBtn}
            onPress={async () => {
              const loc = await getCurrentLocation();
              if (loc && mapRef.current) {
                mapRef.current.animateToRegion({
                  latitude: loc.latitude, longitude: loc.longitude,
                  latitudeDelta: 0.012, longitudeDelta: 0.012,
                }, 500);
              }
            }}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="crosshairs-gps" size={22} color={COLORS.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Bottom Panel */}
      <View style={[styles.bottomPanel, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {/* Ride Status */}
        <View style={styles.statusBar}>
          <View style={[styles.statusDot, { backgroundColor: isRiding ? COLORS.primary : COLORS.textTertiary }]} />
          <Text style={styles.statusText}>{isRiding ? 'RIDE ACTIVE' : 'READY TO RIDE'}</Text>
          {isRiding && <Text style={styles.timerText}>{formatTime(elapsed)}</Text>}
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{totalDistance.toFixed(1)}</Text>
            <Text style={styles.statLabel}>KM</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{avgSpeed}</Text>
            <Text style={styles.statLabel}>AVG</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{maxSpeed}</Text>
            <Text style={styles.statLabel}>MAX</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{Math.round(altitude)}</Text>
            <Text style={styles.statLabel}>ALT</Text>
          </View>
        </View>

        {/* Action Button */}
        <TouchableOpacity
          testID="ride-toggle-btn"
          style={[styles.rideBtn, isRiding ? styles.rideBtnStop : styles.rideBtnStart]}
          onPress={isRiding ? endRide : startRide}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name={isRiding ? 'stop-circle' : 'play-circle'}
            size={28}
            color={isRiding ? COLORS.text : COLORS.primaryText}
          />
          <Text style={[styles.rideBtnText, isRiding ? styles.rideBtnTextStop : styles.rideBtnTextStart]}>
            {isRiding ? 'END RIDE' : 'START RIDE'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  // Map
  mapContainer: { flex: 1, position: 'relative' },
  map: { ...StyleSheet.absoluteFillObject },
  mapFallback: { flex: 1, backgroundColor: '#141414', position: 'relative', overflow: 'hidden' },
  mapGrid: { ...StyleSheet.absoluteFillObject },
  gridLine: { position: 'absolute', backgroundColor: '#1F1F1F' },
  gridH: { left: 0, right: 0, height: 1 },
  gridV: { top: 0, bottom: 0, width: 1 },
  crosshairWrap: { position: 'absolute', top: '50%', left: '50%', marginTop: -16, marginLeft: -16 },
  coordOverlay: { position: 'absolute', bottom: 80, left: 0, right: 0, alignItems: 'center' },
  coordLat: { fontSize: 14, fontWeight: '700', color: COLORS.primary, fontVariant: ['tabular-nums'] },
  coordLng: { fontSize: 14, fontWeight: '700', color: COLORS.secondary, fontVariant: ['tabular-nums'] },
  noGpsMap: { fontSize: 14, color: COLORS.textTertiary },
  routeIndicator: { position: 'absolute', top: 100, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  routeIndText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  // GPS Pill
  gpsPill: { position: 'absolute', right: SPACING.m, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(15,15,15,0.85)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.round },
  gpsDot: { width: 8, height: 8, borderRadius: 4 },
  gpsText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  // Compass
  compassPill: { position: 'absolute', left: SPACING.m, backgroundColor: 'rgba(15,15,15,0.85)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.round, alignItems: 'center' },
  compassText: { fontSize: 16, fontWeight: '900', color: COLORS.primary },
  compassDeg: { fontSize: 9, color: COLORS.textTertiary, fontVariant: ['tabular-nums'] },
  // Speed overlay
  speedOverlay: { position: 'absolute', bottom: 16, left: SPACING.m },
  speedBubble: { width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(15,15,15,0.9)', justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: COLORS.border },
  speedBubbleActive: { borderColor: COLORS.primary },
  speedValue: { fontSize: 36, fontWeight: '900', color: COLORS.primary, includeFontPadding: false },
  speedUnit: { fontSize: 9, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2, marginTop: -2 },
  // My location
  myLocBtn: { position: 'absolute', bottom: 16, right: SPACING.m, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(15,15,15,0.9)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  // Markers
  startMarker: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  currentMarker: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(204,255,0,0.3)', justifyContent: 'center', alignItems: 'center' },
  currentMarkerInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.primary },
  // Bottom Panel
  bottomPanel: { backgroundColor: COLORS.card, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, paddingHorizontal: SPACING.m, paddingTop: SPACING.m, borderTopWidth: 1, borderColor: COLORS.borderSubtle },
  statusBar: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.s },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 2, marginLeft: SPACING.s, flex: 1 },
  timerText: { fontSize: 16, fontWeight: '900', color: COLORS.primary, fontVariant: ['tabular-nums'] },
  statsRow: { flexDirection: 'row', backgroundColor: COLORS.bg, borderRadius: RADIUS.l, padding: SPACING.m, marginBottom: SPACING.m },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  statLabel: { fontSize: 9, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2, marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: COLORS.border, alignSelf: 'center' },
  rideBtn: { flexDirection: 'row', height: 60, borderRadius: RADIUS.l, justifyContent: 'center', alignItems: 'center', gap: SPACING.s },
  rideBtnStart: { backgroundColor: COLORS.primary },
  rideBtnStop: { backgroundColor: COLORS.danger },
  rideBtnText: { fontSize: 17, fontWeight: '900', letterSpacing: 2 },
  rideBtnTextStart: { color: COLORS.primaryText },
  rideBtnTextStop: { color: COLORS.text },
});
