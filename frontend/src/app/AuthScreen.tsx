import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput } from "react-native";
import { Button } from "../components/WorkoutControls";
import { useTheme, useThemedStyles } from "../theme";
import { createStyles } from "./styles";
import type { AppController } from "./useAppController";

export function AuthScreen({ app }: { app: AppController }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const {
    register,
    displayName,
    email,
    password,
    error,
    busy,
    setDisplayName,
    setEmail,
    setPassword,
    setRegister,
    setError,
    authenticate,
    boot,
  } = app;
  const alert = error ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {error}
    </Text>
  ) : null;
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.auth} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>SPOTME / PRIVATE BETA</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Show up. Get stronger.
        </Text>
        <Text style={styles.body}>Log your training, see your progress, and keep moving when a machine is busy.</Text>
        <Text style={styles.heading}>{register ? "Create your account" : "Welcome back"}</Text>
        {register && (
          <TextInput
            accessibilityLabel="Name (optional)"
            placeholder="Name (optional)"
            value={displayName}
            onChangeText={setDisplayName}
            autoComplete="name"
            autoCapitalize="words"
            maxLength={50}
            style={styles.input}
          />
        )}
        <TextInput
          accessibilityLabel="Email"
          placeholder="Email"
          placeholderTextColor={colors.muted}
          selectionColor={colors.green}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          style={styles.input}
        />
        <TextInput
          accessibilityLabel="Password"
          placeholder="Password"
          placeholderTextColor={colors.muted}
          selectionColor={colors.green}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          autoComplete={register ? "new-password" : "current-password"}
          style={styles.input}
        />
        {alert}
        <Button
          label={register ? "Create account" : "Sign in"}
          busy={busy}
          disabled={!email || !password}
          onPress={() => {
            void authenticate();
          }}
        />
        <Button
          label={register ? "Already have an account? Sign in" : "New here? Create an account"}
          variant="text"
          disabled={busy}
          onPress={() => {
            setRegister(!register);
            setError("");
          }}
        />
        {!!error && (
          <Button
            label="Retry connection"
            variant="text"
            onPress={() => {
              void boot();
            }}
          />
        )}
        <Text style={styles.small}>
          Use one weight unit throughout: pounds (lb). Native sessions last up to 7 days; browser sessions stay in this
          tab.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
