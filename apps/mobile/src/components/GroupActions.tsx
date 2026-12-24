import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useLeaveGroup } from '../api/groups';
import { errorText } from '../api/errors';
import { shareInvite } from '../invites/shareInvite';
import { colors, type, space, radius } from '../theme';

// Invite, Manage and Leave: what a member can do with the group itself.
export default function GroupActions({ group, justCreated }: { group: any; justCreated?: boolean }) {
  const navigation = useNavigation<any>();
  const leave = useLeaveGroup(group.id);
  if (!group.isMember) return null;

  const canManage = group.viewerRole === 'leader' || group.viewerRole === 'moderator';
  const canInvite = canManage || group.visibility === 'public';

  const confirmLeave = () =>
    Alert.alert(`Leave ${group.name}?`, group.visibility === 'public' ? 'You can join again later.' : "You'll need an invite link to come back.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave Group',
        style: 'destructive',
        onPress: () => leave.mutate(undefined, {
          onSuccess: () => navigation.popToTop(),
          onError: (error) => Alert.alert("You can't leave yet", errorText(error)),
        }),
      },
    ]);

  return (
    <View>
      {justCreated && (
        <View style={styles.created}>
          <Text style={styles.createdTitle}>Your group is ready</Text>
          <Text style={styles.createdText}>Its invite link is ready too. Send it to the people you'd like to pray with.</Text>
        </View>
      )}
      <View style={styles.row}>
        {canInvite && (
          <Action icon="person-add-outline" label="Invite" highlight={justCreated} onPress={() => shareInvite(group)} hint="Share an invite link" />
        )}
        {canManage && (
          <Action
            icon="settings-outline" label="Manage" badge={group.pendingRequests}
            onPress={() => navigation.navigate('ManageGroup', { groupId: group.id })}
            hint={group.pendingRequests ? `Manage group, ${group.pendingRequests} waiting to join` : 'Manage group'}
          />
        )}
        <Action icon="exit-outline" label="Leave" onPress={confirmLeave} hint="Leave group" disabled={leave.isPending} />
      </View>
    </View>
  );
}

function Action({ icon, label, hint, badge, highlight, disabled, onPress }: {
  icon: any; label: string; hint: string; badge?: number; highlight?: boolean; disabled?: boolean; onPress: () => void;
}) {
  return (
    <TouchableOpacity style={[styles.action, highlight && styles.actionOn]} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={hint}>
      <Ionicons name={icon} size={18} color={highlight ? '#fff' : colors.indigo} />
      <Text style={[styles.actionText, highlight && styles.actionTextOn]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Text>
      {!!badge && <View style={styles.badge}><Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text></View>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  created: { backgroundColor: colors.parchmentDeep, borderRadius: radius.md, padding: space.md, marginBottom: space.md },
  createdTitle: { color: colors.indigo, fontWeight: '700', fontSize: type.size.base, marginBottom: 2 },
  createdText: { color: colors.text, fontSize: type.size.sm, lineHeight: 19 },
  row: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  action: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radius.md, paddingHorizontal: space.sm,
  },
  actionOn: { backgroundColor: colors.flameDeep, borderColor: colors.flameDeep },
  actionText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.sm },
  actionTextOn: { color: '#fff' },
  badge: { backgroundColor: colors.live, borderRadius: 9, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});
