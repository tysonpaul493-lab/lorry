import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Colors, Fonts, Spacing } from '@/constants/theme';

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'navy' | 'outline' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && styles.btnPrimary,
        variant === 'navy' && styles.btnNavy,
        variant === 'outline' && styles.btnOutline,
        variant === 'ghost' && styles.btnGhost,
        isDisabled && { opacity: 0.55 },
        pressed && !isDisabled && { opacity: 0.88 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'outline' ? Colors.navy900 : Colors.white} size="small" />
      ) : (
        <Text
          style={[
            styles.btnText,
            variant === 'outline' && { color: Colors.navy900 },
            variant === 'ghost' && { color: Colors.orange600 },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({
  label,
  tone = 'navy',
}: {
  label: string;
  tone?: 'navy' | 'orange' | 'success' | 'warning' | 'danger' | 'neutral';
}) {
  const bgMap = {
    navy: Colors.navy100,
    orange: Colors.orange100,
    success: Colors.successSoft,
    warning: Colors.warningSoft,
    danger: Colors.dangerSoft,
    neutral: Colors.surfaceMuted,
  };
  const fgMap = {
    navy: Colors.navy900,
    orange: Colors.orange600,
    success: Colors.success,
    warning: Colors.warning,
    danger: Colors.danger,
    neutral: Colors.charcoal700,
  };
  return (
    <View style={[styles.badge, { backgroundColor: bgMap[tone] }]}>
      <Text style={[styles.badgeText, { color: fgMap[tone] }]}>{label}</Text>
    </View>
  );
}

export function LabeledInput({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ marginBottom: Spacing.md }}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={Colors.charcoal400}
        style={[styles.input, error ? { borderColor: Colors.danger } : null]}
        {...props}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: Spacing.md }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  btnPrimary: {
    backgroundColor: Colors.orange500,
  },
  btnNavy: {
    backgroundColor: Colors.navy900,
  },
  btnOutline: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
  },
  btnGhost: {
    backgroundColor: 'transparent',
  },
  btnText: {
    fontFamily: Fonts.semibold,
    fontSize: 15,
    color: Colors.white,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    shadowColor: '#0B1E3B',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontFamily: Fonts.semibold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  inputLabel: {
    fontFamily: Fonts.semibold,
    fontSize: 13,
    color: Colors.charcoal700,
    marginBottom: 6,
  },
  input: {
    height: 46,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: 14,
    fontFamily: Fonts.regular,
    fontSize: 15,
    color: Colors.charcoal900,
  },
  errorText: {
    marginTop: 4,
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.danger,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: Colors.navy900,
  },
  sectionSubtitle: {
    marginTop: 4,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.charcoal500,
  },
});
