import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withRepeat, withSequence } from 'react-native-reanimated';
import { useAuth } from '../../src/context/AuthContext';
import { useLocation, getCompassDirection } from '../../src/context/LocationContext';
import { api } from '../../src/services/api';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

export default function HUDScreen() {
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
  const timerRef = useRef<any>(null);
  const startTimeRef = useRef<number>(0);

  // Animations
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 1000 }),
        withTiming(1, { duration: 1000 })
      ),
      -1
    );
  }, []);

  useEffect(() => {
    checkActiveTrip();
    initGPS();
  }, []);

  // Update GPS status based on location accuracy
  useEffect(() => {
    if (location) {
      if (location.accuracy != null && location.accuracy < 20) {
        setGpsStatus('locked');
      } else {
        setGpsStatus('searching');
      }
    }
  }, [location]);

  // Timer for elapsed ride time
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
        // Calc elapsed from trip start
        const startedAt = new Date(trip.started_at).getTime();
        setElapsed(Math.floor((Date.now() - startedAt) / 1000));
        // Resume tracking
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
      // Get current real location
      const loc = await getCurrentLocation();
      const startLat = loc?.latitude ?? 0;
      const startLng = loc?.longitude ?? 0;

      const trip = await api.startTrip({
        start_lat: startLat,
        start_lng: startLng,
      });
      setActiveTrip(trip);
      setIsRiding(true);
      setElapsed(0);
      resetRoute();
      await startTracking();
    } catch (e: any) {
      console.log('Start trip error:', e);
      Alert.alert('Error', 'Could not start ride. Please try again.');
    }
  };

  const endRide = async () => {
    if (!activeTrip) return;
    try {
      // Stop GPS tracking and get final route
      const finalPoints = stopTracking();

      // Get current location as end point
      const loc = await getCurrentLocation();
      const endLat = loc?.latitude ?? location?.latitude ?? 0;
      const endLng = loc?.longitude ?? location?.longitude ?? 0;

      // Build route_points array for backend
      const routeData = finalPoints.map(p => ({
        lat: p.latitude,
        lng: p.longitude,
        alt: p.altitude ?? 0,
        speed: p.speed != null ? Math.round(p.speed * 3.6) : 0,
        heading: p.heading ?? 0,
        ts: p.timestamp,
      }));

      await api.endTrip(activeTrip.id, {
        end_lat: endLat,
        end_lng: endLng,
        distance_km: parseFloat(totalDistance.toFixed(2)),
        avg_speed_kmh: avgSpeed,
        max_speed_kmh: maxSpeed,
        elevation_gain: calculateElevationGain(finalPoints),
        route_points: routeData.slice(-500), // Last 500 points to avoid huge payloads
      });

      setIsRiding(false);
      setActiveTrip(null);
      setElapsed(0);
      resetRoute();
    } catch (e: any) {
      console.log('End trip error:', e);
      Alert.alert('Error', 'Could not end ride. Please try again.');
    }
  };

  // Calculate total elevation gain from route points
  const calculateElevationGain = (points: any[]): number => {
    let gain = 0;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1].altitude ?? 0;
      const curr = points[i].altitude ?? 0;
      if (curr > prev) gain += (curr - prev);
    }
    return Math.round(gain);
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const compassDir = getCompassDirection(heading);
  const gpsColor = gpsStatus === 'locked' ? COLORS.primary : gpsStatus === 'searching' ? COLORS.warning : COLORS.textTertiary;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <View style={[styles.gpsDot, { backgroundColor: gpsColor }]} />
            <Text style={[styles.gpsText, { color: gpsColor }]}>
              {gpsStatus === 'locked' ? 'GPS LOCKED' : gpsStatus === 'searching' ? 'ACQUIRING GPS' : 'NO GPS'}
            </Text>
          </View>
          <Text style={styles.rideLabel}>{isRiding ? 'RIDING' : 'STANDBY'}</Text>
          <View style={styles.topBarRight}>
            <Text style={styles.compassText}>{compassDir}</Text>
            <Text style={styles.headingText}>{Math.round(heading)}°</Text>
          </View>
        </View>

        {/* Speed Ring */}
        <View style={styles.speedWrap}>
          <Animated.View style={[styles.speedRing, pulseStyle, isRiding && styles.speedRingActive]}>
            <Text testID="hud-speed" style={styles.speedValue}>{speed}</Text>
            <Text style={styles.speedUnit}>KM/H</Text>
          </Animated.View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.hudStat}>
            <MaterialCommunityIcons name="clock-outline" size={18} color={COLORS.secondary} />
            <Text style={styles.hudStatValue}>{formatTime(elapsed)}</Text>
            <Text style={styles.hudStatLabel}>DURATION</Text>
          </View>
          <View style={styles.hudStatDivider} />
          <View style={styles.hudStat}>
            <MaterialCommunityIcons name="map-marker-distance" size={18} color={COLORS.warning} />
            <Text style={styles.hudStatValue}>{totalDistance.toFixed(1)}</Text>
            <Text style={styles.hudStatLabel}>KM</Text>
          </View>
          <View style={styles.hudStatDivider} />
          <View style={styles.hudStat}>
            <MaterialCommunityIcons name="speedometer" size={18} color={COLORS.primary} />
            <Text style={styles.hudStatValue}>{avgSpeed}</Text>
            <Text style={styles.hudStatLabel}>AVG KM/H</Text>
          </View>
        </View>

        {/* Live Data Card */}
        {isRiding && (
          <View style={styles.liveDataCard}>
            <View style={styles.liveDataRow}>
              <View style={styles.liveItem}>
                <MaterialCommunityIcons name="arrow-up-bold" size={16} color={COLORS.primary} />
                <Text style={styles.liveValue}>{maxSpeed}</Text>
                <Text style={styles.liveLabel}>MAX KM/H</Text>
              </View>
              <View style={styles.liveItem}>
                <MaterialCommunityIcons name="altimeter" size={16} color={COLORS.secondary} />
                <Text style={styles.liveValue}>{Math.round(altitude)}</Text>
                <Text style={styles.liveLabel}>ALT M</Text>
              </View>
              <View style={styles.liveItem}>
                <MaterialCommunityIcons name="map-marker" size={16} color={COLORS.warning} />
                <Text style={styles.liveValue}>{routePoints.length}</Text>
                <Text style={styles.liveLabel}>GPS PTS</Text>
              </View>
            </View>
            {location && (
              <Text style={styles.coordsText}>
                {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              </Text>
            )}
          </View>
        )}

        {/* Standby location info */}
        {!isRiding && location && (
          <View style={styles.standbyCard}>
            <MaterialCommunityIcons name="crosshairs-gps" size={18} color={COLORS.primary} />
            <View style={styles.standbyInfo}>
              <Text style={styles.standbyText}>
                {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              </Text>
              <Text style={styles.standbyMeta}>
                Accuracy: {location.accuracy != null ? `${Math.round(location.accuracy)}m` : '--'}
                {altitude ? ` · Alt: ${Math.round(altitude)}m` : ''}
              </Text>
            </View>
          </View>
        )}

        {/* Control Button */}
        <View style={styles.controlWrap}>
          <TouchableOpacity
            testID="ride-toggle-btn"
            style={[styles.rideBtn, isRiding ? styles.rideBtnStop : styles.rideBtnStart]}
            onPress={isRiding ? endRide : startRide}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name={isRiding ? 'stop' : 'play'} size={32} color={isRiding ? COLORS.text : COLORS.primaryText} />
            <Text style={[styles.rideBtnText, isRiding ? styles.rideBtnTextStop : styles.rideBtnTextStart]}>
              {isRiding ? 'END RIDE' : 'START RIDE'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, paddingHorizontal: SPACING.m },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.m },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  topBarRight: { alignItems: 'flex-end', flex: 1 },
  gpsDot: { width: 8, height: 8, borderRadius: 4 },
  gpsText: { fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  rideLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary, letterSpacing: 4 },
  compassText: { fontSize: 14, fontWeight: '900', color: COLORS.primary },
  headingText: { fontSize: 10, color: COLORS.textTertiary },
  speedWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  speedRing: { width: 220, height: 220, borderRadius: 110, borderWidth: 6, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.card },
  speedRingActive: { borderColor: COLORS.primary, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.4, shadowRadius: 20, elevation: 10 },
  speedValue: { fontSize: 72, fontWeight: '900', color: COLORS.primary, includeFontPadding: false },
  speedUnit: { fontSize: 14, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 3, marginTop: -4 },
  statsRow: { flexDirection: 'row', backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, borderWidth: 1, borderColor: COLORS.borderSubtle },
  hudStat: { flex: 1, alignItems: 'center', gap: 4 },
  hudStatValue: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  hudStatLabel: { fontSize: 9, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2 },
  hudStatDivider: { width: 1, height: 40, backgroundColor: COLORS.border },
  liveDataCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginTop: SPACING.s, borderWidth: 1, borderColor: COLORS.primary + '30' },
  liveDataRow: { flexDirection: 'row', justifyContent: 'space-around' },
  liveItem: { alignItems: 'center', gap: 2 },
  liveValue: { fontSize: 16, fontWeight: '900', color: COLORS.text },
  liveLabel: { fontSize: 8, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 1 },
  coordsText: { fontSize: 10, color: COLORS.textTertiary, textAlign: 'center', marginTop: SPACING.s, fontVariant: ['tabular-nums'] },
  standbyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginTop: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  standbyInfo: { marginLeft: SPACING.s },
  standbyText: { fontSize: 13, color: COLORS.text, fontVariant: ['tabular-nums'] },
  standbyMeta: { fontSize: 11, color: COLORS.textTertiary, marginTop: 2 },
  controlWrap: { paddingVertical: SPACING.m },
  rideBtn: { flexDirection: 'row', height: 64, borderRadius: RADIUS.l, justifyContent: 'center', alignItems: 'center', gap: SPACING.s },
  rideBtnStart: { backgroundColor: COLORS.primary },
  rideBtnStop: { backgroundColor: COLORS.danger },
  rideBtnText: { fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  rideBtnTextStart: { color: COLORS.primaryText },
  rideBtnTextStop: { color: COLORS.text },
});
