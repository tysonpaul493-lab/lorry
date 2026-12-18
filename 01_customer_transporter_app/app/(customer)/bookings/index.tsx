import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Card, SectionTitle } from '@/components/UiKit';
import { useReverbChannel } from '@/hooks/useReverbChannel';
import { logisticsApi } from '@/services/logisticsApi';
import { useAuthStore } from '@/store/authStore';
import { formatINR, formatStageLabel } from '@/utils/formatters';

export default function CustomerBookingsHistoryScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const bookingsQuery = useQuery({
    queryKey: ['customer', 'bookings'],
    queryFn: logisticsApi.getCustomerBookings,
    refetchInterval: 8000,
  });

  const refreshBookings = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['customer', 'bookings'] });
  }, [qc]);

  useReverbChannel(
    user?.customer?.id ? `customers.${user.customer.id}` : null,
    ['booking.request_created', 'booking.status_updated', 'driver.assigned'],
    refreshBookings
  );

  const bookings = bookingsQuery.data ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle title="Bookings & Live Shipments" subtitle="Tap any booking for live map tracking, Razorpay checkout & LR/POD docs" />
      {bookings.map((bk) => (
        <Pressable key={bk.id} onPress={() => router.push(`/(customer)/bookings/${bk.id}`)}>
          <Card style={{ marginBottom: 12 }}>
            <View style={styles.row}>
              <Text style={styles.num}>{bk.booking_number}</Text>
              <Badge label={formatStageLabel(bk.status)} tone={bk.status === 'in_transit' ? 'orange' : 'navy'} />
            </View>
            <Text style={styles.route}>
              {bk.load_record?.pickup_city} → {bk.load_record?.drop_city}
            </Text>
            <Text style={styles.meta}>
              {bk.load_record?.vehicle_type?.name} • {bk.transporter?.company_name ?? 'Assigning Fleet'}
            </Text>
            <View style={[styles.row, { marginTop: 10 }]}>
              <Text style={styles.amt}>{formatINR(bk.total_amount)}</Text>
              <Badge
                label={formatStageLabel(bk.payment_status)}
                tone={bk.payment_status === 'fully_paid' ? 'success' : 'warning'}
              />
            </View>
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  num: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.orange600 },
  route: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900, marginTop: 6 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 3 },
  amt: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900 },
});
