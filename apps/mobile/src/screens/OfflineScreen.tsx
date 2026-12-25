import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { dailyVerse } from '../config/dailyVerses';
import { colors, type, space, radius } from '../theme';

// Shown when PrayerHub can't be reached. Today's verse is on the phone, so there is
// still something here.
export default function OfflineScreen({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const { label, text } = dailyVerse(new Date());
  return (
    <View style={styles.container}>
      <Text style={styles.text} maxFontSizeMultiplier={1.4}>{text}</Text>
      <Text style={styles.reference}>{label} KJV</Text>
      <Text style={styles.help}>We can't reach PrayerHub right now. Please check your internet connection.</Text>
      <TouchableOpacity style={styles.button} onPress={onRetry} disabled={retrying} accessibilityRole="button" accessibilityLabel="Try again">
        {retrying ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Try Again</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.parchment, justifyContent: 'center', padding: space.xl },
  text: { fontFamily: type.fontFamily.displayItalic, fontSize: type.size.lg, lineHeight: type.size.lg * 1.5, color: colors.text },
  reference: { color: colors.flameDeep, fontWeight: '700', fontSize: type.size.base, marginTop: space.md },
  help: { color: colors.mutedText, fontSize: type.size.base, lineHeight: 22, marginTop: space.xxl },
  button: { backgroundColor: colors.indigo, borderRadius: radius.md, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: space.lg },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: type.size.base },
});
