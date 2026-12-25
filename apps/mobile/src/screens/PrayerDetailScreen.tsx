import React, { useRef, useState } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useAddComment, useDeleteComment, usePrayer, usePrayerComments } from '../api/prayers';
import { errorText } from '../api/errors';
import Avatar from '../components/Avatar';
import ContentMenu from '../components/ContentMenu';
import FlameMark from '../components/FlameMark';
import PrayerCard from '../components/PrayerCard';
import ScreenHeader from '../components/ScreenHeader';
import { colors, type, space, radius } from '../theme';

export default function PrayerDetailScreen({ route, navigation }: any) {
  const { prayerId } = route.params;
  const { data: prayer, error } = usePrayer(prayerId);
  const { data: comments, isLoading, isError, refetch } = usePrayerComments(prayerId);
  const addComment = useAddComment(prayerId);
  const [text, setText] = useState('');
  const input = useRef<TextInput>(null);
  const list = useRef<FlatList>(null);
  const canSend = !!text.trim() && !addComment.isPending;

  const send = () => {
    if (!canSend) return;
    addComment.mutate(text.trim(), {
      onSuccess: () => { setText(''); setTimeout(() => list.current?.scrollToEnd({ animated: true }), 200); },
      onError: (failure) => Alert.alert("Couldn't post your comment", errorText(failure)),
    });
  };

  if (!prayer) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Prayer Request" />
        {error
          ? <Text style={styles.empty}>{(error as any).response?.status === 404 ? 'This prayer request is no longer available.' : errorText(error)}</Text>
          : <View style={styles.loading}><FlameMark /></View>}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title="Prayer Request" />
      <FlatList
        ref={list}
        data={comments}
        keyExtractor={(item: any) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <PrayerCard prayer={prayer} onComment={() => input.current?.focus()} />
            <Text style={styles.heading}>Comments</Text>
          </View>
        }
        renderItem={({ item }: any) => (
          <Comment comment={item} prayerId={prayerId} onOpenProfile={(userId) => navigation.navigate('UserProfile', { userId })} />
        )}
        ListEmptyComponent={
          isLoading ? <ActivityIndicator color={colors.flame} /> : isError ? (
            <TouchableOpacity onPress={() => refetch()} accessibilityRole="button">
              <Text style={styles.empty}>Couldn't load the comments. Tap to try again.</Text>
            </TouchableOpacity>
          ) : <Text style={styles.empty}>No comments yet. Leave a word of encouragement.</Text>
        }
      />
      <View style={styles.composer}>
        <TextInput
          ref={input} style={styles.input} value={text} onChangeText={setText} multiline maxLength={1000}
          placeholder="Write an encouraging comment" placeholderTextColor={colors.mutedText} accessibilityLabel="Your comment"
        />
        <TouchableOpacity
          style={[styles.send, !canSend && styles.off]} onPress={send} disabled={!canSend}
          accessibilityRole="button" accessibilityLabel="Post comment" accessibilityState={{ disabled: !canSend }}
        >
          {addComment.isPending ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sendText}>Post</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function Comment({ comment, prayerId, onOpenProfile }: { comment: any; prayerId: string; onOpenProfile: (userId: string) => void }) {
  const deleteComment = useDeleteComment(prayerId);
  const { author } = comment;
  const name = author.anonymous ? 'Anonymous' : author.displayName;

  const confirmDelete = () =>
    Alert.alert('Delete this comment?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteComment.mutate(comment.id, { onError: (error) => Alert.alert("Couldn't delete the comment", errorText(error)) }),
      },
    ]);

  return (
    <View style={styles.comment}>
      <TouchableOpacity
        disabled={!author.id} onPress={() => onOpenProfile(author.id)}
        accessibilityRole="button" accessibilityLabel={author.id ? `Open ${name}'s profile` : name}
      >
        <Avatar value={author.avatarUrl} name={name} size={32} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={styles.commentName} numberOfLines={1}>
          {name}{comment.byAuthor ? <Text style={styles.tag}>  Asked for prayer</Text> : null}
        </Text>
        <Text style={styles.commentBody}>{comment.body}</Text>
        <View style={styles.commentFooter}>
          <Text style={styles.time}>{new Date(comment.createdAt).toLocaleDateString()}</Text>
          {comment.canDelete && (
            <TouchableOpacity onPress={confirmDelete} disabled={deleteComment.isPending} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Delete comment by ${name}`}>
              <Text style={styles.delete}>Delete</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      <ContentMenu targetType="comment" targetId={comment.id} author={author} label="comment" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  loading: { alignItems: 'center', marginTop: 60 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  heading: { fontFamily: type.fontFamily.display, fontSize: type.size.md, color: colors.indigo, marginTop: space.sm, marginBottom: space.md },
  empty: { color: colors.mutedText, fontSize: type.size.base, textAlign: 'center', padding: space.lg },
  comment: { flexDirection: 'row', gap: space.md, marginBottom: space.lg },
  commentName: { color: colors.text, fontWeight: '700', fontSize: type.size.sm },
  tag: { color: colors.flameDeep, fontWeight: '600', fontSize: type.size.xs },
  commentBody: { color: colors.text, fontSize: type.size.base, lineHeight: 21, marginTop: 2 },
  commentFooter: { flexDirection: 'row', gap: space.lg, marginTop: 4 },
  time: { color: colors.mutedText, fontSize: type.size.xs },
  delete: { color: colors.danger, fontSize: type.size.xs, fontWeight: '600' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.md, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.divider },
  input: { flex: 1, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: 44, maxHeight: 110, fontSize: type.size.base, color: colors.text },
  send: { backgroundColor: colors.indigo, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: 44, justifyContent: 'center' },
  sendText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  off: { opacity: 0.45 },
});
