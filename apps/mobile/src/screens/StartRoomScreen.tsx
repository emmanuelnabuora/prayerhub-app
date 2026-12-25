import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform } from 'react-native';
import { useCreateRoom } from '../api/live';
import { errorText } from '../api/errors';
import InviteePicker, { describeInvitees, Invitees, NOBODY } from '../components/InviteePicker';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius } from '../theme';

export default function StartRoomScreen({ route, navigation }: any) {
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [invitees, setInvitees] = useState<Invitees>(
    // Opened from a group: its members are already chosen.
    route.params?.groupId ? { ...NOBODY, groupIds: [route.params.groupId] } : NOBODY,
  );
  const createRoom = useCreateRoom();
  const canStart = !!title.trim() && !createRoom.isPending;
  const chosen = describeInvitees(invitees);

  const start = () => {
    if (!canStart) return;
    Keyboard.dismiss();
    createRoom.mutate(
      { title: title.trim(), topic: topic.trim() || 'Prayer', ...invitees },
      { onSuccess: (room) => navigation.replace('Room', { roomId: room.id }) },
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title="Start a Prayer Room" />
      <InviteePicker
        value={invitees}
        onChange={setInvitees}
        header={
          <View>
            <Text style={styles.label}>Room name</Text>
            <TextInput
              style={styles.input} value={title} onChangeText={setTitle} maxLength={120}
              placeholder="Evening prayer" placeholderTextColor={colors.mutedText} accessibilityLabel="Room name"
            />
            <Text style={styles.label}>Topic</Text>
            <TextInput
              style={styles.input} value={topic} onChangeText={setTopic} maxLength={80}
              placeholder="Healing, families, thanksgiving (optional)" placeholderTextColor={colors.mutedText} accessibilityLabel="Topic"
            />
            <Text style={styles.section}>Invite people</Text>
            <Text style={styles.help}>They'll get a notification in PrayerHub. Live rooms are open, so others can join too.</Text>
          </View>
        }
      />
      <View style={styles.footer}>
        {createRoom.isError && <Text style={styles.error}>{errorText(createRoom.error)}</Text>}
        {!!chosen && <Text style={styles.chosen}>Inviting {chosen}</Text>}
        <TouchableOpacity
          style={[styles.primary, !canStart && styles.off]} onPress={start} disabled={!canStart}
          accessibilityRole="button" accessibilityLabel="Go live" accessibilityState={{ disabled: !canStart }}
        >
          {createRoom.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Go Live</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  label: { color: colors.text, fontWeight: '700', fontSize: type.size.sm, marginBottom: 6 },
  input: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder, padding: space.md, marginBottom: space.md, fontSize: type.size.base, color: colors.text },
  section: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.indigo, marginTop: space.sm },
  help: { color: colors.mutedText, fontSize: type.size.sm, lineHeight: 19, marginTop: 2, marginBottom: space.md },
  footer: { paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.divider },
  chosen: { color: colors.text, fontSize: type.size.sm, textAlign: 'center', marginBottom: space.sm },
  error: { color: colors.danger, fontSize: type.size.sm, marginBottom: space.sm },
  primary: { backgroundColor: colors.indigo, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  off: { opacity: 0.45 },
});
