import React from 'react';
import { Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useJoinGroup } from '../api/groups';
import { errorText } from '../api/errors';
import { joinLabel } from '../config/groups';
import { colors, type, space, radius } from '../theme';

export default function JoinGroupButton({ group, large }: { group: any; large?: boolean }) {
  const join = useJoinGroup();
  const label = joinLabel(group);
  const waiting = group.requestPending;

  const press = () =>
    join.mutate(group.id, {
      onSuccess: (result: any) => {
        if (result.status === 'pending_approval') {
          Alert.alert('Request sent', `The leaders of ${group.name} will see your request. We'll let you know in Notifications when you're approved.`);
        }
      },
      onError: (error) => Alert.alert("Couldn't join the group", errorText(error)),
    });

  return (
    <TouchableOpacity
      style={[styles.button, large && styles.large, waiting && styles.waiting]} onPress={press} disabled={waiting || join.isPending}
      accessibilityRole="button" accessibilityLabel={`${label}: ${group.name}`} accessibilityState={{ disabled: waiting }}
    >
      {join.isPending
        ? <ActivityIndicator color="#fff" size="small" />
        : <Text style={[styles.text, large && styles.largeText, waiting && styles.waitingText]}>{label}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: 'flex-start', backgroundColor: colors.indigo, borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 38, justifyContent: 'center', marginTop: space.md },
  large: { alignSelf: 'stretch', alignItems: 'center', borderRadius: radius.md, minHeight: 46, marginTop: 0 },
  waiting: { backgroundColor: colors.parchmentDeep },
  text: { color: '#fff', fontWeight: '700', fontSize: type.size.sm },
  largeText: { fontSize: type.size.base },
  waitingText: { color: colors.mutedText },
});
