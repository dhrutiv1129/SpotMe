import { useState } from "react";
import type { MainTab } from "../navigation/MainTabs";
import { currentHistoryMonth, newHistoryBrowseState } from "../state/workoutHistory";

type Screen =
  | "form-coach"
  | "home"
  | "create"
  | "workout"
  | "review"
  | "saved"
  | "alternatives"
  | "guide"
  | "history"
  | "detail"
  | "strengthDetail"
  | "consistencyDetail"
  | "consistency"
  | "progress"
  | "progressHome"
  | "weeklyGoal"
  | "profile";

/** Keeps tab selection, drill-down origins and browsing state together. */
export function useAppNavigation(onNavigate: () => void) {
  const [screen, setScreen] = useState<Screen>("home");
  const [formCoachBack, setFormCoachBack] = useState<"profile" | "workout">("profile");
  const [activeTab, setActiveTab] = useState<MainTab>("train");
  const [detailId, setDetailId] = useState<number | null>(null);
  const [historyBrowseState, setHistoryBrowseState] = useState(newHistoryBrowseState);
  const [consistencyMonth, setConsistencyMonth] = useState(currentHistoryMonth);
  const [progressOrigin, setProgressOrigin] = useState<"progressHome" | "consistency">("progressHome");
  const [progressView, setProgressView] = useState<"progressHome" | "consistency">("progressHome");
  const [strengthExerciseId, setStrengthExerciseId] = useState<number | null>(null);

  function navigate(next: Screen) {
    if (next === "progress" || next === "progressHome") setProgressView("progressHome");
    else if (next === "consistency") setProgressView("consistency");
    if (next === "home") setActiveTab("train");
    else if (["create", "workout", "review", "saved", "alternatives", "guide"].includes(next)) setActiveTab("train");
    else if (
      next === "progress" ||
      next === "progressHome" ||
      next === "strengthDetail" ||
      next === "consistency" ||
      next === "consistencyDetail"
    )
      setActiveTab("progress");
    else if (next === "profile") setActiveTab("you");
    onNavigate();
    setScreen(next);
  }
  async function showHistory() {
    setProgressOrigin(screen === "consistency" ? "consistency" : "progressHome");
    navigate("history");
  }
  async function showProgress(id: number) {
    setStrengthExerciseId(id);
    setProgressOrigin("progressHome");
    navigate("progress");
  }
  async function openStrengthWorkout(id: number) {
    setProgressOrigin("progressHome");
    setDetailId(id);
    navigate("strengthDetail");
  }
  return {
    screen,
    setScreen,
    formCoachBack,
    setFormCoachBack,
    activeTab,
    setActiveTab,
    detailId,
    setDetailId,
    historyBrowseState,
    setHistoryBrowseState,
    consistencyMonth,
    setConsistencyMonth,
    progressOrigin,
    setProgressOrigin,
    progressView,
    setProgressView,
    strengthExerciseId,
    setStrengthExerciseId,
    navigate,
    showHistory,
    showProgress,
    openStrengthWorkout,
  };
}
