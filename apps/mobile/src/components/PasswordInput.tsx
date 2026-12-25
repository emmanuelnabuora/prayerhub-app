import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, type, space, radius } from '../theme';

export default function PasswordInput({ value, onChange, label, isNew }: { value: string; onChange: (text: string) => void; label: string; isNew?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.box}>
      <TextInput
        style={styles.input} value={value} onChangeText={onChange} secureTextEntry={!shown} maxLength={200}
        autoCapitalize="none" autoCorrect={false} autoComplete={isNew ? 'new-password' : 'current-password'}
        placeholder={isNew ? `${label} (8 or more characters)` : label} placeholderTextColor={colors.mutedText} accessibilityLabel={label}
      />
      <TouchableOpacity onPress={() => setShown(!shown)} style={styles.eye} accessibilityRole="button" accessibilityLabel={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
        <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.mutedText} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: space.md },
  input: { flex: 1, padding: space.md, fontSize: type.size.base, color: colors.text },
  eye: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
