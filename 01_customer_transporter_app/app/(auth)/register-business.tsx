import React from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Button, Card, LabeledInput } from '@/components/UiKit';
import { registerBusinessSchema } from '@/utils/schemas';
import { logisticsApi } from '@/services/logisticsApi';
import { useAuthStore } from '@/store/authStore';
import type { z } from 'zod';

type FormValues = z.infer<typeof registerBusinessSchema>;

export default function RegisterBusinessScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const refreshUser = useAuthStore((s) => s.refreshUser);
  const role = user?.primary_role === 'transporter' ? 'transporter' : 'customer';

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(registerBusinessSchema),
    defaultValues: {
      role,
      legal_name: user?.name ?? '',
      gstin: '',
      business_type: role === 'transporter' ? 'fleet_owner' : 'manufacturer',
      address_line1: '',
      city: '',
      state: '',
      pincode: '',
    },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      await logisticsApi.registerBusiness(values);
      await refreshUser();
      router.replace(role === 'transporter' ? '/(transporter)' : '/(customer)');
    } catch (e: unknown) {
      Alert.alert('Registration Failed', String(e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.title}>
          {role === 'transporter' ? 'Transporter Fleet & GST Verification' : 'Business & GST Registration'}
        </Text>
        <Text style={styles.subtitle}>
          Required for compliant GST Tax Invoices, E-Way Bills & Lorry Receipts.
        </Text>

        <Controller
          control={control}
          name="legal_name"
          render={({ field: { onChange, value } }) => (
            <LabeledInput label="Company Legal Name" value={value} onChangeText={onChange} error={errors.legal_name?.message} />
          )}
        />
        <Controller
          control={control}
          name="gstin"
          render={({ field: { onChange, value } }) => (
            <LabeledInput
              label="15-Digit GSTIN"
              value={value}
              onChangeText={(t) => onChange(t.toUpperCase())}
              autoCapitalize="characters"
              maxLength={15}
              placeholder="29AABCD1234F1Z5"
              error={errors.gstin?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="address_line1"
          render={({ field: { onChange, value } }) => (
            <LabeledInput label="Registered Address" value={value} onChangeText={onChange} error={errors.address_line1?.message} />
          )}
        />
        <Controller
          control={control}
          name="city"
          render={({ field: { onChange, value } }) => (
            <LabeledInput label="City" value={value} onChangeText={onChange} error={errors.city?.message} />
          )}
        />
        <Controller
          control={control}
          name="state"
          render={({ field: { onChange, value } }) => (
            <LabeledInput label="State" value={value} onChangeText={onChange} error={errors.state?.message} />
          )}
        />
        <Controller
          control={control}
          name="pincode"
          render={({ field: { onChange, value } }) => (
            <LabeledInput label="Pincode" value={value} onChangeText={onChange} keyboardType="number-pad" error={errors.pincode?.message} />
          )}
        />

        {role === 'transporter' ? (
          <>
            <Controller
              control={control}
              name="bank_account_number"
              render={({ field: { onChange, value } }) => (
                <LabeledInput label="Settlement Bank Account #" value={value ?? ''} onChangeText={onChange} />
              )}
            />
            <Controller
              control={control}
              name="bank_ifsc"
              render={({ field: { onChange, value } }) => (
                <LabeledInput label="Bank IFSC Code" value={value ?? ''} onChangeText={(t) => onChange(t.toUpperCase())} />
              )}
            />
          </>
        ) : null}

        <Button title="Submit GST & Continue" onPress={handleSubmit(onSubmit)} loading={isSubmitting} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  title: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.navy900 },
  subtitle: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal500, marginTop: 4, marginBottom: 16 },
});
