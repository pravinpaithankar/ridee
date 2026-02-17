import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/context/AuthContext';
import { LocationProvider } from '../src/context/LocationContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <LocationProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0F0F0F' } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="trip-history" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="rider-matching" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="group-rides" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="sos" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="ai-assistant" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
      </LocationProvider>
    </AuthProvider>
  );
}
