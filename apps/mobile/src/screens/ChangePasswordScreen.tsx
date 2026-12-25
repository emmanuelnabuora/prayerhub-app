import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useChangePassword } from '../api/auth';
import { errorText } from '../api/errors';
import PasswordInput from '../components/PasswordInput';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius } from '../theme';

export default function ChangePasswordScreen({ navigation }: any) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const change = useChangePassword();
  const canSave = !!current && next.length >= 8 && !change.isPending;

  const save = () => change.mutate({ currentPassword: current, newPassword: next }, {
    onSuccess: () => {
      Alert.alert('Password changed', 'Any other phone that was signed in to your account has been signed out.');
      navigation.goBack();
    },
  });

  return (
    <View style={styles.container}>
      <ScreenHeader title="Change Password" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PasswordInput value={current} onChange={setCurrent} label="Current password" />
        <PasswordInput value={next} onChange={setNext} label="New password" isNew />
        {change.isError && <Text style={styles.error}>{errorText(change.error)}</Text>}
        <TouchableOpacity style={[styles.primary, !canSave && styles.off]} onPress={save} disabled={!canSave} accessibilityRole="button" accessibilityLabel="Save new password" accessibilityState={{ disabled: !canSave }}>
          {change.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Save</Text>}
        </TouchableOpacity>
        <Text style={styles.help}>Forgot your current password? Log out, then tap "Forgot your password?" on the log in screen.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  error: { color: colors.danger, fontSize: type.size.sm, marginBottom: space.md },
  primary: { backgroundColor: colors.indigo, borderRadius: radius.md, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  off: { opacity: 0.45 },
  help: { color: colors.mutedText, fontSize: type.size.sm, lineHeight: 19, marginTop: space.lg },
});
