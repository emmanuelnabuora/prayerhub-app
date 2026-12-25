import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSuggestedGroups } from '../api/ai';
import { useGroupActivity } from '../api/groups';
import { useLiveRooms } from '../api/live';
import { useUnreadNotificationCount } from '../api/notifications';
import { usePrayersNeedingPrayer } from '../api/prayers';
import { useFeed, useTestimonies } from '../api/social';
import { useCurrentUser } from '../api/users';
import { memberCountLabel } from '../config/groups';
import AuthorLink from '../components/AuthorLink';
import { HomeChallenges } from '../components/ChallengeCard';
import DailyVerseCard from '../components/DailyVerseCard';
import GettingStarted from '../components/GettingStarted';
import PrayerCard from '../components/PrayerCard';
import { colors, type, space, radius, shadow } from '../theme';

function greeting(name?: string) {
  const hour = new Date().getHours();
  const to = name ? `, ${name.split(' ')[0]}` : '';
  if (hour < 5) return `Peace in the quiet hours${to}`;
  if (hour < 12) return `Good morning${to}`;
  if (hour < 18) return `Good afternoon${to}`;
  return `Good evening${to}`;
}

// Home answers "what can I do here right now?": today's verse, who is praying, who
// needs prayer, and what is new. Everything shown is real activity. A section with
// nothing in it either offers a way to start something or stays out of the way.
export default function HomeScreen() {
  const queryClient = useQueryClient();
  const { data: me } = useCurrentUser();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ predicate: (query) => !['auth', 'device', 'bible'].includes(String(query.queryKey[0])) })
      .catch(() => undefined);
    setRefreshing(false);
  };

  return (
    <View style={styles.root}>
      <Header name={me?.displayName} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.flame]} tintColor={colors.flame} />}
      >
        <DailyVerseCard />
        <HomeChallenges />
        <PrayingNow />
        <NeedsPrayer />
        <GettingStarted />
        <YourGroups />
        <Community />
      </ScrollView>
    </View>
  );
}

function Header({ name }: { name?: string }) {
  const navigation = useNavigation<any>();
  const { data: unread } = useUnreadNotificationCount();
  return (
    <LinearGradient colors={[colors.indigoDeep, colors.indigo]} style={styles.header}>
      <View style={styles.headerRow}>
        <Text style={styles.greeting} maxFontSizeMultiplier={1.4}>{greeting(name)}</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Notifications')} hitSlop={12} accessibilityRole="button"
          accessibilityLabel={unread?.count ? `Notifications, ${unread.count} unread` : 'Notifications'}
        >
          <Ionicons name="notifications-outline" size={26} color={colors.textOnDark} />
          {!!unread?.count && (
            <View style={styles.badge}><Text style={styles.badgeText}>{unread.count > 9 ? '9+' : unread.count}</Text></View>
          )}
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={styles.searchBar} onPress={() => navigation.navigate('Search')} activeOpacity={0.85}
        accessibilityRole="search" accessibilityLabel="Search people, groups and live rooms"
      >
        <Ionicons name="search" size={20} color={colors.indigo} />
        <Text style={styles.searchText} numberOfLines={1} maxFontSizeMultiplier={1.3}>Search people, groups and live rooms</Text>
      </TouchableOpacity>
    </LinearGradient>
  );
}

function PrayingNow() {
  const navigation = useNavigation<any>();
  const { data: rooms } = useLiveRooms();
  if (!rooms) return null;
  const live = rooms.filter((room: any) => room.status === 'live');
  const openLive = (screen: string, params?: object) => navigation.getParent()?.navigate('Live', { screen, params, initial: false });

  return (
    <View style={styles.section}>
      <Heading title="Praying now" />
      {live.length === 0 ? (
        <View style={styles.quiet}>
          <Text style={styles.quietText}>No one is praying live at the moment. Open a room and invite others to join you.</Text>
          <TouchableOpacity style={styles.primary} onPress={() => openLive('StartRoom')} accessibilityRole="button">
            <Text style={styles.primaryText}>Start a Prayer Room</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.rooms}>
          {live.map((room: any) => (
            <TouchableOpacity
              key={room.id} style={styles.room} onPress={() => openLive('Room', { roomId: room.id })}
              accessibilityRole="button" accessibilityLabel={`Join live room: ${room.title}, ${room.listenerCount} here`}
            >
              <View style={styles.liveRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>Live</Text>
              </View>
              <Text style={styles.roomTitle} numberOfLines={2}>{room.title}</Text>
              <Text style={styles.roomMeta}>{room.listenerCount} {room.listenerCount === 1 ? 'person' : 'people'} here</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function NeedsPrayer() {
  const navigation = useNavigation<any>();
  const { data: prayers } = usePrayersNeedingPrayer();
  if (!prayers) return null;
  const openPray = () => navigation.getParent()?.navigate('Pray');

  return (
    <View style={styles.section}>
      <Heading title="Pray for someone" link="See all" onPress={openPray} />
      {prayers.length === 0 ? (
        <View style={styles.quiet}>
          <Text style={styles.quietText}>There are no new requests waiting for you. Is there something others can pray about for you?</Text>
          <TouchableOpacity style={styles.primary} onPress={openPray} accessibilityRole="button">
            <Text style={styles.primaryText}>Go to Prayer Requests</Text>
          </TouchableOpacity>
        </View>
      ) : (
        prayers.map((prayer: any) => (
          <PrayerCard key={prayer.id} prayer={prayer} onOpen={() => navigation.navigate('PrayerDetail', { prayerId: prayer.id })} />
        ))
      )}
    </View>
  );
}

// What is new in the groups you belong to, or some to join if there is nothing yet.
function YourGroups() {
  const navigation = useNavigation<any>();
  const { data: activity } = useGroupActivity();
  const { data: suggested } = useSuggestedGroups();
  const open = (groupId: string) => navigation.getParent()?.navigate('Community', { screen: 'GroupDetail', params: { groupId }, initial: false });
  const openAll = () => navigation.getParent()?.navigate('Community');

  if (activity?.length) {
    return (
      <View style={styles.section}>
        <Heading title="Your groups" link="See all" onPress={openAll} />
        {activity.map((item: any) => (
          <TouchableOpacity
            key={item.groupId} style={styles.row} onPress={() => open(item.groupId)}
            accessibilityRole="button" accessibilityLabel={`${item.groupName}. ${describe(item)}`}
          >
            <View style={styles.rowIcon}><Ionicons name="people" size={20} color={colors.textOnDark} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>{item.groupName}</Text>
              <Text style={styles.rowText} numberOfLines={2}>{describe(item)}</Text>
              <Text style={styles.rowTime}>{timeAgo(item.createdAt)}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    );
  }
  if (!activity || !suggested?.length) return null;
  return (
    <View style={styles.section}>
      <Heading title="Groups you could join" link="See all" onPress={openAll} />
      {suggested.slice(0, 3).map((group: any) => (
        <TouchableOpacity key={group.id} style={styles.row} onPress={() => open(group.id)} accessibilityRole="button" accessibilityLabel={`Open group: ${group.name}`}>
          <View style={styles.rowIcon}><Ionicons name="people" size={20} color={colors.textOnDark} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle} numberOfLines={1}>{group.name}</Text>
            <Text style={styles.rowTime}>{memberCountLabel(Number(group.member_count))}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedText} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const describe = (item: any) =>
  item.kind === 'prayer' ? `${item.authorName ?? 'Someone'} asked for prayer: ${item.text}` : `${item.authorName}: ${item.text}`;

function Community() {
  const navigation = useNavigation<any>();
  const { data: posts } = useFeed();
  const { data: testimonies } = useTestimonies();
  if (!posts || !testimonies) return null;

  const latest = [
    ...posts.slice(0, 3).map((item: any) => ({ ...item, from: 'Feed' })),
    ...testimonies.slice(0, 2).map((item: any) => ({ ...item, from: 'Testimonies' })),
  ]
    .filter((item) => item.body || item.scriptureReference)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 3);

  return (
    <View style={styles.section}>
      <Heading title="From the community" />
      {latest.map((item) => (
        <View key={item.id} style={styles.post}>
          <View style={styles.postTop}>
            <AuthorLink author={item.author} size={28} />
            <Text style={styles.rowTime}>{item.from === 'Testimonies' ? 'Testimony, ' : ''}{timeAgo(item.createdAt)}</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate(item.from)} accessibilityRole="button">
            {!!item.scriptureReference && <Text style={styles.scripture}>{item.scriptureReference}</Text>}
            {!!item.body && <Text style={styles.postBody} numberOfLines={4}>{item.body}</Text>}
          </TouchableOpacity>
        </View>
      ))}
      <View style={styles.links}>
        <LinkButton icon="chatbubbles-outline" label="Feed" onPress={() => navigation.navigate('Feed')} />
        <LinkButton icon="sparkles-outline" label="Testimonies" onPress={() => navigation.navigate('Testimonies')} />
      </View>
    </View>
  );
}

function timeAgo(iso: string): string {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} hr ago`;
  const days = Math.floor(minutes / (60 * 24));
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
  return new Date(iso).toLocaleDateString();
}

function Heading({ title, link, onPress }: { title: string; link?: string; onPress?: () => void }) {
  return (
    <View style={styles.headingRow}>
      <Text style={styles.heading} accessibilityRole="header">{title}</Text>
      {!!link && (
        <TouchableOpacity onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={`${title}: ${link}`}>
          <Text style={styles.headingLink}>{link}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function LinkButton({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.link} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color={colors.flameDeep} />
      <Text style={styles.linkText} maxFontSizeMultiplier={1.3}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.parchment },
  header: { paddingTop: 56, paddingBottom: space.lg, paddingHorizontal: space.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { flex: 1, marginRight: space.md, fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.textOnDark },
  badge: {
    position: 'absolute', top: -4, right: -6, backgroundColor: colors.live, borderRadius: 8, minWidth: 16, height: 16,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.card,
    borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 48, marginTop: space.lg,
  },
  searchText: { flex: 1, color: colors.mutedText, fontSize: type.size.base },
  content: { padding: space.lg, paddingBottom: space.xxl },
  section: { marginBottom: space.xl },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.md },
  heading: { fontFamily: type.fontFamily.display, fontSize: type.size.lg, color: colors.indigo },
  headingLink: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.sm },
  quiet: { backgroundColor: colors.parchmentDeep, borderRadius: radius.lg, padding: space.lg },
  quietText: { color: colors.text, fontSize: type.size.base, lineHeight: 22, marginBottom: space.md },
  primary: { alignSelf: 'flex-start', backgroundColor: colors.indigo, borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 44, justifyContent: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.sm },
  bleed: { marginHorizontal: -space.lg },
  rooms: { paddingHorizontal: space.lg, gap: space.md },
  room: { width: 190, backgroundColor: colors.indigo, borderRadius: radius.lg, padding: space.lg },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.sm },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.live },
  liveText: { color: colors.textOnDark, fontWeight: '700', fontSize: type.size.xs },
  roomTitle: { color: colors.textOnDark, fontFamily: type.fontFamily.display, fontSize: type.size.md, marginBottom: 4 },
  roomMeta: { color: colors.mutedTextOnDark, fontSize: type.size.sm },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: radius.md,
    padding: space.md, marginBottom: space.sm, borderWidth: 1, borderColor: colors.cardBorder,
  },
  rowIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.indigo, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { color: colors.text, fontWeight: '700', fontSize: type.size.base },
  rowText: { color: colors.text, fontSize: type.size.sm, lineHeight: 19, marginTop: 1 },
  rowTime: { color: colors.mutedText, fontSize: type.size.xs, marginTop: 2 },
  post: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.sm, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  postTop: { flexDirection: 'row', alignItems: 'center', marginBottom: space.xs },
  scripture: { color: colors.flameDeep, fontWeight: '700', marginBottom: 2 },
  postBody: { color: colors.text, fontSize: type.size.base, lineHeight: 21 },
  links: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  link: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 48,
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder,
  },
  linkText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.sm },
});
