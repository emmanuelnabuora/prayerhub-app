import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import {
  useGroup, useUpdateGroup, useDeleteGroup, useJoinRequests, useAnswerJoinRequest, useResetInviteLink,
} from '../api/groups';
import { errorText } from '../api/errors';
import { GroupVisibility } from '../config/groups';
import { shareInvite } from '../invites/shareInvite';
import Avatar from '../components/Avatar';
import FlameMark from '../components/FlameMark';
import ScreenHeader from '../components/ScreenHeader';
import VisibilityPicker from '../components/VisibilityPicker';
import { colors, type, space, radius, shadow } from '../theme';

// Moderators see join requests and invites. Editing and deleting are for leaders.
export default function ManageGroupScreen({ route, navigation }: any) {
  const { groupId } = route.params;
  const { data: group, isError } = useGroup(groupId);
  const canManage = group?.viewerRole === 'leader' || group?.viewerRole === 'moderator';

  return (
    <View style={styles.container}>
      <ScreenHeader title="Manage Group" />
      {isError || (group && !canManage) ? (
        <Text style={styles.empty}>Only this group's leaders can manage it.</Text>
      ) : !group ? (
        <View style={styles.loading}><FlameMark /></View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <JoinRequests groupId={groupId} />
            <Invites group={group} />
            {group.viewerRole === 'leader' && <Details group={group} />}
            {group.viewerRole === 'leader' && <Danger group={group} onDeleted={() => navigation.popToTop()} />}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

function JoinRequests({ groupId }: { groupId: string }) {
  const { data: requests } = useJoinRequests(groupId);
  const answer = useAnswerJoinRequest();
  if (!requests?.length) return null;

  const respond = (requestId: string, approve: boolean) =>
    answer.mutate({ requestId, approve }, { onError: (error) => Alert.alert("Couldn't save your answer", errorText(error)) });

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Waiting to join ({requests.length})</Text>
      {requests.map((request: any) => (
        <View key={request.id} style={styles.request}>
          <Avatar value={request.avatarUrl} name={request.displayName} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={styles.requestName} numberOfLines={1}>{request.displayName}</Text>
            <Text style={styles.requestUser} numberOfLines={1}>@{request.username}</Text>
          </View>
          <TouchableOpacity
            style={styles.decline} onPress={() => respond(request.id, false)} disabled={answer.isPending}
            accessibilityRole="button" accessibilityLabel={`Decline ${request.displayName}`}
          >
            <Text style={styles.declineText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.approve} onPress={() => respond(request.id, true)} disabled={answer.isPending}
            accessibilityRole="button" accessibilityLabel={`Approve ${request.displayName}`}
          >
            <Text style={styles.approveText}>Approve</Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}

function Invites({ group }: { group: any }) {
  const reset = useResetInviteLink(group.id);

  const confirmReset = () =>
    Alert.alert('Make a new invite link?', 'The link you shared before will stop working. People already in the group stay in it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Make new link',
        onPress: () => reset.mutate(undefined, {
          onSuccess: () => shareInvite(group),
          onError: (error) => Alert.alert("Couldn't change the link", errorText(error)),
        }),
      },
    ]);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Invite people</Text>
      <Text style={styles.cardText}>
        {group.visibility === 'private'
          ? 'Send your invite link. You approve each person who asks to join.'
          : 'Send your invite link. Anyone who opens it can join.'}
      </Text>
      <TouchableOpacity style={styles.primary} onPress={() => shareInvite(group)} accessibilityRole="button" accessibilityLabel="Invite from your contacts">
        <Text style={styles.primaryText}>Invite from Your Contacts</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.link} onPress={confirmReset} disabled={reset.isPending} accessibilityRole="button">
        <Text style={styles.linkText}>Replace the link</Text>
      </TouchableOpacity>
    </View>
  );
}

function Details({ group }: { group: any }) {
  const update = useUpdateGroup(group.id);
  const [name, setName] = useState<string>(group.name);
  const [description, setDescription] = useState<string>(group.description ?? '');
  const [visibility, setVisibility] = useState<GroupVisibility>(group.visibility);
  const changed = name.trim() !== group.name || description.trim() !== (group.description ?? '') || visibility !== group.visibility;
  const canSave = changed && !!name.trim() && !update.isPending;

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Group details</Text>
      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={80} accessibilityLabel="Group name" />
      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription}
        multiline maxLength={1000} accessibilityLabel="Group description"
      />
      <Text style={styles.label}>Who can join</Text>
      <VisibilityPicker value={visibility} onChange={setVisibility} />
      {update.isError && <Text style={styles.error}>{errorText(update.error)}</Text>}
      <TouchableOpacity
        style={[styles.primary, !canSave && styles.off]} disabled={!canSave}
        onPress={() => update.mutate({ name: name.trim(), description: description.trim(), visibility })}
        accessibilityRole="button" accessibilityLabel="Save group details" accessibilityState={{ disabled: !canSave }}
      >
        {update.isPending ? <ActivityIndicator color="#fff" /> : (
          <Text style={styles.primaryText}>{update.isSuccess && !changed ? 'Saved' : 'Save Changes'}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

function Danger({ group, onDeleted }: { group: any; onDeleted: () => void }) {
  const remove = useDeleteGroup(group.id);

  const confirmDelete = () =>
    Alert.alert(
      `Delete ${group.name}?`,
      'Everyone will lose the group, its discussion and the prayers shared only with it. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Group',
          style: 'destructive',
          onPress: () => remove.mutate(undefined, {
            onSuccess: onDeleted,
            onError: (error) => Alert.alert("Couldn't delete the group", errorText(error)),
          }),
        },
      ],
    );

  return (
    <TouchableOpacity style={styles.delete} onPress={confirmDelete} disabled={remove.isPending} accessibilityRole="button" accessibilityLabel="Delete group">
      {remove.isPending ? <ActivityIndicator color={colors.danger} /> : <Text style={styles.deleteText}>Delete Group</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  loading: { alignItems: 'center', marginTop: 60 },
  empty: { textAlign: 'center', color: colors.mutedText, margin: space.xl },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  cardTitle: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.indigo, marginBottom: space.sm },
  cardText: { color: colors.text, fontSize: type.size.base, lineHeight: 21, marginBottom: space.md },
  request: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  requestName: { color: colors.text, fontWeight: '700', fontSize: type.size.base },
  requestUser: { color: colors.mutedText, fontSize: type.size.xs },
  decline: { paddingHorizontal: space.sm, paddingVertical: 10 },
  declineText: { color: colors.danger, fontWeight: '600', fontSize: type.size.sm },
  approve: { backgroundColor: colors.indigo, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 10 },
  approveText: { color: '#fff', fontWeight: '700', fontSize: type.size.sm },
  primary: { backgroundColor: colors.indigo, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  off: { opacity: 0.45 },
  link: { alignItems: 'center', paddingTop: space.md, paddingBottom: space.xs },
  linkText: { color: colors.flameDeep, fontWeight: '600', fontSize: type.size.sm },
  label: { color: colors.text, fontWeight: '700', fontSize: type.size.sm, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, padding: space.md, marginBottom: space.md, fontSize: type.size.base, color: colors.text },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  error: { color: colors.danger, marginBottom: space.md, fontSize: type.size.sm },
  delete: { borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  deleteText: { color: colors.danger, fontWeight: '700', fontSize: type.size.base },
});
