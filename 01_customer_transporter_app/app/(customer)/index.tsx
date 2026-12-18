import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, SectionTitle } from '@/components/UiKit';
import { useReverbChannel } from '@/hooks/useReverbChannel';
import { logisticsApi } from '@/services/logisticsApi';
import { useAuthStore } from '@/store/authStore';
import { formatINR, formatStageLabel } from '@/utils/formatters';

export default function CustomerDashboardScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const loadsQuery = useQuery({
    queryKey: ['customer', 'loads'],
    queryFn: logisticsApi.getCustomerLoads,
    refetchInterval: 8000,
  });

  const bookingsQuery = useQuery({
    queryKey: ['customer', 'bookings'],
    queryFn: logisticsApi.getCustomerBookings,
    refetchInterval: 8000,
  });

  const refreshCustomer = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['customer'] });
  }, [qc]);

  useReverbChannel(
    user?.customer?.id ? `customers.${user.customer.id}` : null,
    ['booking.request_created', 'booking.status_updated', 'driver.assigned'],
    refreshCustomer
  );

  const loads = loadsQuery.data ?? [];
  const bookings = bookingsQuery.data ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={{ backgroundColor: Colors.navy900, marginBottom: Spacing.lg }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Badge
              label={`GST: ${user?.business_profile?.gst_verification_status ?? 'pending'}`}
              tone={user?.business_profile?.gst_verification_status === 'verified' ? 'success' : 'orange'}
            />
            <Text style={styles.companyName}>{user?.customer?.company_name ?? user?.name}</Text>
            <Text style={styles.gstMeta}>GSTIN: {user?.business_profile?.gstin ?? 'Not submitted'}</Text>
          </View>
          <Button
            title="Sign Out"
            variant="outline"
            style={{ height: 36, paddingHorizontal: 12 }}
            onPress={async () => {
              await logout();
              router.replace('/');
            }}
          />
        </View>
        <View style={styles.ctaRow}>
          <Button
            title="+ Book / Post Load"
            onPress={() => router.push('/(customer)/book')}
            style={{ flex: 1 }}
          />
          <Button
            title="Public Calculator"
            variant="outline"
            onPress={() => router.push('/')}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      <View style={styles.kpiRow}>
        <Card style={styles.kpiCard}>
          <Text style={styles.kpiVal}>{loads.filter((l) => l.status === 'bidding').length}</Text>
          <Text style={styles.kpiLbl}>Live Auctions</Text>
        </Card>
        <Card style={styles.kpiCard}>
          <Text style={styles.kpiVal}>{bookings.filter((b) => b.status === 'in_transit').length}</Text>
          <Text style={styles.kpiLbl}>In Transit</Text>
        </Card>
        <Card style={styles.kpiCard}>
          <Text style={styles.kpiVal}>{bookings.length}</Text>
          <Text style={styles.kpiLbl}>Total Bookings</Text>
        </Card>
      </View>

      <SectionTitle title="Posted Loads & Active Quotations" subtitle="Tap any load to compare transporter bids" />
      {loads.length === 0 ? (
        <Card style={{ marginBottom: Spacing.lg }}>
          <Text style={styles.empty}>No loads posted yet. Book an instant truck or start competitive bidding.</Text>
        </Card>
      ) : (
        loads.map((ld) => (
          <Pressable
            key={ld.id}
            onPress={() =>
              ld.booking
                ? router.push(`/(customer)/bookings/${ld.booking.id}`)
                : router.push(`/(customer)/loads/${ld.id}`)
            }
          >
            <Card style={{ marginBottom: 10 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>
                  {ld.pickup_city} → {ld.drop_city}
                </Text>
                <Badge label={formatStageLabel(ld.status)} tone={ld.status === 'bidding' ? 'orange' : 'navy'} />
              </View>
              <Text style={styles.cardMeta}>
                {ld.load_number} • {ld.vehicle_type?.name} • {ld.cargo_weight_tonnes} MT • {ld.booking_mode.toUpperCase()}
              </Text>
              <View style={[styles.rowBetween, { marginTop: 8 }]}>
                <Text style={styles.price}>Est. {formatINR(ld.estimated_price)}</Text>
                {ld.auction ? (
                  <Text style={styles.bidCount}>
                    {ld.auction.bids_count} Bids {ld.auction.lowest_bid_amount ? `(Low: ${formatINR(ld.auction.lowest_bid_amount)})` : ''}
                  </Text>
                ) : null}
              </View>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  companyName: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.white, marginTop: 8 },
  gstMeta: { fontFamily: Fonts.regular, fontSize: 12, color: '#CBD5E1', marginTop: 2 },
  ctaRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: Spacing.lg },
  kpiCard: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  kpiVal: { fontFamily: Fonts.bold, fontSize: 22, color: Colors.navy900 },
  kpiLbl: { fontFamily: Fonts.medium, fontSize: 11, color: Colors.charcoal500, marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.navy900 },
  cardMeta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
  price: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.orange600 },
  bidCount: { fontFamily: Fonts.semibold, fontSize: 12, color: Colors.navy900 },
  empty: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal500 },
});
