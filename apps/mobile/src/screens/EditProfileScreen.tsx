import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useCurrentUser, useUpdateProfile } from '../api/users';
import { errorText } from '../api/errors';
import { AVATAR_GROUPS } from '../config/avatars';
import Avatar from '../components/Avatar';
import FlameMark from '../components/FlameMark';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius, shadow } from '../theme';

export default function EditProfileScreen({ navigation }: any) {
  const { data: user } = useCurrentUser();
  return (
    <View style={styles.container}>
      <ScreenHeader title="Edit Profile" />
      {user ? <Form user={user} onDone={() => navigation.goBack()} /> : <View style={styles.loading}><FlameMark /></View>}
    </View>
  );
}

function Form({ user, onDone }: { user: any; onDone: () => void }) {
  const updateProfile = useUpdateProfile();
  const [avatarUrl, setAvatarUrl] = useState<string>(user.avatarUrl ?? '');
  const [displayName, setDisplayName] = useState<string>(user.displayName ?? '');
  const [username, setUsername] = useState<string>(user.username ?? '');
  const [bio, setBio] = useState<string>(user.bio ?? '');

  const cleanUsername = username.trim().replace(/^@/, '');
  const usernameOk = cleanUsername === user.username || /^[a-zA-Z0-9_.]{3,30}$/.test(cleanUsername);
  const canSave = !!displayName.trim() && usernameOk && !updateProfile.isPending;

  const save = () => {
    updateProfile.mutate(
      {
        avatarUrl,
        displayName: displayName.trim(),
        bio: bio.trim(),
        // Left out when unchanged, so an older username that breaks today's rules still saves.
        ...(cleanUsername !== user.username && { username: cleanUsername }),
      },
      { onSuccess: onDone },
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}><Avatar value={avatarUrl} name={displayName} size={88} /></View>

        <Text style={styles.label}>Display name</Text>
        <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} maxLength={50} accessibilityLabel="Display name" />

        <Text style={styles.label}>Username</Text>
        <TextInput
          style={[styles.input, !usernameOk && styles.inputBad]} value={username} onChangeText={setUsername}
          autoCapitalize="none" autoCorrect={false} maxLength={31} accessibilityLabel="Username"
        />
        <Text style={[styles.hint, !usernameOk && styles.error]}>
          3 to 30 letters, numbers, dots or underscores. You still sign in with your email.
        </Text>

        <Text style={styles.label}>About you</Text>
        <TextInput
          style={[styles.input, styles.bio]} value={bio} onChangeText={setBio} multiline maxLength={300}
          placeholder="A few words about you (optional)" placeholderTextColor={colors.mutedText} accessibilityLabel="About you"
        />

        <Text style={styles.label}>Profile picture</Text>
        <TouchableOpacity
          style={[styles.initialRow, avatarUrl === '' && styles.initialRowOn]} onPress={() => setAvatarUrl('')}
          accessibilityRole="radio" accessibilityState={{ selected: avatarUrl === '' }} accessibilityLabel="Use the first letter of my name"
        >
          <Avatar name={displayName} size={36} />
          <Text style={styles.initialText}>First letter of my name</Text>
        </TouchableOpacity>
        {AVATAR_GROUPS.map((group) => (
          <View key={group.title}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            <View style={styles.grid}>
              {group.items.map((item) => {
                const value = `preset:${item.key}`;
                const selected = avatarUrl === value;
                return (
                  <TouchableOpacity
                    key={item.key} style={[styles.choice, selected && styles.choiceOn]} onPress={() => setAvatarUrl(value)}
                    accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={item.label}
                  >
                    <Avatar value={value} size={48} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        {updateProfile.isError && <Text style={[styles.error, styles.footerError]}>{errorText(updateProfile.error)}</Text>}
        <TouchableOpacity
          style={[styles.save, !canSave && styles.saveOff]} onPress={save} disabled={!canSave}
          accessibilityRole="button" accessibilityLabel="Save profile" accessibilityState={{ disabled: !canSave }}
        >
          {updateProfile.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  loading: { alignItems: 'center', marginTop: 60 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  preview: { alignItems: 'center', marginBottom: space.lg },
  label: { color: colors.text, fontWeight: '700', fontSize: type.size.sm, marginBottom: 6, marginTop: space.md },
  input: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder, padding: space.md, fontSize: type.size.base, color: colors.text },
  inputBad: { borderColor: colors.danger },
  bio: { minHeight: 84, textAlignVertical: 'top' },
  hint: { color: colors.mutedText, fontSize: type.size.xs, marginTop: 6 },
  error: { color: colors.danger },
  initialRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: radius.md, padding: space.sm, borderWidth: 2, borderColor: colors.cardBorder },
  initialRowOn: { borderColor: colors.flame },
  initialText: { color: colors.text, fontSize: type.size.base },
  groupTitle: { color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600', marginTop: space.lg, marginBottom: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: { padding: 3, borderRadius: 32, borderWidth: 3, borderColor: 'transparent' },
  choiceOn: { borderColor: colors.flame },
  footer: { paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.divider },
  footerError: { marginBottom: space.sm, fontSize: type.size.sm },
  save: { backgroundColor: colors.indigo, borderRadius: radius.md, padding: space.md, alignItems: 'center', ...shadow.card },
  saveOff: { opacity: 0.45 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
});
