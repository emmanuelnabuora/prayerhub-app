import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import { useCurrentUser } from '../api/users';
import { colors, type, space, radius, shadow } from '../theme';

const HIDDEN_KEY = 'gettingStartedHidden';

// First steps for someone new. Goes away once they are done, or when hidden.
export default function GettingStarted() {
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  // Hidden for this person only, in case someone else signs in on the same phone.
  const { data: hiddenFor } = useQuery({
    queryKey: ['device', 'getting-started'],
    queryFn: async () => (await SecureStore.getItemAsync(HIDDEN_KEY)) ?? '',
    staleTime: Infinity,
  });
  const hide = useMutation({
    networkMode: 'always',
    mutationFn: () => SecureStore.setItemAsync(HIDDEN_KEY, user.id),
    onSuccess: () => queryClient.setQueryData(['device', 'getting-started'], user.id),
  });

  if (!user || hiddenFor === undefined || hiddenFor === user.id) return null;

  const go = (tab: string, screen?: string) => navigation.getParent()?.navigate(tab, screen ? { screen, initial: false } : undefined);
  const steps = [
    { label: 'Choose a profile picture', done: !!user.avatarUrl, open: () => go('Profile', 'EditProfile') },
    { label: 'Join a group', done: user.groupCount > 0, open: () => go('Community') },
    { label: 'Follow someone', done: user.followingCount > 0, open: () => navigation.navigate('Search') },
    { label: 'Share a prayer request', done: user.requestCount > 0, open: () => go('Pray') },
  ];
  if (steps.every((step) => step.done)) return null;

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.title}>Getting started</Text>
        <TouchableOpacity onPress={() => hide.mutate()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Hide getting started">
          <Text style={styles.hide}>Hide</Text>
        </TouchableOpacity>
      </View>
      {steps.map((step) => (
        <TouchableOpacity
          key={step.label} style={styles.step} onPress={step.open} disabled={step.done}
          accessibilityRole="button" accessibilityLabel={step.done ? `${step.label}, done` : step.label} accessibilityState={{ disabled: step.done }}
        >
          <Ionicons name={step.done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={step.done ? colors.success : colors.mutedText} />
          <Text style={[styles.stepText, step.done && styles.stepDone]}>{step.label}</Text>
          {!step.done && <Ionicons name="chevron-forward" size={18} color={colors.mutedText} />}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.xl, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.xs },
  title: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.indigo },
  hide: { color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600' },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 46 },
  stepText: { flex: 1, color: colors.text, fontSize: type.size.base },
  stepDone: { color: colors.mutedText, textDecorationLine: 'line-through' },
});
