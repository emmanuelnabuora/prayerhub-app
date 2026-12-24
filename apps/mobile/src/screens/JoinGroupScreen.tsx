import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useInvitePreview, useJoinByInvite } from '../api/groups';
import { errorText } from '../api/errors';
import { groupTypeLabel, memberCountLabel } from '../config/groups';
import { readInviteCode } from '../invites/inviteLinks';
import FlameMark from '../components/FlameMark';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius, shadow } from '../theme';

// Opened by tapping an invite link, or from Community to type or paste a code.
export default function JoinGroupScreen({ route, navigation }: any) {
  const code: string | null = route.params?.code ?? null;
  return (
    <View style={styles.container}>
      <ScreenHeader title="Join a Group" />
      {code
        ? <Invitation key={code} code={code} navigation={navigation} />
        : <EnterCode onCode={(found) => navigation.setParams({ code: found })} />}
    </View>
  );
}

function EnterCode({ onCode }: { onCode: (code: string) => void }) {
  const [text, setText] = useState('');
  const [notFound, setNotFound] = useState(false);

  const submit = () => {
    const code = readInviteCode(text);
    if (code) onCode(code);
    else setNotFound(true);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.text}>Paste the invite link you were sent, or type its 10-character code.</Text>
      <TextInput
        style={styles.input} value={text} onChangeText={(value) => { setText(value); setNotFound(false); }}
        placeholder="Invite link or code" placeholderTextColor={colors.mutedText}
        autoCapitalize="none" autoCorrect={false} onSubmitEditing={submit} accessibilityLabel="Invite link or code"
      />
      {notFound && <Text style={styles.error}>That doesn't look like an invite link or code. Please check it and try again.</Text>}
      <TouchableOpacity style={[styles.primary, !text.trim() && styles.off]} onPress={submit} disabled={!text.trim()} accessibilityRole="button">
        <Text style={styles.primaryText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );
}

function Invitation({ code, navigation }: { code: string; navigation: any }) {
  const { data: group, error, isLoading, refetch } = useInvitePreview(code);
  const join = useJoinByInvite();

  if (isLoading) return <View style={styles.loading}><FlameMark /></View>;
  if (!group) {
    const linkIsDead = (error as any)?.response?.status === 404;
    return (
      <View style={styles.card}>
        <Text style={styles.text}>{errorText(error)}</Text>
        <TouchableOpacity
          style={styles.primary} accessibilityRole="button"
          onPress={() => (linkIsDead ? navigation.setParams({ code: undefined }) : refetch())}
        >
          <Text style={styles.primaryText}>{linkIsDead ? 'Enter Another Link' : 'Try Again'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const openGroup = () => navigation.replace('GroupDetail', { groupId: group.id });
  const waiting = group.requestPending || join.data?.status === 'pending_approval';

  return (
    <View style={styles.card}>
      <Text style={styles.type}>{groupTypeLabel(group.groupType)}</Text>
      <Text style={styles.name} maxFontSizeMultiplier={1.3}>{group.name}</Text>
      <Text style={styles.meta}>{memberCountLabel(group.memberCount)}</Text>
      {!!group.description && <Text style={styles.text}>{group.description}</Text>}
      {join.isError && <Text style={styles.error}>{errorText(join.error)}</Text>}

      {group.isMember ? (
        <TouchableOpacity style={styles.primary} onPress={openGroup} accessibilityRole="button">
          <Text style={styles.primaryText}>Open Group</Text>
        </TouchableOpacity>
      ) : waiting ? (
        <Text style={styles.waiting}>You asked to join. We'll let you know in Notifications when a leader approves you.</Text>
      ) : (
        <>
          {group.visibility === 'private' && <Text style={styles.note}>A leader approves everyone who joins this group.</Text>}
          <TouchableOpacity
            style={styles.primary} disabled={join.isPending} accessibilityRole="button"
            onPress={() => join.mutate(code, { onSuccess: (result) => { if (result.status === 'joined') openGroup(); } })}
          >
            {join.isPending ? <ActivityIndicator color="#fff" /> : (
              <Text style={styles.primaryText}>{group.visibility === 'private' ? 'Ask to Join' : 'Join Group'}</Text>
            )}
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  loading: { alignItems: 'center', marginTop: 60 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, marginHorizontal: space.lg, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  type: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.sm },
  name: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo, marginTop: 2 },
  meta: { color: colors.mutedText, fontSize: type.size.sm, marginBottom: space.md },
  text: { color: colors.text, fontSize: type.size.base, lineHeight: 22, marginBottom: space.lg },
  note: { color: colors.mutedText, fontSize: type.size.sm, marginBottom: space.md },
  waiting: { color: colors.text, fontSize: type.size.base, lineHeight: 22, backgroundColor: colors.parchmentDeep, borderRadius: radius.md, padding: space.md },
  input: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, padding: space.md, marginBottom: space.md, fontSize: type.size.base, color: colors.text },
  error: { color: colors.danger, marginBottom: space.md, fontSize: type.size.sm },
  primary: { backgroundColor: colors.indigo, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  off: { opacity: 0.45 },
});
