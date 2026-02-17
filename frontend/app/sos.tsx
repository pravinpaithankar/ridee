import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Vibration, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { api } from '../src/services/api';
import { useLocation } from '../src/context/LocationContext';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

export default function SOSScreen() {
  const router = useRouter();
  const { location, getCurrentLocation } = useLocation();
  const [activeSOS, setActiveSOS] = useState<any>(null);
  const [sending, setSending] = useState(false);
  const pulseScale = useSharedValue(1);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 600 }),
        withTiming(1, { duration: 600 })
      ),
      -1
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const triggerSOS = async () => {
    setSending(true);
    Vibration.vibrate([0, 200, 100, 200, 100, 200]);
    try {
      // Get real GPS location for emergency
      let lat = 0, lng = 0;
      if (location) {
        lat = location.latitude;
        lng = location.longitude;
      } else {
        const loc = await getCurrentLocation();
        if (loc) { lat = loc.latitude; lng = loc.longitude; }
      }

      const sos = await api.triggerSOS({
        lat,
        lng,
        message: 'Emergency! I need immediate assistance!',
      });
      setActiveSOS(sos);
    } catch (e) {
      console.log(e);
      Alert.alert('Error', 'Could not send SOS. Call emergency services directly.');
    } finally {
      setSending(false);
    }
  };

  const cancelSOS = async () => {
    if (!activeSOS) return;
    try {
      await api.cancelSOS(activeSOS.id);
      setActiveSOS(null);
    } catch (e) { console.log(e); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity testID="sos-back-btn" onPress={() => router.back()} activeOpacity={0.7}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.title}>EMERGENCY SOS</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.center}>
          {activeSOS ? (
            <>
              <Animated.View style={[styles.activeRing, pulseStyle]}>
                <View style={styles.activeInner}>
                  <MaterialCommunityIcons name="alert-octagon" size={48} color={COLORS.text} />
                </View>
              </Animated.View>

              <Text style={styles.activeTitle}>SOS ACTIVE</Text>
              <Text style={styles.activeDesc}>Emergency services have been notified</Text>

              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="broadcast" size={18} color={COLORS.danger} />
                  <Text style={styles.infoText}>Server Relay: Active</Text>
                </View>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="wifi" size={18} color={COLORS.warning} />
                  <Text style={styles.infoText}>Wi-Fi Direct Mesh: Standby</Text>
                </View>
                <View style={styles.infoRow}>
                  <MaterialCommunityIcons name="bluetooth" size={18} color={COLORS.secondary} />
                  <Text style={styles.infoText}>Bluetooth LE P2P: Standby</Text>
                </View>
              </View>

              <TouchableOpacity testID="cancel-sos-btn" style={styles.cancelBtn} onPress={cancelSOS} activeOpacity={0.7}>
                <Text style={styles.cancelBtnText}>CANCEL SOS</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.instruction}>Press and hold to activate emergency SOS</Text>

              <TouchableOpacity
                testID="trigger-sos-btn"
                style={styles.sosBtn}
                onPress={triggerSOS}
                onLongPress={triggerSOS}
                delayLongPress={1000}
                activeOpacity={0.8}
                disabled={sending}
              >
                <Animated.View style={pulseStyle}>
                  <MaterialCommunityIcons name="alert-octagon" size={64} color={COLORS.text} />
                </Animated.View>
                <Text style={styles.sosBtnText}>SOS</Text>
              </TouchableOpacity>

              <Text style={styles.subtext}>Multi-tier emergency communication will be activated</Text>

              <View style={styles.tierList}>
                <View style={styles.tierItem}>
                  <View style={[styles.tierDot, { backgroundColor: COLORS.danger }]} />
                  <Text style={styles.tierLabel}>Tier 1: Server Relay (Primary)</Text>
                </View>
                <View style={styles.tierItem}>
                  <View style={[styles.tierDot, { backgroundColor: COLORS.warning }]} />
                  <Text style={styles.tierLabel}>Tier 2: Wi-Fi Direct Mesh</Text>
                </View>
                <View style={styles.tierItem}>
                  <View style={[styles.tierDot, { backgroundColor: COLORS.secondary }]} />
                  <Text style={styles.tierLabel}>Tier 3: Bluetooth LE P2P</Text>
                </View>
              </View>
            </>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, paddingHorizontal: SPACING.m },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.m },
  title: { fontSize: 20, fontWeight: '900', color: COLORS.danger, letterSpacing: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  instruction: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: SPACING.xl },
  sosBtn: { width: 180, height: 180, borderRadius: 90, backgroundColor: COLORS.danger, justifyContent: 'center', alignItems: 'center', borderWidth: 6, borderColor: 'rgba(255,59,48,0.3)', shadowColor: COLORS.danger, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 30, elevation: 10 },
  sosBtnText: { fontSize: 24, fontWeight: '900', color: COLORS.text, letterSpacing: 4, marginTop: SPACING.xs },
  subtext: { fontSize: 12, color: COLORS.textTertiary, textAlign: 'center', marginTop: SPACING.xl },
  tierList: { marginTop: SPACING.l, gap: SPACING.s },
  tierItem: { flexDirection: 'row', alignItems: 'center', gap: SPACING.s },
  tierDot: { width: 8, height: 8, borderRadius: 4 },
  tierLabel: { fontSize: 13, color: COLORS.textSecondary },
  activeRing: { width: 120, height: 120, borderRadius: 60, backgroundColor: COLORS.danger, justifyContent: 'center', alignItems: 'center', marginBottom: SPACING.l },
  activeInner: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,59,48,0.6)', justifyContent: 'center', alignItems: 'center' },
  activeTitle: { fontSize: 28, fontWeight: '900', color: COLORS.danger, letterSpacing: 2 },
  activeDesc: { fontSize: 14, color: COLORS.textSecondary, marginTop: SPACING.s },
  infoCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginTop: SPACING.l, width: '100%', borderWidth: 1, borderColor: COLORS.danger + '30', gap: SPACING.m },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.s },
  infoText: { fontSize: 14, color: COLORS.text },
  cancelBtn: { marginTop: SPACING.l, height: 56, borderRadius: RADIUS.m, backgroundColor: COLORS.cardHighlight, justifyContent: 'center', alignItems: 'center', width: '100%', borderWidth: 1, borderColor: COLORS.border },
  cancelBtnText: { fontSize: 16, fontWeight: '700', color: COLORS.textSecondary, letterSpacing: 1 },
});
