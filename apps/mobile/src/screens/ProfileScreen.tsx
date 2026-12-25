import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCurrentUser } from '../api/users';
import { useLogout } from '../api/auth';
import { colors, type, space, radius, shadow } from '../theme';
import FadeInView from '../components/FadeInView';
import FlameMark from '../components/FlameMark';
import Avatar from '../components/Avatar';
import { inviteFriends } from '../invites/shareInvite';

export default function ProfileScreen({ navigation }: any) {
  const { data: user, isLoading } = useCurrentUser();
  const logout = useLogout();
  return (
    <ScrollView style={styles.container}>
      <LinearGradient colors={[colors.indigoDeep, colors.indigo]} style={styles.header}>
        <FadeInView>
          {isLoading ? (
            <FlameMark size={36} />
          ) : (
            <View>
              <View style={styles.avatar}>
                <Avatar value={user?.avatarUrl} name={user?.displayName} size={80} />
              </View>
              <Text style={styles.displayName}>{user?.displayName}</Text>
              <Text style={styles.username}>@{user?.username}</Text>
              <TouchableOpacity
                style={styles.editButton}
                onPress={() => navigation.navigate('EditProfile')}
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
              >
                <Text style={styles.editButtonText}>Edit Profile</Text>
              </TouchableOpacity>
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{user?.prayerCount ?? 0}</Text>
                  <Text style={styles.statLabel}>Prayers</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{user?.groupCount ?? 0}</Text>
                  <Text style={styles.statLabel}>Groups</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{user?.studyCount ?? 0}</Text>
                  <Text style={styles.statLabel}>Studies</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{user?.followingCount ?? 0}</Text>
                  <Text style={styles.statLabel}>Following</Text>
                </View>
              </View>
            </View>
          )}
        </FadeInView>
      </LinearGradient>
      <View style={styles.content}>
        {!!user?.bio && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>About</Text>
            <Text style={styles.bioText}>{user.bio}</Text>
          </View>
        )}
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('Journal')}
          accessibilityRole="button"
          accessibilityLabel="My Prayer Journal"
        >
          <Text style={styles.rowIcon}>📓</Text>
          <Text style={styles.rowText}>My Prayer Journal</Text>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('Conversations')}
          accessibilityRole="button"
          accessibilityLabel="Messages"
        >
          <Text style={styles.rowIcon}>💬</Text>
          <Text style={styles.rowText}>Messages</Text>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.row}
          onPress={inviteFriends}
          accessibilityRole="button"
          accessibilityLabel="Invite friends"
        >
          <Text style={styles.rowIcon}>💌</Text>
          <Text style={styles.rowText}>Invite Friends</Text>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('Settings')}
          accessibilityRole="button"
          accessibilityLabel="Settings and Privacy"
        >
          <Text style={styles.rowIcon}>⚙️</Text>
          <Text style={styles.rowText}>Settings & Privacy</Text>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.row, styles.logoutRow]}
          onPress={() => logout.mutate()}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <Text style={styles.rowIcon}>🚪</Text>
          <Text style={[styles.rowText, styles.logoutText]}>Log Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  header: { paddingTop: 64, paddingBottom: space.xl, paddingHorizontal: space.lg, alignItems: 'center' },
  avatar: { alignItems: 'center', marginBottom: space.sm },
  editButton: { alignSelf: 'center', borderWidth: 1, borderColor: colors.flame, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 8, marginTop: space.md },
  editButtonText: { color: colors.textOnDark, fontWeight: '700', fontSize: type.size.sm },
  displayName: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.textOnDark, textAlign: 'center' },
  username: { color: colors.mutedTextOnDark, fontSize: type.size.sm, marginTop: 2, textAlign: 'center' },
  statsRow: { flexDirection: 'row', marginTop: space.lg, gap: space.lg },
  statItem: { alignItems: 'center' },
  statValue: { fontFamily: type.fontFamily.display, fontSize: type.size.lg, color: colors.textOnDark, fontWeight: '700' },
  statLabel: { color: colors.mutedTextOnDark, fontSize: 11, marginTop: 2 },
  content: { padding: space.lg },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  cardLabel: { fontSize: type.size.xs, color: colors.mutedText, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: space.sm, fontWeight: '600' },
  bioText: { color: colors.text, fontSize: type.size.base, lineHeight: type.size.base * type.lineHeight.normal },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, marginBottom: space.sm, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  logoutRow: { marginTop: space.md },
  rowIcon: { fontSize: 18, marginRight: space.sm },
  rowText: { fontSize: type.size.base, color: colors.text, flex: 1 },
  logoutText: { color: colors.danger, fontWeight: '600' },
  chevron: { color: colors.mutedText, fontSize: type.size.lg },
});
