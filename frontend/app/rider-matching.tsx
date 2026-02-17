import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../src/services/api';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

export default function RiderMatchingScreen() {
  const router = useRouter();
  const [riders, setRiders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getSimilarRiders().then(setRiders).catch(console.log).finally(() => setLoading(false));
  }, []);

  const getMatchColor = (sim: number) => {
    if (sim >= 0.8) return COLORS.primary;
    if (sim >= 0.6) return COLORS.secondary;
    if (sim >= 0.4) return COLORS.warning;
    return COLORS.textTertiary;
  };

  const renderRider = ({ item, index }: any) => {
    const matchPct = Math.round((item.similarity || 0) * 100);
    const color = getMatchColor(item.similarity || 0);
    return (
      <View testID={`rider-match-${index}`} style={styles.riderCard}>
        <View style={[styles.matchRing, { borderColor: color }]}>
          <Text style={[styles.matchPct, { color }]}>{matchPct}%</Text>
        </View>
        <View style={styles.riderInfo}>
          <Text style={styles.riderName}>{item.username}</Text>
          <View style={styles.dnaRow}>
            <View style={styles.dnaPill}>
              <Text style={styles.dnaPillLabel}>DUR</Text>
              <Text style={styles.dnaPillValue}>{Math.round(item.duration * 100)}%</Text>
            </View>
            <View style={styles.dnaPill}>
              <Text style={styles.dnaPillLabel}>TER</Text>
              <Text style={styles.dnaPillValue}>{Math.round(item.terrain * 100)}%</Text>
            </View>
            <View style={styles.dnaPill}>
              <Text style={styles.dnaPillLabel}>AGG</Text>
              <Text style={styles.dnaPillValue}>{Math.round(item.aggression * 100)}%</Text>
            </View>
            <View style={styles.dnaPill}>
              <Text style={styles.dnaPillLabel}>SOC</Text>
              <Text style={styles.dnaPillValue}>{Math.round(item.social * 100)}%</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity testID="rider-matching-back-btn" onPress={() => router.back()} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.title}>RIDER MATCHING</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.infoBanner}>
        <MaterialCommunityIcons name="dna" size={18} color={COLORS.secondary} />
        <Text style={styles.infoText}>Matched based on your Rider DNA similarity</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : (
        <FlatList
          data={riders}
          renderItem={renderRider}
          keyExtractor={(item, i) => item.user_id || i.toString()}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="account-search" size={40} color={COLORS.textTertiary} />
              <Text style={styles.emptyText}>No riders found nearby</Text>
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
  infoBanner: { flexDirection: 'row', alignItems: 'center', gap: SPACING.s, backgroundColor: COLORS.secondary + '10', paddingHorizontal: SPACING.m, paddingVertical: SPACING.s, marginHorizontal: SPACING.m, marginTop: SPACING.m, borderRadius: RADIUS.m, borderWidth: 1, borderColor: COLORS.secondary + '30' },
  infoText: { fontSize: 13, color: COLORS.secondary, fontWeight: '500' },
  listContent: { paddingHorizontal: SPACING.m, paddingTop: SPACING.m, paddingBottom: SPACING.l },
  riderCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginBottom: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  matchRing: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, justifyContent: 'center', alignItems: 'center' },
  matchPct: { fontSize: 16, fontWeight: '900' },
  riderInfo: { flex: 1, marginLeft: SPACING.m },
  riderName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  dnaRow: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.s },
  dnaPill: { backgroundColor: COLORS.cardHighlight, paddingHorizontal: SPACING.s, paddingVertical: 2, borderRadius: RADIUS.s, alignItems: 'center' },
  dnaPillLabel: { fontSize: 8, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 1 },
  dnaPillValue: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyText: { color: COLORS.textTertiary, fontSize: 16, marginTop: SPACING.m },
});
