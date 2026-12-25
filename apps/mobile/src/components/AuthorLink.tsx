import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Avatar from './Avatar';
import { colors, type, space } from '../theme';

// Someone's picture and name. Tapping opens their profile. An anonymous author has
// no id, so there is nothing to open.
export default function AuthorLink({ author, size = 32, strong }: {
  author: { id?: string; displayName?: string; avatarUrl?: string | null; anonymous?: boolean }; size?: number; strong?: boolean;
}) {
  const navigation = useNavigation<any>();
  if (author.anonymous || !author.id) return <Text style={[styles.name, { flex: 1 }]}>Anonymous</Text>;
  return (
    <TouchableOpacity
      style={styles.row} onPress={() => navigation.navigate('UserProfile', { userId: author.id })}
      accessibilityRole="button" accessibilityLabel={`Open ${author.displayName}'s profile`}
    >
      <Avatar value={author.avatarUrl} name={author.displayName} size={size} />
      <Text style={[styles.name, strong && styles.strong]} numberOfLines={1}>{author.displayName}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  name: { flexShrink: 1, color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600', marginRight: space.sm },
  strong: { color: colors.text, fontSize: type.size.base },
});
