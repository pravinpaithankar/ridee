import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, RefreshControl, TextInput, Modal, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../src/services/api';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

export default function GarageScreen() {
  const [bikes, setBikes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', make: '', model: '', year: '2024', cc: '', torque: '', dry_weight: '', color: '' });

  const fetchBikes = async () => {
    try {
      const res = await api.getBikes();
      setBikes(res);
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchBikes(); }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBikes();
    setRefreshing(false);
  }, []);

  const addBike = async () => {
    if (!form.name || !form.make || !form.model) return;
    try {
      await api.createBike({ ...form, year: parseInt(form.year) || 2024, cc: parseInt(form.cc) || 0 });
      setShowAdd(false);
      setForm({ name: '', make: '', model: '', year: '2024', cc: '', torque: '', dry_weight: '', color: '' });
      fetchBikes();
    } catch (e) { console.log(e); }
  };

  const deleteBike = async (id: string) => {
    try {
      await api.deleteBike(id);
      fetchBikes();
    } catch (e) { console.log(e); }
  };

  if (loading) {
    return <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>MY GARAGE</Text>
        <TouchableOpacity testID="add-bike-btn" style={styles.addBtn} onPress={() => setShowAdd(true)} activeOpacity={0.7}>
          <MaterialCommunityIcons name="plus" size={22} color={COLORS.primaryText} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {bikes.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="motorbike" size={48} color={COLORS.textTertiary} />
            <Text style={styles.emptyTitle}>No bikes yet</Text>
            <Text style={styles.emptyText}>Add your first motorcycle</Text>
          </View>
        ) : (
          bikes.map((bike, i) => (
            <View key={bike.id} testID={`bike-card-${i}`} style={styles.bikeCard}>
              <View style={styles.bikeIconWrap}>
                <MaterialCommunityIcons name="motorbike" size={32} color={COLORS.primary} />
              </View>
              <View style={styles.bikeInfo}>
                <Text style={styles.bikeName}>{bike.name}</Text>
                <Text style={styles.bikeMake}>{bike.make} {bike.model}</Text>
                <View style={styles.specRow}>
                  {bike.cc > 0 && (
                    <View style={styles.specBadge}>
                      <Text style={styles.specText}>{bike.cc}cc</Text>
                    </View>
                  )}
                  {bike.year > 0 && (
                    <View style={styles.specBadge}>
                      <Text style={styles.specText}>{bike.year}</Text>
                    </View>
                  )}
                  {bike.color ? (
                    <View style={styles.specBadge}>
                      <Text style={styles.specText}>{bike.color}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <TouchableOpacity testID={`delete-bike-${i}`} style={styles.deleteBtn} onPress={() => deleteBike(bike.id)} activeOpacity={0.7}>
                <MaterialCommunityIcons name="trash-can-outline" size={20} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          ))
        )}
        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Add Bike Modal */}
      <Modal visible={showAdd} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Motorcycle</Text>
              <TouchableOpacity testID="close-add-bike-modal" onPress={() => setShowAdd(false)}>
                <MaterialCommunityIcons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { key: 'name', label: 'Nickname', placeholder: 'e.g., Thunder' },
                { key: 'make', label: 'Make', placeholder: 'e.g., Kawasaki' },
                { key: 'model', label: 'Model', placeholder: 'e.g., Z900' },
                { key: 'year', label: 'Year', placeholder: '2024', keyboard: 'numeric' },
                { key: 'cc', label: 'Engine (cc)', placeholder: '948', keyboard: 'numeric' },
                { key: 'color', label: 'Color', placeholder: 'e.g., Metallic Graphite' },
              ].map(f => (
                <View key={f.key}>
                  <Text style={styles.formLabel}>{f.label}</Text>
                  <TextInput
                    testID={`bike-${f.key}-input`}
                    style={styles.formInput}
                    placeholder={f.placeholder}
                    placeholderTextColor={COLORS.textTertiary}
                    value={(form as any)[f.key]}
                    onChangeText={v => setForm(p => ({ ...p, [f.key]: v }))}
                    keyboardType={f.keyboard as any || 'default'}
                  />
                </View>
              ))}
              <TouchableOpacity testID="submit-bike-btn" style={styles.submitBtn} onPress={addBike} activeOpacity={0.7}>
                <Text style={styles.submitBtnText}>ADD TO GARAGE</Text>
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
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.m, marginTop: SPACING.m },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.text, letterSpacing: 1 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  list: { flex: 1, paddingHorizontal: SPACING.m, marginTop: SPACING.m },
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700', marginTop: SPACING.m },
  emptyText: { color: COLORS.textTertiary, fontSize: 14, marginTop: SPACING.xs },
  bikeCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginBottom: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  bikeIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primary + '15', justifyContent: 'center', alignItems: 'center' },
  bikeInfo: { flex: 1, marginLeft: SPACING.m },
  bikeName: { fontSize: 18, fontWeight: '900', color: COLORS.text },
  bikeMake: { fontSize: 14, color: COLORS.textSecondary, marginTop: 2 },
  specRow: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.s },
  specBadge: { backgroundColor: COLORS.cardHighlight, paddingHorizontal: SPACING.s, paddingVertical: 2, borderRadius: RADIUS.s },
  specText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  deleteBtn: { padding: SPACING.s },
  modalOverlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.card, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, padding: SPACING.l, paddingBottom: SPACING.xxl, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.m },
  modalTitle: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  formLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 1, marginTop: SPACING.m, marginBottom: SPACING.xs },
  formInput: { height: 48, backgroundColor: COLORS.bg, borderRadius: RADIUS.m, paddingHorizontal: SPACING.m, color: COLORS.text, fontSize: 15, borderWidth: 1, borderColor: COLORS.border },
  submitBtn: { height: 56, borderRadius: RADIUS.m, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginTop: SPACING.l },
  submitBtnText: { color: COLORS.primaryText, fontWeight: '700', fontSize: 16, letterSpacing: 1 },
});
