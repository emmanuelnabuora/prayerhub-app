import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { GroupVisibility, VISIBILITY_OPTIONS } from '../config/groups';
import { colors, type, space, radius } from '../theme';

export default function VisibilityPicker({ value, onChange }: { value: GroupVisibility; onChange: (v: GroupVisibility) => void }) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      <View style={styles.row}>
        {VISIBILITY_OPTIONS.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[styles.chip, value === option.value && styles.chipActive]}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: value === option.value }}
            accessibilityLabel={`${option.label}. ${option.help}`}
          >
            <Text style={value === option.value ? styles.textActive : styles.text}>{option.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.help}>{VISIBILITY_OPTIONS.find((o) => o.value === value)?.help}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: space.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.indigo, borderColor: colors.indigo },
  text: { color: colors.text, fontSize: type.size.sm },
  textActive: { color: '#fff', fontSize: type.size.sm, fontWeight: '600' },
  help: { color: colors.mutedText, fontSize: type.size.sm, lineHeight: 18, marginTop: space.sm },
});
