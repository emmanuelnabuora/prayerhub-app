import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useInviteToRoom, useRoom } from '../api/live';
import { errorText } from '../api/errors';
import { shareRoom } from '../invites/shareInvite';
import InviteePicker, { describeInvitees, Invitees, NOBODY } from '../components/InviteePicker';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius } from '../theme';

// Opened by a host or co-host while their room is live.
export default function InviteToRoomScreen({ route, navigation }: any) {
  const { roomId } = route.params;
  const { data: room } = useRoom(roomId);
  const [invitees, setInvitees] = useState<Invitees>(NOBODY);
  const invite = useInviteToRoom(roomId);
  const chosen = describeInvitees(invitees);
  const canSend = !!chosen && !invite.isPending;

  const send = () =>
    invite.mutate(invitees, {
      onSuccess: ({ invited }) => {
        navigation.goBack();
        Alert.alert(
          invited ? 'Invitations sent' : 'Already invited',
          invited
            ? `${invited} ${invited === 1 ? 'person has' : 'people have'} a new notification in PrayerHub.`
            : 'Everyone you chose has already been invited to this room.',
        );
      },
    });

  return (
    <View style={styles.container}>
      <ScreenHeader title="Invite People" />
      <InviteePicker
        value={invitees}
        onChange={setInvitees}
        header={
          <TouchableOpacity
            style={[styles.share, !room && styles.off]} disabled={!room} onPress={() => shareRoom(room)}
            accessibilityRole="button" accessibilityLabel="Invite people from your contacts"
          >
            <Text style={styles.shareText}>Invite from your contacts</Text>
            <Text style={styles.shareHelp}>Send a link by text, WhatsApp or email</Text>
          </TouchableOpacity>
        }
      />
      <View style={styles.footer}>
        {invite.isError && <Text style={styles.error}>{errorText(invite.error)}</Text>}
        <TouchableOpacity
          style={[styles.primary, !canSend && styles.off]} onPress={send} disabled={!canSend}
          accessibilityRole="button" accessibilityState={{ disabled: !canSend }}
        >
          {invite.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>{chosen ? `Invite ${chosen}` : 'Choose who to invite'}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  share: { borderWidth: 1, borderColor: colors.flame, borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  shareText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.base },
  shareHelp: { color: colors.mutedText, fontSize: type.size.sm, marginTop: 2 },
  footer: { paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.divider },
  error: { color: colors.danger, fontSize: type.size.sm, marginBottom: space.sm },
  primary: { backgroundColor: colors.indigo, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  off: { opacity: 0.45 },
});
