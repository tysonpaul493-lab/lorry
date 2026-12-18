import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { driverApi } from './driverApi';

export const BACKGROUND_GPS_TASK = 'FR8PULSE_DRIVER_BACKGROUND_GPS';
const ACTIVE_ASSIGNMENT_KEY = 'fr8pulse_active_gps_assignment_id';

let foregroundSubscription: Location.LocationSubscription | null = null;

// Register background location task strictly for authorized real hardware GPS telemetry
if (Platform.OS !== 'web') {
  TaskManager.defineTask(BACKGROUND_GPS_TASK, async ({ data, error }) => {
    if (error || !data) return;
    const { locations } = data as { locations: Location.LocationObject[] };
    const latest = locations?.[0];
    if (!latest) return;

    const assignmentIdStr = await AsyncStorage.getItem(ACTIVE_ASSIGNMENT_KEY);
    if (!assignmentIdStr) return;

    try {
      await driverApi.sendGpsPing(Number(assignmentIdStr), {
        latitude: latest.coords.latitude,
        longitude: latest.coords.longitude,
        speed_kmh: latest.coords.speed != null && latest.coords.speed >= 0 ? Number((latest.coords.speed * 3.6).toFixed(2)) : null,
        heading: latest.coords.heading != null && latest.coords.heading >= 0 ? latest.coords.heading : null,
        accuracy_meters: latest.coords.accuracy ?? null,
        altitude_meters: latest.coords.altitude ?? null,
        is_background: true,
        recorded_at: new Date(latest.timestamp).toISOString(),
      });
    } catch {
      // Transient offline pings will resume on next hardware fix
    }
  });
}

export async function getCurrentHardwareLocation(): Promise<Location.LocationObject> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Foreground location permission is required to read real GPS coordinates.');
  }
  return Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });
}

export async function startLiveTripTracking(
  assignmentId: number,
  onLocationUpdate?: (loc: Location.LocationObject) => void,
): Promise<{ mode: 'foreground' | 'background' }> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') {
    throw new Error('Location permission denied. Enable GPS access to share live trip location.');
  }

  await AsyncStorage.setItem(ACTIVE_ASSIGNMENT_KEY, String(assignmentId));

  let mode: 'foreground' | 'background' = 'foreground';
  if (Platform.OS !== 'web') {
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status === 'granted') {
      mode = 'background';
      const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_GPS_TASK);
      if (!isRunning) {
        await Location.startLocationUpdatesAsync(BACKGROUND_GPS_TASK, {
          accuracy: Location.Accuracy.High,
          timeInterval: 15000,
          distanceInterval: 50,
          foregroundService: {
            notificationTitle: 'FR8Pulse Live Trip Tracking',
            notificationBody: 'Sharing verified route GPS with dispatch & customer',
            notificationColor: '#FF6B00',
          },
          showsBackgroundLocationIndicator: true,
        });
      }
    }
  }

  await driverApi.startTracking(assignmentId, mode);

  if (foregroundSubscription) {
    foregroundSubscription.remove();
  }

  foregroundSubscription = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 15000,
      distanceInterval: 40,
    },
    async (loc) => {
      onLocationUpdate?.(loc);
      try {
        await driverApi.sendGpsPing(assignmentId, {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          speed_kmh: loc.coords.speed != null && loc.coords.speed >= 0 ? Number((loc.coords.speed * 3.6).toFixed(2)) : null,
          heading: loc.coords.heading != null && loc.coords.heading >= 0 ? loc.coords.heading : null,
          accuracy_meters: loc.coords.accuracy ?? null,
          altitude_meters: loc.coords.altitude ?? null,
          is_background: false,
          recorded_at: new Date(loc.timestamp).toISOString(),
        });
      } catch {
        // Handled silently so GPS watcher keeps running
      }
    }
  );

  return { mode };
}

export async function stopLiveTripTracking(assignmentId: number): Promise<void> {
  if (foregroundSubscription) {
    foregroundSubscription.remove();
    foregroundSubscription = null;
  }
  await AsyncStorage.removeItem(ACTIVE_ASSIGNMENT_KEY);

  if (Platform.OS !== 'web') {
    const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_GPS_TASK);
    if (isRunning) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_GPS_TASK);
    }
  }

  await driverApi.stopTracking(assignmentId);
}
