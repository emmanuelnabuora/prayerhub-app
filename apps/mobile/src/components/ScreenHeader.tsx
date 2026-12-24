import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, type, space } from '../theme';

export default function ScreenHeader({ title }: { title: string }) {
  const navigation = useNavigation();
  return (
    <View style={styles.row}>
      <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back">
        <Ionicons name="arrow-back" size={24} color={colors.indigo} />
      </TouchableOpacity>
      <Text style={styles.title} maxFontSizeMultiplier={1.3} accessibilityRole="header">{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: 56, paddingHorizontal: space.lg, paddingBottom: space.md },
  title: { flex: 1, fontFamily: type.fontFamily.display, fontSize: type.size.xl, color: colors.indigo },
});
