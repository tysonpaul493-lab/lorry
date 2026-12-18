import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, LabeledInput, SectionTitle } from '@/components/UiKit';
import { useFreightCatalog } from '@/hooks/useFreightCatalog';
import { logisticsApi } from '@/services/logisticsApi';

export default function TransporterFleetScreen() {
  const qc = useQueryClient();
  const { vehicleTypes } = useFreightCatalog();
  const vehiclesQuery = useQuery({ queryKey: ['transporter', 'vehicles'], queryFn: logisticsApi.getTransporterVehicles });
  const driversQuery = useQuery({ queryKey: ['transporter', 'drivers'], queryFn: logisticsApi.getTransporterDrivers });

  const [regNo, setRegNo] = useState('');
  const [makeModel, setMakeModel] = useState('');
  const [payloadTonnes, setPayloadTonnes] = useState('18');
  const [drvName, setDrvName] = useState('');
  const [drvPhone, setDrvPhone] = useState('');
  const [drvLicense, setDrvLicense] = useState('');

  const addVehicle = useMutation({
    mutationFn: () =>
      logisticsApi.addTransporterVehicle({
        vehicle_type_id: vehicleTypes.data?.[4]?.id ?? vehicleTypes.data?.[0]?.id ?? 1,
        registration_number: regNo,
        make_model: makeModel,
        payload_capacity_tonnes: Number(payloadTonnes),
      }),
    onSuccess: () => {
      setRegNo('');
      setMakeModel('');
      qc.invalidateQueries({ queryKey: ['transporter', 'vehicles'] });
      Alert.alert('Truck Added', 'Vehicle registered and queued for compliance verification.');
    },
    onError: (err) => Alert.alert('Vehicle Error', String(err)),
  });

  const addDriver = useMutation({
    mutationFn: () =>
      logisticsApi.addTransporterDriver({
        full_name: drvName,
        phone: drvPhone,
        license_number: drvLicense,
        license_expiry: new Date(Date.now() + 86400000 * 365 * 3).toISOString().slice(0, 10),
      }),
    onSuccess: () => {
      setDrvName('');
      setDrvPhone('');
      setDrvLicense('');
      qc.invalidateQueries({ queryKey: ['transporter', 'drivers'] });
      Alert.alert('Driver Added', 'Driver can now sign in via OTP on the FR8Pulse Driver app.');
    },
    onError: (err) => Alert.alert('Driver Error', String(err)),
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle title="Fleet Trucks" subtitle="Manage commercial trucks & compliance status" />
      <Card style={{ marginBottom: Spacing.md }}>
        <LabeledInput label="Registration Number" value={regNo} onChangeText={(t) => setRegNo(t.toUpperCase())} placeholder="TN01CD9876" />
        <LabeledInput label="Make / Model" value={makeModel} onChangeText={setMakeModel} placeholder="Tata Prima 5530.S" />
        <LabeledInput label="Payload Capacity (Tonnes)" value={payloadTonnes} onChangeText={setPayloadTonnes} keyboardType="decimal-pad" />
        <Button title="+ Add Truck to Fleet" onPress={() => addVehicle.mutate()} loading={addVehicle.isPending} />
      </Card>

      {(vehiclesQuery.data ?? []).map((v: { id: number; registration_number: string; make_model: string; status: string; verification_status: string; vehicle_type?: { name: string } }) => (
        <Card key={v.id} style={{ marginBottom: 10 }}>
          <View style={styles.row}>
            <Text style={styles.title}>{v.registration_number}</Text>
            <Badge label={v.verification_status} tone={v.verification_status === 'verified' ? 'success' : 'warning'} />
          </View>
          <Text style={styles.meta}>
            {v.vehicle_type?.name} • {v.make_model} • Status: {v.status}
          </Text>
        </Card>
      ))}

      <SectionTitle title="Fleet Drivers" subtitle="Onboard drivers with valid commercial licenses" />
      <Card style={{ marginBottom: Spacing.md }}>
        <LabeledInput label="Driver Full Name" value={drvName} onChangeText={setDrvName} placeholder="Arun Krishnan" />
        <LabeledInput label="Mobile Number" value={drvPhone} onChangeText={setDrvPhone} keyboardType="phone-pad" placeholder="9876522222" />
        <LabeledInput label="Driving License #" value={drvLicense} onChangeText={(t) => setDrvLicense(t.toUpperCase())} placeholder="KA0120190011223" />
        <Button title="+ Register Driver" variant="navy" onPress={() => addDriver.mutate()} loading={addDriver.isPending} />
      </Card>

      {(driversQuery.data ?? []).map((d: { id: number; full_name: string; phone: string; license_number: string; availability_status: string }) => (
        <Card key={d.id} style={{ marginBottom: 10 }}>
          <View style={styles.row}>
            <Text style={styles.title}>{d.full_name}</Text>
            <Badge label={d.availability_status} tone="navy" />
          </View>
          <Text style={styles.meta}>{d.phone} • DL: {d.license_number}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.navy900 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
});
