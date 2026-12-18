import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, SectionTitle } from '@/components/UiKit';
import { useReverbChannel } from '@/hooks/useReverbChannel';
import { logisticsApi } from '@/services/logisticsApi';
import { useAuthStore } from '@/store/authStore';
import { formatINR, formatStageLabel } from '@/utils/formatters';

export default function TransporterBookingsScreen() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const bookingsQuery = useQuery({
    queryKey: ['transporter', 'bookings'],
    queryFn: logisticsApi.getTransporterBookings,
    refetchInterval: 8000,
  });

  const refreshBookings = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['transporter'] });
  }, [qc]);

  useReverbChannel(
    user?.transporter?.id ? `transporters.${user.transporter.id}` : null,
    ['booking.request_created', 'booking.status_updated', 'driver.assigned'],
    refreshBookings
  );
  const vehiclesQuery = useQuery({ queryKey: ['transporter', 'vehicles'], queryFn: logisticsApi.getTransporterVehicles });
  const driversQuery = useQuery({ queryKey: ['transporter', 'drivers'], queryFn: logisticsApi.getTransporterDrivers });

  const [selectedVehicle, setSelectedVehicle] = useState<number | null>(null);
  const [selectedDriver, setSelectedDriver] = useState<number | null>(null);

  const assignMutation = useMutation({
    mutationFn: ({ bookingId, vehicleId, driverId }: { bookingId: number; vehicleId: number; driverId: number }) =>
      logisticsApi.assignTrip(bookingId, { vehicle_id: vehicleId, driver_id: driverId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transporter'] });
      Alert.alert('Trip Dispatched', 'Driver notified to accept trip and start GPS tracking.');
    },
    onError: (err) => Alert.alert('Assignment Error', String(err)),
  });

  const vehicles = vehiclesQuery.data ?? [];
  const drivers = driversQuery.data ?? [];
  const defaultVehicleId = selectedVehicle ?? vehicles[0]?.id;
  const defaultDriverId = selectedDriver ?? drivers[0]?.id;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle title="Confirmed Trips & Assignments" subtitle="Assign verified trucks and drivers to active bookings" />
      {(bookingsQuery.data ?? []).map((bk) => (
        <Card key={bk.id} style={{ marginBottom: 12 }}>
          <View style={styles.row}>
            <Text style={styles.bkNum}>{bk.booking_number}</Text>
            <Badge label={formatStageLabel(bk.status)} tone={bk.status === 'confirmed' ? 'orange' : 'navy'} />
          </View>
          <Text style={styles.route}>
            {bk.load_record?.pickup_city} → {bk.load_record?.drop_city}
          </Text>
          <Text style={styles.meta}>
            Freight: {formatINR(bk.base_freight_amount)} • {bk.load_record?.vehicle_type?.name}
          </Text>

          {bk.active_assignment ? (
            <View style={styles.assignedBox}>
              <Text style={styles.assignedTxt}>
                Truck: {bk.active_assignment.vehicle?.registration_number} • Driver: {bk.active_assignment.driver?.full_name}
              </Text>
              <Text style={styles.meta}>Stage: {formatStageLabel(bk.active_assignment.current_stage)}</Text>
            </View>
          ) : (
            <View style={{ marginTop: 12 }}>
              <Text style={styles.meta}>
                Quick Assign: {vehicles[0]?.registration_number ?? 'Add truck first'} + {drivers[0]?.full_name ?? 'Add driver first'}
              </Text>
              <Button
                title="Dispatch Truck & Driver"
                style={{ marginTop: 8 }}
                disabled={!defaultVehicleId || !defaultDriverId}
                loading={assignMutation.isPending}
                onPress={() => {
                  if (defaultVehicleId && defaultDriverId) {
                    setSelectedVehicle(defaultVehicleId);
                    setSelectedDriver(defaultDriverId);
                    assignMutation.mutate({
                      bookingId: bk.id,
                      vehicleId: defaultVehicleId,
                      driverId: defaultDriverId,
                    });
                  }
                }}
              />
            </View>
          )}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bkNum: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.orange600 },
  route: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900, marginTop: 4 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
  assignedBox: { marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: Colors.navy100 },
  assignedTxt: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.navy900 },
});
