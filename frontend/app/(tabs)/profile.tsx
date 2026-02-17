import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { api } from '../../src/services/api';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [dna, setDna] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const d = await api.getRiderDNA();
      setDna(d);
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  const dnaItems = dna ? [
    { label: 'DURATION', value: dna.duration, desc: 'Short → Long rides', color: COLORS.primary },
    { label: 'TERRAIN', value: dna.terrain, desc: 'Urban → Offroad', color: COLORS.secondary },
    { label: 'AGGRESSION', value: dna.aggression, desc: 'Calm → Aggressive', color: COLORS.warning },
    { label: 'SOCIAL', value: dna.social, desc: 'Solo → Group', color: '#A78BFA' },
  ] : [];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>PROFILE</Text>

        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.avatarWrap}>
            <MaterialCommunityIcons name="account" size={36} color={COLORS.primary} />
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user?.username || 'Rider'}</Text>
            <Text style={styles.userEmail}>{user?.email || ''}</Text>
            {user?.full_name ? <Text style={styles.userFull}>{user.full_name}</Text> : null}
          </View>
        </View>

        {/* Rider DNA */}
        <Text style={styles.sectionTitle}>RIDER DNA</Text>
        {loading ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : (
          <View style={styles.dnaCard}>
            {dnaItems.map((item, i) => (
              <View key={i} testID={`dna-${item.label.toLowerCase()}`} style={styles.dnaRow}>
                <View style={styles.dnaLabelRow}>
                  <Text style={styles.dnaLabel}>{item.label}</Text>
                  <Text style={[styles.dnaValue, { color: item.color }]}>{Math.round(item.value * 100)}%</Text>
                </View>
                <View style={styles.dnaBarBg}>
                  <View style={[styles.dnaBarFill, { width: `${item.value * 100}%`, backgroundColor: item.color }]} />
                </View>
                <Text style={styles.dnaDesc}>{item.desc}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Actions */}
        <Text style={styles.sectionTitle}>ACTIONS</Text>
        {[
          { icon: 'history', label: 'Trip History', route: '/trip-history' },
          { icon: 'account-search', label: 'Find Similar Riders', route: '/rider-matching' },
          { icon: 'account-group', label: 'Group Rides', route: '/group-rides' },
          { icon: 'robot', label: 'AI Assistant', route: '/ai-assistant' },
        ].map((a, i) => (
          <TouchableOpacity key={i} testID={`profile-action-${i}`} style={styles.actionRow} onPress={() => router.push(a.route as any)} activeOpacity={0.7}>
            <MaterialCommunityIcons name={a.icon as any} size={22} color={COLORS.primary} />
            <Text style={styles.actionLabel}>{a.label}</Text>
            <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.textTertiary} />
          </TouchableOpacity>
        ))}

        <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.7}>
          <MaterialCommunityIcons name="logout" size={20} color={COLORS.danger} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1, paddingHorizontal: SPACING.m },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.text, letterSpacing: 1, marginTop: SPACING.m },
  userCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginTop: SPACING.m, borderWidth: 1, borderColor: COLORS.borderSubtle },
  avatarWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.primary + '15', justifyContent: 'center', alignItems: 'center' },
  userInfo: { marginLeft: SPACING.m },
  userName: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  userEmail: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  userFull: { fontSize: 13, color: COLORS.textTertiary, marginTop: 2 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2, marginTop: SPACING.l, marginBottom: SPACING.m },
  dnaCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, borderWidth: 1, borderColor: COLORS.borderSubtle, gap: SPACING.m },
  dnaRow: {},
  dnaLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dnaLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2 },
  dnaValue: { fontSize: 14, fontWeight: '900' },
  dnaBarBg: { height: 6, backgroundColor: COLORS.cardHighlight, borderRadius: 3, marginTop: SPACING.xs },
  dnaBarFill: { height: 6, borderRadius: 3 },
  dnaDesc: { fontSize: 11, color: COLORS.textTertiary, marginTop: 2 },
  actionRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.m, padding: SPACING.m, marginBottom: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  actionLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.text, marginLeft: SPACING.m },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.s, padding: SPACING.m, marginTop: SPACING.l },
  logoutText: { fontSize: 15, fontWeight: '600', color: COLORS.danger },
});
