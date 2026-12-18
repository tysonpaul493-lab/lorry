import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, SectionTitle } from '@/components/UiKit';
import { logisticsApi } from '@/services/logisticsApi';
import { useAuthStore } from '@/store/authStore';
import { formatDateTime, formatINR } from '@/utils/formatters';

export default function TransporterDashboardScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const earningsQuery = useQuery({
    queryKey: ['transporter', 'earnings'],
    queryFn: logisticsApi.getTransporterEarnings,
  });

  const summary = earningsQuery.data?.summary;
  const commissions = earningsQuery.data?.commissions ?? [];
  const payouts = earningsQuery.data?.payouts ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={{ backgroundColor: Colors.navy900, marginBottom: Spacing.lg }}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Badge
              label={`Partner: ${user?.transporter?.verification_status ?? 'pending'}`}
              tone={user?.transporter?.verification_status === 'verified' ? 'success' : 'orange'}
            />
            <Text style={styles.title}>{user?.transporter?.company_name ?? user?.name}</Text>
            <Text style={styles.sub}>GSTIN: {user?.business_profile?.gstin ?? 'Pending GST'}</Text>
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
      </Card>

      <View style={styles.grid}>
        <Card style={styles.kpi}>
          <Text style={styles.kpiVal}>{formatINR(summary?.gross_freight)}</Text>
          <Text style={styles.kpiLbl}>Gross Freight</Text>
        </Card>
        <Card style={styles.kpi}>
          <Text style={styles.kpiVal}>{formatINR(summary?.net_earnings)}</Text>
          <Text style={styles.kpiLbl}>Net Earnings</Text>
        </Card>
      </View>
      <View style={[styles.grid, { marginBottom: Spacing.lg }]}>
        <Card style={styles.kpi}>
          <Text style={[styles.kpiVal, { color: Colors.orange600 }]}>{formatINR(summary?.total_platform_commission)}</Text>
          <Text style={styles.kpiLbl}>Platform Commission</Text>
        </Card>
        <Card style={styles.kpi}>
          <Text style={[styles.kpiVal, { color: Colors.success }]}>{formatINR(summary?.settled_paid)}</Text>
          <Text style={styles.kpiLbl}>Payouts Disbursed</Text>
        </Card>
      </View>

      <SectionTitle title="Trip Commission Breakdown" subtitle="Transparent 6.5% default commission after e-POD verification" />
      {commissions.map((c: { id: number; gross_freight_amount: number; commission_amount: number; commission_rate_percent: number; net_transporter_payable: number; status: string; booking?: { booking_number: string } }) => (
        <Card key={c.id} style={{ marginBottom: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{c.booking?.booking_number ?? `Booking #${c.id}`}</Text>
            <Badge label={c.status} tone={c.status === 'settled' ? 'success' : 'navy'} />
          </View>
          <Text style={styles.meta}>
            Gross: {formatINR(c.gross_freight_amount)} • Commission ({c.commission_rate_percent}%): {formatINR(c.commission_amount)}
          </Text>
          <Text style={styles.net}>Net Payable: {formatINR(c.net_transporter_payable)}</Text>
        </Card>
      ))}

      <SectionTitle title="Payout History" />
      {payouts.length === 0 ? (
        <Card>
          <Text style={styles.meta}>No payouts disbursed yet. Verified e-PODs unlock settlement disbursements.</Text>
        </Card>
      ) : (
        payouts.map((p: { id: number; payout_reference: string; amount: number; mode: string; utr_number: string; disbursed_at: string }) => (
          <Card key={p.id} style={{ marginBottom: 10 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{p.payout_reference}</Text>
              <Text style={styles.net}>{formatINR(p.amount)}</Text>
            </View>
            <Text style={styles.meta}>
              {p.mode.toUpperCase()} • UTR: {p.utr_number} • {formatDateTime(p.disbursed_at)}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.white, marginTop: 8 },
  sub: { fontFamily: Fonts.regular, fontSize: 12, color: '#CBD5E1', marginTop: 2 },
  grid: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  kpi: { flex: 1, paddingVertical: 14 },
  kpiVal: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.navy900 },
  kpiLbl: { fontFamily: Fonts.medium, fontSize: 11, color: Colors.charcoal500, marginTop: 3 },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.navy900 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
  net: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.success, marginTop: 6 },
});
