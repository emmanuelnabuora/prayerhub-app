import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBlockUser, useCurrentUser } from '../api/users';
import ReportModal, { ReportTarget } from './ReportModal';
import { colors, type, space, radius } from '../theme';

// The "..." button on anything another person wrote: report it, or block them.
// Renders nothing on your own content. Anonymous authors have no id on the
// client, so those only offer Report.
export default function ContentMenu({
  targetType, targetId, author, label, tint = colors.mutedText,
}: {
  targetType: ReportTarget;
  targetId: string;
  author?: { id?: string; displayName?: string };
  label: string;
  tint?: string;
}) {
  const insets = useSafeAreaInsets();
  const { data: me } = useCurrentUser();
  const blockUser = useBlockUser();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);

  if (author?.id && me?.id === author.id) return null;

  const confirmBlock = () => {
    setOpen(false);
    Alert.alert(
      `Block ${author?.displayName}?`,
      "You won't see each other's posts, and they can't follow or message you. You can undo this in Settings & Privacy.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => blockUser.mutate(author!.id!, {
            onError: () => Alert.alert("Couldn't block", 'Please check your connection and try again.'),
          }),
        },
      ],
    );
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        style={styles.trigger}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`More options for this ${label}`}
      >
        <Text style={[styles.dots, { color: tint }]}>⋯</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={[styles.overlay, { paddingBottom: space.lg + insets.bottom }]}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          />
          <View style={styles.sheet}>
            <TouchableOpacity
              style={styles.item}
              onPress={() => { setOpen(false); setReporting(true); }}
              accessibilityRole="button"
            >
              <Text style={styles.itemText}>Report this {label}</Text>
            </TouchableOpacity>
            {!!author?.id && (
              <TouchableOpacity style={styles.item} onPress={confirmBlock} accessibilityRole="button">
                <Text style={[styles.itemText, styles.danger]}>Block {author.displayName}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.item, styles.last]} onPress={() => setOpen(false)} accessibilityRole="button">
              <Text style={[styles.itemText, styles.cancel]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ReportModal visible={reporting} onClose={() => setReporting(false)} targetType={targetType} targetId={targetId} />
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { paddingHorizontal: space.sm, minHeight: 28, justifyContent: 'center' },
  dots: { fontSize: 20, lineHeight: 22, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(31,30,51,0.45)', justifyContent: 'center', alignItems: 'center', padding: space.lg },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, width: '100%', maxWidth: 420, overflow: 'hidden' },
  item: { paddingVertical: space.lg, paddingHorizontal: space.lg, borderBottomWidth: 1, borderBottomColor: colors.divider },
  last: { borderBottomWidth: 0 },
  itemText: { fontSize: type.size.base, color: colors.text, fontWeight: '600', textAlign: 'center' },
  danger: { color: colors.danger },
  cancel: { color: colors.mutedText },
});
