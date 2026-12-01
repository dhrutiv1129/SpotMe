import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import UserIcon from '../assets/profile/user.svg';
import EquipmentIcon from '../assets/profile/equipment.svg';
import CalendarIcon from '../assets/profile/calendar.svg';
import ProgressIcon from '../assets/profile/progress.svg';
import {AppearanceSettings} from '../components/AppearanceSettings';
import {Button, Sheet} from '../components/WorkoutControls';
import {useTheme, useThemedStyles} from '../theme';
import type {ThemeColors} from '../theme';

interface Props {
  username: string;
  equipment: string[];
  squatInstructions?: string;
  busy: boolean;
  onEditEquipment: () => void;
  onEditGoal: () => void;
  onViewHistory: () => void;
  onFormAnalysis: () => void;
  onSignOut: () => void;
}

/** Shows the account's training setup and available preferences. */
export function ProfileScreen({username, equipment, squatInstructions, busy,
  onEditEquipment, onEditGoal, onViewHistory, onFormAnalysis, onSignOut}: Props) {
  const {colors} = useTheme();
  const styles = useThemedStyles(createStyles);
  const [showGuide, setShowGuide] = useState(false);
  const initials = username.slice(0, 2).toUpperCase();
  const rows = [
    {title: 'Gym equipment', description: equipment.length ? equipment.join(', ') : 'No equipment selected', action: 'Edit', Icon: EquipmentIcon, onPress: onEditEquipment},
    {title: 'Weekly goal', description: 'Weekly goals are not available yet', action: 'View', Icon: CalendarIcon, onPress: onEditGoal},
    {title: 'Workout history', description: 'See your completed sessions and actual sets', action: 'View', Icon: ProgressIcon, onPress: onViewHistory},
    {title: 'Bodyweight squat guide', description: 'Unloaded form cues', action: 'View', Icon: ProgressIcon, onPress: () => setShowGuide(true)},
  ];

  return <>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <UserIcon accessible={false} color={colors.ink} />
        <Text style={styles.headerLabel}>You</Text>
      </View>
      <Text accessibilityRole="header" style={styles.title}>Your setup</Text>
      <View style={styles.identity}>
        <View accessible={false} style={styles.avatar}><Text style={styles.initials}>{initials}</Text></View>
        <Text style={styles.username}>{username}</Text>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Your training setup</Text>
        {rows.map(({title, description, action, Icon, onPress}) => <Pressable key={title}
          accessibilityRole="button" accessibilityLabel={`${action} ${title.toLowerCase()}`}
          disabled={busy} accessibilityState={{disabled: busy}} onPress={onPress}
          style={({pressed}) => [styles.row, pressed && styles.pressed]}>
          <View style={styles.symbol}><Icon accessible={false} color={colors.green} /></View>
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>{title}</Text>
            <Text style={styles.caption}>{description}</Text>
          </View>
          <Text style={styles.action}>{action} →</Text>
        </Pressable>)}
        <Text style={styles.caption}>Equipment choices are saved on this device for this account.</Text>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Weight units</Text>
        <View style={styles.unitsCard}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Weight units" style={styles.units}>
            {['Kilograms (kg)', 'Pounds (lb)'].map((label, index) => <View key={label}
              accessible accessibilityRole="radio" accessibilityLabel={label}
              accessibilityState={{checked: index === 1, disabled: true}}
              style={[styles.unitOption, index === 1 && styles.selected]}>
              <Text style={[styles.unitLabel, index === 1 && styles.selectedLabel]}>{index === 1 ? '✓ ' : ''}{label}</Text>
            </View>)}
          </View>
          <Button label="Save units" disabled onPress={() => {}} />
          <Text style={styles.caption}>Workouts currently use pounds. Unit switching is not available yet.</Text>
        </View>
      </View>
      <AppearanceSettings />
      <Button label="Form Analysis · Bodyweight Squat" variant="secondary" disabled={busy} onPress={onFormAnalysis} />
      <Button label="Sign out" variant="text" disabled={busy} onPress={onSignOut} />
    </ScrollView>
    {showGuide && <Sheet title="Bodyweight squat guide" onClose={() => setShowGuide(false)}>
      <Text style={styles.sectionTitle}>Unloaded form cues</Text>
      <Text style={styles.guideCopy}>{squatInstructions?.trim() || 'Instructions are not available for this exercise yet.'}</Text>
      <Button label="Close guide" variant="secondary" onPress={() => setShowGuide(false)} />
    </Sheet>}
  </>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.background},
  content: {width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 26, gap: 22},
  header: {minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 12},
  headerLabel: {fontSize: 15, fontWeight: '700', color: colors.ink},
  title: {fontSize: 32, lineHeight: 36, letterSpacing: -1.2, fontWeight: '700', color: colors.ink},
  identity: {backgroundColor: colors.pale, borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16},
  avatar: {width: 58, height: 58, borderRadius: 29, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center'},
  initials: {fontSize: 19, fontWeight: '600', color: colors.green},
  username: {flex: 1, fontSize: 22, fontWeight: '700', color: colors.ink},
  section: {gap: 12},
  sectionTitle: {fontSize: 18, fontWeight: '700', letterSpacing: -0.4, color: colors.ink},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.surface},
  symbol: {width: 40, height: 40, borderRadius: 12, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center'},
  rowCopy: {flex: 1, gap: 5},
  rowTitle: {fontSize: 14, fontWeight: '700', color: colors.ink},
  caption: {fontSize: 12, lineHeight: 17, color: colors.muted},
  action: {fontSize: 12, color: colors.green},
  unitsCard: {backgroundColor: colors.surface, borderRadius: 22, padding: 18, gap: 12},
  units: {flexDirection: 'row', backgroundColor: colors.soft, borderRadius: 14, padding: 4, gap: 4},
  unitOption: {flex: 1, minHeight: 42, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 11},
  selected: {backgroundColor: colors.surface},
  unitLabel: {fontSize: 14, fontWeight: '600', color: colors.muted},
  selectedLabel: {color: colors.green},
  pressed: {opacity: 0.75},
  guideCopy: {fontSize: 16, lineHeight: 24, color: colors.ink},
});
