import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Share, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useChallenges, useEndChallenge, useMarkChallengeDay } from '../api/challenges';
import { errorText } from '../api/errors';
import { dayNumber, longDate } from '../challenges/dates';
import FastingNote from '../components/FastingNote';
import FlameMark from '../components/FlameMark';
import ScreenHeader from '../components/ScreenHeader';
import { CHALLENGE_PLANS } from '../config/challenges';
import { explainReminderProblem } from '../verse/askForReminder';
import { DEFAULT_HOUR, hourLabel, useReminder, useSetReminder } from '../verse/reminder';
import { colors, type, space, radius, shadow } from '../theme';

export default function ChallengeScreen({ route, navigation }: any) {
  const { data: challenges, isLoading, error } = useChallenges();
  const challenge = challenges?.find((c) => c.id === route.params.challengeId);
  const plan = challenge && CHALLENGE_PLANS[challenge.plan];
  const mark = useMarkChallengeDay();
  const end = useEndChallenge();
  const { data: reminder } = useReminder();
  const setReminder = useSetReminder();
  const [chosen, setChosen] = useState<number | null>(null);

  if (!challenge || !plan) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Challenge" />
        {isLoading ? <View style={styles.loading}><FlameMark /></View>
          : <Text style={styles.empty}>{error ? errorText(error) : 'This challenge has ended.'}</Text>}
      </View>
    );
  }

  const today = dayNumber(challenge.startDate);
  const finished = today > challenge.days;
  const day = chosen ?? Math.min(Math.max(today, 1), challenge.days);
  const { title, label, text, focus, prayer, ...verse } = plan.days[day - 1];
  const done = challenge.doneDays.includes(day);
  const others = challenge.othersByDay[day] ?? 0;

  const share = () => {
    Share.share({ message: `Day ${day} of ${plan.name}: ${title}\n\n"${text}"\n${label} (KJV)\n\n${focus}\n\nPray with me on PrayerHub: https://prayerhub.io` }).catch(() => undefined);
  };
  const confirmEnd = () =>
    Alert.alert('End this challenge?', challenge.groupName ? `It will be removed for everyone in ${challenge.groupName}, along with their progress.` : 'Your progress will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'End Challenge', style: 'destructive',
        onPress: () => end.mutate(challenge.id, {
          onSuccess: () => navigation.goBack(),
          onError: (failure) => Alert.alert("Couldn't end the challenge", errorText(failure)),
        }),
      },
    ]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Challenge" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.name} maxFontSizeMultiplier={1.3}>{plan.name}</Text>
        <Text style={styles.meta}>
          {challenge.groupName ? `With ${challenge.groupName}. ` : ''}
          {today < 1 ? `Starts ${longDate(challenge.startDate)}.` : finished ? `Finished. You prayed on ${challenge.doneDays.length} of ${challenge.days} days.` : `Today is day ${today} of ${challenge.days}.`}
        </Text>

        <View style={styles.grid}>
          {plan.days.map((_, i) => {
            const n = i + 1;
            const prayed = challenge.doneDays.includes(n);
            return (
              <TouchableOpacity
                key={n} onPress={() => setChosen(n)} accessibilityRole="button"
                style={[styles.day, prayed && styles.dayDone, n === day && styles.dayOn]}
                accessibilityLabel={`Day ${n}${n === today ? ', today' : ''}${prayed ? ', prayed' : ''}`} accessibilityState={{ selected: n === day }}
              >
                <Text style={[styles.dayText, n === today && styles.dayToday, prayed && styles.dayTextDone]} maxFontSizeMultiplier={1.2}>{n}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.small}>Day {day}{day === today ? ', today' : ''}</Text>
          <Text style={styles.title} maxFontSizeMultiplier={1.4}>{title}</Text>
          <Text style={styles.verse} maxFontSizeMultiplier={1.6}>{text}</Text>
          <TouchableOpacity onPress={() => navigation.navigate('BibleReader', verse)} style={styles.readRow} accessibilityRole="button" accessibilityLabel={`Read ${label} in the Bible`}>
            <Text style={styles.link}>{label} KJV</Text>
            <Ionicons name="book-outline" size={16} color={colors.flameDeep} />
          </TouchableOpacity>
          <Text style={styles.heading}>Pray about</Text>
          <Text style={styles.body}>{focus}</Text>
          <Text style={styles.heading}>A prayer to begin with</Text>
          <Text style={styles.body}>{prayer}</Text>

          {day <= today && (
            <TouchableOpacity
              style={[styles.primary, done && styles.primaryDone]} disabled={mark.isPending}
              onPress={() => mark.mutate({ id: challenge.id, day, done: !done }, { onError: (failure) => Alert.alert("Couldn't save that", errorText(failure)) })}
              accessibilityRole="button" accessibilityLabel={done ? `Day ${day} prayed. Tap to undo` : `Mark day ${day} as prayed`}
            >
              {done && <Ionicons name="checkmark-circle" size={20} color={colors.success} />}
              <Text style={[styles.primaryText, done && styles.primaryTextDone]}>{done ? 'Prayed' : 'I Prayed'}</Text>
            </TouchableOpacity>
          )}
          {others > 0 && <Text style={styles.others}>{others} {others === 1 ? 'other person has' : 'other people have'} prayed this day with you.</Text>}

          <View style={styles.row}>
            <Secondary icon="share-social-outline" label="Share" onPress={share} />
            {!!challenge.groupId && !finished && today >= 1 && (
              <Secondary icon="radio-outline" label="Pray Live" onPress={() => navigation.getParent()?.navigate('Live', { screen: 'StartRoom', params: { groupId: challenge.groupId }, initial: false })} />
            )}
          </View>
        </View>

        {!finished && reminder !== undefined && !reminder?.enabled && (
          <TouchableOpacity
            style={styles.remind} disabled={setReminder.isPending} accessibilityRole="button"
            onPress={() => setReminder.mutate({ enabled: true, hour: reminder?.hour ?? DEFAULT_HOUR }, { onError: explainReminderProblem })}
          >
            <Ionicons name="notifications-outline" size={20} color={colors.flameDeep} />
            <Text style={styles.remindText}>Remind me each day at {hourLabel(reminder?.hour ?? DEFAULT_HOUR)}</Text>
          </TouchableOpacity>
        )}
        {finished && (
          <TouchableOpacity style={styles.remind} onPress={() => navigation.getParent()?.navigate('Home', { screen: 'Testimonies', initial: false })} accessibilityRole="button">
            <Ionicons name="sparkles-outline" size={20} color={colors.flameDeep} />
            <Text style={styles.remindText}>Share what God has done</Text>
          </TouchableOpacity>
        )}
        <FastingNote />
        {challenge.canManage && (
          <TouchableOpacity onPress={confirmEnd} disabled={end.isPending} style={styles.end} accessibilityRole="button"><Text style={styles.endText}>End this challenge</Text></TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

function Secondary({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.secondary} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={18} color={colors.indigo} />
      <Text style={styles.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  loading: { alignItems: 'center', marginTop: 60 },
  empty: { color: colors.mutedText, fontSize: type.size.base, textAlign: 'center', padding: space.xl },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  name: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo },
  meta: { color: colors.mutedText, fontSize: type.size.base, lineHeight: 21, marginTop: 4, marginBottom: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg },
  day: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.parchmentDeep, alignItems: 'center', justifyContent: 'center' },
  dayDone: { backgroundColor: colors.flame },
  dayOn: { borderColor: colors.indigo },
  dayText: { color: colors.text, fontSize: type.size.sm },
  dayToday: { fontWeight: '800', textDecorationLine: 'underline' },
  dayTextDone: { color: colors.indigo, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.lg, borderWidth: 1, borderColor: colors.cardBorder, ...shadow.card },
  small: { color: colors.mutedText, fontSize: type.size.sm, fontWeight: '600' },
  title: { fontFamily: type.fontFamily.display, fontSize: type.size.lg, color: colors.indigo, marginTop: 2, marginBottom: space.md },
  verse: { fontFamily: type.fontFamily.displayItalic, fontSize: type.size.md, lineHeight: 27, color: colors.text },
  readRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, alignSelf: 'flex-start' },
  link: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.base },
  heading: { color: colors.text, fontWeight: '700', fontSize: type.size.base, marginTop: space.md },
  body: { color: colors.text, fontSize: type.size.base, lineHeight: 23, marginTop: 2 },
  primary: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.indigo, borderRadius: radius.md, minHeight: 50, alignItems: 'center', justifyContent: 'center', marginTop: space.lg },
  primaryDone: { backgroundColor: colors.parchmentDeep },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
  primaryTextDone: { color: colors.text },
  others: { color: colors.mutedText, fontSize: type.size.sm, textAlign: 'center', marginTop: space.sm },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  secondary: { flex: 1, flexDirection: 'row', gap: space.sm, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md },
  secondaryText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.sm },
  remind: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 50, borderWidth: 1, borderColor: colors.flame, borderRadius: radius.md, marginBottom: space.lg },
  remindText: { color: colors.indigo, fontWeight: '700', fontSize: type.size.base },
  end: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  endText: { color: colors.danger, fontWeight: '600', fontSize: type.size.sm },
});
