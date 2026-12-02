import { Platform, StyleSheet } from "react-native";
import type { ThemeColors } from "../theme";

export const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: Platform.OS === "ios" ? 52 : 24,
    },
    flex: { flex: 1 },
    center: {
      flex: 1,
      justifyContent: "center",
      padding: 28,
      gap: 20,
      backgroundColor: colors.background,
    },
    auth: {
      width: "100%",
      maxWidth: 520,
      alignSelf: "center",
      padding: 28,
      paddingTop: 64,
      gap: 20,
    },
    content: {
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      padding: 24,
      paddingBottom: 64,
      gap: 20,
    },
    nav: {
      paddingHorizontal: 24,
      paddingBottom: 16,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottomWidth: 1,
      borderColor: colors.border,
    },
    brand: {
      fontSize: 16,
      fontWeight: "800",
      letterSpacing: 2,
      color: colors.green,
    },
    title: {
      fontSize: 36,
      fontWeight: "700",
      letterSpacing: -1,
      color: colors.ink,
    },
    heading: { fontSize: 19, fontWeight: "700", color: colors.ink },
    body: { fontSize: 15, lineHeight: 23, color: colors.muted },
    small: { fontSize: 12, lineHeight: 18, color: colors.muted },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 16,
      fontSize: 16,
      backgroundColor: colors.surface,
      color: colors.ink,
    },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSoft,
      padding: 16,
      borderRadius: 12,
      lineHeight: 22,
    },
    notice: {
      backgroundColor: colors.pale,
      color: colors.ink,
      padding: 16,
      borderRadius: 12,
      lineHeight: 22,
    },
  });
