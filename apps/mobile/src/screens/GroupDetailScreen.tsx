import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, TextInput, Modal, Alert, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGroup, useGroupMembers, useGroupDiscussions, usePostDiscussion } from '../api/groups';
import { useCreatePrayerRequest, useGroupPrayers } from '../api/prayers';
import { errorText } from '../api/errors';
import { groupTypeLabel, memberCountLabel, visibilityLabel } from '../config/groups';
import AuthorLink from '../components/AuthorLink';
import { GroupChallenge } from '../components/ChallengeCard';
import ContentMenu from '../components/ContentMenu';
import FlameMark from '../components/FlameMark';
import GroupActions from '../components/GroupActions';
import GroupMemberRow from '../components/GroupMemberRow';
import JoinGroupButton from '../components/JoinGroupButton';
import PrayerCard from '../components/PrayerCard';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius } from '../theme';

const DAY_LABELS: Record<string, string> = { MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat', SU: 'Sun' };
const TABS = ['Prayers', 'Discussion', 'Members'] as const;
type Tab = (typeof TABS)[number];

export default function GroupDetailScreen({ route, navigation }: any) {
  const { groupId, justCreated } = route.params;
  const { data: group, error } = useGroup(groupId);
  // A Bible study is mostly conversation, so it opens there.
  const [chosenTab, setTab] = useState<Tab | null>(null);
  const tab = chosenTab ?? (group?.groupType === 'bible_study' ? 'Discussion' : 'Prayers');

  if (!group) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Group" />
        {error ? <Text style={styles.empty}>{errorText(error)}</Text> : <View style={styles.loading}><FlameMark size={40} /></View>}
      </View>
    );
  }

  const about = (
    <View>
      <Text style={styles.type}>{groupTypeLabel(group.groupType)}</Text>
      <Text style={styles.name} maxFontSizeMultiplier={1.3}>{group.name}</Text>
      <Text style={styles.meta}>{memberCountLabel(group.memberCount)} · {visibilityLabel(group.visibility)}</Text>
      {!!group.description && <Text style={styles.description}>{group.description}</Text>}
      {group.recurringSchedule && (
        <Text style={styles.schedule}>
          Meets {group.recurringSchedule.days.map((d: string) => DAY_LABELS[d]).join(', ')} at {group.recurringSchedule.time}
          {group.recurringSchedule.durationMinutes ? ` for ${group.recurringSchedule.durationMinutes} minutes` : ''}
        </Text>
      )}
      <GroupActions group={group} justCreated={justCreated} />
      {group.isMember && <GroupChallenge group={group} />}
    </View>
  );

  if (!group.isMember) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Group" />
        <MembersTab
          group={group}
          header={
            <View>
              {about}
              <JoinGroupButton group={group} large />
              <Text style={styles.note}>Members share prayer requests here and talk together.</Text>
              {group.visibility === 'public' && <Text style={styles.heading}>Members</Text>}
            </View>
          }
        />
      </View>
    );
  }

  const header = (
    <View>
      {about}
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((name) => (
          <TouchableOpacity
            key={name} style={[styles.tab, tab === name && styles.tabOn]} onPress={() => setTab(name)}
            accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: tab === name }}
          >
            <Text style={[styles.tabText, tab === name && styles.tabTextOn]} maxFontSizeMultiplier={1.2}>{name}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <ScreenHeader title="Group" />
      {tab === 'Prayers' && <PrayersTab group={group} header={header} navigation={navigation} />}
      {tab === 'Discussion' && <DiscussionTab groupId={groupId} header={header} />}
      {tab === 'Members' && <MembersTab group={group} header={header} />}
    </View>
  );
}

type TabProps = { group: any; header: React.ReactElement };

function PrayersTab({ group, header, navigation }: TabProps & { navigation: any }) {
  const { data: prayers, isLoading, isError, isFetchingNextPage, listProps } = useGroupPrayers(group.id, true);
  const [sharing, setSharing] = useState(false);

  return (
    <>
      <FlatList
        {...listProps}
        data={prayers}
        keyExtractor={(item: any) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            {header}
            <View style={styles.buttons}>
              <TouchableOpacity style={styles.primary} onPress={() => setSharing(true)} accessibilityRole="button" accessibilityLabel="Share a prayer request in this group">
                <Text style={styles.primaryText}>Ask for Prayer</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.live} onPress={() => navigation.navigate('Live', { screen: 'StartRoom', params: { groupId: group.id }, initial: false })}
                accessibilityRole="button" accessibilityLabel="Start a live prayer room with this group"
              >
                <Text style={styles.liveText}>Pray Live</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        renderItem={({ item }: any) => (
          <PrayerCard prayer={item} onOpen={() => navigation.navigate('PrayerDetail', { prayerId: item.id })} />
        )}
        ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.flame} /> : null}
        ListEmptyComponent={
          isLoading ? <ActivityIndicator color={colors.flame} />
            : <Text style={styles.empty}>{isError ? "Couldn't load the group's prayers. Pull down to try again." : 'No prayer requests here yet. Only members of this group will see what you share.'}</Text>
        }
      />
      <AskForPrayer visible={sharing} onClose={() => setSharing(false)} group={group} />
    </>
  );
}

function DiscussionTab({ groupId, header }: { groupId: string; header: React.ReactElement }) {
  const { data: posts, isLoading } = useGroupDiscussions(groupId);
  const post = usePostDiscussion(groupId);
  const [body, setBody] = useState('');
  const canSend = !!body.trim() && !post.isPending;

  const send = () => {
    if (!canSend) return;
    post.mutate({ body: body.trim() }, {
      onSuccess: () => setBody(''),
      onError: (error) => Alert.alert("Couldn't post your message", errorText(error)),
    });
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <FlatList
        data={posts}
        keyExtractor={(item: any) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        renderItem={({ item }: any) => {
          const author = { id: item.authorId, displayName: item.authorName, avatarUrl: item.authorAvatarUrl };
          return (
            <View style={styles.post}>
              <View style={styles.postTop}>
                <AuthorLink author={author} size={28} />
                <ContentMenu targetType="group_post" targetId={item.id} author={author} label="post" />
              </View>
              <Text style={styles.postBody}>{item.body}</Text>
            </View>
          );
        }}
        ListEmptyComponent={
          isLoading ? <ActivityIndicator color={colors.flame} /> : <Text style={styles.empty}>No discussion yet. Be the first to share a thought.</Text>
        }
      />
      <View style={styles.composer}>
        <TextInput
          style={styles.composerInput} value={body} onChangeText={setBody} multiline maxLength={2000}
          placeholder="Share a thought or question" placeholderTextColor={colors.mutedText} accessibilityLabel="Discussion message"
        />
        <TouchableOpacity
          style={[styles.send, !canSend && styles.off]} onPress={send} disabled={!canSend}
          accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSend }}
        >
          {post.isPending ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.primaryText}>Send</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function MembersTab({ group, header }: TabProps) {
  const canSee = group.isMember || group.visibility === 'public';
  const { data: members } = useGroupMembers(canSee ? group.id : undefined);
  return (
    <FlatList
      data={members}
      keyExtractor={(member: any) => member.user_id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={header}
      renderItem={({ item }: any) => <GroupMemberRow member={item} groupId={group.id} viewerRole={group.viewerRole} />}
    />
  );
}

function AskForPrayer({ visible, onClose, group }: { visible: boolean; onClose: () => void; group: any }) {
  const insets = useSafeAreaInsets();
  const createPrayer = useCreatePrayerRequest();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const canPost = !!title.trim() && !!description.trim() && !createPrayer.isPending;

  const post = () => {
    Keyboard.dismiss();
    createPrayer.mutate(
      { title: title.trim(), description: description.trim(), visibility: 'group', groupId: group.id },
      { onSuccess: () => { setTitle(''); setDescription(''); onClose(); } },
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={[styles.modal, { paddingBottom: space.xl + insets.bottom }]}>
          <Text style={styles.modalTitle}>Ask for Prayer</Text>
          <Text style={styles.modalHelp}>Only members of {group.name} will see this.</Text>
          <TextInput
            style={styles.input} value={title} onChangeText={setTitle} maxLength={120}
            placeholder="Title" placeholderTextColor={colors.mutedText} accessibilityLabel="Prayer request title"
          />
          <TextInput
            style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription} multiline maxLength={2000}
            placeholder="What's on your heart?" placeholderTextColor={colors.mutedText} accessibilityLabel="Prayer request details"
          />
          {createPrayer.isError && <Text style={styles.error}>{errorText(createPrayer.error)}</Text>}
          <TouchableOpacity
            style={[styles.modalPost, !canPost && styles.off]} onPress={post} disabled={!canPost}
            accessibilityRole="button" accessibilityLabel="Post prayer request" accessibilityState={{ disabled: !canPost }}
          >
            {createPrayer.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Post</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancel} onPress={() => { Keyboard.dismiss(); onClose(); }} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  loading: { alignItems: 'center', marginTop: 60 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  type: { color: colors.flameDeep, fontSize: type.size.sm, fontWeight: '700' },
  name: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo, marginTop: 2 },
  meta: { color: colors.mutedText, fontSize: type.size.sm, marginTop: 2, marginBottom: space.md },
  description: { color: colors.text, fontSize: type.size.base, lineHeight: 22, marginBottom: space.md },
  schedule: { color: colors.text, fontSize: type.size.sm, fontWeight: '600', marginBottom: space.md },
  note: { color: colors.mutedText, fontSize: type.size.sm, textAlign: 'center', marginTop: space.md, marginBottom: space.lg },
  heading: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.indigo, marginBottom: space.md },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.divider, marginBottom: space.lg },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.flame },
  tabText: { color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600' },
  tabTextOn: { color: colors.indigo, fontWeight: '700' },
  buttons: { flexDirection: 'row', gap: space.sm, marginBottom: space.lg },
  primary: { flex: 1, backgroundColor: colors.indigo, borderRadius: radius.md, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  live: { flex: 1, borderWidth: 1, borderColor: colors.flame, borderRadius: radius.md, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  liveText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.base },
  empty: { color: colors.mutedText, fontSize: type.size.base, lineHeight: 22, textAlign: 'center', padding: space.lg },
  post: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, marginBottom: space.sm, borderWidth: 1, borderColor: colors.cardBorder },
  postTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  postBody: { color: colors.text, fontSize: type.size.base, lineHeight: 21 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.md, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.divider },
  composerInput: { flex: 1, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 44, maxHeight: 110, fontSize: type.size.base, color: colors.text },
  send: { backgroundColor: colors.indigo, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: 44, justifyContent: 'center' },
  off: { opacity: 0.45 },
  overlay: { flex: 1, backgroundColor: 'rgba(31,30,51,0.45)', justifyContent: 'center', padding: space.lg },
  modal: { backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl },
  modalTitle: { fontFamily: type.fontFamily.display, fontSize: type.size.lg, color: colors.indigo },
  modalHelp: { color: colors.mutedText, fontSize: type.size.sm, marginTop: 2, marginBottom: space.md },
  input: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, padding: space.md, marginBottom: space.md, fontSize: type.size.base, color: colors.text },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: type.size.sm, marginBottom: space.md },
  modalPost: { backgroundColor: colors.indigo, borderRadius: radius.md, padding: space.md, alignItems: 'center' },
  cancel: { alignItems: 'center', paddingTop: space.md },
  cancelText: { color: colors.mutedText, fontSize: type.size.base },
});
