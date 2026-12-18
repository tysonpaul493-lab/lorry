import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Button, Card, LabeledInput, SectionTitle } from '@/components/UiKit';
import { logisticsApi } from '@/services/logisticsApi';

export default function TransporterSupportScreen() {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const submitTicket = useMutation({
    mutationFn: () =>
      logisticsApi.createCustomerTicket({
        category: 'payment',
        priority: 'medium',
        subject,
        description,
      }),
    onSuccess: () => {
      setSubject('');
      setDescription('');
      Alert.alert('Submitted', 'Transporter support ticket created.');
    },
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle title="Transporter Partner Desk" subtitle="Settlement, e-POD center & fleet compliance assistance" />
      <Card>
        <Text style={styles.info}>
          50+ FR8Pulse POD centers & 24/7 fleet support desk. Commission rate: 6.5% standard.
        </Text>
        <LabeledInput label="Subject" value={subject} onChangeText={setSubject} placeholder="POD clearance or lane inquiry" />
        <LabeledInput label="Details" value={description} onChangeText={setDescription} multiline placeholder="Share booking # or truck registration..." />
        <Button title="Submit Partner Request" onPress={() => submitTicket.mutate()} loading={submitTicket.isPending} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  info: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal700, marginBottom: 12 },
});
