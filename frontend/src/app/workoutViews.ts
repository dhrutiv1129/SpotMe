import type { Workout } from "../beta/api";
import { payload, workoutCounts } from "../beta/draft";
import type { Draft } from "../beta/draft";
import { elapsedLabel } from "../screens/ActiveWorkoutScreen";
import type { WorkoutReview } from "../screens/WorkoutReviewScreen";

const number = (value: number | null | undefined) =>
  value == null ? "—" : Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
const volume = (workout: { exercises: Draft["exercises"] }) =>
  workout.exercises.reduce((sum, e) => sum + e.sets.reduce((n, s) => n + s.weight * s.reps, 0), 0);

export function buildWorkoutCards(draft: Draft, trainWorkouts: Workout[], exerciseName: (id: number) => string) {
  const trainTemplate = trainWorkouts.find((workout) => workout.exercises.some((item) => item.sets.length > 0));
  const templateExercises = trainTemplate?.exercises.filter((item) => item.sets.length > 0) || [];
  const templateDate = trainTemplate
    ? new Date(`${trainTemplate.date}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })
    : "";
  const historyWorkoutCard = trainTemplate
    ? {
        id: String(trainTemplate.id),
        name: `Workout · ${templateDate}`,
        summaryLabel: `${templateExercises.length} exercises · ${templateExercises.reduce((sum, item) => sum + item.sets.length, 0)} sets`,
        exercisePreview: templateExercises.slice(0, 3).map((item, index) => ({
          id: String(item.exerciseId),
          orderLabel: String(index + 1).padStart(2, "0"),
          name: exerciseName(item.exerciseId),
          targetLabel: item.sets.every((set) => set.reps === item.sets[0].reps)
            ? `${item.sets.length} × ${item.sets[0].reps}`
            : `${item.sets.length} sets`,
        })),
        remainingExercisesLabel:
          templateExercises.length > 3
            ? `+ ${templateExercises
                .slice(3)
                .map((item) => exerciseName(item.exerciseId))
                .join(", ")}`
            : undefined,
      }
    : null;
  const plannedWorkoutCard = draft.plan?.ready
    ? {
        id: draft.key,
        name: draft.plan.name,
        summaryLabel: `${draft.plan.targets.length} exercises · ${draft.plan.targets.reduce((sum, item) => sum + item.sets, 0)} target sets · On this device`,
        exercisePreview: draft.plan.targets.slice(0, 3).map((item, index) => ({
          id: String(item.exerciseId),
          orderLabel: String(index + 1).padStart(2, "0"),
          name: exerciseName(item.exerciseId),
          targetLabel: `${item.sets} × ${item.reps}`,
        })),
        remainingExercisesLabel:
          draft.plan.targets.length > 3
            ? `+ ${draft.plan.targets
                .slice(3)
                .map((item) => exerciseName(item.exerciseId))
                .join(", ")}`
            : undefined,
      }
    : null;
  return {
    trainTemplate,
    templateExercises,
    templateDate,
    plannedWorkoutCard,
    savedWorkoutCard: plannedWorkoutCard || historyWorkoutCard,
  };
}

export function buildWorkoutReview(draft: Draft, exerciseName: (id: number) => string): WorkoutReview {
  return {
    sessionId: draft.key,
    name: draft.plan?.name || "Your workout",
    durationLabel: elapsedLabel(draft),
    volumeLabel: number(volume(draft)) + " lb",
    summaryLabel: payload(draft).exercises.length + " exercises · " + workoutCounts(draft).completed + " logged sets",
    completedSets: workoutCounts(draft).completed,
    unit: "lb",
    exercises: payload(draft).exercises.map((item) => ({
      id: String(item.exerciseId),
      name: exerciseName(item.exerciseId),
      performanceLabel: item.sets.map((set) => number(set.weight) + " lb × " + set.reps).join(" · "),
      loadLabel: "External load in lb",
      completedSets: item.sets.map((set, index) => ({ ...set, id: item.exerciseId + ":" + index, number: index + 1 })),
    })),
  };
}
