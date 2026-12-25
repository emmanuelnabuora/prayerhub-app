import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Share } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { dailyVerse } from '../config/dailyVerses';
import { DEFAULT_HOUR, hourLabel, useReminder, useSetReminder } from '../verse/reminder';
import { explainReminderProblem } from '../verse/askForReminder';
import { colors, type, space, radius, shadow } from '../theme';

export default function DailyVerseCard() {
  const navigation = useNavigation<any>();
  const { label, text, ...target } = dailyVerse(new Date());
  const { data: reminder } = useReminder();
  const setReminder = useSetReminder();

  const share = () => {
    Share.share({ message: `"${text}"\n${label} (KJV)\n\nShared from PrayerHub: https://prayerhub.io` }).catch(() => undefined);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.label}>Today's verse</Text>
      <Text style={styles.text} maxFontSizeMultiplier={1.6}>{text}</Text>
      <Text style={styles.reference}>{label} KJV</Text>
      <View style={styles.actions}>
        <Action icon="book-outline" label="Read the chapter" onPress={() => navigation.navigate('BibleReader', target)} />
        <Action icon="share-social-outline" label="Share" onPress={share} />
      </View>

      {/* Asked once. Either answer can be changed in Settings. */}
      {reminder === null && (
        <View style={styles.ask}>
          <Text style={styles.askText}>Would you like a verse each morning?</Text>
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.yes} disabled={setReminder.isPending} accessibilityRole="button"
              onPress={() => setReminder.mutate({ enabled: true, hour: DEFAULT_HOUR }, { onError: explainReminderProblem })}
            >
              <Text style={styles.yesText}>Yes, at {hourLabel(DEFAULT_HOUR)}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.no} disabled={setReminder.isPending} accessibilityRole="button"
              onPress={() => setReminder.mutate({ enabled: false, hour: DEFAULT_HOUR })}
            >
              <Text style={styles.noText}>Not now</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.askHelp}>You can change the time in Profile, under Settings.</Text>
        </View>
      )}
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.action} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={18} color={colors.flameDeep} />
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.xl, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  label: { color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600', marginBottom: space.sm },
  text: { fontFamily: type.fontFamily.displayItalic, fontSize: type.size.md, lineHeight: type.size.md * type.lineHeight.relaxed, color: colors.text },
  reference: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.base, marginTop: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, marginRight: space.md },
  actionText: { color: colors.flameDeep, fontWeight: '600', fontSize: type.size.sm },
  ask: { backgroundColor: colors.parchmentDeep, borderRadius: radius.md, padding: space.md, marginTop: space.md },
  askText: { color: colors.text, fontWeight: '700', fontSize: type.size.base },
  askHelp: { color: colors.mutedText, fontSize: type.size.xs, marginTop: space.sm },
  yes: { backgroundColor: colors.indigo, borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 40, justifyContent: 'center' },
  yesText: { color: '#fff', fontWeight: '700', fontSize: type.size.sm },
  no: { paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center' },
  noText: { color: colors.mutedText, fontWeight: '600', fontSize: type.size.sm },
});
