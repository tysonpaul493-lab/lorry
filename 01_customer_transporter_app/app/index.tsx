import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, SectionTitle } from '@/components/UiKit';
import { FreightCalculatorCard } from '@/features/public/FreightCalculatorCard';
import { useFreightCatalog } from '@/hooks/useFreightCatalog';
import { useAuthStore } from '@/store/authStore';
import { formatINR } from '@/utils/formatters';

export default function PublicMarketplaceHome() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { vehicleTypes, popularRoutes, cms } = useFreightCatalog();
  const [truckTab, setTruckTab] = useState<'all' | 'container' | 'open'>('all');

  const trucks = (vehicleTypes.data ?? []).filter((t) =>
    truckTab === 'all' ? true : t.category === truckTab
  );

  const openPortal = (role: 'customer' | 'transporter') => {
    if (user?.primary_role === role) {
      router.push(role === 'customer' ? '/(customer)' : '/(transporter)');
      return;
    }
    router.push({ pathname: '/(auth)/login', params: { role } });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.surface }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.topNav}>
          <View style={styles.brandRow}>
            <Image
              source={require('../assets/fr8_logo_mark.png')}
              style={styles.logoMark}
              resizeMode="contain"
            />
            <View>
              <Text style={styles.brandName}>FR8Pulse</Text>
              <Text style={styles.brandSub}>National Truck Exchange</Text>
            </View>
          </View>
          <View style={styles.navActions}>
            {user ? (
              <Button
                title={user.primary_role === 'transporter' ? 'Fleet Portal' : 'Shipper Portal'}
                variant="primary"
                style={{ height: 38, paddingHorizontal: 14 }}
                onPress={() => openPortal(user.primary_role === 'transporter' ? 'transporter' : 'customer')}
              />
            ) : (
              <Button
                title="Sign In / OTP"
                variant="primary"
                style={{ height: 38, paddingHorizontal: 14 }}
                onPress={() => router.push('/(auth)/login')}
              />
            )}
          </View>
        </View>

        <View style={styles.hero}>
          <Image
            source={require('../assets/hero_highway_truck.jpg')}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.heroOverlay}>
            <Badge label="500+ Routes • 95,000+ Verified Trucks" tone="orange" />
            <Text style={styles.heroTitle}>
              Book Full Truck Load & Competitive Freight Across India
            </Text>
            <Text style={styles.heroDesc}>
              Instant market-backed freight discovery, digital Lorry Receipts (LR), E-Way Bill sync,
              live GPS tracking, and verified e-POD settlements.
            </Text>
            <View style={styles.heroCtaRow}>
              <Button
                title="Shipper: Book Truck"
                onPress={() => openPortal('customer')}
                style={{ flex: 1 }}
              />
              <Button
                title="Fleet: Find Loads"
                variant="navy"
                onPress={() => openPortal('transporter')}
                style={{ flex: 1, borderWidth: 1, borderColor: Colors.white }}
              />
            </View>
          </View>
        </View>

        <View style={styles.statsBar}>
          {[
            { label: 'Daily Shipments', value: cms.data?.stats?.daily_shipments ?? '1,250+' },
            { label: 'Verified Fleet', value: cms.data?.stats?.verified_trucks ?? '95,000+' },
            { label: 'Active Branches', value: cms.data?.stats?.branch_offices ?? '40+' },
            { label: 'POD Centers', value: cms.data?.stats?.pod_centers ?? '50+' },
          ].map((stat) => (
            <View key={stat.label} style={styles.statCell}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.contentWrap}>
          <FreightCalculatorCard
            vehicleTypes={vehicleTypes.data ?? []}
            onBookQuote={(origin, dest, vtypeId, isPartLoad) => {
              if (user?.primary_role === 'customer') {
                router.push({
                  pathname: '/(customer)/book',
                  params: { origin, dest, vehicleTypeId: String(vtypeId), isPartLoad: String(isPartLoad) },
                });
              } else {
                router.push({ pathname: '/(auth)/login', params: { role: 'customer' } });
              }
            }}
          />

          <View style={{ marginTop: Spacing.xl }}>
            <SectionTitle
              title="Truck Catalogue & Dimensions"
              subtitle="Closed Containers & Heavy Open-Body Multi-Axle Lorries"
            />
            <View style={styles.tabRow}>
              {(['all', 'container', 'open'] as const).map((tab) => (
                <Pressable
                  key={tab}
                  onPress={() => setTruckTab(tab)}
                  style={[styles.filterPill, truckTab === tab && styles.filterPillActive]}
                >
                  <Text style={[styles.filterPillText, truckTab === tab && { color: Colors.white }]}>
                    {tab === 'all' ? 'All Trucks' : tab === 'container' ? 'Containers' : 'Open Trucks'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {trucks.map((vt) => (
                <Card key={vt.id} style={styles.truckCard}>
                  <Image
                    source={
                      vt.category === 'container'
                        ? require('../assets/container_fleet_bay.jpg')
                        : require('../assets/open_body_heavy_truck.jpg')
                    }
                    style={styles.truckThumb}
                    resizeMode="cover"
                  />
                  <Badge label={`${vt.tyre_count} Tyre • ${vt.category}`} tone="navy" />
                  <Text style={styles.truckTitle}>{vt.name}</Text>
                  <Text style={styles.truckSpec}>
                    Dimensions: {vt.length_ft} × {vt.width_ft} × {vt.height_ft} ft
                  </Text>
                  <Text style={styles.truckSpec}>
                    Payload: {vt.payload_min_tonnes} – {vt.payload_max_tonnes} Tonnes
                  </Text>
                  <Text style={styles.truckRate}>From ₹{vt.base_rate_per_km}/km</Text>
                </Card>
              ))}
            </ScrollView>
          </View>

          <View style={{ marginTop: Spacing.xl }}>
            <SectionTitle
              title="Popular Indian Freight Corridors"
              subtitle="Indicative 32 ft MXL Container rates from recent completed trips"
            />
            {(popularRoutes.data ?? []).slice(0, 6).map((rt) => (
              <Card key={rt.id} style={{ marginBottom: 10 }}>
                <View style={styles.routeCardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routeTitle}>
                      {rt.origin_city} → {rt.destination_city}
                    </Text>
                    <Text style={styles.routeMeta}>
                      {rt.distance_km} km • ~{rt.estimated_transit_hours} hrs • {rt.historical_trips_count} trips
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.routePrice}>
                      {rt.sample_32ft_mxl_pricing ? formatINR(rt.sample_32ft_mxl_pricing.median_freight) : 'Quote'}
                    </Text>
                    <Badge label={rt.demand_level} tone={rt.demand_level === 'peak' ? 'orange' : 'navy'} />
                  </View>
                </View>
              </Card>
            ))}
          </View>

          <View style={{ marginTop: Spacing.xl }}>
            <SectionTitle
              title="Paperless Compliance: LR, E-Way Bill & e-POD"
              subtitle="Instant statutory transport documentation engineered for Indian GST logistics"
            />
            {(cms.data?.sections?.compliance ?? []).map((item: { id: number; title: string; subtitle: string; body: string }) => (
              <Card key={item.id} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                  <View style={styles.iconCircle}>
                    <Ionicons name="document-text-outline" size={20} color={Colors.orange500} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cmsTitle}>{item.title}</Text>
                    <Text style={styles.cmsSub}>{item.subtitle}</Text>
                    <Text style={styles.cmsBody}>{item.body}</Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>

          <View style={{ marginTop: Spacing.xl }}>
            <SectionTitle title="Trusted by Businesses & Fleet Owners" />
            {(cms.data?.sections?.testimonial ?? []).map((t: { id: number; title: string; subtitle: string; body: string }) => (
              <Card key={t.id} style={{ marginBottom: 10, backgroundColor: Colors.navy900 }}>
                <Text style={[styles.cmsBody, { color: Colors.white, fontSize: 14 }]}>“{t.body}”</Text>
                <Text style={[styles.cmsTitle, { color: Colors.orange400, marginTop: 10 }]}>{t.title}</Text>
                <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal400 }}>{t.subtitle}</Text>
              </Card>
            ))}
          </View>

          <View style={{ marginTop: Spacing.xl, marginBottom: Spacing.xxl }}>
            <SectionTitle title="Frequently Asked Questions" />
            {(cms.data?.sections?.faq ?? []).map((f: { id: number; title: string; body: string }) => (
              <Card key={f.id} style={{ marginBottom: 10 }}>
                <Text style={styles.cmsTitle}>{f.title}</Text>
                <Text style={[styles.cmsBody, { marginTop: 4 }]}>{f.body}</Text>
              </Card>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoMark: { width: 38, height: 38, borderRadius: 8 },
  brandName: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.navy900 },
  brandSub: { fontFamily: Fonts.medium, fontSize: 11, color: Colors.charcoal500 },
  navActions: { flexDirection: 'row', gap: 8 },
  hero: { position: 'relative', height: 330, backgroundColor: Colors.navy950 },
  heroImage: { width: '100%', height: '100%', opacity: 0.45 },
  heroOverlay: {
    position: 'absolute',
    inset: 0,
    padding: Spacing.lg,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(7, 20, 38, 0.52)',
  },
  heroTitle: { fontFamily: Fonts.bold, fontSize: 24, color: Colors.white, marginTop: 10, lineHeight: 31 },
  heroDesc: { fontFamily: Fonts.regular, fontSize: 13, color: '#E2E8F0', marginTop: 8, lineHeight: 19 },
  heroCtaRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: Colors.navy900,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    justifyContent: 'space-around',
  },
  statCell: { alignItems: 'center' },
  statValue: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.orange400 },
  statLabel: { fontFamily: Fonts.regular, fontSize: 11, color: '#CBD5E1', marginTop: 2 },
  contentWrap: { padding: Spacing.lg },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.white,
  },
  filterPillActive: { backgroundColor: Colors.navy900, borderColor: Colors.navy900 },
  filterPillText: { fontFamily: Fonts.semibold, fontSize: 12, color: Colors.charcoal700 },
  truckCard: { width: 245, marginRight: 12, padding: 12 },
  truckThumb: { width: '100%', height: 115, borderRadius: 10, marginBottom: 10 },
  truckTitle: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.navy900, marginTop: 8 },
  truckSpec: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 3 },
  truckRate: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.orange600, marginTop: 8 },
  routeCardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  routeTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.navy900 },
  routeMeta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 3 },
  routePrice: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900, marginBottom: 4 },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.orange100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cmsTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.navy900 },
  cmsSub: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.orange600, marginTop: 2 },
  cmsBody: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal700, marginTop: 4, lineHeight: 19 },
});
