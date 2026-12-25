import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useForgotPassword, useResetPassword } from '../api/auth';
import { errorText } from '../api/errors';
import PasswordInput from './PasswordInput';
import { colors, type, space, radius } from '../theme';

// Two steps in one place: ask for a code by email, then type it with a new password.
export default function ForgotPassword({ startingEmail, onBack }: { startingEmail: string; onBack: () => void }) {
  const [email, setEmail] = useState(startingEmail);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const forgot = useForgotPassword();
  const reset = useResetPassword();

  const sendCode = () => {
    reset.reset();
    setCode('');
    forgot.mutate(email.trim(), { onSuccess: () => setSent(true) });
  };
  const busy = forgot.isPending || reset.isPending;
  const canGo = !busy && (sent ? code.length === 6 && password.length >= 8 : /\S+@\S+\.\S+/.test(email.trim()));
  const go = () => (sent ? reset.mutate({ email: email.trim(), code, newPassword: password }) : sendCode());
  // The server's advice matters here even when it can't send the email.
  const failure = reset.error ?? forgot.error;
  const message = failure && ((failure as any).response?.status === 503 ? (failure as any).response.data.message : errorText(failure));

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title} maxFontSizeMultiplier={1.3}>{sent ? 'Check your email' : 'Forgot your password?'}</Text>
        <Text style={styles.text}>
          {sent
            ? `If there is a PrayerHub account for ${email.trim()}, we've sent it a 6-digit code. It can take a minute. Look in your spam folder too.`
            : "Type the email you signed up with. We'll send you a code to choose a new password."}
        </Text>
        {sent ? (
          <>
            <TextInput
              style={[styles.input, styles.code]} value={code} onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad" autoComplete="one-time-code" placeholder="6-digit code" placeholderTextColor={colors.mutedText} accessibilityLabel="6-digit code"
            />
            <PasswordInput value={password} onChange={setPassword} label="New password" isNew />
          </>
        ) : (
          <TextInput
            style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
            placeholder="Email" placeholderTextColor={colors.mutedText} accessibilityLabel="Email"
          />
        )}
        {!!message && <Text style={styles.error}>{message}</Text>}
        <TouchableOpacity style={[styles.primary, !canGo && styles.off]} onPress={go} disabled={!canGo} accessibilityRole="button" accessibilityState={{ disabled: !canGo }} accessibilityLabel={sent ? 'Save new password' : 'Send code'}>
          {busy ? <ActivityIndicator color={colors.indigo} /> : <Text style={styles.primaryText}>{sent ? 'Save and Log In' : 'Send Code'}</Text>}
        </TouchableOpacity>
        {sent && (
          <TouchableOpacity style={styles.link} onPress={sendCode} disabled={busy} accessibilityRole="button"><Text style={styles.linkText}>Send a new code</Text></TouchableOpacity>
        )}
        <TouchableOpacity style={styles.link} onPress={onBack} accessibilityRole="button"><Text style={styles.linkText}>Back to log in</Text></TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.parchment },
  content: { padding: space.lg, paddingTop: 88 },
  title: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo },
  text: { color: colors.text, fontSize: type.size.base, lineHeight: 22, marginTop: space.sm, marginBottom: space.lg },
  input: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder, padding: space.md, marginBottom: space.md, fontSize: type.size.base, color: colors.text },
  code: { fontSize: type.size.lg, letterSpacing: 4 },
  error: { color: colors.danger, fontSize: type.size.sm, lineHeight: 19, marginBottom: space.md },
  primary: { backgroundColor: colors.flame, borderRadius: radius.md, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.indigoDeep, fontWeight: '700', fontSize: type.size.base },
  off: { opacity: 0.45 },
  link: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: space.xs },
  linkText: { color: colors.indigo, fontWeight: '600', fontSize: type.size.base },
});
