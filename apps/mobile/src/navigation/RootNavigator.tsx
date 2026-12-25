import React, { useCallback, useEffect } from 'react';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/HomeScreen';
import PrayScreen from '../screens/PrayScreen';
import PrayerDetailScreen from '../screens/PrayerDetailScreen';
import LiveScreen from '../screens/LiveScreen';
import RoomScreen from '../screens/RoomScreen';
import StartRoomScreen from '../screens/StartRoomScreen';
import InviteToRoomScreen from '../screens/InviteToRoomScreen';
import CommunityScreen from '../screens/CommunityScreen';
import GroupDetailScreen from '../screens/GroupDetailScreen';
import ManageGroupScreen from '../screens/ManageGroupScreen';
import JoinGroupScreen from '../screens/JoinGroupScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import { subscribeToInvites, takePendingInvite } from '../invites/inviteLinks';
import OrganizationsScreen from '../screens/OrganizationsScreen';
import OrganizationDetailScreen from '../screens/OrganizationDetailScreen';
import ProfileScreen from '../screens/ProfileScreen';
import JournalScreen from '../screens/JournalScreen';
import ConversationsScreen from '../screens/ConversationsScreen';
import ChatScreen from '../screens/ChatScreen';
import BibleReaderScreen from '../screens/BibleReaderScreen';
import FeedScreen from '../screens/FeedScreen';
import TestimoniesScreen from '../screens/TestimoniesScreen';
import SearchScreen from '../screens/SearchScreen';
import UserProfileScreen from '../screens/UserProfileScreen';
import { features } from '../config/features';
import AssistantScreen from '../screens/AssistantScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ChallengeScreen from '../screens/ChallengeScreen';
import StartChallengeScreen from '../screens/StartChallengeScreen';
import DailyVerseScreen from '../screens/DailyVerseScreen';
import { useDailyVerseReminder } from '../verse/reminder';
import MiniPlayer from '../components/MiniPlayer';
import InviteSheet from '../components/InviteSheet';
import { theme, colors } from '../theme';
import { Ionicons } from '@expo/vector-icons';

const Tab = createBottomTabNavigator();
const ProfileStack = createNativeStackNavigator();
const LiveStack = createNativeStackNavigator();
const CommunityStack = createNativeStackNavigator();
const PrayStack = createNativeStackNavigator();
const HomeStack = createNativeStackNavigator();

function ProfileStackNavigator() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileHome" component={ProfileScreen} />
      <ProfileStack.Screen name="EditProfile" component={EditProfileScreen} />
      <ProfileStack.Screen name="Journal" component={JournalScreen} />
      <ProfileStack.Screen name="Conversations" component={ConversationsScreen} />
      <ProfileStack.Screen name="Chat" component={ChatScreen} />
      <ProfileStack.Screen name="DailyVerse" component={DailyVerseScreen} />
      <ProfileStack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <ProfileStack.Screen name="Settings" component={SettingsScreen} />
    </ProfileStack.Navigator>
  );
}

// Live is a stack so tapping a room pushes into the full-screen RoomScreen
// (dark, audio-focused UI) without the tab bar competing for space.
function LiveStackNavigator() {
  return (
    <LiveStack.Navigator screenOptions={{ headerShown: false }}>
      <LiveStack.Screen name="LiveHome" component={LiveScreen} />
      <LiveStack.Screen name="StartRoom" component={StartRoomScreen} />
      <LiveStack.Screen name="Room" component={RoomScreen} />
      <LiveStack.Screen name="InviteToRoom" component={InviteToRoomScreen} />
    </LiveStack.Navigator>
  );
}

// Community is a stack so tapping a group pushes into its detail view (members,
// recurring schedule, group-scoped prayer requests).
function CommunityStackNavigator() {
  return (
    <CommunityStack.Navigator screenOptions={{ headerShown: false }}>
      <CommunityStack.Screen name="CommunityHome" component={CommunityScreen} />
      <CommunityStack.Screen name="GroupDetail" component={GroupDetailScreen} />
      <CommunityStack.Screen name="UserProfile" component={UserProfileScreen} />
      <CommunityStack.Screen name="PrayerDetail" component={PrayerDetailScreen} />
      <CommunityStack.Screen name="Challenge" component={ChallengeScreen} />
      <CommunityStack.Screen name="StartChallenge" component={StartChallengeScreen} />
      <CommunityStack.Screen name="BibleReader" component={BibleReaderScreen} />
      <CommunityStack.Screen name="ManageGroup" component={ManageGroupScreen} />
      <CommunityStack.Screen name="JoinGroup" component={JoinGroupScreen} />
      <CommunityStack.Screen name="Organizations" component={OrganizationsScreen} />
      <CommunityStack.Screen name="OrganizationDetail" component={OrganizationDetailScreen} />
    </CommunityStack.Navigator>
  );
}

// Pray hosts the BibleReader too — <ScriptureLink> taps and the Home daily-verse
// card both land here, since Scripture and prayer are the two content types most
// often cross-referenced against each other.
function PrayStackNavigator() {
  return (
    <PrayStack.Navigator screenOptions={{ headerShown: false }}>
      <PrayStack.Screen name="PrayHome" component={PrayScreen} />
      <PrayStack.Screen name="PrayerDetail" component={PrayerDetailScreen} />
      <PrayStack.Screen name="UserProfile" component={UserProfileScreen} />
      <PrayStack.Screen name="BibleReader" component={BibleReaderScreen} />
    </PrayStack.Navigator>
  );
}

// Home is the social hub: the dashboard itself, plus the community Feed,
// Testimonies, discovery Search, and other users' profiles — the content types
// from the master plan's "Social" phase that don't have their own tab.
function HomeStackNavigator() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="HomeDashboard" component={HomeScreen} />
      <HomeStack.Screen name="Feed" component={FeedScreen} />
      <HomeStack.Screen name="Testimonies" component={TestimoniesScreen} />
      <HomeStack.Screen name="Search" component={SearchScreen} />
      <HomeStack.Screen name="UserProfile" component={UserProfileScreen} />
      <HomeStack.Screen name="PrayerDetail" component={PrayerDetailScreen} />
      <HomeStack.Screen name="BibleReader" component={BibleReaderScreen} />
      <HomeStack.Screen name="Challenge" component={ChallengeScreen} />
      <HomeStack.Screen name="StartChallenge" component={StartChallengeScreen} />
      <HomeStack.Screen name="Chat" component={ChatScreen} />
      {features.assistant && <HomeStack.Screen name="Assistant" component={AssistantScreen} />}
      <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
    </HomeStack.Navigator>
  );
}

export default function RootNavigator() {
  const navigationRef = useNavigationContainerRef<any>();
  useDailyVerseReminder();

  // Opens the group or live room from a tapped link, now or as soon as the app is ready.
  const openInvite = useCallback(() => {
    if (!navigationRef.isReady()) return;
    const invite = takePendingInvite();
    if (invite?.kind === 'group') navigationRef.navigate('Community', { screen: 'JoinGroup', params: { code: invite.code }, initial: false });
    if (invite?.kind === 'verse') {
      const { kind, ...verse } = invite;
      navigationRef.navigate('Home', { screen: 'BibleReader', params: verse, initial: false });
    }
    if (invite?.kind === 'challenge') navigationRef.navigate('Home', { screen: 'Challenge', params: { challengeId: invite.challengeId }, initial: false });
    if (invite?.kind === 'room') navigationRef.navigate('Live', { screen: 'Room', params: { roomId: invite.roomId }, initial: false });
  }, [navigationRef]);
  useEffect(() => subscribeToInvites(openInvite), [openInvite]);

  return (
    <NavigationContainer ref={navigationRef} onReady={openInvite}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.flame,
          tabBarInactiveTintColor: colors.mutedText,
          tabBarStyle: {
            backgroundColor: colors.parchment,
            borderTopColor: colors.divider,
          },
        }}
      >
        <Tab.Screen
          name="Home"
          component={HomeStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={size} /> }}
        />
        <Tab.Screen
          name="Pray"
          component={PrayStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Ionicons name="hand-left-outline" color={color} size={size} /> }}
        />
        <Tab.Screen
          name="Live"
          component={LiveStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Ionicons name="radio-outline" color={color} size={size} /> }}
        />
        <Tab.Screen
          name="Community"
          component={CommunityStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" color={color} size={size} /> }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={size} /> }}
        />
      </Tab.Navigator>
      <MiniPlayer />
      <InviteSheet />
    </NavigationContainer>
  );
}
