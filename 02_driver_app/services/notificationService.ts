import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { driverApi } from './driverApi';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerDriverPushNotifications(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    finalStatus = req.status;
  }
  if (finalStatus !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('trip-alerts', {
      name: 'Trip Assignments & Dispatch',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF6B00',
    });
  }

  try {
    const tokenObj = await Notifications.getDevicePushTokenAsync();
    const tokenStr = String(tokenObj.data);
    await driverApi.updateFcmToken(tokenStr);
    return tokenStr;
  } catch {
    return null;
  }
}
