import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../src/services/api';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

export default function TripHistoryScreen() {
  const router = useRouter();
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getTrips().then(setTrips).catch(console.log).finally(() => setLoading(false));
  }, []);

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderTrip = ({ item, index }: any) => (
    <View testID={`trip-item-${index}`} style={styles.tripCard}>
      <View style={styles.tripHeader}>
        <View style={[styles.statusDot, { backgroundColor: item.status === 'completed' ? COLORS.primary : COLORS.warning }]} />
        <Text style={styles.tripDate}>{formatDate(item.started_at)}</Text>
        <Text style={[styles.tripStatus, { color: item.status === 'completed' ? COLORS.primary : COLORS.warning }]}>
          {item.status.toUpperCase()}
        </Text>
      </View>
      <View style={styles.tripStats}>
        <View style={styles.tripStat}>
          <Text style={styles.tripStatValue}>{item.distance_km}</Text>
          <Text style={styles.tripStatLabel}>KM</Text>
        </View>
        <View style={styles.tripStatDivider} />
        <View style={styles.tripStat}>
          <Text style={styles.tripStatValue}>{item.avg_speed_kmh}</Text>
          <Text style={styles.tripStatLabel}>AVG KM/H</Text>
        </View>
        <View style={styles.tripStatDivider} />
        <View style={styles.tripStat}>
          <Text style={styles.tripStatValue}>{item.max_speed_kmh}</Text>
          <Text style={styles.tripStatLabel}>MAX KM/H</Text>
        </View>
        <View style={styles.tripStatDivider} />
        <View style={styles.tripStat}>
          <Text style={styles.tripStatValue}>{item.elevation_gain || 0}</Text>
          <Text style={styles.tripStatLabel}>ELEV M</Text>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity testID="trip-history-back-btn" onPress={() => router.back()} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.title}>TRIP HISTORY</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : (
        <FlatList
          data={trips}
          renderItem={renderTrip}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="road-variant" size={40} color={COLORS.textTertiary} />
              <Text style={styles.emptyText}>No trips recorded yet</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.m, marginTop: SPACING.m },
  title: { fontSize: 20, fontWeight: '900', color: COLORS.text, letterSpacing: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: SPACING.m, paddingTop: SPACING.m, paddingBottom: SPACING.l },
  tripCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginBottom: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  tripHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.m },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: SPACING.s },
  tripDate: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.text },
  tripStatus: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  tripStats: { flexDirection: 'row', justifyContent: 'space-between' },
  tripStat: { flex: 1, alignItems: 'center' },
  tripStatValue: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  tripStatLabel: { fontSize: 9, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 1, marginTop: 2 },
  tripStatDivider: { width: 1, height: 30, backgroundColor: COLORS.border, alignSelf: 'center' },
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyText: { color: COLORS.textTertiary, fontSize: 16, marginTop: SPACING.m },
});
