import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Colors, Fonts } from '@/constants/theme';
import { driverApi } from '@/services/driverApi';
import { getCurrentHardwareLocation } from '@/services/locationTrackingService';
import { useDriverAuthStore } from '@/store/driverAuthStore';

export default function DriverProfileAndSosScreen() {
  const router = useRouter();
  const logout = useDriverAuthStore((s) => s.logout);
  const [sosNote, setSosNote] = useState('Vehicle breakdown / urgent highway assistance needed');
  const [sendingSos, setSendingSos] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['driver', 'profile'],
    queryFn: driverApi.getProfile,
  });

  const triggerSos = async () => {
    setSendingSos(true);
    try {
      let latitude: number | undefined;
      let longitude: number | undefined;
      try {
        const loc = await getCurrentHardwareLocation();
        latitude = loc.coords.latitude;
        longitude = loc.coords.longitude;
      } catch {
        // Send SOS even if GPS permission unavailable
      }
      await driverApi.triggerEmergencySos({ latitude, longitude, message: sosNote });
      Alert.alert('SOS Dispatched', 'Control Tower alerted with your driver details and coordinates.');
    } catch (e) {
      Alert.alert('SOS Error', String(e));
    } finally {
      setSendingSos(false);
    }
  };

  const p = profileQuery.data;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.name}>{p?.full_name ?? 'Driver Profile'}</Text>
        <Text style={styles.meta}>Phone: {p?.phone}</Text>
        <Text style={styles.meta}>License #: {p?.license_number}</Text>
        <Text style={styles.meta}>Fleet Partner: {p?.transporter?.company_name ?? 'Independent'}</Text>
        <Text style={styles.meta}>KYC: {p?.kyc_status ?? 'pending'} • Rating: ★ {p?.rating_avg ?? 5}</Text>
      </View>

      <View style={[styles.card, { borderColor: Colors.danger }]}>
        <Text style={[styles.secTitle, { color: Colors.danger }]}>Emergency Highway SOS Support</Text>
        <TextInput value={sosNote} onChangeText={setSosNote} style={styles.input} multiline />
        <Pressable style={styles.sosBtn} onPress={triggerSos} disabled={sendingSos}>
          <Text style={styles.sosBtnText}>{sendingSos ? 'Dispatching SOS...' : 'TRIGGER EMERGENCY SOS'}</Text>
        </Pressable>
      </View>

      <Pressable
        style={styles.logoutBtn}
        onPress={async () => {
          await logout();
          router.replace('/(auth)/login');
        }}
      >
        <Text style={styles.logoutText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: Colors.surface, flexGrow: 1 },
  card: { backgroundColor: Colors.white, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, padding: 16, marginBottom: 14 },
  name: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.navy900, marginBottom: 6 },
  meta: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal700, marginBottom: 4 },
  secTitle: { fontFamily: Fonts.bold, fontSize: 16, marginBottom: 8 },
  input: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    fontFamily: Fonts.regular,
  },
  sosBtn: { backgroundColor: Colors.danger, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sosBtnText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.white },
  logoutBtn: { backgroundColor: Colors.navy900, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  logoutText: { fontFamily: Fonts.semibold, fontSize: 15, color: Colors.white },
});
