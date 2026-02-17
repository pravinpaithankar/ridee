import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, RefreshControl, TextInput, Modal, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../src/services/api';
import { useLocation } from '../../src/context/LocationContext';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

const HAZARD_TYPES = [
  { key: 'pothole', label: 'Pothole', icon: 'circle-off-outline', color: '#FF6B6B' },
  { key: 'slick_road', label: 'Slick Road', icon: 'water', color: '#4ECDC4' },
  { key: 'debris', label: 'Debris', icon: 'trash-can-outline', color: COLORS.warning },
  { key: 'construction', label: 'Construction', icon: 'hammer-wrench', color: '#FF8C42' },
  { key: 'animal', label: 'Animal', icon: 'paw', color: '#A78BFA' },
  { key: 'other', label: 'Other', icon: 'alert-circle-outline', color: COLORS.textSecondary },
];

export default function MapScreen() {
  const { location, getCurrentLocation, hasPermission, requestPermission } = useLocation();
  const [hazards, setHazards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportType, setReportType] = useState('pothole');
  const [reportSeverity, setReportSeverity] = useState(3);
  const [reportDesc, setReportDesc] = useState('');

  const fetchHazards = async () => {
    try {
      // Fetch hazards near current location if available
      if (location) {
        const res = await api.getHazards(location.latitude, location.longitude);
        setHazards(res);
      } else {
        const res = await api.getHazards();
        setHazards(res);
      }
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchHazards(); }, []);
  // Re-fetch when location becomes available
  useEffect(() => { if (location && !loading) fetchHazards(); }, [location?.latitude]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await getCurrentLocation();
    await fetchHazards();
    setRefreshing(false);
  }, [location]);

  const submitHazard = async () => {
    try {
      // Get real GPS location for the hazard
      let lat: number, lng: number;
      if (location) {
        lat = location.latitude;
        lng = location.longitude;
      } else {
        // Try to get current location
        const loc = await getCurrentLocation();
        if (loc) {
          lat = loc.latitude;
          lng = loc.longitude;
        } else {
          Alert.alert('Location Required', 'Could not get your location. Please enable GPS to report a hazard at your current position.');
          return;
        }
      }

      await api.reportHazard({
        lat,
        lng,
        hazard_type: reportType,
        severity: reportSeverity,
        description: reportDesc,
      });
      setShowReport(false);
      setReportDesc('');
      fetchHazards();
    } catch (e) { console.log(e); }
  };

  const confirmHazard = async (id: string) => {
    try {
      await api.confirmHazard(id);
      fetchHazards();
    } catch (e) { console.log(e); }
  };

  const getTypeInfo = (type: string) => HAZARD_TYPES.find(t => t.key === type) || HAZARD_TYPES[5];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>HAZARD MAP</Text>
        <TouchableOpacity testID="report-hazard-btn" style={styles.addBtn} onPress={() => setShowReport(true)} activeOpacity={0.7}>
          <MaterialCommunityIcons name="plus" size={22} color={COLORS.primaryText} />
        </TouchableOpacity>
      </View>

      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={{ gap: SPACING.s, paddingHorizontal: SPACING.m }}>
        {HAZARD_TYPES.map(t => (
          <View key={t.key} style={[styles.chip, { borderColor: t.color + '50' }]}>
            <MaterialCommunityIcons name={t.icon as any} size={14} color={t.color} />
            <Text style={[styles.chipText, { color: t.color }]}>{t.label}</Text>
          </View>
        ))}
      </ScrollView>

      <ScrollView
        style={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {hazards.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="map-marker-off" size={40} color={COLORS.textTertiary} />
            <Text style={styles.emptyText}>No hazards reported nearby</Text>
            <Text style={styles.emptySubtext}>Be the first to report!</Text>
          </View>
        ) : (
          hazards.map((h, i) => {
            const info = getTypeInfo(h.hazard_type);
            return (
              <View key={h.id || i} testID={`hazard-${i}`} style={styles.hazardCard}>
                <View style={[styles.hazardIcon, { backgroundColor: info.color + '15' }]}>
                  <MaterialCommunityIcons name={info.icon as any} size={24} color={info.color} />
                </View>
                <View style={styles.hazardInfo}>
                  <Text style={styles.hazardType}>{info.label}</Text>
                  <Text style={styles.hazardDesc} numberOfLines={1}>{h.description || 'No description'}</Text>
                  <View style={styles.hazardMeta}>
                    <View style={styles.severityDots}>
                      {[1, 2, 3, 4, 5].map(s => (
                        <View key={s} style={[styles.severityDot, { backgroundColor: s <= h.severity ? info.color : COLORS.border }]} />
                      ))}
                    </View>
                    <Text style={styles.confirms}>{h.confirmations} confirms</Text>
                  </View>
                </View>
                <TouchableOpacity testID={`confirm-hazard-${i}`} style={styles.confirmBtn} onPress={() => confirmHazard(h.id)} activeOpacity={0.7}>
                  <MaterialCommunityIcons name="check-circle-outline" size={20} color={COLORS.primary} />
                </TouchableOpacity>
              </View>
            );
          })
        )}
        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Report Modal */}
      <Modal visible={showReport} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Report Hazard</Text>
              <TouchableOpacity testID="close-report-modal" onPress={() => setShowReport(false)}>
                <MaterialCommunityIcons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>TYPE</Text>
            <View style={styles.typeGrid}>
              {HAZARD_TYPES.map(t => (
                <TouchableOpacity key={t.key} testID={`hazard-type-${t.key}`} style={[styles.typeBtn, reportType === t.key && { borderColor: t.color, backgroundColor: t.color + '15' }]} onPress={() => setReportType(t.key)} activeOpacity={0.7}>
                  <MaterialCommunityIcons name={t.icon as any} size={20} color={reportType === t.key ? t.color : COLORS.textTertiary} />
                  <Text style={[styles.typeBtnText, reportType === t.key && { color: t.color }]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>SEVERITY</Text>
            <View style={styles.severityRow}>
              {[1, 2, 3, 4, 5].map(s => (
                <TouchableOpacity key={s} testID={`severity-${s}`} style={[styles.sevBtn, reportSeverity === s && styles.sevBtnActive]} onPress={() => setReportSeverity(s)} activeOpacity={0.7}>
                  <Text style={[styles.sevBtnText, reportSeverity === s && styles.sevBtnTextActive]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>DESCRIPTION</Text>
            <TextInput testID="hazard-desc-input" style={styles.textArea} placeholder="Describe the hazard..." placeholderTextColor={COLORS.textTertiary} value={reportDesc} onChangeText={setReportDesc} multiline numberOfLines={3} />

            <TouchableOpacity testID="submit-hazard-btn" style={styles.submitBtn} onPress={submitHazard} activeOpacity={0.7}>
              <Text style={styles.submitBtnText}>REPORT HAZARD</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.m, marginTop: SPACING.m },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.text, letterSpacing: 1 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  chips: { marginTop: SPACING.m, maxHeight: 40 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: SPACING.s, paddingVertical: SPACING.xs, borderRadius: RADIUS.round, borderWidth: 1, borderColor: COLORS.border },
  chipText: { fontSize: 12, fontWeight: '600' },
  list: { flex: 1, paddingHorizontal: SPACING.m, marginTop: SPACING.m },
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyText: { color: COLORS.textSecondary, fontSize: 16, fontWeight: '600', marginTop: SPACING.m },
  emptySubtext: { color: COLORS.textTertiary, fontSize: 13, marginTop: SPACING.xs },
  hazardCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: RADIUS.l, padding: SPACING.m, marginBottom: SPACING.s, borderWidth: 1, borderColor: COLORS.borderSubtle },
  hazardIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  hazardInfo: { flex: 1, marginLeft: SPACING.m },
  hazardType: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  hazardDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  hazardMeta: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xs, gap: SPACING.s },
  severityDots: { flexDirection: 'row', gap: 3 },
  severityDot: { width: 6, height: 6, borderRadius: 3 },
  confirms: { fontSize: 11, color: COLORS.textTertiary },
  confirmBtn: { padding: SPACING.s },
  modalOverlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.card, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, padding: SPACING.l, paddingBottom: SPACING.xxl },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.l },
  modalTitle: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  modalLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textTertiary, letterSpacing: 2, marginTop: SPACING.m, marginBottom: SPACING.s },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.s },
  typeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: SPACING.m, paddingVertical: SPACING.s, borderRadius: RADIUS.m, borderWidth: 1, borderColor: COLORS.border },
  typeBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.textTertiary },
  severityRow: { flexDirection: 'row', gap: SPACING.s },
  sevBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.cardHighlight, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  sevBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  sevBtnText: { fontSize: 16, fontWeight: '700', color: COLORS.textSecondary },
  sevBtnTextActive: { color: COLORS.primaryText },
  textArea: { backgroundColor: COLORS.bg, borderRadius: RADIUS.m, padding: SPACING.m, color: COLORS.text, fontSize: 14, borderWidth: 1, borderColor: COLORS.border, minHeight: 80, textAlignVertical: 'top' },
  submitBtn: { height: 56, borderRadius: RADIUS.m, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginTop: SPACING.l },
  submitBtnText: { color: COLORS.primaryText, fontWeight: '700', fontSize: 16, letterSpacing: 1 },
});
