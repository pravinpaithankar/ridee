import React from 'react';
import MapViewRN, { Marker, Polyline, MapViewProps, Region } from 'react-native-maps';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../constants/theme';

const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2c2c2c' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

interface RideMapProps {
  mapRef?: React.RefObject<any>;
  initialRegion: Region;
  showsUserLocation?: boolean;
  startCoord?: { lat: number; lng: number } | null;
  routeCoords?: { latitude: number; longitude: number }[];
  currentLocation?: { latitude: number; longitude: number } | null;
  isRiding?: boolean;
  hazards?: any[];
  children?: React.ReactNode;
}

export default function RideMap({
  mapRef, initialRegion, showsUserLocation = true,
  startCoord, routeCoords, currentLocation, isRiding,
  hazards, children
}: RideMapProps) {
  return (
    <MapViewRN
      ref={mapRef}
      style={StyleSheet.absoluteFillObject}
      initialRegion={initialRegion}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={false}
      showsCompass={false}
      userInterfaceStyle="dark"
      customMapStyle={DARK_MAP_STYLE}
      mapType="standard"
    >
      {/* Start marker */}
      {startCoord && (
        <Marker coordinate={{ latitude: startCoord.lat, longitude: startCoord.lng }} title="Start">
          <View style={styles.startMarker}>
            <MaterialCommunityIcons name="flag-checkered" size={18} color="#000" />
          </View>
        </Marker>
      )}

      {/* Route polyline */}
      {routeCoords && routeCoords.length > 1 && (
        <Polyline coordinates={routeCoords} strokeColor={COLORS.primary} strokeWidth={4} />
      )}

      {/* Current position during ride */}
      {isRiding && currentLocation && (
        <Marker coordinate={currentLocation} title="You" anchor={{ x: 0.5, y: 0.5 }}>
          <View style={styles.currentMarker}>
            <View style={styles.currentMarkerInner} />
          </View>
        </Marker>
      )}

      {/* Hazard markers */}
      {hazards && hazards.map((h: any, i: number) => (
        <Marker
          key={h.id || i}
          coordinate={{ latitude: h.lat, longitude: h.lng }}
          title={h.hazard_type}
          description={h.description || `Severity: ${h.severity}/5`}
        >
          <View style={[styles.hazardPin, { backgroundColor: getHazardColor(h.hazard_type) }]}>
            <MaterialCommunityIcons name={getHazardIcon(h.hazard_type) as any} size={14} color="#FFF" />
          </View>
        </Marker>
      ))}

      {children}
    </MapViewRN>
  );
}

function getHazardColor(type: string): string {
  const map: Record<string, string> = {
    pothole: '#FF6B6B', slick_road: '#4ECDC4', debris: '#FFB800',
    construction: '#FF8C42', animal: '#A78BFA', other: '#A0A0A0',
  };
  return map[type] || '#A0A0A0';
}

function getHazardIcon(type: string): string {
  const map: Record<string, string> = {
    pothole: 'circle-off-outline', slick_road: 'water', debris: 'trash-can-outline',
    construction: 'hammer-wrench', animal: 'paw', other: 'alert-circle-outline',
  };
  return map[type] || 'alert-circle-outline';
}

const styles = StyleSheet.create({
  startMarker: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  currentMarker: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(204,255,0,0.3)', justifyContent: 'center', alignItems: 'center' },
  currentMarkerInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: COLORS.primary },
  hazardPin: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#FFF' },
});
