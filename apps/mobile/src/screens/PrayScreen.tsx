import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, Modal, ActivityIndicator, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';
import { usePrayerFeed, useCreatePrayerRequest } from '../api/prayers';
import { colors, type, space, radius } from '../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FadeInView from '../components/FadeInView';
import FlameMark from '../components/FlameMark';
import PrayerCard from '../components/PrayerCard';

export default function PrayScreen({ navigation }: any) {
  const { data: prayers, isLoading, isFetchingNextPage, listProps } = usePrayerFeed();
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Prayer Requests</Text>
        <TouchableOpacity
          style={styles.newButton}
          onPress={() => setModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Share a new prayer request"
        >
          <Text style={styles.newButtonText}>+ New</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingState}><FlameMark /></View>
      ) : (
        <FlatList
          {...listProps}
          data={prayers}
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.flame} /> : null}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: space.lg }}
          renderItem={({ item, index }) => (
            <FadeInView delay={Math.min(index, 6) * 40}>
              <PrayerCard prayer={item} onOpen={() => navigation.navigate('PrayerDetail', { prayerId: item.id })} />
            </FadeInView>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <FlameMark size={32} />
              <Text style={styles.emptyText}>No prayer requests yet. Be the first to share one.</Text>
            </View>
          }
        />
      )}

      <NewPrayerModal visible={modalVisible} onClose={() => setModalVisible(false)} />
    </View>
  );
}

function NewPrayerModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const createPrayer = useCreatePrayerRequest();

  const submit = () => {
    if (!title.trim() || !description.trim()) return;
    Keyboard.dismiss();
    createPrayer.mutate(
      { title, description, visibility },
      { onSuccess: () => { setTitle(''); setDescription(''); onClose(); } },
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <View style={[styles.modalCard, { paddingBottom: space.xl + insets.bottom }]}>
          <Text style={styles.modalTitle}>Share a Prayer Request</Text>
          <TextInput
            style={styles.input}
            placeholder="Title"
            value={title}
            onChangeText={setTitle}
            accessibilityLabel="Prayer request title"
          />
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="What's on your heart?"
            value={description}
            onChangeText={setDescription}
            multiline
            accessibilityLabel="Prayer request details"
          />
          <View style={styles.visibilityRow}>
            {(['public', 'followers', 'private'] as const).map((v) => (
              <TouchableOpacity
                key={v}
                style={[styles.visibilityChip, visibility === v && styles.visibilityChipActive]}
                onPress={() => setVisibility(v)}
                accessibilityRole="radio"
                accessibilityState={{ selected: visibility === v }}
                accessibilityLabel={`Visibility: ${v}`}
              >
                <Text style={visibility === v ? styles.visibilityTextActive : styles.visibilityText}>{v}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={styles.submitButton}
            onPress={submit}
            disabled={createPrayer.isPending}
            accessibilityRole="button"
            accessibilityLabel="Post prayer request"
          >
            {createPrayer.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Post Request</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { Keyboard.dismiss(); onClose(); }} accessibilityRole="button" accessibilityLabel="Cancel">
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: space.lg, paddingTop: 56,
  },
  headerTitle: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo },
  newButton: { backgroundColor: colors.flame, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill },
  newButtonText: { color: '#fff', fontWeight: '700', fontSize: type.size.sm },
  loadingState: { alignItems: 'center', marginTop: 60 },
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: space.xl },
  emptyText: { textAlign: 'center', color: colors.mutedText, marginTop: space.md, fontSize: type.size.base },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(31,30,51,0.45)', justifyContent: 'center', alignItems: 'center', padding: space.lg },
  modalCard: { backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl, width: '100%', maxWidth: 420 },
  modalTitle: { fontFamily: type.fontFamily.display, fontSize: type.size.lg, marginBottom: space.md, color: colors.indigo },
  input: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, padding: space.md, marginBottom: space.sm },
  textArea: { height: 90, textAlignVertical: 'top' },
  visibilityRow: { flexDirection: 'row', gap: space.sm, marginBottom: space.lg },
  visibilityChip: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
  visibilityChipActive: { backgroundColor: colors.indigo, borderColor: colors.indigo },
  visibilityText: { color: colors.text },
  visibilityTextActive: { color: '#fff' },
  submitButton: { backgroundColor: colors.indigo, borderRadius: radius.md, padding: space.md, alignItems: 'center', marginBottom: space.sm },
  submitButtonText: { color: '#fff', fontWeight: '700' },
  cancelText: { textAlign: 'center', color: colors.mutedText },
});
