import React, { useState } from 'react';
import { View, Text, TouchableOpacity, FlatList, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { errorText } from '../api/errors';
import { useStartDirectConversation } from '../api/messages';
import { useUserPrayers } from '../api/prayers';
import { useBlockUser, useCurrentUser } from '../api/users';
import Avatar from '../components/Avatar';
import FlameMark from '../components/FlameMark';
import FollowButton from '../components/FollowButton';
import PrayerCard from '../components/PrayerCard';
import ReportModal from '../components/ReportModal';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius } from '../theme';

export default function UserProfileScreen({ route, navigation }: any) {
  const { userId } = route.params;
  const { data: user, error } = useQuery({
    queryKey: ['user', userId],
    queryFn: async () => (await api.get(`/users/${userId}`)).data,
  });
  const { data: prayers, isLoading, isFetchingNextPage, listProps } = useUserPrayers(userId);

  if (!user) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Profile" />
        {error
          ? <Text style={styles.empty}>{(error as any).response?.status === 404 ? 'This profile is no longer available.' : errorText(error)}</Text>
          : <View style={styles.loading}><FlameMark size={40} /></View>}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Profile" />
      <FlatList
        {...listProps}
        data={prayers}
        keyExtractor={(item: any) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={<About user={user} navigation={navigation} />}
        renderItem={({ item }: any) => (
          <PrayerCard prayer={item} onOpen={() => navigation.navigate('PrayerDetail', { prayerId: item.id })} />
        )}
        ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.flame} /> : null}
        ListEmptyComponent={
          isLoading ? <ActivityIndicator color={colors.flame} /> : <Text style={styles.empty}>No prayer requests to show yet.</Text>
        }
      />
    </View>
  );
}

function About({ user, navigation }: { user: any; navigation: any }) {
  const { data: me } = useCurrentUser();
  const startConversation = useStartDirectConversation();
  const isMe = me?.id === user.id;

  const message = () =>
    startConversation.mutate(user.id, {
      onSuccess: (conversation) => navigation.navigate('Home', { screen: 'Chat', initial: false, params: { conversationId: conversation.id } }),
      onError: (error) => Alert.alert("Couldn't open the conversation", errorText(error)),
    });

  return (
    <View>
      <View style={styles.about}>
        <Avatar value={user.avatarUrl} name={user.displayName} size={88} />
        <Text style={styles.name} maxFontSizeMultiplier={1.3}>{user.displayName}</Text>
        <Text style={styles.username}>@{user.username}</Text>
        {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}
        <Text style={styles.counts}>
          <Text style={styles.count}>{user.followerCount ?? 0}</Text> {user.followerCount === 1 ? 'follower' : 'followers'}
          {'   '}
          <Text style={styles.count}>{user.followingCount}</Text> following
        </Text>
        {!isMe && (
          <View style={styles.buttons}>
            <FollowButton user={user} large />
            <TouchableOpacity
              style={styles.message} onPress={message} disabled={startConversation.isPending}
              accessibilityRole="button" accessibilityLabel={`Message ${user.displayName}`}
            >
              <Text style={styles.messageText}>Message</Text>
            </TouchableOpacity>
          </View>
        )}
        {!isMe && <Safety user={user} onBlocked={() => navigation.goBack()} />}
      </View>
      <Text style={styles.heading}>Prayer requests</Text>
    </View>
  );
}

function Safety({ user, onBlocked }: { user: any; onBlocked: () => void }) {
  const blockUser = useBlockUser();
  const [reporting, setReporting] = useState(false);

  const confirmBlock = () =>
    Alert.alert(
      `Block ${user.displayName}?`,
      'They will no longer be able to follow you or see your content. This also removes any existing follow between you.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => blockUser.mutate(user.id, {
            onSuccess: onBlocked,
            onError: (error) => Alert.alert("Couldn't block this person", errorText(error)),
          }),
        },
      ],
    );

  return (
    <View style={styles.safety}>
      <TouchableOpacity onPress={() => setReporting(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Report ${user.displayName}`}>
        <Text style={styles.safetyText}>Report</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={confirmBlock} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Block ${user.displayName}`}>
        <Text style={styles.safetyText}>Block</Text>
      </TouchableOpacity>
      <ReportModal visible={reporting} onClose={() => setReporting(false)} targetType="user" targetId={user.id} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  loading: { alignItems: 'center', marginTop: 60 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  about: { alignItems: 'center', paddingBottom: space.lg },
  name: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo, textAlign: 'center', marginTop: space.md },
  username: { color: colors.mutedText, fontSize: type.size.base },
  bio: { color: colors.text, fontSize: type.size.base, lineHeight: 22, textAlign: 'center', marginTop: space.md },
  counts: { color: colors.mutedText, fontSize: type.size.sm, marginTop: space.md },
  count: { color: colors.text, fontWeight: '700' },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.lg },
  message: { backgroundColor: colors.flame, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.sm, justifyContent: 'center' },
  messageText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  safety: { flexDirection: 'row', gap: space.xl, marginTop: space.lg },
  safetyText: { color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600' },
  heading: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.indigo, marginBottom: space.md },
  empty: { color: colors.mutedText, fontSize: type.size.base, textAlign: 'center', padding: space.lg },
});
