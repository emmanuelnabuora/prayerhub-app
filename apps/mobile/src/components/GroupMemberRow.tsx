import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useChangeMemberRole, useRemoveMember } from '../api/groups';
import { useCurrentUser } from '../api/users';
import { errorText } from '../api/errors';
import Avatar from './Avatar';
import { colors, type, space, radius } from '../theme';

type Role = 'member' | 'moderator' | 'leader';
const ROLE_LABEL: Record<Role, string> = { member: 'Member', moderator: 'Moderator', leader: 'Leader' };

// Leaders can tap someone to change what they can do; moderators can only remove members.
export default function GroupMemberRow({ member, groupId, viewerRole }: { member: any; groupId: string; viewerRole: Role | null }) {
  const [open, setOpen] = useState(false);
  const { data: me } = useCurrentUser();
  const changeRole = useChangeMemberRole(groupId);
  const removeMember = useRemoveMember(groupId);

  const isLeader = viewerRole === 'leader';
  const canAct = me?.id !== member.user_id && (isLeader || (viewerRole === 'moderator' && member.role !== 'leader'));
  const failed = (error: unknown) => Alert.alert("Couldn't make that change", errorText(error));

  const setRole = (role: Role) =>
    changeRole.mutate({ userId: member.user_id, role }, { onSuccess: () => setOpen(false), onError: failed });

  const confirmRemove = () =>
    Alert.alert(`Remove ${member.display_name}?`, "They'll no longer see this group. If they still have the invite link, replace it in Manage.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeMember.mutate(member.user_id, { onError: failed }) },
    ]);

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.row} onPress={() => setOpen(!open)} disabled={!canAct}
        accessibilityRole={canAct ? 'button' : 'text'} accessibilityState={canAct ? { expanded: open } : undefined}
        accessibilityLabel={`${member.display_name}, ${ROLE_LABEL[member.role as Role]}`}
      >
        <Avatar value={member.avatar_url} name={member.display_name} size={36} />
        <Text style={styles.name} numberOfLines={1}>{member.display_name}</Text>
        <Text style={styles.role}>{ROLE_LABEL[member.role as Role]}</Text>
        {canAct && <Text style={styles.dots}>⋯</Text>}
      </TouchableOpacity>
      {open && canAct && (
        <View style={styles.actions}>
          {isLeader && (Object.keys(ROLE_LABEL) as Role[]).filter((role) => role !== member.role).map((role) => (
            <TouchableOpacity key={role} style={styles.action} onPress={() => setRole(role)} disabled={changeRole.isPending} accessibilityRole="button">
              <Text style={styles.actionText}>Make {ROLE_LABEL[role].toLowerCase()}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.action} onPress={confirmRemove} disabled={removeMember.isPending} accessibilityRole="button">
            <Text style={[styles.actionText, styles.danger]}>Remove</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.sm, marginBottom: space.sm, borderWidth: 1, borderColor: colors.cardBorder },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  name: { flex: 1, color: colors.text, fontSize: type.size.base },
  role: { color: colors.mutedText, fontSize: type.size.xs },
  dots: { color: colors.mutedText, fontSize: 18, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.divider, paddingHorizontal: space.sm },
  action: { paddingHorizontal: space.sm, paddingVertical: 12 },
  actionText: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.sm },
  danger: { color: colors.danger },
});
