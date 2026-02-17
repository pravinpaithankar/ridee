import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withRepeat, withSequence } from 'react-native-reanimated';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/services/api';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

export default function HUDScreen() {
  const { user } = useAuth();
  const [speed, setSpeed] = useState(0);
  const [isRiding, setIsRiding] = useState(false);
  const [activeTrip, setActiveTrip] = useState<any>(null);
  const [elapsed, setElapsed] = useState(0);
  const [distance, setDistance] = useState(0);
  const timerRef = useRef<any>(null);

  // Animations
  const pulseScale = useSharedValue(1);
  const ringProgress = useSharedValue(0);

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
  }, []);

  useEffect(() => {
    if (isRiding) {
      timerRef.current = setInterval(() => {
        setElapsed(p => p + 1);
        // Simulate speed changes
        setSpeed(Math.floor(Math.random() * 20) + 40);
        setDistance(p => p + 0.01);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRiding]);

  useEffect(() => {
    ringProgress.value = withTiming(Math.min(speed / 150, 1), { duration: 300 });
  }, [speed]);

  const checkActiveTrip = async () => {
    try {
      const trip = await api.getActiveTrip();
      if (trip) {
        setActiveTrip(trip);
        setIsRiding(true);
      }
    } catch (e) {}
  };

  const startRide = async () => {
    try {
      const trip = await api.startTrip({ start_lat: 40.7128, start_lng: -74.0060 });
      setActiveTrip(trip);
      setIsRiding(true);
      setElapsed(0);
      setDistance(0);
      setSpeed(0);
    } catch (e) {
      console.log('Start trip error:', e);
    }
  };

  const endRide = async () => {
    if (!activeTrip) return;
    try {
      await api.endTrip(activeTrip.id, {
        end_lat: 40.7580,
        end_lng: -73.9855,
        distance_km: parseFloat(distance.toFixed(1)),
        avg_speed_kmh: speed > 0 ? Math.floor(speed * 0.7) : 0,
        max_speed_kmh: speed,
      });
      setIsRiding(false);
      setActiveTrip(null);
      setSpeed(0);
    } catch (e) {
      console.log('End trip error:', e);
    }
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

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Text style={styles.rideLabel}>{isRiding ? 'RIDING' : 'STANDBY'}</Text>
          <View style={[styles.statusDot, { backgroundColor: isRiding ? COLORS.primary : COLORS.textTertiary }]} />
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
            <Text style={styles.hudStatValue}>{distance.toFixed(1)}</Text>
            <Text style={styles.hudStatLabel}>KM</Text>
          </View>
          <View style={styles.hudStatDivider} />
          <View style={styles.hudStat}>
            <MaterialCommunityIcons name="speedometer" size={18} color={COLORS.primary} />
            <Text style={styles.hudStatValue}>{speed > 0 ? Math.floor(speed * 0.7) : 0}</Text>
            <Text style={styles.hudStatLabel}>AVG KM/H</Text>
          </View>
        </View>

        {/* Direction Indicator */}
        {isRiding && (
          <View style={styles.directionCard}>
            <MaterialCommunityIcons name="arrow-up-bold" size={28} color={COLORS.primary} />
            <View style={styles.directionInfo}>
              <Text style={styles.directionText}>Continue straight</Text>
              <Text style={styles.directionMeta}>Next turn in 2.3 km</Text>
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
  topBar: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: SPACING.m, gap: SPACING.s },
  rideLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary, letterSpacing: 4 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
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
  directionCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginTop: SPACING.m, borderWidth: 1, borderColor: COLORS.primary + '30' },
  directionInfo: { marginLeft: SPACING.m },
  directionText: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  directionMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  controlWrap: { paddingVertical: SPACING.l },
  rideBtn: { flexDirection: 'row', height: 64, borderRadius: RADIUS.l, justifyContent: 'center', alignItems: 'center', gap: SPACING.s },
  rideBtnStart: { backgroundColor: COLORS.primary },
  rideBtnStop: { backgroundColor: COLORS.danger },
  rideBtnText: { fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  rideBtnTextStart: { color: COLORS.primaryText },
  rideBtnTextStop: { color: COLORS.text },
});
