import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Fonts } from '@/constants/theme';
import { useAuthStore } from '@/store/authStore';

export default function CustomerTabsLayout() {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.primary_role !== 'customer' && !user.roles.includes('customer')) {
    return <Redirect href="/(transporter)" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Colors.navy900 },
        headerTintColor: Colors.white,
        headerTitleStyle: { fontFamily: Fonts.semibold },
        tabBarActiveTintColor: Colors.orange500,
        tabBarInactiveTintColor: Colors.charcoal500,
        tabBarLabelStyle: { fontFamily: Fonts.medium, fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Shipper Hub',
          tabBarIcon: ({ color, size }) => <Ionicons name="cube-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="book"
        options={{
          title: 'Book Truck',
          tabBarIcon: ({ color, size }) => <Ionicons name="add-circle-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="bookings/index"
        options={{
          title: 'Shipments',
          tabBarIcon: ({ color, size }) => <Ionicons name="navigate-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="support"
        options={{
          title: 'Billing & Help',
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen name="loads/[id]" options={{ href: null, title: 'Compare Quotations' }} />
      <Tabs.Screen name="bookings/[id]" options={{ href: null, title: 'Shipment Tracking & Docs' }} />
    </Tabs>
  );
}
