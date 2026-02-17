import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING } from '../constants/theme';

interface RideMapProps {
  mapRef?: any;
  initialRegion?: any;
  showsUserLocation?: boolean;
  startCoord?: { lat: number; lng: number } | null;
  routeCoords?: { latitude: number; longitude: number }[];
  currentLocation?: { latitude: number; longitude: number } | null;
  isRiding?: boolean;
  hazards?: any[];
  children?: React.ReactNode;
}

export default function RideMap({
  startCoord, routeCoords, currentLocation, isRiding, hazards
}: RideMapProps) {
  return (
    <View style={styles.container}>
      {/* Grid lines for map feel */}
      <View style={styles.grid}>
        {[...Array(8)].map((_, i) => (
          <View key={`h${i}`} style={[styles.gridLine, styles.gridH, { top: `${(i + 1) * 11.1}%` }]} />
        ))}
        {[...Array(8)].map((_, i) => (
          <View key={`v${i}`} style={[styles.gridLine, styles.gridV, { left: `${(i + 1) * 11.1}%` }]} />
        ))}
      </View>

      {/* Center crosshair */}
      <View style={styles.crosshair}>
        <MaterialCommunityIcons name="crosshairs-gps" size={36} color={COLORS.primary} />
      </View>

      {/* Location display */}
      {currentLocation && (
        <View style={styles.coordBox}>
          <Text style={styles.coordLat}>{currentLocation.latitude.toFixed(6)}</Text>
          <Text style={styles.coordLng}>{currentLocation.longitude.toFixed(6)}</Text>
        </View>
      )}

      {/* Ride info */}
      {isRiding && routeCoords && (
        <View style={styles.routeInfo}>
          <MaterialCommunityIcons name="map-marker-path" size={16} color={COLORS.primary} />
          <Text style={styles.routeText}>{routeCoords.length} GPS points recorded</Text>
        </View>
      )}

      {/* Hazard count */}
      {hazards && hazards.length > 0 && (
        <View style={styles.hazardCount}>
          <MaterialCommunityIcons name="alert-circle" size={16} color={COLORS.warning} />
          <Text style={styles.hazardCountText}>{hazards.length} hazards nearby</Text>
        </View>
      )}

      {/* Web notice */}
      <View style={styles.notice}>
        <MaterialCommunityIcons name="map" size={14} color={COLORS.textTertiary} />
        <Text style={styles.noticeText}>Full map available on Expo Go</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#141414', position: 'relative', overflow: 'hidden' },
  grid: { ...StyleSheet.absoluteFillObject },
  gridLine: { position: 'absolute', backgroundColor: '#1F1F1F' },
  gridH: { left: 0, right: 0, height: 1 },
  gridV: { top: 0, bottom: 0, width: 1 },
  crosshair: { position: 'absolute', top: '50%', left: '50%', marginTop: -18, marginLeft: -18 },
  coordBox: { position: 'absolute', bottom: 90, left: 0, right: 0, alignItems: 'center' },
  coordLat: { fontSize: 14, fontWeight: '700', color: COLORS.primary, fontVariant: ['tabular-nums'] },
  coordLng: { fontSize: 14, fontWeight: '700', color: COLORS.secondary, fontVariant: ['tabular-nums'] },
  routeInfo: { position: 'absolute', top: 80, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  routeText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  hazardCount: { position: 'absolute', top: 80, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  hazardCountText: { fontSize: 12, color: COLORS.warning, fontWeight: '600' },
  notice: { position: 'absolute', bottom: SPACING.m, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 },
  noticeText: { fontSize: 11, color: COLORS.textTertiary },
});
