import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { Button } from "../components/WorkoutControls";
import { AlternativesModel } from "../components/AlternativesModel";
import { ActiveWorkoutScreen } from "../screens/ActiveWorkoutScreen";
import { WorkoutReviewScreen } from "../screens/WorkoutReviewScreen";
import { WorkoutSavedScreen } from "../screens/WorkoutSavedScreen";
import { ConsistencyCalendarScreen } from "../screens/ConsistencyCalendarScreen";
import { StrengthProgressScreen } from "../screens/StrengthProgressScreen";
import { WorkoutHistoryFlow } from "../navigation/WorkoutHistoryFlow";
import { ExerciseGuideScreen } from "../screens/ExerciseGuideScreen";
import { FormCoachScreen } from "../screens/FormCoachScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { WeeklyGoalScreen } from "../screens/WeeklyGoalScreen";
import { SavedWorkoutPlansScreen } from "../screens/SavedWorkoutPlansScreen";
import { CreateWorkoutScreen } from "../screens/CreateWorkoutScreen";
import { resumeDraft } from "../beta/draft";
import { useTheme, useThemedStyles } from "../theme";
import { createStyles } from "./styles";
import { buildWorkoutReview } from "./workoutViews";
import type { AppController } from "./useAppController";

export function AppScreens({ app }: { app: AppController }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const {
    user,
    screen,
    formCoachBack,
    activeTab,
    catalog,
    draft,
    draftRef,
    selected,
    detailId,
    savedReceipt,
    historyBrowseState,
    consistencyMonth,
    progressOrigin,
    strengthExerciseId,
    alternatives,
    guide,
    selectedAlternativeId,
    available,
    busy,
    busyRef,
    error,
    notice,
    trainLoading,
    trainError,
    sessionInputs,
    creation,
    exercise,
    exerciseName,
    trainTemplate,
    plannedWorkoutCard,
    savedWorkoutCard,
    swapTarget,
    swapSetsRemaining,
    accountName,
    initials,
    setError,
    setSelected,
    setDetailId,
    setHistoryBrowseState,
    setConsistencyMonth,
    setProgressOrigin,
    setStrengthExerciseId,
    setSelectedAlternativeId,
    setGuide,
    setEditingEquipment,
    setFormCoachBack,
    setCreation,
    setTrainReload,
    run,
    navigate,
    saveCreatedPlan,
    startSavedWorkout,
    showAlternatives,
    changeActiveWorkout,
    save,
    showHistory,
    showProgress,
    openStrengthWorkout,
    logout,
    updateDraft,
    applyAlternative,
    clearSession,
  } = app;
  if (!user) return null;
  const alert = error ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {error}
    </Text>
  ) : null;
  const loading = busy ? <ActivityIndicator accessibilityLabel="Loading" color={colors.green} /> : null;
  const specialized =
    screen === "profile" ? (
      <ProfileScreen
        username={user.email.split("@")[0] || "You"}
        equipment={available.map((item) => item.replace(/[_-]/g, " "))}
        squatInstructions={
          catalog.find((item) => item.bodyweight && item.name.trim().toLowerCase() === "bodyweight squat")?.instructions
        }
        busy={busy}
        onEditEquipment={() => setEditingEquipment(true)}
        onEditGoal={() => navigate("weeklyGoal")}
        onViewHistory={() => {
          void showHistory();
        }}
        onFormAnalysis={() => {
          setFormCoachBack("profile");
          navigate("form-coach");
        }}
        onSignOut={() => {
          void logout();
        }}
      />
    ) : screen === "weeklyGoal" ? (
      <WeeklyGoalScreen goal={null} onClose={() => navigate("profile")} />
    ) : screen === "form-coach" ? (
      <FormCoachScreen onBack={() => navigate(formCoachBack)} />
    ) : screen === "saved" && savedReceipt ? (
      <WorkoutSavedScreen
        receipt={savedReceipt}
        onViewSession={(id) => {
          setDetailId(Number(id));
          navigate("detail");
        }}
        onReturnToTrain={() => navigate("home")}
      />
    ) : screen === "history" || screen === "detail" || screen === "strengthDetail" || screen === "consistencyDetail" ? (
      <WorkoutHistoryFlow
        key={user.id}
        catalog={catalog}
        browseState={historyBrowseState}
        onBrowseStateChange={setHistoryBrowseState}
        initialWorkoutId={screen === "history" ? null : detailId}
        focusExerciseId={screen === "strengthDetail" ? strengthExerciseId : null}
        backLabel={
          activeTab === "you"
            ? "You"
            : activeTab === "progress"
              ? progressOrigin === "consistency"
                ? "Consistency"
                : "Strength"
              : "Train"
        }
        onBack={() => navigate(activeTab === "you" ? "profile" : activeTab === "progress" ? progressOrigin : "home")}
        onTrain={() => navigate("home")}
        onViewStrength={(id) => {
          void showProgress(id);
        }}
        onUnauthorized={clearSession}
      />
    ) : screen === "consistency" ? (
      <ConsistencyCalendarScreen
        key={user.id}
        month={consistencyMonth}
        onChangeMonth={setConsistencyMonth}
        onViewStrength={() => navigate("progressHome")}
        onViewHistory={() => {
          void showHistory();
        }}
        onViewWorkout={(id) => {
          setDetailId(id);
          setProgressOrigin("consistency");
          navigate("consistencyDetail");
        }}
        onUnauthorized={clearSession}
      />
    ) : screen === "progressHome" || screen === "progress" ? (
      <StrengthProgressScreen
        key={user.id}
        catalog={catalog}
        exerciseId={strengthExerciseId}
        onSelectExercise={setStrengthExerciseId}
        onViewConsistency={() => navigate("consistency")}
        onViewHistory={() => {
          void showHistory();
        }}
        onViewSession={(id) => {
          void openStrengthWorkout(id);
        }}
        onTrain={() => navigate("home")}
        onUnauthorized={clearSession}
      />
    ) : screen === "workout" ? (
      <ActiveWorkoutScreen
        key={draft.key}
        draft={draft}
        catalog={catalog}
        selected={selected}
        inputs={(sessionInputs.current[draft.key] ||= { ...draft.session?.inputs })}
        onSelect={setSelected}
        onChange={changeActiveWorkout}
        onBack={() => navigate("home")}
        onReview={() => navigate("review")}
        onSwap={showAlternatives}
        onFormCoach={() => {
          setFormCoachBack("workout");
          navigate("form-coach");
        }}
      />
    ) : screen === "review" ? (
      <WorkoutReviewScreen
        pending={draft.pending}
        workout={buildWorkoutReview(draft, exerciseName)}
        onKeepTraining={() => {
          void run(async () => {
            await updateDraft(resumeDraft(draftRef.current));
            navigate("workout");
          });
        }}
        onSave={async (id) => {
          if (id !== draftRef.current.key) throw new Error("Reopen your current workout.");
          await save();
        }}
      />
    ) : screen === "alternatives" ? (
      <View style={styles.flex}>
        <AlternativesModel
          originalExerciseName={exercise?.name || ""}
          targetLabel={swapTarget ? `${swapTarget.sets} × ${swapTarget.reps}` : "No set target"}
          availableEquipment={available}
          selectedExerciseId={selectedAlternativeId}
          onSelectExercise={(id) => {
            setSelectedAlternativeId(id);
            setError("");
          }}
          onEditEquipment={() => {
            if (!busyRef.current) setEditingEquipment(true);
          }}
          alternatives={alternatives.map((a, i) => ({
            id: String(a.exerciseId),
            rank: i + 1,
            name: a.name,
            difficulty: a.difficulty.toLowerCase(),
            equipmentLabels: a.requiredEquipment,
          }))}
          onBack={() => navigate("workout")}
          onViewGuide={(id) => {
            const nextGuide = catalog.find((item) => String(item.id) === id);
            if (!nextGuide || !alternatives.some((item) => String(item.exerciseId) === id)) {
              setError("This exercise guide is unavailable. Choose another alternative.");
              return;
            }
            setGuide(nextGuide);
            navigate("guide");
          }}
        />
      </View>
    ) : screen === "guide" && guide ? (
      <ExerciseGuideScreen
        guide={{
          exerciseId: String(guide.id),
          name: guide.name,
          originalExerciseName: exercise?.name || "",
          targetLabel: swapTarget
            ? `${swapSetsRemaining} remaining sets × ${swapTarget.reps} reps`
            : "Choose sets and reps in your workout.",
          loadLabel: "All logged weight is external load in lb.",
          cues: [{ id: "instructions", text: guide.instructions }],
        }}
        onBack={() => navigate("alternatives")}
        onKeepExercise={() => navigate("workout")}
        onUseExercise={applyAlternative}
      />
    ) : null;
  return screen === "create" && creation ? (
    <CreateWorkoutScreen
      value={creation}
      catalog={catalog}
      initials={initials}
      onChange={setCreation}
      onSave={saveCreatedPlan}
      onCancel={() => {
        setCreation(null);
        navigate("home");
      }}
    />
  ) : screen === "home" ? (
    <View style={styles.flex}>
      <SavedWorkoutPlansScreen
        plan={savedWorkoutCard}
        greeting={accountName ? `Hi, ${accountName}!` : "Welcome back!"}
        initials={initials}
        loading={!plannedWorkoutCard && trainLoading}
        loadError={plannedWorkoutCard ? undefined : trainError}
        onRetry={() => setTrainReload((value) => value + 1)}
        disabled={busy}
        onStartWorkout={startSavedWorkout}
        editLabel={plannedWorkoutCard ? "Edit plan" : "View saved workout"}
        onEditPlan={() => {
          if (draft.plan?.ready) {
            setCreation({
              name: draft.plan.name,
              exercises: draft.plan.targets.map((item) => ({
                exerciseId: item.exerciseId,
                sets: String(item.sets),
                reps: String(item.reps),
              })),
            });
            navigate("create");
          } else if (trainTemplate) {
            setDetailId(trainTemplate.id);
            navigate("detail");
          }
        }}
        unfinishedWorkout={
          (draft.exercises.length || draft.pending) && !draft.plan?.ready
            ? {
                exerciseLabel: draft.exercises.map((item) => exerciseName(item.exerciseId)).join(", "),
                completedSets: draft.exercises.reduce((sum, item) => sum + item.sets.length, 0),
                pendingSave: draft.pending,
              }
            : undefined
        }
        onResumeWorkout={() => navigate(draft.pending ? "review" : "workout")}
        onCreateWorkout={
          draft.plan?.ready
            ? undefined
            : () => {
                if (draftRef.current.exercises.length || draftRef.current.pending || busyRef.current) return;
                setSelected(null);

                setCreation({ name: "", exercises: [] });
                navigate("create");
              }
        }
      />
      {alert}
    </View>
  ) : specialized ? (
    <View style={styles.flex}>
      {specialized}
      {alert}
    </View>
  ) : (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!["home", "progressHome", "profile"].includes(screen) && (
        <Button
          label={activeTab === "progress" ? "Back to Progress" : activeTab === "you" ? "Back to You" : "Back to Train"}
          variant="text"
          disabled={busy}
          onPress={() => navigate(activeTab === "progress" ? "progressHome" : activeTab === "you" ? "profile" : "home")}
        />
      )}
      {!!notice && (
        <Text accessibilityRole="alert" style={styles.notice}>
          {notice}
        </Text>
      )}
      {alert}
      {loading}
    </ScrollView>
  );
}
