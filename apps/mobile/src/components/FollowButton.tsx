import React from 'react';
import { Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useSetFollowing } from '../api/social';
import { useCurrentUser } from '../api/users';
import { errorText } from '../api/errors';
import { colors, type, space, radius } from '../theme';

// Follow, or stop following. Renders nothing for yourself or someone anonymous.
export default function FollowButton({ user, large }: { user: { id?: string; displayName?: string; viewerFollows?: boolean }; large?: boolean }) {
  const { data: me } = useCurrentUser();
  const setFollowing = useSetFollowing();
  if (!user.id || !me || me.id === user.id) return null;

  const following = !!user.viewerFollows;
  return (
    <TouchableOpacity
      style={[styles.button, large && styles.large, following && styles.following]}
      onPress={() => setFollowing.mutate({ userId: user.id!, follow: !following }, {
        onError: (error) => Alert.alert("Couldn't change that", errorText(error)),
      })}
      disabled={setFollowing.isPending}
      hitSlop={large ? 0 : 8}
      accessibilityRole="button"
      accessibilityState={{ selected: following }}
      accessibilityLabel={following ? `Stop following ${user.displayName}` : `Follow ${user.displayName}`}
    >
      <Text style={[styles.text, large && styles.largeText, following && styles.followingText]}>{following ? 'Following' : 'Follow'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  // Quiet on a prayer card, where praying matters more; solid on someone's profile.
  button: { borderWidth: 1, borderColor: colors.indigo, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 5 },
  large: { backgroundColor: colors.indigo, paddingHorizontal: space.xl, paddingVertical: space.sm },
  following: { backgroundColor: 'transparent', borderColor: colors.divider },
  text: { color: colors.indigo, fontWeight: '700', fontSize: type.size.xs },
  largeText: { color: '#fff', fontSize: type.size.base },
  followingText: { color: colors.mutedText },
});
