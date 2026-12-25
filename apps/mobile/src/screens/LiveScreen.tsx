import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useLiveRooms } from '../api/live';
import { colors, type, space, radius, shadow } from '../theme';
import FadeInView from '../components/FadeInView';
import FlameMark from '../components/FlameMark';

export default function LiveScreen({ navigation }: any) {
  const { data: rooms, isLoading } = useLiveRooms();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Live Prayer</Text>
        <TouchableOpacity
          style={styles.newButton}
          onPress={() => navigation.navigate('StartRoom')}
          accessibilityRole="button"
          accessibilityLabel="Start a new prayer room"
        >
          <Text style={styles.newButtonText}>+ Start</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingState}><FlameMark /></View>
      ) : (
        <FlatList
          data={rooms}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: space.lg }}
          renderItem={({ item, index }) => (
            <FadeInView delay={Math.min(index, 6) * 40}>
              <TouchableOpacity
                style={styles.card}
                onPress={() => navigation.navigate('Room', { roomId: item.id })}
                accessibilityRole="button"
                accessibilityLabel={`${item.status === 'live' ? 'Live now: ' : 'Scheduled: '}${item.title}, hosted by ${item.host.displayName}`}
              >
                <View style={styles.cardTop}>
                  {item.status === 'live' && (
                    <View style={styles.liveBadge}><Text style={styles.liveBadgeText}>LIVE</Text></View>
                  )}
                  <Text style={styles.cardTopic}>{item.topic ?? 'Prayer'}</Text>
                </View>
                <Text style={styles.cardTitle} maxFontSizeMultiplier={1.3}>{item.title}</Text>
                <Text style={styles.cardMeta}>
                  Hosted by {item.host.displayName} · {item.listenerCount} listening
                </Text>
              </TouchableOpacity>
            </FadeInView>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <FlameMark size={32} />
              <Text style={styles.emptyText}>No prayer rooms right now. Start one and invite people to join you.</Text>
            </View>
          }
        />
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.lg, paddingTop: 56 },
  headerTitle: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo },
  newButton: { backgroundColor: colors.flame, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill },
  newButtonText: { color: '#fff', fontWeight: '700', fontSize: type.size.sm },
  loadingState: { alignItems: 'center', marginTop: 60 },
  card: {
    backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md,
    borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: 6 },
  liveBadge: { backgroundColor: colors.live, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  liveBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  cardTopic: { color: colors.mutedText, fontSize: type.size.xs, textTransform: 'uppercase' },
  cardTitle: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.text, marginBottom: 4 },
  cardMeta: { color: colors.mutedText, fontSize: type.size.sm },
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: space.xl },
  emptyText: { textAlign: 'center', color: colors.mutedText, marginTop: space.md, fontSize: type.size.base },
});
