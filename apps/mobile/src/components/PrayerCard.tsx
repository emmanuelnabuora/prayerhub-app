import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useMarkPrayed, useToggleLike } from '../api/prayers';
import { useCurrentUser } from '../api/users';
import AnswerPrayer from './AnswerPrayer';
import Avatar from './Avatar';
import ContentMenu from './ContentMenu';
import FollowButton from './FollowButton';
import { colors, type, space, radius, shadow } from '../theme';

// One prayer request, in the feed (tap to open it) and at the top of its own screen.
// "I Prayed" stays the most prominent action: that is what the request is asking for.
export default function PrayerCard({ prayer, onOpen, onComment }: { prayer: any; onOpen?: () => void; onComment?: () => void }) {
  const navigation = useNavigation<any>();
  const markPrayed = useMarkPrayed();
  const toggleLike = useToggleLike();
  const { data: me } = useCurrentUser();
  const { author } = prayer;
  const comment = onComment ?? onOpen;

  return (
    <View style={styles.card}>
      <View style={styles.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <View style={styles.body}>
        <View style={styles.top}>
          {author.anonymous ? (
            <Text style={[styles.author, { flex: 1 }]}>Anonymous</Text>
          ) : (
            <TouchableOpacity
              style={styles.authorRow} onPress={() => navigation.navigate('UserProfile', { userId: author.id })}
              accessibilityRole="button" accessibilityLabel={`Open ${author.displayName}'s profile`}
            >
              <Avatar value={author.avatarUrl} name={author.displayName} size={32} />
              <Text style={styles.author} numberOfLines={1}>{author.displayName}</Text>
            </TouchableOpacity>
          )}
          <FollowButton user={author} />
          <ContentMenu targetType="prayer_request" targetId={prayer.id} author={author} label="prayer request" />
        </View>

        <TouchableOpacity onPress={onOpen} disabled={!onOpen} activeOpacity={0.7} accessibilityRole={onOpen ? 'button' : 'text'}>
          <Text style={styles.title} maxFontSizeMultiplier={1.4}>{prayer.title}</Text>
          <Text style={styles.text} maxFontSizeMultiplier={1.5}>{prayer.description}</Text>
        </TouchableOpacity>
        {!!prayer.answeredAt && (
          <View style={styles.answered}>
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={styles.answeredTitle}>God answered this prayer</Text>
              {!!prayer.answerNote && <Text style={styles.text}>{prayer.answerNote}</Text>}
            </View>
          </View>
        )}
        <Text style={styles.prayed}>{prayer.prayedCount} {prayer.prayedCount === 1 ? 'person' : 'people'} prayed</Text>

        <View style={styles.actions}>
          {!prayer.answeredAt && <TouchableOpacity
            style={[styles.pray, prayer.viewerHasPrayed && styles.prayDone]}
            disabled={prayer.viewerHasPrayed || markPrayed.isPending}
            onPress={() => markPrayed.mutate(prayer)}
            accessibilityRole="button"
            accessibilityLabel={prayer.viewerHasPrayed ? 'You have prayed for this request' : 'Mark that you prayed for this request'}
            accessibilityState={{ disabled: prayer.viewerHasPrayed }}
          >
            <Text style={styles.prayText}>🙏 {prayer.viewerHasPrayed ? 'Prayed' : 'I Prayed'}</Text>
          </TouchableOpacity>}
          <TouchableOpacity
            style={styles.action} onPress={() => toggleLike.mutate(prayer)} disabled={toggleLike.isPending}
            accessibilityRole="button" accessibilityState={{ selected: prayer.viewerHasLiked }}
            accessibilityLabel={`${prayer.viewerHasLiked ? 'Unlike' : 'Like'} this prayer request, ${prayer.likeCount} so far`}
          >
            <Ionicons name={prayer.viewerHasLiked ? 'heart' : 'heart-outline'} size={22} color={prayer.viewerHasLiked ? colors.live : colors.indigoSoft} />
            <Text style={styles.count}>{prayer.likeCount || 'Like'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.action} onPress={comment}
            accessibilityRole="button" accessibilityLabel={`Comment on this prayer request, ${prayer.commentCount} so far`}
          >
            <Ionicons name="chatbubble-outline" size={20} color={colors.indigoSoft} />
            <Text style={styles.count}>{prayer.commentCount || 'Comment'}</Text>
          </TouchableOpacity>
        </View>
        {!!author.id && author.id === me?.id && <AnswerPrayer prayer={prayer} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  answered: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.parchmentDeep, borderRadius: radius.md, padding: space.md, marginTop: space.md },
  answeredTitle: { color: colors.text, fontWeight: '700', fontSize: type.size.sm },
  card: {
    flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.lg,
    marginBottom: space.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card,
  },
  accent: { width: 4, backgroundColor: colors.flame },
  body: { flex: 1, padding: space.lg, paddingBottom: space.md },
  top: { flexDirection: 'row', alignItems: 'center', marginBottom: space.sm },
  authorRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  author: { flexShrink: 1, color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600', marginRight: space.sm },
  title: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.text, marginBottom: 6 },
  text: { color: colors.text, fontSize: type.size.base, lineHeight: type.size.base * type.lineHeight.normal },
  prayed: { color: colors.mutedText, fontSize: type.size.xs, marginTop: space.md, marginBottom: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pray: { backgroundColor: colors.parchmentDeep, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center', marginRight: space.xs },
  prayDone: { backgroundColor: colors.flameGlow },
  prayText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.sm },
  count: { color: colors.indigoSoft, fontWeight: '600', fontSize: type.size.sm },
});
