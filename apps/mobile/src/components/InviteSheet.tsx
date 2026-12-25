import React from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, Alert, Linking, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { closeInviteSheet, useInviteSheet } from '../invites/inviteSheet';
import { colors, type, space, radius } from '../theme';

// Lets someone pick people from their contacts without PrayerHub ever seeing the
// contact list: the phone's own messages app, or WhatsApp, opens with the invitation
// written and asks who to send it to. That needs no contacts permission, which Google
// Play does not allow for inviting friends.
export default function InviteSheet() {
  const invite = useInviteSheet();
  const insets = useSafeAreaInsets();
  const message = invite?.message ?? '';

  const send = async (open: () => Promise<unknown>, app: string) => {
    closeInviteSheet();
    try {
      await open();
    } catch {
      Alert.alert(`Couldn't open ${app}`, 'Please choose another way to send your invitation.');
    }
  };

  return (
    <Modal visible={!!invite} transparent animationType="slide" onRequestClose={closeInviteSheet}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={closeInviteSheet} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: space.lg + insets.bottom }]}>
          <Text style={styles.title} numberOfLines={2}>{invite?.title}</Text>
          <Text style={styles.help}>Choose people from your contacts. PrayerHub never sees your contact list.</Text>
          <Option
            icon="chatbox-outline" label="Text message"
            onPress={() => send(() => Linking.openURL(`sms:?body=${encodeURIComponent(message)}`), 'your messages')}
          />
          <Option
            icon="logo-whatsapp" label="WhatsApp"
            onPress={() => send(() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`), 'WhatsApp')}
          />
          <Option icon="share-social-outline" label="Email and other apps" onPress={() => send(() => Share.share({ message }), 'the share menu')} />
          <TouchableOpacity style={styles.cancel} onPress={closeInviteSheet} accessibilityRole="button">
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function Option({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.option} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={22} color={colors.indigo} />
      <Text style={styles.optionText}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.mutedText} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(31,30,51,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl },
  title: { fontFamily: type.fontFamily.display, fontSize: type.size.lg, color: colors.indigo },
  help: { color: colors.mutedText, fontSize: type.size.sm, lineHeight: 19, marginTop: 4, marginBottom: space.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 54, borderBottomWidth: 1, borderBottomColor: colors.divider },
  optionText: { flex: 1, color: colors.text, fontSize: type.size.base, fontWeight: '600' },
  cancel: { alignItems: 'center', paddingTop: space.lg },
  cancelText: { color: colors.mutedText, fontSize: type.size.base, fontWeight: '600' },
});
