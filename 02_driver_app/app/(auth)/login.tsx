import React, { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, Fonts } from '@/constants/theme';
import { driverApi } from '@/services/driverApi';
import { registerDriverPushNotifications } from '@/services/notificationService';
import { useDriverAuthStore } from '@/store/driverAuthStore';

export default function DriverLoginScreen() {
  const router = useRouter();
  const setSession = useDriverAuthStore((s) => s.setSession);

  const [phone, setPhone] = useState('9876511111');
  const [otp, setOtp] = useState('');
  const [requested, setRequested] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const requestOtp = async () => {
    setLoading(true);
    try {
      const res = await driverApi.requestOtp(phone);
      setRequested(true);
      if (res.dev_otp_preview) {
        setDevOtp(res.dev_otp_preview);
        setOtp(res.dev_otp_preview);
      }
    } catch (e) {
      Alert.alert('OTP Error', String(e));
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    setLoading(true);
    try {
      const session = await driverApi.verifyOtp(phone, otp);
      await setSession(session.token, session.user);
      await registerDriverPushNotifications();
      router.replace('/(driver)');
    } catch (e) {
      Alert.alert('Login Failed', String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Image source={require('../../assets/fr8_logo_mark.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.title}>FR8Pulse Driver App</Text>
        <Text style={styles.sub}>Sign in with your fleet-registered phone number to view assigned trips & live GPS dispatch.</Text>

        <Text style={styles.label}>Mobile Number</Text>
        <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={styles.input} />

        {requested ? (
          <>
            {devOtp ? <Text style={styles.devOtp}>Dev SMS Log OTP: {devOtp}</Text> : null}
            <Text style={styles.label}>6-Digit OTP</Text>
            <TextInput value={otp} onChangeText={setOtp} keyboardType="number-pad" maxLength={6} style={styles.input} />
            <Pressable style={styles.btn} onPress={verifyOtp} disabled={loading}>
              <Text style={styles.btnText}>{loading ? 'Signing In...' : 'Verify & Start Driving'}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable style={styles.btn} onPress={requestOtp} disabled={loading}>
            <Text style={styles.btnText}>{loading ? 'Sending...' : 'Request Driver OTP'}</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, backgroundColor: Colors.navy900 },
  card: { backgroundColor: Colors.white, borderRadius: 20, padding: 24 },
  logo: { width: 56, height: 56, marginBottom: 12 },
  title: { fontFamily: Fonts.bold, fontSize: 22, color: Colors.navy900 },
  sub: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal500, marginTop: 4, marginBottom: 18 },
  label: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.charcoal700, marginBottom: 6 },
  input: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: 14,
    marginBottom: 14,
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
  devOtp: {
    backgroundColor: Colors.orange100,
    color: Colors.orange600,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontFamily: Fonts.semibold,
  },
  btn: {
    height: 52,
    backgroundColor: Colors.orange500,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.white },
});
