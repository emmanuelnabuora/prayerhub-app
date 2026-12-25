import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useStartChallenge } from '../api/challenges';
import { errorText } from '../api/errors';
import { useMyGroups } from '../api/groups';
import { longDate, toDateText } from '../challenges/dates';
import FastingNote from '../components/FastingNote';
import ScreenHeader from '../components/ScreenHeader';
import { CHALLENGE_PLANS } from '../config/challenges';
import { colors, type, space, radius } from '../theme';

const PLAN = 'fast21';
const CHIP = 76;
const DAYS_BACK = 7; // for a church that has already begun

export default function StartChallengeScreen({ route, navigation }: any) {
  const plan = CHALLENGE_PLANS[PLAN];
  const { data: groups } = useMyGroups();
  const start = useStartChallenge();
  const [groupId, setGroupId] = useState<string | undefined>(route.params?.groupId);
  const [startDate, setStartDate] = useState(toDateText(new Date()));

  const led = groups?.filter((g: any) => g.viewerRole === 'leader' || g.viewerRole === 'moderator') ?? [];
  const today = new Date();
  const dates = Array.from({ length: DAYS_BACK + 46 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - DAYS_BACK + i));

  const begin = () => start.mutate({ plan: PLAN, startDate, groupId }, {
    onSuccess: ({ id }) => navigation.replace('Challenge', { challengeId: id }),
  });

  return (
    <View style={styles.container}>
      <ScreenHeader title="Start a Challenge" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.name} maxFontSizeMultiplier={1.3}>{plan.name}</Text>
        <Text style={styles.summary}>{plan.summary}</Text>

        <Text style={styles.label}>Who is it for?</Text>
        <View accessibilityRole="radiogroup">
          <Choice label="Just me" on={!groupId} onPress={() => setGroupId(undefined)} />
          {led.map((g: any) => <Choice key={g.id} label={g.name} help="Everyone in the group takes part" on={groupId === g.id} onPress={() => setGroupId(g.id)} />)}
        </View>
        {groups && !led.length && <Text style={styles.help}>To do this with your church, create a group for it first, or ask your group's leader to start it.</Text>}

        <Text style={styles.label}>First day: {longDate(startDate)}</Text>
        <ScrollView
          horizontal showsHorizontalScrollIndicator={false} style={styles.dates} contentContainerStyle={styles.datesContent}
          contentOffset={{ x: DAYS_BACK * (CHIP + space.sm), y: 0 }}
        >
          {dates.map((date) => {
            const value = toDateText(date);
            const on = value === startDate;
            return (
              <TouchableOpacity
                key={value} style={[styles.date, on && styles.dateOn]} onPress={() => setStartDate(value)}
                accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={longDate(value)}
              >
                <Text style={[styles.dateSmall, on && styles.dateTextOn]} maxFontSizeMultiplier={1.2}>{date.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
                <Text style={[styles.dateBig, on && styles.dateTextOn]} maxFontSizeMultiplier={1.2}>{date.getDate()}</Text>
                <Text style={[styles.dateSmall, on && styles.dateTextOn]} maxFontSizeMultiplier={1.2}>{date.toLocaleDateString(undefined, { month: 'short' })}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <FastingNote />
        {start.isError && <Text style={styles.error}>{errorText(start.error)}</Text>}
        <TouchableOpacity style={[styles.primary, start.isPending && { opacity: 0.6 }]} onPress={begin} disabled={start.isPending} accessibilityRole="button" accessibilityLabel="Start this challenge">
          {start.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Start Challenge</Text>}
        </TouchableOpacity>
        {!!groupId && <Text style={styles.help}>Everyone in the group will see it in their PrayerHub notifications.</Text>}
      </ScrollView>
    </View>
  );
}

function Choice({ label, help, on, onPress }: { label: string; help?: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[styles.choice, on && styles.choiceOn]} onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={label}>
      <View style={[styles.dot, on && styles.dotOn]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.choiceText}>{label}</Text>
        {!!help && <Text style={styles.choiceHelp}>{help}</Text>}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl },
  name: { fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo },
  summary: { color: colors.text, fontSize: type.size.base, lineHeight: 22, marginTop: space.sm },
  label: { color: colors.text, fontWeight: '700', fontSize: type.size.base, marginTop: space.xl, marginBottom: space.sm },
  help: { color: colors.mutedText, fontSize: type.size.sm, lineHeight: 19, marginTop: space.sm },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radius.md, padding: space.md, minHeight: 52, marginBottom: space.sm },
  choiceOn: { borderColor: colors.flame },
  choiceText: { color: colors.text, fontWeight: '600', fontSize: type.size.base },
  choiceHelp: { color: colors.mutedText, fontSize: type.size.sm, marginTop: 1 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.mutedText },
  dotOn: { borderWidth: 6, borderColor: colors.flame },
  dates: { marginHorizontal: -space.lg, marginBottom: space.xl },
  datesContent: { paddingHorizontal: space.lg, gap: space.sm },
  date: { width: CHIP, alignItems: 'center', paddingVertical: space.sm, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.md },
  dateOn: { backgroundColor: colors.indigo, borderColor: colors.indigo },
  dateSmall: { color: colors.mutedText, fontSize: type.size.sm },
  dateBig: { color: colors.text, fontWeight: '700', fontSize: type.size.lg },
  dateTextOn: { color: '#fff' },
  error: { color: colors.danger, fontSize: type.size.sm, marginBottom: space.md },
  primary: { backgroundColor: colors.indigo, borderRadius: radius.md, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
});
