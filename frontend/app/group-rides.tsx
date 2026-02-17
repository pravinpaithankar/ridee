import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, ActivityIndicator, Modal, TextInput, ScrollView, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../src/context/AuthContext';
import { useLocation } from '../src/context/LocationContext';
import { api } from '../src/services/api';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

const DIFFICULTIES = [
  { key: 'easy', label: 'Easy', color: COLORS.primary },
  { key: 'moderate', label: 'Moderate', color: COLORS.warning },
  { key: 'hard', label: 'Hard', color: '#FF6B6B' },
  { key: 'extreme', label: 'Extreme', color: COLORS.danger },
];

export default function GroupRidesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { location, getCurrentLocation } = useLocation();
  const [rides, setRides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', difficulty: 'moderate', max_riders: '8' });

  const fetchRides = async () => {
    try { const r = await api.getGroupRides(); setRides(r); } catch (e) { console.log(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchRides(); }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRides();
    setRefreshing(false);
  }, []);

  const createRide = async () => {
    if (!form.title) return;
    try {
      // Get real GPS for ride start location
      let startLat = 0, startLng = 0;
      if (location) {
        startLat = location.latitude;
        startLng = location.longitude;
      } else {
        const loc = await getCurrentLocation();
        if (loc) { startLat = loc.latitude; startLng = loc.longitude; }
      }

      await api.createGroupRide({
        ...form,
        start_lat: startLat,
        start_lng: startLng,
        start_time: new Date(Date.now() + 86400000).toISOString(),
        max_riders: parseInt(form.max_riders) || 8,
      });
      setShowCreate(false);
      setForm({ title: '', description: '', difficulty: 'moderate', max_riders: '8' });
      fetchRides();
    } catch (e) { console.log(e); }
  };

  const joinRide = async (id: string) => {
    try { await api.joinGroupRide(id); fetchRides(); } catch (e) { console.log(e); }
  };

  const leaveRide = async (id: string) => {
    try { await api.leaveGroupRide(id); fetchRides(); } catch (e) { console.log(e); }
  };

  const getDiffInfo = (key: string) => DIFFICULTIES.find(d => d.key === key) || DIFFICULTIES[1];

  const renderRide = ({ item, index }: any) => {
    const diff = getDiffInfo(item.difficulty);
    const joined = user && item.participants?.includes(user.id);
    const isCreator = user && item.creator_id === user.id;
    return (
      <View testID={`group-ride-${index}`} style={styles.rideCard}>
        <View style={styles.rideHeader}>
          <Text style={styles.rideTitle}>{item.title}</Text>
          <View style={[styles.diffBadge, { backgroundColor: diff.color + '20' }]}>
            <Text style={[styles.diffText, { color: diff.color }]}>{diff.label}</Text>
          </View>
        </View>
        {item.description ? <Text style={styles.rideDesc} numberOfLines={2}>{item.description}</Text> : null}
        <View style={styles.rideMeta}>
          <View style={styles.rideMetaItem}>
            <MaterialCommunityIcons name="account-group" size={14} color={COLORS.textSecondary} />
            <Text style={styles.rideMetaText}>{item.participant_count}/{item.max_riders}</Text>
          </View>
          <View style={styles.rideMetaItem}>
            <MaterialCommunityIcons name="account" size={14} color={COLORS.textSecondary} />
            <Text style={styles.rideMetaText}>{item.creator_name}</Text>
          </View>
        </View>
        {!isCreator && (
          <TouchableOpacity
            testID={`ride-action-${index}`}
            style={[styles.rideAction, joined ? styles.rideActionLeave : styles.rideActionJoin]}
            onPress={() => joined ? leaveRide(item.id) : joinRide(item.id)}
            activeOpacity={0.7}
          >
            <Text style={[styles.rideActionText, joined ? styles.rideActionTextLeave : styles.rideActionTextJoin]}>
              {joined ? 'LEAVE' : 'JOIN RIDE'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity testID="group-rides-back-btn" onPress={() => router.back()} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>GROUP RIDES</Text>
        <TouchableOpacity testID="create-ride-btn" style={styles.addBtn} onPress={() => setShowCreate(true)} activeOpacity={0.7}>
          <MaterialCommunityIcons name="plus" size={22} color={COLORS.primaryText} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>
      ) : (
        <FlatList
          data={rides}
          renderItem={renderRide}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="account-group" size={40} color={COLORS.textTertiary} />
              <Text style={styles.emptyText}>No group rides available</Text>
              <Text style={styles.emptySubtext}>Create the first one!</Text>
            </View>
          }
        />
      )}

      {/* Create Ride Modal */}
      <Modal visible={showCreate} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Group Ride</Text>
              <TouchableOpacity testID="close-create-ride" onPress={() => setShowCreate(false)}>
                <MaterialCommunityIcons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.formLabel}>TITLE</Text>
              <TextInput testID="ride-title-input" style={styles.formInput} placeholder="Ride name..." placeholderTextColor={COLORS.textTertiary} value={form.title} onChangeText={v => setForm(p => ({ ...p, title: v }))} />

              <Text style={styles.formLabel}>DESCRIPTION</Text>
              <TextInput testID="ride-desc-input" style={[styles.formInput, { minHeight: 80, textAlignVertical: 'top' }]} placeholder="Describe the ride..." placeholderTextColor={COLORS.textTertiary} value={form.description} onChangeText={v => setForm(p => ({ ...p, description: v }))} multiline />

              <Text style={styles.formLabel}>DIFFICULTY</Text>
              <View style={styles.diffRow}>
                {DIFFICULTIES.map(d => (
                  <TouchableOpacity key={d.key} testID={`diff-${d.key}`} style={[styles.diffOption, form.difficulty === d.key && { borderColor: d.color, backgroundColor: d.color + '15' }]} onPress={() => setForm(p => ({ ...p, difficulty: d.key }))} activeOpacity={0.7}>
                    <Text style={[styles.diffOptionText, form.difficulty === d.key && { color: d.color }]}>{d.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.formLabel}>MAX RIDERS</Text>
              <TextInput testID="ride-max-input" style={styles.formInput} placeholder="8" placeholderTextColor={COLORS.textTertiary} value={form.max_riders} onChangeText={v => setForm(p => ({ ...p, max_riders: v }))} keyboardType="numeric" />

              <TouchableOpacity testID="submit-ride-btn" style={styles.submitBtn} onPress={createRide} activeOpacity={0.7}>
                <Text style={styles.submitBtnText}>CREATE RIDE</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.m, marginTop: SPACING.m },
  headerTitle: { fontSize: 20, fontWeight: '900', color: COLORS.text, letterSpacing: 1 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: SPACING.m, paddingTop: SPACING.m, paddingBottom: SPACING.l },
  rideCard: { backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginBottom: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  rideHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rideTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text, flex: 1 },
  diffBadge: { paddingHorizontal: SPACING.s, paddingVertical: SPACING.xs, borderRadius: RADIUS.s, marginLeft: SPACING.s },
  diffText: { fontSize: 11, fontWeight: '700' },
  rideDesc: { fontSize: 13, color: COLORS.textSecondary, marginTop: SPACING.xs },
  rideMeta: { flexDirection: 'row', gap: SPACING.m, marginTop: SPACING.s },
  rideMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rideMetaText: { fontSize: 12, color: COLORS.textSecondary },
  rideAction: { marginTop: SPACING.m, height: 44, borderRadius: RADIUS.m, justifyContent: 'center', alignItems: 'center' },
  rideActionJoin: { backgroundColor: COLORS.primary },
  rideActionLeave: { backgroundColor: COLORS.cardHighlight, borderWidth: 1, borderColor: COLORS.border },
  rideActionText: { fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  rideActionTextJoin: { color: COLORS.primaryText },
  rideActionTextLeave: { color: COLORS.textSecondary },
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyText: { color: COLORS.textSecondary, fontSize: 16, fontWeight: '600', marginTop: SPACING.m },
  emptySubtext: { color: COLORS.textTertiary, fontSize: 13, marginTop: SPACING.xs },
  modalOverlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.card, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, padding: SPACING.l, paddingBottom: SPACING.xxl, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.m },
  modalTitle: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  formLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 1, marginTop: SPACING.m, marginBottom: SPACING.xs },
  formInput: { height: 48, backgroundColor: COLORS.bg, borderRadius: RADIUS.m, paddingHorizontal: SPACING.m, color: COLORS.text, fontSize: 15, borderWidth: 1, borderColor: COLORS.border },
  diffRow: { flexDirection: 'row', gap: SPACING.s },
  diffOption: { flex: 1, paddingVertical: SPACING.s, borderRadius: RADIUS.m, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  diffOptionText: { fontSize: 13, fontWeight: '600', color: COLORS.textTertiary },
  submitBtn: { height: 56, borderRadius: RADIUS.m, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginTop: SPACING.l },
  submitBtnText: { color: COLORS.primaryText, fontWeight: '700', fontSize: 16, letterSpacing: 1 },
});
