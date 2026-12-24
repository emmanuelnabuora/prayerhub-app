import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { findAvatar } from '../config/avatars';
import { colors, type } from '../theme';

// Someone's profile picture: the one they chose, or the first letter of their name.
export default function Avatar({ value, name, size = 40 }: { value?: string | null; name?: string; size?: number }) {
  const preset = findAvatar(value);
  return (
    <View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: preset?.color ?? colors.flame }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {preset ? (
        <MaterialCommunityIcons name={preset.icon as any} size={size * 0.6} color="#FFFFFF" />
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.42 }]} allowFontScaling={false}>
          {name?.trim()?.[0]?.toUpperCase() ?? '?'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: type.fontFamily.display, color: colors.indigoDeep },
});
