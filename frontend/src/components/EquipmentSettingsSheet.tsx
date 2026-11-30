import React, {useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Button, Sheet} from './WorkoutControls';
import type {EquipmentSettings} from '../state/equipmentSettings';
import {useThemedStyles} from '../theme';
import type {ThemeColors} from '../theme';

interface Props {
  settings: EquipmentSettings;
  equipment: string[];
  onSave: (settings: EquipmentSettings) => Promise<void>;
  onClose: () => void;
}

/** Keeps edits separate from saved equipment until Save succeeds. */
export function EquipmentSettingsSheet({settings, equipment, onSave, onClose}: Props) {
  const styles = useThemedStyles(createStyles);
  const [selected, setSelected] = useState([...settings.equipment]);
  const [beginnerOnly, setBeginnerOnly] = useState(settings.beginnerOnly);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const writing = useRef(false);
  const options = [...new Set([...equipment, ...settings.equipment])];
  const changed = beginnerOnly !== settings.beginnerOnly || selected.length !== settings.equipment.length ||
    selected.some(item => !settings.equipment.includes(item));

  function close() {
    if (!writing.current) onClose();
  }

  async function save() {
    if (writing.current || !changed) return;
    writing.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave({equipment: selected, beginnerOnly});
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Your gym equipment was not saved. Please try again.');
      writing.current = false;
      setSaving(false);
      return;
    }
    writing.current = false;
    onClose();
  }

  return <Sheet title="Gym equipment" locked={saving} onClose={close}>
    <Text style={styles.body}>Choose the equipment at your gym. A machine can still be busy even when it is selected.</Text>
    <View style={styles.choices}>
      {options.map(item => <Pressable key={item} accessibilityRole="checkbox"
        accessibilityLabel={item.replace(/[_-]/g, ' ')}
        aria-checked={selected.includes(item)}
        accessibilityState={{checked: selected.includes(item), disabled: saving}} disabled={saving}
        onPress={() => {if (!writing.current) {setError(''); setSelected(value => value.includes(item) ? value.filter(choice => choice !== item) : [...value, item]);}}}
        style={[styles.choice, selected.includes(item) && styles.selected]}>
        <Text style={[styles.label, selected.includes(item) && styles.selectedLabel]}>{selected.includes(item) ? '✓ ' : ''}{item.replace(/[_-]/g, ' ')}</Text>
      </Pressable>)}
    </View>
    {!selected.length && <Text style={styles.body}>No equipment selected. Your workout log is unchanged.</Text>}
    <Pressable accessibilityRole="checkbox" accessibilityLabel="Beginner alternatives only"
      aria-checked={beginnerOnly}
      accessibilityState={{checked: beginnerOnly, disabled: saving}} disabled={saving}
      onPress={() => {if (!writing.current) {setError(''); setBeginnerOnly(value => !value);}}}
      style={[styles.choice, beginnerOnly && styles.selected]}>
      <Text style={[styles.label, beginnerOnly && styles.selectedLabel]}>{beginnerOnly ? '✓ ' : ''}Beginner alternatives only</Text>
    </Pressable>
    <Text style={styles.body}>Saved on this device for this account.</Text>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Button label="Save gym setup" busy={saving} disabled={!changed} onPress={() => {void save();}} />
    <Button label="Cancel" variant="secondary" disabled={saving} onPress={close} />
  </Sheet>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  body: {fontSize: 14, lineHeight: 20, color: colors.muted},
  choices: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  choice: {minHeight: 44, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface},
  selected: {borderColor: colors.green, backgroundColor: colors.pale},
  label: {fontSize: 14, color: colors.ink},
  selectedLabel: {color: colors.green, fontWeight: '600'},
  error: {fontSize: 14, lineHeight: 20, color: colors.danger},
});
