import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, type, space, radius } from '../theme';

// Shown wherever fasting comes up. PrayerHub never tells anyone what or how long to fast.
export default function FastingNote() {
  return (
    <View style={styles.note}>
      <Text style={styles.title}>About fasting</Text>
      <Text style={styles.text}>
        Follow what your church has asked, or choose something to set aside, such as social media, television or a favorite treat. You can also pray through these days without fasting.
      </Text>
      <Text style={styles.text}>
        Going without food isn't safe for everyone. Talk to a doctor first if you are pregnant or breastfeeding, take medicine, have diabetes or another health condition, or find food a struggle. Children and teenagers should choose something other than food. If you feel unwell, stop and get help.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { backgroundColor: colors.parchmentDeep, borderRadius: radius.lg, padding: space.lg, marginBottom: space.lg },
  title: { color: colors.text, fontWeight: '700', fontSize: type.size.base },
  text: { color: colors.text, fontSize: type.size.sm, lineHeight: 20, marginTop: space.sm },
});
