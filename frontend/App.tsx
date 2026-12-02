import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StatusBar, Text, View } from "react-native";
import { Button } from "./src/components/WorkoutControls";
import { EquipmentSettingsSheet } from "./src/components/EquipmentSettingsSheet";
import { MainTabs } from "./src/navigation/MainTabs";
import { useTheme, useThemedStyles } from "./src/theme";
import { AppScreens } from "./src/app/AppScreens";
import { AuthScreen } from "./src/app/AuthScreen";
import { useAppController } from "./src/app/useAppController";
import { createStyles } from "./src/app/styles";

export default function App() {
  const app = useAppController();
  const { mode } = useTheme();
  const styles = useThemedStyles(createStyles);
  const {
    booting,
    user,
    ready,
    error,
    busy,
    screen,
    activeTab,
    editingEquipment,
    available,
    beginner,
    equipment,
    run,
    initialize,
    logout,
    navigate,
    selectTab,
    saveGymSetup,
    setEditingEquipment,
  } = app;
  const alert = error ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {error}
    </Text>
  ) : null;
  if (booting)
    return (
      <View style={styles.center}>
        <ActivityIndicator />
        <Text>Opening SpotMe…</Text>
      </View>
    );
  if (!user) return <AuthScreen app={app} />;
  if (!ready)
    return (
      <View style={styles.center}>
        <Text style={styles.heading}>Finish loading your account</Text>
        {alert}
        <Button
          label="Retry"
          busy={busy}
          onPress={() => {
            void run(() => initialize(user));
          }}
        />
        <Button
          label="Sign out"
          variant="text"
          onPress={() => {
            void logout();
          }}
        />
      </View>
    );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar barStyle={mode === "dark" ? "light-content" : "dark-content"} />
      {![
        "home",
        "create",
        "workout",
        "review",
        "saved",
        "progressHome",
        "progress",
        "history",
        "detail",
        "strengthDetail",
        "consistency",
        "consistencyDetail",
        "profile",
        "weeklyGoal",
      ].includes(screen) && (
        <View style={styles.nav}>
          <Pressable accessibilityRole="button" onPress={() => navigate("home")} disabled={busy}>
            <Text style={styles.brand}>SPOTME</Text>
          </Pressable>
          <Text style={styles.small}>PRIVATE BETA · LB</Text>
        </View>
      )}
      <AppScreens app={app} />
      <MainTabs activeTab={activeTab} disabled={busy} onSelect={selectTab} />
      {editingEquipment && (
        <EquipmentSettingsSheet
          key={user.id}
          settings={{ equipment: available, beginnerOnly: beginner }}
          equipment={equipment}
          onSave={saveGymSetup}
          onClose={() => setEditingEquipment(false)}
        />
      )}
    </KeyboardAvoidingView>
  );
}
