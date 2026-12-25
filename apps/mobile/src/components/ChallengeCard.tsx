import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Challenge, useChallenges } from '../api/challenges';
import { dayNumber, longDate } from '../challenges/dates';
import { CHALLENGE_PLANS } from '../config/challenges';
import { colors, type, space, radius } from '../theme';

const JANUARY_PLAN = 'fast21';

// On Home: your challenges, or an invitation to begin one around the new year.
export function HomeChallenges() {
  const navigation = useNavigation<any>();
  const { data: challenges } = useChallenges();
  if (!challenges) return null;
  const known = challenges.filter((c) => CHALLENGE_PLANS[c.plan]);
  if (known.length) return <>{known.map((c) => <ChallengeCard key={c.id} challenge={c} />)}</>;

  const today = new Date();
  const newYear = today.getMonth() === 0 || (today.getMonth() === 11 && today.getDate() >= 20);
  if (!newYear) return null;
  return (
    <Card
      title={CHALLENGE_PLANS[JANUARY_PLAN].name}
      text="Begin the year with God, on your own or together with your church."
      action="See the challenge"
      onPress={() => navigation.navigate('StartChallenge')}
    />
  );
}

// On a group's page: its challenge, or a way for its leaders to start one.
export function GroupChallenge({ group }: { group: any }) {
  const navigation = useNavigation<any>();
  const { data: challenges } = useChallenges();
  if (!challenges) return null;
  const mine = challenges.filter((c) => c.groupId === group.id && CHALLENGE_PLANS[c.plan]);
  const running = mine.find((c) => dayNumber(c.startDate) <= c.days) ?? mine[mine.length - 1];
  if (running) return <ChallengeCard challenge={running} />;
  if (group.viewerRole !== 'leader' && group.viewerRole !== 'moderator') return null;
  return (
    <Card
      title="Pray through 21 days together"
      text="A verse, something to pray about and a short prayer each day, for your whole group."
      action="Start a challenge"
      onPress={() => navigation.navigate('StartChallenge', { groupId: group.id })}
    />
  );
}

function ChallengeCard({ challenge }: { challenge: Challenge }) {
  const navigation = useNavigation<any>();
  const plan = CHALLENGE_PLANS[challenge.plan];
  const today = dayNumber(challenge.startDate);
  const done = challenge.doneDays.includes(today);
  const open = () => navigation.navigate('Challenge', { challengeId: challenge.id });
  const who = challenge.groupName ? `With ${challenge.groupName}` : undefined;

  if (today < 1) return <Card title={plan.name} who={who} text={`Starts ${longDate(challenge.startDate)}`} action="Get ready" onPress={open} />;
  if (today > challenge.days) {
    return <Card title={plan.name} who={who} text={`Finished. You prayed on ${challenge.doneDays.length} of ${challenge.days} days.`} action="Look back" onPress={open} />;
  }
  return (
    <Card
      title={`Day ${today}: ${plan.days[today - 1].title}`} who={who ? `${plan.name}\n${who}` : plan.name}
      text={plan.days[today - 1].focus} action={done ? 'Prayed today' : "Open today's prayer"} done={done} onPress={open}
    />
  );
}

function Card({ title, who, text, action, done, onPress }: { title: string; who?: string; text: string; action: string; done?: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`${title}. ${text} ${action}`}>
      {!!who && <Text style={styles.who}>{who}</Text>}
      <Text style={styles.title} maxFontSizeMultiplier={1.4}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
      <View style={styles.action}>
        {done && <Ionicons name="checkmark-circle" size={18} color={colors.flame} />}
        <Text style={styles.actionText}>{action}</Text>
        {!done && <Ionicons name="chevron-forward" size={16} color={colors.flame} />}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.indigo, borderRadius: radius.lg, padding: space.lg, marginBottom: space.xl },
  who: { color: colors.mutedTextOnDark, fontSize: type.size.sm, lineHeight: 19, marginBottom: 4 },
  title: { color: colors.textOnDark, fontFamily: type.fontFamily.display, fontSize: type.size.lg },
  text: { color: colors.textOnDark, fontSize: type.size.base, lineHeight: 22, marginTop: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.md },
  actionText: { color: colors.flame, fontWeight: '700', fontSize: type.size.base },
});
