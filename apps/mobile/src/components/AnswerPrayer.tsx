import React, { useState } from 'react';
import { View, Text, TextInput, Switch, TouchableOpacity, Modal, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, Keyboard, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMarkAnsweredPrayer, useUnmarkAnsweredPrayer } from '../api/prayers';
import { errorText } from '../api/errors';
import { colors, type, space, radius } from '../theme';

// On your own prayer request: say that God has answered it, and tell those who prayed.
export default function AnswerPrayer({ prayer }: { prayer: any }) {
  const insets = useSafeAreaInsets();
  const answer = useMarkAnsweredPrayer();
  const undo = useUnmarkAnsweredPrayer();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [shareTestimony, setShareTestimony] = useState(false);

  if (prayer.answeredAt) {
    return (
      <TouchableOpacity
        onPress={() => undo.mutate(prayer.id, { onError: (error) => Alert.alert("Couldn't change that", errorText(error)) })}
        disabled={undo.isPending} style={styles.link} accessibilityRole="button" accessibilityLabel="Undo answered"
      >
        <Text style={styles.undo}>Not answered yet? Undo</Text>
      </TouchableOpacity>
    );
  }

  const close = () => { Keyboard.dismiss(); setOpen(false); };
  const save = () => {
    Keyboard.dismiss();
    answer.mutate({ id: prayer.id, note: note.trim(), shareTestimony }, { onSuccess: () => { setOpen(false); setNote(''); setShareTestimony(false); } });
  };

  return (
    <>
      <TouchableOpacity onPress={() => { answer.reset(); setOpen(true); }} style={styles.link} accessibilityRole="button">
        <Text style={styles.linkText}>Mark as answered</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
          <View style={[styles.modal, { paddingBottom: space.lg + insets.bottom }]}>
            <Text style={styles.title}>Answered prayer</Text>
            <Text style={styles.help}>Everyone who prayed for this will get a notification.</Text>
            <TextInput
              style={styles.input} value={note} onChangeText={setNote} multiline maxLength={1000}
              placeholder="What happened? (optional)" placeholderTextColor={colors.mutedText} accessibilityLabel="What happened"
            />
            {!prayer.isAnonymous && (
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Also share it as a testimony</Text>
                  <Text style={styles.help}>Everyone on PrayerHub will see it, with your name and the title of your request.</Text>
                </View>
                <Switch value={shareTestimony} onValueChange={setShareTestimony} trackColor={{ true: colors.flame, false: colors.divider }} thumbColor="#fff" accessibilityLabel="Also share it as a testimony" />
              </View>
            )}
            {answer.isError && <Text style={styles.error}>{errorText(answer.error)}</Text>}
            <TouchableOpacity style={styles.save} onPress={save} disabled={answer.isPending} accessibilityRole="button" accessibilityLabel="Save answered prayer">
              {answer.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Thank God</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancel} onPress={close} accessibilityRole="button"><Text style={styles.undo}>Cancel</Text></TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.sm },
  undo: { color: colors.mutedText, fontSize: type.size.sm },
  overlay: { flex: 1, backgroundColor: 'rgba(31,30,51,0.45)', justifyContent: 'center', padding: space.lg },
  modal: { backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl },
  title: { fontFamily: type.fontFamily.display, fontSize: type.size.lg, color: colors.indigo },
  help: { color: colors.mutedText, fontSize: type.size.sm, lineHeight: 19, marginTop: 2 },
  input: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.sm, padding: space.md, marginVertical: space.md, minHeight: 90, textAlignVertical: 'top', fontSize: type.size.base, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg },
  rowTitle: { color: colors.text, fontWeight: '600', fontSize: type.size.base },
  error: { color: colors.danger, fontSize: type.size.sm, marginBottom: space.md },
  save: { backgroundColor: colors.indigo, borderRadius: radius.md, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  cancel: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: space.xs },
});
