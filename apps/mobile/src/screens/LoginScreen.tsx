import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { useLogin, useRegister, useGoogleSignIn } from '../api/auth';
import { features } from '../config/features';
import { errorText } from '../api/errors';
import ForgotPassword from '../components/ForgotPassword';
import PasswordInput from '../components/PasswordInput';
import { usePendingInviteKind } from '../invites/inviteLinks';
import { colors, type, space, radius, shadow } from '../theme';

WebBrowser.maybeCompleteAuthSession();

const TERMS_URL = 'https://prayerhub.io/terms.html';
const PRIVACY_URL = 'https://prayerhub.io/privacy.html';

// Only a "Web application" OAuth Client ID exists for this project so far —
// using it for all platforms works fine with expo-auth-session's browser-based
// flow (no native SHA-1/keystore registration needed, unlike the native
// Google Sign-In SDK). Revisit with platform-specific client IDs later if a
// more native-feeling sign-in experience is wanted.
const GOOGLE_WEB_CLIENT_ID = '216827842410-kgmknjjh20l6rkg12bpgg0j2dg1d43d5.apps.googleusercontent.com';

// Single screen toggling between Login and Register — matches the onboarding
// principle of getting someone into the app fast rather than a multi-step wizard.
export default function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [forgot, setForgot] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const needsTerms = mode === 'register' && !acceptedTerms;

  const login = useLogin();
  const register = useRegister();
  const googleSignIn = useGoogleSignIn();
  const pending = login.isPending || register.isPending || googleSignIn.isPending;
  const error = login.error || register.error || googleSignIn.error;

  const [googleRequest, googleResponse, promptGoogleSignIn] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_WEB_CLIENT_ID,
  });

  React.useEffect(() => {
    if (googleResponse?.type === 'success' && googleResponse.params.id_token) {
      googleSignIn.mutate(googleResponse.params.id_token);
    }
  }, [googleResponse]);

  const submit = () => {
    if (needsTerms) return;
    if (mode === 'login') {
      login.mutate({ email: email.trim(), password });
    } else {
      register.mutate({ email: email.trim(), password, username: username.trim(), displayName: displayName.trim() });
    }
  };

  const errorMessage = error ? errorText(error) : null;
  const invited = usePendingInviteKind();

  if (forgot) return <ForgotPassword startingEmail={email.trim()} onBack={() => setForgot(false)} />;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <LinearGradient colors={[colors.indigoDeep, colors.indigo]} style={styles.header}>
        <Text style={styles.wordmark} maxFontSizeMultiplier={1.3}>PrayerHub</Text>
        <Text style={styles.tagline} maxFontSizeMultiplier={1.4}>Pray Together. Grow Together. Believe Together.</Text>
      </LinearGradient>

      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {(invited === 'group' || invited === 'room') && <Text style={styles.invited}>You've been invited to a {invited === 'room' ? 'live prayer room' : 'group'}. Log in or sign up to open the invitation.</Text>}
        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
            onPress={() => setMode('login')}
            accessibilityRole="button"
            accessibilityLabel="Switch to login"
          >
            <Text style={mode === 'login' ? styles.modeTextActive : styles.modeText}>Log In</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeTab, mode === 'register' && styles.modeTabActive]}
            onPress={() => setMode('register')}
            accessibilityRole="button"
            accessibilityLabel="Switch to register"
          >
            <Text style={mode === 'register' ? styles.modeTextActive : styles.modeText}>Sign Up</Text>
          </TouchableOpacity>
        </View>

        {mode === 'register' && (
          <>
            <TextInput
              style={styles.input}
              placeholder="Display name"
              placeholderTextColor={colors.mutedText}
              value={displayName}
              onChangeText={setDisplayName}
              accessibilityLabel="Display name"
            />
            <TextInput
              style={styles.input}
              placeholder="Username"
              placeholderTextColor={colors.mutedText}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              accessibilityLabel="Username"
            />
          </>
        )}

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.mutedText}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          accessibilityLabel="Email"
        />
        <PasswordInput value={password} onChange={setPassword} label="Password" isNew={mode === 'register'} />
        {mode === 'login' && (
          <TouchableOpacity onPress={() => setForgot(true)} style={styles.forgot} accessibilityRole="button">
            <Text style={styles.termsLink}>Forgot your password?</Text>
          </TouchableOpacity>
        )}

        {mode === 'register' && (
          <View style={styles.termsRow}>
            <TouchableOpacity
              style={[styles.checkbox, acceptedTerms && styles.checkboxOn]}
              onPress={() => setAcceptedTerms(!acceptedTerms)}
              hitSlop={12}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acceptedTerms }}
              accessibilityLabel="I am 13 or older and I agree to the Terms of Service and Privacy Policy"
            >
              {acceptedTerms && <Text style={styles.checkmark}>✓</Text>}
            </TouchableOpacity>
            <Text style={styles.termsText}>
              I am 13 or older and I agree to the{' '}
              <Text style={styles.termsLink} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>Terms of Service</Text>
              {' '}and{' '}
              <Text style={styles.termsLink} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>Privacy Policy</Text>.
            </Text>
          </View>
        )}

        {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}

        <TouchableOpacity
          style={[styles.submitButton, needsTerms && styles.submitButtonDisabled]}
          onPress={submit}
          disabled={pending || needsTerms}
          accessibilityState={{ disabled: pending || needsTerms }}
          accessibilityRole="button"
          accessibilityLabel={mode === 'login' ? 'Log in' : 'Create account'}
        >
          {pending ? (
            <ActivityIndicator color={colors.indigo} />
          ) : (
            <Text style={styles.submitButtonText}>{mode === 'login' ? 'Log In' : 'Create Account'}</Text>
          )}
        </TouchableOpacity>

        {features.googleSignIn && (
          <>
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.googleButton}
              onPress={() => promptGoogleSignIn()}
              disabled={!googleRequest || pending}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
            >
              <Text style={styles.googleButtonText}>Continue with Google</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.parchment },
  header: { paddingTop: 80, paddingBottom: space.xxl, paddingHorizontal: space.lg, alignItems: 'center' },
  wordmark: { fontFamily: type.fontFamily.display, fontSize: type.size.xxl, color: colors.textOnDark },
  tagline: {
    fontFamily: type.fontFamily.displayItalic, fontSize: type.size.base, color: colors.mutedTextOnDark,
    marginTop: space.sm, textAlign: 'center',
  },
  container: { flex: 1 },
  content: { padding: space.lg, paddingTop: space.xl },
  invited: { backgroundColor: colors.parchmentDeep, color: colors.text, borderRadius: radius.md, padding: space.md, marginBottom: space.lg, fontSize: type.size.base, lineHeight: 21 },
  modeRow: {
    flexDirection: 'row', backgroundColor: colors.parchmentDeep, borderRadius: radius.pill,
    padding: 4, marginBottom: space.lg,
  },
  modeTab: { flex: 1, paddingVertical: space.sm, borderRadius: radius.pill, alignItems: 'center' },
  modeTabActive: { backgroundColor: colors.card, ...shadow.card },
  modeText: { color: colors.mutedText, fontWeight: '600', fontSize: type.size.base },
  modeTextActive: { color: colors.indigo, fontWeight: '700', fontSize: type.size.base },
  input: {
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder,
    padding: space.md, marginBottom: space.md, fontSize: type.size.base, color: colors.text,
  },
  errorText: { color: colors.danger, marginBottom: space.md, fontSize: type.size.sm },
  submitButton: {
    backgroundColor: colors.flame, borderRadius: radius.md, paddingVertical: space.md,
    alignItems: 'center', marginTop: space.sm, ...shadow.flameGlow,
  },
  submitButtonDisabled: { opacity: 0.45 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: space.md, gap: space.sm },
  checkbox: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: colors.mutedText,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.indigo, borderColor: colors.indigo },
  checkmark: { color: '#fff', fontWeight: '700', fontSize: 14, lineHeight: 18 },
  termsText: { flex: 1, color: colors.text, fontSize: type.size.sm, lineHeight: 21 },
  forgot: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  termsLink: { color: colors.indigo, fontWeight: '700', textDecorationLine: 'underline' },
  submitButtonText: { color: colors.indigoDeep, fontWeight: '700', fontSize: type.size.base },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: space.lg },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.cardBorder },
  dividerText: { color: colors.mutedText, marginHorizontal: space.sm, fontSize: type.size.sm },
  googleButton: {
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder,
    paddingVertical: space.md, alignItems: 'center',
  },
  googleButtonText: { color: colors.text, fontWeight: '600', fontSize: type.size.base },
});
