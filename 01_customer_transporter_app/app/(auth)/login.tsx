import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, LabeledInput } from '@/components/UiKit';
import { logisticsApi } from '@/services/logisticsApi';
import { useAuthStore } from '@/store/authStore';

export default function OtpLoginScreen() {
  const params = useLocalSearchParams<{ role?: string }>();
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [role, setRole] = useState<'customer' | 'transporter'>(
    params.role === 'transporter' ? 'transporter' : 'customer'
  );
  const [phone, setPhone] = useState(role === 'customer' ? '9876543210' : '9876500001');
  const [otp, setOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [devPreview, setDevPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const switchRole = (nextRole: 'customer' | 'transporter') => {
    setRole(nextRole);
    setPhone(nextRole === 'customer' ? '9876543210' : '9876500001');
    setOtpRequested(false);
    setDevPreview(null);
    setOtp('');
    setErrorMsg(null);
  };

  const handleRequestOtp = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await logisticsApi.requestOtp(phone, role);
      setOtpRequested(true);
      if (res.dev_otp_preview) {
        setDevPreview(res.dev_otp_preview);
        setOtp(res.dev_otp_preview);
      }
    } catch (err: unknown) {
      setErrorMsg('Failed to dispatch OTP. Verify backend API is running.');
      Alert.alert('OTP Error', String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const session = await logisticsApi.verifyOtp({ phone, otp, role });
      await setSession(session.token, session.user);
      if (!session.user.business_profile?.gstin) {
        router.replace('/(auth)/register-business');
        return;
      }
      router.replace(session.user.primary_role === 'transporter' ? '/(transporter)' : '/(customer)');
    } catch (err: unknown) {
      setErrorMsg('Invalid OTP or role restriction enforced by server.');
      Alert.alert('Verification Failed', String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Badge label="Role-Isolated Authentication" tone="navy" />
        <Text style={styles.title}>Select Your Account Experience</Text>
        <Text style={styles.subtitle}>
          Customer and Transporter permissions are strictly isolated on both API and navigation levels.
        </Text>

        <View style={styles.roleSwitch}>
          <Pressable
            onPress={() => switchRole('customer')}
            style={[styles.roleTab, role === 'customer' && styles.roleTabActive]}
          >
            <Text style={[styles.roleTabText, role === 'customer' && { color: Colors.white }]}>
              Customer (Shipper)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => switchRole('transporter')}
            style={[styles.roleTab, role === 'transporter' && styles.roleTabActive]}
          >
            <Text style={[styles.roleTabText, role === 'transporter' && { color: Colors.white }]}>
              Transporter (Fleet)
            </Text>
          </Pressable>
        </View>

        <LabeledInput
          label="Mobile Number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="+91 9876543210"
        />

        {otpRequested ? (
          <>
            {devPreview ? (
              <View style={styles.devBanner}>
                <Text style={styles.devBannerText}>Dev SMS Log OTP: {devPreview}</Text>
              </View>
            ) : null}
            <LabeledInput
              label="6-Digit OTP"
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="Enter 6-digit OTP"
            />
            <Button title="Verify & Enter Portal" onPress={handleVerifyOtp} loading={loading} />
            <Button
              title="Resend OTP"
              variant="ghost"
              onPress={handleRequestOtp}
              style={{ marginTop: 8 }}
            />
          </>
        ) : (
          <Button title="Send OTP" onPress={handleRequestOtp} loading={loading} />
        )}

        {errorMsg ? <Text style={styles.err}>{errorMsg}</Text> : null}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, flexGrow: 1, justifyContent: 'center' },
  title: { fontFamily: Fonts.bold, fontSize: 22, color: Colors.navy900, marginTop: 12 },
  subtitle: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal500, marginTop: 4, marginBottom: 16 },
  roleSwitch: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  roleTab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  roleTabActive: { backgroundColor: Colors.navy900, borderColor: Colors.navy900 },
  roleTabText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.charcoal700 },
  devBanner: { backgroundColor: Colors.orange100, padding: 10, borderRadius: 8, marginBottom: 12 },
  devBannerText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.orange600 },
  err: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.danger, marginTop: 12 },
});
