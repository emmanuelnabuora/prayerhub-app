import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useInvitable } from '../api/live';
import { memberCountLabel } from '../config/groups';
import Avatar from './Avatar';
import FlameMark from './FlameMark';
import { colors, type, space, radius } from '../theme';

export type Invitees = { userIds: string[]; groupIds: string[] };
export const NOBODY: Invitees = { userIds: [], groupIds: [] };

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

// "2 groups and 3 people", or an empty string for nobody.
export function describeInvitees({ userIds, groupIds }: Invitees): string {
  const parts = [];
  if (groupIds.length) parts.push(`${groupIds.length} ${groupIds.length === 1 ? 'group' : 'groups'}`);
  if (userIds.length) parts.push(`${userIds.length} ${userIds.length === 1 ? 'person' : 'people'}`);
  return parts.join(' and ');
}

type Item = { key: string; heading: string } | { key: string; id: string; group: boolean; name: string; detail: string; avatarUrl?: string | null };

export default function InviteePicker({ value, onChange, header }: {
  value: Invitees; onChange: (next: Invitees) => void; header?: React.ReactElement;
}) {
  const { data, isLoading, isError, refetch } = useInvitable();
  const [filter, setFilter] = useState('');
  const wanted = filter.trim().toLowerCase();
  const matches = (...texts: string[]) => texts.some((text) => text.toLowerCase().includes(wanted));

  const groups = (data?.groups ?? []).filter((g) => matches(g.name));
  const people = (data?.people ?? []).filter((p) => matches(p.displayName, p.username));
  const nobodyYet = !!data && !data.groups.length && !data.people.length;

  const items: Item[] = [
    ...(groups.length ? [{ key: 'groups', heading: 'Your groups' }] : []),
    ...groups.map((g) => ({ key: `g${g.id}`, id: g.id, group: true, name: g.name, detail: memberCountLabel(g.memberCount) })),
    ...(people.length ? [{ key: 'people', heading: 'People you know' }] : []),
    ...people.map((p) => ({ key: `p${p.id}`, id: p.id, group: false, name: p.displayName, detail: `@${p.username}`, avatarUrl: p.avatarUrl })),
  ];

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.key}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View>
          {header}
          {!!data && !nobodyYet && (
            <View style={styles.search}>
              <Ionicons name="search" size={18} color={colors.mutedText} />
              <TextInput
                style={styles.searchInput} value={filter} onChangeText={setFilter} autoCorrect={false}
                placeholder="Find a person or group" placeholderTextColor={colors.mutedText} accessibilityLabel="Find a person or group"
              />
            </View>
          )}
        </View>
      }
      renderItem={({ item }) => {
        if ('heading' in item) return <Text style={styles.heading}>{item.heading}</Text>;
        const chosen = (item.group ? value.groupIds : value.userIds).includes(item.id);
        const press = () => onChange(item.group
          ? { ...value, groupIds: toggle(value.groupIds, item.id) }
          : { ...value, userIds: toggle(value.userIds, item.id) });
        return (
          <TouchableOpacity
            style={[styles.row, chosen && styles.rowOn]} onPress={press} accessibilityRole="checkbox"
            accessibilityState={{ checked: chosen }} accessibilityLabel={`${item.name}, ${item.detail}`}
          >
            {item.group
              ? <View style={styles.groupIcon}><Ionicons name="people" size={20} color={colors.textOnDark} /></View>
              : <Avatar value={item.avatarUrl} name={item.name} size={40} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.detail} numberOfLines={1}>{item.detail}</Text>
            </View>
            <Ionicons name={chosen ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={chosen ? colors.flameDeep : colors.divider} />
          </TouchableOpacity>
        );
      }}
      ListEmptyComponent={
        isLoading ? <View style={styles.loading}><FlameMark size={28} /></View> : isError ? (
          <TouchableOpacity onPress={() => refetch()} accessibilityRole="button">
            <Text style={styles.empty}>Couldn't load your people. Tap to try again.</Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.empty}>
            {nobodyYet
              ? 'People you follow and members of your groups will show here. You can also share a link once your room is open.'
              : `No one matches "${filter.trim()}".`}
          </Text>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.card, borderWidth: 1,
    borderColor: colors.cardBorder, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 44,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: type.size.base, paddingVertical: space.sm },
  heading: { color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600', marginTop: space.lg, marginBottom: space.sm },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.cardBorder, padding: space.md, marginBottom: space.sm,
  },
  rowOn: { borderColor: colors.flame },
  groupIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.indigo, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontWeight: '700', fontSize: type.size.base },
  detail: { color: colors.mutedText, fontSize: type.size.xs, marginTop: 1 },
  loading: { alignItems: 'center', paddingVertical: space.xl },
  empty: { color: colors.mutedText, fontSize: type.size.base, lineHeight: 22, marginTop: space.md },
});
