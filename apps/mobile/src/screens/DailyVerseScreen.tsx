import React from 'react';
import { View, Text, ScrollView, Switch, TouchableOpacity, StyleSheet } from 'react-native';
import ScreenHeader from '../components/ScreenHeader';
import { DEFAULT_HOUR, hourLabel, useReminder, useSetReminder } from '../verse/reminder';
import { explainReminderProblem } from '../verse/askForReminder';
import { colors, type, space, radius, shadow } from '../theme';

const HOURS = [5, 6, 7, 8, 9, 12, 18, 21];

export default function DailyVerseScreen() {
  const { data: saved } = useReminder();
  const setReminder = useSetReminder();
  // Shows the choice while it is being saved.
  const reminder = (setReminder.isPending ? setReminder.variables : saved) ?? { enabled: false, hour: DEFAULT_HOUR };
  const change = (next: Partial<typeof reminder>) => setReminder.mutate({ ...reminder, ...next }, { onError: explainReminderProblem });

  return (
    <View style={styles.container}>
      <ScreenHeader title="Daily Bible Verse" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, styles.row]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Send me a verse each day</Text>
            <Text style={styles.help}>It arrives as a notification, even when PrayerHub is closed or you're offline. During a prayer challenge, you'll get that day's prayer instead.</Text>
          </View>
          <Switch
            value={reminder.enabled} onValueChange={(enabled) => change({ enabled })} disabled={setReminder.isPending}
            trackColor={{ true: colors.flame, false: colors.divider }} thumbColor="#fff" accessibilityLabel="Send me a verse each day"
          />
        </View>
        {reminder.enabled && (
          <View style={styles.card}>
            <Text style={styles.title}>What time?</Text>
            <View style={styles.hours} accessibilityRole="radiogroup">
              {HOURS.map((hour) => {
                const on = reminder.hour === hour;
                return (
                  <TouchableOpacity
                    key={hour} style={[styles.hour, on && styles.hourOn]} onPress={() => change({ hour })} disabled={setReminder.isPending}
                    accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={hourLabel(hour)}
                  >
                    <Text style={[styles.hourText, on && styles.hourTextOn]}>{hourLabel(hour)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.help}>Some phones show it a few minutes late to save battery.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { color: colors.text, fontWeight: '700', fontSize: type.size.base },
  help: { color: colors.mutedText, fontSize: type.size.sm, lineHeight: 19, marginTop: 4 },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: space.md },
  hour: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center' },
  hourOn: { backgroundColor: colors.indigo, borderColor: colors.indigo },
  hourText: { color: colors.text, fontSize: type.size.sm },
  hourTextOn: { color: '#fff', fontWeight: '700' },
});
