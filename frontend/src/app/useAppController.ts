import { useEffect, useRef, useState } from "react";
import { api, ApiError, restoreToken, storeToken } from "../beta/api";
import type { Alternative, Exercise, User, Workout } from "../beta/api";
import {
  loadDraft,
  newDraft,
  payload,
  persistDraft,
  resumeDraft,
  pauseDraft,
  resetWorkout,
  workoutTargets,
} from "../beta/draft";
import type { Draft } from "../beta/draft";
import { defaultEquipmentSettings, loadEquipmentSettings, saveEquipmentSettings } from "../state/equipmentSettings";
import type { EquipmentSettings } from "../state/equipmentSettings";
import { currentHistoryMonth, newHistoryBrowseState } from "../state/workoutHistory";
import type { MainTab } from "../navigation/MainTabs";
import { validTarget } from "../screens/CreateWorkoutScreen";
import type { WorkoutBuilderValue } from "../screens/CreateWorkoutScreen";
import { buildSavedWorkoutReceipt } from "../screens/WorkoutSavedScreen";
import type { SavedWorkoutReceipt } from "../screens/WorkoutSavedScreen";
import { buildWorkoutCards } from "./workoutViews";
import { useAppNavigation } from "./useAppNavigation";

/** Coordinates account, navigation and persisted workout state. */
export function useAppController() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [draft, setDraft] = useState<Draft>(newDraft);
  const draftRef = useRef(draft);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const [selected, setSelected] = useState<number | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<SavedWorkoutReceipt | null>(null);
  const [alternatives, setAlternatives] = useState<Alternative[]>([]);
  const [guide, setGuide] = useState<Exercise | null>(null);
  const [selectedAlternativeId, setSelectedAlternativeId] = useState<string | null>(null);
  const [available, setAvailable] = useState<string[]>(["bodyweight", "dumbbell"]);
  const [beginner, setBeginner] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [trainWorkouts, setTrainWorkouts] = useState<Workout[]>([]);
  const [trainLoading, setTrainLoading] = useState(true);
  const [trainError, setTrainError] = useState("");
  const [trainReload, setTrainReload] = useState(0);
  const sessionInputs = useRef<Record<string, Record<string, { weight: string; reps: string }>>>({});
  const [creation, setCreation] = useState<WorkoutBuilderValue | null>(null);

  const {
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
  } = useAppNavigation(() => {
    setError("");
    setNotice("");
    setEditingEquipment(false);
  });

  function clearSession() {
    void storeToken(null).then(() => {
      setUser(null);
      setReady(false);
    });
  }

  async function run(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Please try again.");
      if (failure instanceof ApiError && failure.status === 401 && user) {
        await storeToken(null);
        setUser(null);
        setReady(false);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function initialize(account: User) {
    setReady(false);
    setUser(account);
    setTrainWorkouts([]);
    setTrainLoading(true);
    setTrainError("");
    setCreation(null);
    setSelectedAlternativeId(null);
    setGuide(null);
    setStrengthExerciseId(null);
    setDetailId(null);
    setSavedReceipt(null);
    setHistoryBrowseState(newHistoryBrowseState());
    setConsistencyMonth(currentHistoryMonth());
    setProgressOrigin("progressHome");
    setProgressView("progressHome");
    setEditingEquipment(false);
    setAvailable(defaultEquipmentSettings().equipment);
    setBeginner(false);
    const [exercises, saved, gymSetup] = await Promise.all([
      api<Exercise[]>("/exercises"),
      loadDraft(account.id),
      loadEquipmentSettings(account.id),
    ]);
    setCatalog(exercises);
    setAvailable(gymSetup.equipment);
    setBeginner(gymSetup.beginnerOnly);
    sessionInputs.current = { [saved.key]: { ...saved.session?.inputs } };
    setDraft(saved);
    draftRef.current = saved;
    setSelected(saved.exercises[0]?.exerciseId ?? null);
    setScreen(saved.pending ? "review" : "home");
    setActiveTab("train");
    setReady(true);
  }
  async function boot() {
    setBooting(true);
    setError("");
    try {
      if (await restoreToken()) await initialize(await api<User>("/auth/me"));
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        await storeToken(null);
        setUser(null);
      } else setError(failure instanceof Error ? failure.message : "Unable to load SpotMe.");
    } finally {
      setBooting(false);
    }
  }
  useEffect(() => {
    void boot();
  }, []);

  useEffect(() => {
    if (!ready || !user || screen !== "home") return;
    let cancelled = false;
    setTrainLoading(true);
    setTrainError("");
    setTrainWorkouts([]);
    void api<Workout[]>("/workouts")
      .then((workouts) => {
        if (!cancelled) setTrainWorkouts([...workouts].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id));
      })
      .catch((failure) => {
        if (!cancelled)
          setTrainError(failure instanceof Error ? failure.message : "Saved workouts could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setTrainLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, user?.id, screen, trainReload]);

  // Save local changes in order. Keep the retry key and workout data before sending.
  async function updateDraft(value: Draft) {
    if (!user) return;
    const owner = user.id;
    writes.current = writes.current.catch(() => {}).then(() => persistDraft(owner, value));
    await writes.current;
    draftRef.current = value;
    setDraft(value);
  }
  async function authenticate() {
    await run(async () => {
      const session = await api<{ token: string; user: User }>(`/auth/${register ? "register" : "login"}`, {
        method: "POST",
        body: {
          email,
          password,
          ...(register ? { displayName: displayName.trim() || null } : {}),
        },
      });
      await storeToken(session.token);
      setPassword("");
      setDisplayName("");
      await initialize(session.user);
    });
  }
  const exercise = catalog.find((e) => e.id === selected);
  const equipment = [...new Set(catalog.flatMap((e) => e.requiredEquipment))];
  const exerciseName = (id: number) => catalog.find((e) => e.id === id)?.name || `Exercise ${id}`;
  function selectTab(tab: MainTab) {
    if (busyRef.current) return;
    if (tab === activeTab) {
      if (tab === "progress" && ["history", "detail", "strengthDetail", "consistencyDetail"].includes(screen))
        navigate(progressView);
      else if (tab === "you" && screen === "weeklyGoal") navigate("profile");
      return;
    }
    if (screen === "workout") {
      void run(async () => {
        const current = draftRef.current;
        const session = current.session || resumeDraft(current).session!;
        await updateDraft({ ...current, session: { ...session, inputs: { ...sessionInputs.current[current.key] } } });
        navigate(tab === "progress" ? progressView : tab === "you" ? "profile" : "home");
      });
      return;
    }
    setActiveTab(tab);
    navigate(
      tab === "train"
        ? draftRef.current.pending
          ? "review"
          : creation
            ? "create"
            : "home"
        : tab === "progress"
          ? progressView
          : "profile",
    );
  }
  const { trainTemplate, templateExercises, templateDate, plannedWorkoutCard, savedWorkoutCard } = buildWorkoutCards(
    draft,
    trainWorkouts,
    exerciseName,
  );
  const swapTarget = workoutTargets(draft).find((item) => item.exerciseId === selected);
  const swapSetsRemaining = swapTarget
    ? Math.max(0, swapTarget.sets - (draft.exercises.find((item) => item.exerciseId === selected)?.sets.length || 0))
    : null;
  const accountName = user?.displayName?.trim();
  const initials =
    user?.email
      .split("@")[0]
      .split(/[.\s_-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U";

  async function saveCreatedPlan() {
    if (busyRef.current) throw new Error("Please wait for the current change to finish.");
    if (
      !creation ||
      !creation.name.trim() ||
      !creation.exercises.length ||
      creation.exercises.some(
        (item) =>
          !validTarget(item.sets) ||
          !validTarget(item.reps) ||
          !catalog.some((exercise) => exercise.id === item.exerciseId),
      ) ||
      new Set(creation.exercises.map((item) => item.exerciseId)).size !== creation.exercises.length
    )
      throw new Error("Check the workout name, exercises, sets and reps.");
    if (draftRef.current.pending || (draftRef.current.exercises.length && !draftRef.current.plan?.ready))
      throw new Error("Finish your current workout before saving a new plan.");
    busyRef.current = true;
    setBusy(true);
    try {
      await updateDraft({
        ...newDraft(),
        exercises: creation.exercises.map((item) => ({ exerciseId: item.exerciseId, sets: [] })),
        plan: {
          name: creation.name.trim(),
          ready: true,
          targets: creation.exercises.map((item) => ({
            exerciseId: item.exerciseId,
            sets: Number(item.sets),
            reps: Number(item.reps),
          })),
        },
      });
      setCreation(null);
      setSelected(null);

      navigate("home");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function startSavedWorkout(id: string) {
    if (busyRef.current) throw new Error("Please wait for the current change to finish.");
    const current = draftRef.current;
    if (current.plan?.ready && current.key === id) {
      if (current.plan.targets.some((item) => !catalog.some((exercise) => exercise.id === item.exerciseId)))
        throw new Error("An exercise is no longer available. Edit the plan before starting.");
      busyRef.current = true;
      setBusy(true);
      try {
        await updateDraft(resumeDraft({ ...current, date: newDraft().date, plan: { ...current.plan, ready: false } }));
        setSelected(current.exercises[0].exerciseId);

        navigate("workout");
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
      return;
    }
    if (draftRef.current.exercises.length || draftRef.current.pending)
      throw new Error("Resume your current workout first.");
    if (!trainTemplate || String(trainTemplate.id) !== id)
      throw new Error("This saved workout is no longer available. Reload and try again.");
    if (templateExercises.some((item) => !catalog.some((exercise) => exercise.id === item.exerciseId)))
      throw new Error("An exercise in this workout is no longer available. Create a new workout instead.");
    busyRef.current = true;
    setBusy(true);
    try {
      await updateDraft(
        resumeDraft({
          ...newDraft(),
          plan: {
            name: `Workout · ${templateDate}`,
            ready: false,
            targets: templateExercises.map((item) => ({
              exerciseId: item.exerciseId,
              sets: item.sets.length,
              reps: item.sets[0].reps,
            })),
          },
          exercises: templateExercises.map((item) => ({ exerciseId: item.exerciseId, sets: [] })),
        }),
      );
      setSelected(templateExercises[0].exerciseId);

      navigate("workout");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function showAlternatives() {
    await run(async () => {
      if (!exercise) return;
      const result = await api<Alternative[]>(
        `/exercises/${exercise.id}/alternatives?equipment=${available.map(encodeURIComponent).join(",")}&beginnerOnly=${beginner}`,
      );
      setAlternatives(result);
      setSelectedAlternativeId((id) =>
        screen === "alternatives" && result.some((item) => String(item.exerciseId) === id) ? id : null,
      );
      navigate("alternatives");
    });
  }
  async function saveGymSetup(settings: EquipmentSettings) {
    if (busyRef.current) throw new Error("Please wait for the current change to finish.");
    if (!user) throw new Error("Please sign in again before saving your gym setup.");
    busyRef.current = true;
    setBusy(true);
    try {
      const result =
        screen === "alternatives" && exercise
          ? await api<Alternative[]>(
              `/exercises/${exercise.id}/alternatives?equipment=${settings.equipment.map(encodeURIComponent).join(",")}&beginnerOnly=${settings.beginnerOnly}`,
            )
          : null;
      await saveEquipmentSettings(user.id, settings);
      setAvailable(settings.equipment);
      setBeginner(settings.beginnerOnly);
      if (result) {
        setAlternatives(result);
        setSelectedAlternativeId((id) => (result.some((item) => String(item.exerciseId) === id) ? id : null));
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function changeActiveWorkout(value: Draft) {
    if (busyRef.current) throw new Error("Please wait for the current change to finish.");
    if (draftRef.current.pending) throw new Error("Confirm the pending save before changing this workout.");
    busyRef.current = true;
    setBusy(true);
    try {
      await updateDraft(value);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function applyAlternative() {
    if (!guide) return;

    if (draftRef.current.pending) throw new Error("Confirm the pending save first.");
    const current = draftRef.current;
    if (guide.id === selected) {
      navigate("workout");
      return;
    }
    if (current.exercises.some((item) => item.exerciseId === guide.id))
      throw new Error("That exercise is already in this workout. Choose another replacement.");
    const original = current.exercises.find((item) => item.exerciseId === selected);
    if (!original) throw new Error("The exercise to replace is no longer in your workout.");
    const targets = workoutTargets(current);
    const target = targets.find((item) => item.exerciseId === selected);
    const remainingSets = target ? Math.max(0, target.sets - original.sets.length) : 0;
    if (target && remainingSets === 0)
      throw new Error("All sets for this exercise are logged. Choose an unfinished exercise to swap.");
    const session = current.session || resumeDraft(current).session!;
    await changeActiveWorkout({
      ...current,
      session: {
        ...session,
        targets: target
          ? targets.flatMap((item) =>
              item.exerciseId !== selected
                ? [item]
                : [
                    ...(original.sets.length ? [{ ...item, sets: original.sets.length }] : []),
                    { ...item, exerciseId: guide.id, sets: remainingSets },
                  ],
            )
          : targets,
        substitutions: { ...session.substitutions, [guide.id]: session.substitutions?.[String(selected)] || selected! },
      },
      exercises: current.exercises.flatMap((item) =>
        item.exerciseId !== selected
          ? [item]
          : [...(item.sets.length ? [item] : []), { exerciseId: guide.id, sets: [] }],
      ),
    });
    setSelected(guide.id);

    navigate("workout");
    setNotice("Replacement selected. Previously logged sets keep their original exercise.");
  }

  async function save() {
    if (busyRef.current) throw new Error("Please wait for the current change to finish.");
    busyRef.current = true;
    setBusy(true);
    try {
      const current = draftRef.current;
      if (!payload(current).exercises.length) throw new Error("Log at least one set before saving.");
      const pending = { ...pauseDraft(current), pending: true };
      await updateDraft(pending);
      let saved: Workout;
      try {
        saved = await api<Workout>("/workouts", { method: "POST", body: payload(pending), key: pending.key });
      } catch (failure) {
        // Invalid data was not saved. For other errors, keep the same data for a retry.
        if (failure instanceof ApiError && failure.status === 400) await updateDraft({ ...pending, pending: false });
        throw failure;
      }
      const receipt = buildSavedWorkoutReceipt(saved);
      await updateDraft(resetWorkout(current));
      setDetailId(saved.id);
      setSavedReceipt(receipt);
      setSelected(null);
      navigate("saved");
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        await storeToken(null);
        setUser(null);
        setReady(false);
      }
      throw failure;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function logout() {
    await run(async () => {
      await writes.current;
      await api("/auth/logout", { method: "POST" });
      await storeToken(null);
      setUser(null);
      setReady(false);
      setCatalog([]);
      setDetailId(null);
      setSavedReceipt(null);
      setStrengthExerciseId(null);
      setDraft(newDraft());
    });
  }

  return {
    booting,
    user,
    ready,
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
    beginner,
    editingEquipment,
    displayName,
    email,
    password,
    register,
    busy,
    busyRef,
    error,
    notice,
    trainLoading,
    trainError,
    sessionInputs,
    creation,
    exercise,
    equipment,
    exerciseName,
    trainTemplate,
    plannedWorkoutCard,
    savedWorkoutCard,
    swapTarget,
    swapSetsRemaining,
    accountName,
    initials,
    setDisplayName,
    setEmail,
    setPassword,
    setRegister,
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
    initialize,
    boot,
    authenticate,
    navigate,
    selectTab,
    saveCreatedPlan,
    startSavedWorkout,
    showAlternatives,
    saveGymSetup,
    changeActiveWorkout,
    save,
    showHistory,
    showProgress,
    openStrengthWorkout,
    logout,
    updateDraft,
    applyAlternative,
    clearSession,
  };
}

export type AppController = ReturnType<typeof useAppController>;
