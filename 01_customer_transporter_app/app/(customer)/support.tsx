import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, LabeledInput, SectionTitle } from '@/components/UiKit';
import { logisticsApi } from '@/services/logisticsApi';
import { formatDateTime, formatINR } from '@/utils/formatters';

export default function CustomerBillingAndSupportScreen() {
  const qc = useQueryClient();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const invoicesQuery = useQuery({ queryKey: ['customer', 'invoices'], queryFn: logisticsApi.getCustomerInvoices });
  const ticketsQuery = useQuery({ queryKey: ['customer', 'tickets'], queryFn: logisticsApi.getCustomerTickets });
  const notifsQuery = useQuery({ queryKey: ['customer', 'notifications'], queryFn: logisticsApi.getCustomerNotifications });

  const createTicket = useMutation({
    mutationFn: () =>
      logisticsApi.createCustomerTicket({
        category: 'general',
        priority: 'medium',
        subject,
        description,
      }),
    onSuccess: () => {
      setSubject('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['customer', 'tickets'] });
      Alert.alert('Support Ticket Logged', 'Our 24/7 operations desk has received your request.');
    },
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle title="GST Tax Invoices" />
      {(invoicesQuery.data ?? []).map((inv: { id: number; invoice_number: string; total_amount: number; status: string; issued_at: string }) => (
        <Card key={inv.id} style={{ marginBottom: 10 }}>
          <View style={styles.row}>
            <Text style={styles.title}>{inv.invoice_number}</Text>
            <Badge label={inv.status} tone={inv.status === 'paid' ? 'success' : 'warning'} />
          </View>
          <Text style={styles.meta}>Total (incl. GST): {formatINR(inv.total_amount)} • {formatDateTime(inv.issued_at)}</Text>
        </Card>
      ))}

      <SectionTitle title="Notifications" />
      {(notifsQuery.data ?? []).slice(0, 5).map((n: { id: number; title: string; body: string; created_at: string }) => (
        <Card key={n.id} style={{ marginBottom: 8 }}>
          <Text style={styles.title}>{n.title}</Text>
          <Text style={styles.meta}>{n.body}</Text>
        </Card>
      ))}

      <SectionTitle title="24/7 Customer Support" />
      <Card style={{ marginBottom: Spacing.md }}>
        <LabeledInput label="Subject" value={subject} onChangeText={setSubject} placeholder="Issue with loading dock or invoice" />
        <LabeledInput label="Details" value={description} onChangeText={setDescription} multiline placeholder="Describe your query..." />
        <Button title="Raise Support Ticket" onPress={() => createTicket.mutate()} loading={createTicket.isPending} />
      </Card>

      {(ticketsQuery.data ?? []).map((t: { id: number; ticket_number: string; subject: string; status: string }) => (
        <Card key={t.id} style={{ marginBottom: 8 }}>
          <View style={styles.row}>
            <Text style={styles.title}>{t.ticket_number}</Text>
            <Badge label={t.status} tone="navy" />
          </View>
          <Text style={styles.meta}>{t.subject}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.navy900 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
});
