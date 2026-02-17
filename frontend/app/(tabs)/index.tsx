import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/services/api';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

interface DashboardData {
  total_trips: number;
  total_bikes: number;
  total_distance_km: number;
  total_ride_hours: number;
  total_hazards_reported: number;
  active_hazards_nearby: number;
  total_riders: number;
  recent_trips: any[];
}

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboard = async () => {
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (e) {
      console.log('Dashboard error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDashboard(); }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDashboard();
    setRefreshing(false);
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      </SafeAreaView>
    );
  }

  const stats = [
    { icon: 'road-variant', label: 'DISTANCE', value: `${data?.total_distance_km || 0} km`, color: COLORS.primary },
    { icon: 'clock-outline', label: 'RIDE TIME', value: `${data?.total_ride_hours || 0} hrs`, color: COLORS.secondary },
    { icon: 'map-marker-path', label: 'TRIPS', value: `${data?.total_trips || 0}`, color: COLORS.warning },
    { icon: 'motorbike', label: 'BIKES', value: `${data?.total_bikes || 0}`, color: '#FF6B6B' },
  ];

  const quickActions = [
    { icon: 'history', label: 'Trip History', route: '/trip-history', color: COLORS.primary },
    { icon: 'account-group', label: 'Group Rides', route: '/group-rides', color: COLORS.secondary },
    { icon: 'account-search', label: 'Find Riders', route: '/rider-matching', color: COLORS.warning },
    { icon: 'robot', label: 'AI Assistant', route: '/ai-assistant', color: '#FF6B6B' },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.username}>{user?.username || 'Rider'}</Text>
          </View>
          <TouchableOpacity testID="sos-btn" style={styles.sosBtn} onPress={() => router.push('/sos')} activeOpacity={0.7}>
            <MaterialCommunityIcons name="alert-octagon" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {/* Stats Grid */}
        <View testID="stats-grid" style={styles.statsGrid}>
          {stats.map((s, i) => (
            <View key={i} style={styles.statCard}>
              <MaterialCommunityIcons name={s.icon as any} size={24} color={s.color} />
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>QUICK ACTIONS</Text>
        <View style={styles.actionsRow}>
          {quickActions.map((a, i) => (
            <TouchableOpacity key={i} testID={`action-${a.label.toLowerCase().replace(' ', '-')}`} style={styles.actionCard} onPress={() => router.push(a.route as any)} activeOpacity={0.7}>
              <View style={[styles.actionIcon, { backgroundColor: a.color + '20' }]}>
                <MaterialCommunityIcons name={a.icon as any} size={24} color={a.color} />
              </View>
              <Text style={styles.actionLabel}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Trips */}
        <Text style={styles.sectionTitle}>RECENT RIDES</Text>
        {data?.recent_trips && data.recent_trips.length > 0 ? (
          data.recent_trips.slice(0, 3).map((trip, i) => (
            <View key={i} testID={`recent-trip-${i}`} style={styles.tripCard}>
              <View style={styles.tripRow}>
                <MaterialCommunityIcons name="map-marker" size={18} color={COLORS.primary} />
                <View style={styles.tripInfo}>
                  <Text style={styles.tripDist}>{trip.distance_km} km</Text>
                  <Text style={styles.tripMeta}>
                    Avg {trip.avg_speed_kmh} km/h · Max {trip.max_speed_kmh} km/h
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: trip.status === 'completed' ? COLORS.primary + '20' : COLORS.warning + '20' }]}>
                  <Text style={[styles.statusText, { color: trip.status === 'completed' ? COLORS.primary : COLORS.warning }]}>
                    {trip.status === 'completed' ? 'Done' : 'Active'}
                  </Text>
                </View>
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="road-variant" size={32} color={COLORS.textTertiary} />
            <Text style={styles.emptyText}>No rides yet. Start your first trip!</Text>
          </View>
        )}

        {/* Community Stats */}
        <View style={styles.communityCard}>
          <Text style={styles.communityTitle}>RIDEE COMMUNITY</Text>
          <View style={styles.communityRow}>
            <View style={styles.commStat}>
              <Text style={styles.commValue}>{data?.total_riders || 0}</Text>
              <Text style={styles.commLabel}>Riders</Text>
            </View>
            <View style={styles.commDivider} />
            <View style={styles.commStat}>
              <Text style={styles.commValue}>{data?.active_hazards_nearby || 0}</Text>
              <Text style={styles.commLabel}>Hazards</Text>
            </View>
          </View>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1, paddingHorizontal: SPACING.m },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.m, marginBottom: SPACING.l },
  greeting: { fontSize: 14, color: COLORS.textSecondary },
  username: { fontSize: 28, fontWeight: '900', color: COLORS.text, letterSpacing: -0.5 },
  sosBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.danger, justifyContent: 'center', alignItems: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.s },
  statCard: { width: '48%', flexGrow: 1, backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, borderWidth: 1, borderColor: COLORS.borderSubtle },
  statValue: { fontSize: 24, fontWeight: '900', marginTop: SPACING.s },
  statLabel: { fontSize: 10, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2, marginTop: SPACING.xs },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2, marginTop: SPACING.l, marginBottom: SPACING.m },
  actionsRow: { flexDirection: 'row', gap: SPACING.s },
  actionCard: { flex: 1, backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, alignItems: 'center', borderWidth: 1, borderColor: COLORS.borderSubtle },
  actionIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: SPACING.s },
  actionLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary, textAlign: 'center' },
  tripCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginBottom: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  tripRow: { flexDirection: 'row', alignItems: 'center' },
  tripInfo: { flex: 1, marginLeft: SPACING.s },
  tripDist: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  tripMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  statusBadge: { paddingHorizontal: SPACING.s, paddingVertical: SPACING.xs, borderRadius: RADIUS.s },
  statusText: { fontSize: 11, fontWeight: '700' },
  emptyCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.xl, alignItems: 'center', borderWidth: 1, borderColor: COLORS.borderSubtle },
  emptyText: { color: COLORS.textTertiary, fontSize: 14, marginTop: SPACING.s },
  communityCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginTop: SPACING.m, borderWidth: 1, borderColor: COLORS.borderSubtle },
  communityTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2, textAlign: 'center', marginBottom: SPACING.m },
  communityRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  commStat: { alignItems: 'center', flex: 1 },
  commValue: { fontSize: 28, fontWeight: '900', color: COLORS.primary },
  commLabel: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  commDivider: { width: 1, height: 40, backgroundColor: COLORS.border },
});
