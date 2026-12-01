import {test, expect} from '@playwright/test';
import type {Page} from '@playwright/test';

async function register(page: Page, prefix: string) {
  const email = `${prefix}-${Date.now()}-${test.info().project.name}@example.com`;
  await page.goto('/');
  await page.getByRole('button', {name: 'New here? Create an account', exact: true}).click();
  await page.getByLabel('Email', {exact: true}).fill(email);
  await page.getByLabel('Password', {exact: true}).fill('correct horse battery staple');
  await page.getByRole('button', {name: 'Create account', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Your workouts', exact: true})).toBeVisible();
  return email;
}

async function createWorkout(page: Page, exercise: string, ...otherExercises: string[]) {
  const exercises = [exercise, ...otherExercises];
  await page.getByRole('button', {name: '+ Create workout', exact: true}).click();
  await page.getByLabel('Workout name', {exact: true}).fill('Browser test workout');
  await page.getByRole('button', {name: '+ Add exercise', exact: true}).click();
  for (const name of exercises) {
    await page.getByLabel('Search exercises', {exact: true}).fill(name);
    await page.getByRole('checkbox', {name, exact: true}).click();
  }
  const addLabel = `Add ${exercises.length} ${exercises.length === 1 ? 'exercise' : 'exercises'}`;
  await page.getByRole('button', {name: addLabel, exact: true}).click();
  for (const name of exercises) {
    await page.getByLabel(`${name} sets`, {exact: true}).fill('1');
  }
  await page.getByRole('button', {name: 'Save plan', exact: true}).click();
  await page.getByRole('button', {name: 'Start workout', exact: true}).click();
  await expect(page.getByRole('heading', {name: exercise, exact: true})).toBeVisible();
}

async function logSet(page: Page, weight: string, reps: string) {
  await page.getByLabel('Set 1 weight in lb', {exact: true}).fill(weight);
  await page.getByLabel('Set 1 reps', {exact: true}).fill(reps);
  await page.getByRole('button', {name: 'Log set 1', exact: true}).click();
  await expect(page.getByRole('button', {name: `Edit set 1, ${weight} pounds, ${reps} reps`, exact: true})).toBeVisible();
}

async function review(page: Page) {
  await page.getByRole('button', {name: /^Review & finish/}).click();
  await expect(page.getByRole('heading', {name: 'Review & finish', exact: true})).toBeVisible();
}

test('closes How to when switching exercises', async ({page}) => {
  await register(page, 'guide');
  await createWorkout(page, 'Leg press', 'Goblet squat');

  const guide = page.getByRole('dialog');
  const howTo = page.getByRole('button', {name: 'How to →', exact: true});
  await howTo.click();
  await expect(guide.getByRole('heading', {name: 'Leg press'})).toBeVisible();
  await expect(guide).toContainText('Set the seat so your knees bend comfortably.');

  // Dispatch selection while the modal is open, since it intercepts pointer clicks.
  await page.getByRole('button', {name: 'Full plan →', exact: true}).dispatchEvent('click');
  await page.getByRole('button', {name: 'Go to Goblet squat', exact: true}).dispatchEvent('click');
  await expect(guide).toBeHidden();
  await expect(page.getByRole('heading', {name: 'Goblet squat', exact: true})).toBeVisible();

  await howTo.click();
  await expect(guide.getByRole('heading', {name: 'Goblet squat'})).toBeVisible();
  await expect(guide).toContainText('Hold a dumbbell at your chest.');
  await page.getByRole('button', {name: 'Next exercise: Leg press', exact: true}).dispatchEvent('click');
  await expect(guide).toBeHidden();
  await expect(page.getByRole('heading', {name: 'Leg press', exact: true})).toBeVisible();
});

test('create a workout, swap, save, reload and see strength and history', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const email = await register(page, 'flow');
  await createWorkout(page, 'Leg press');
  await page.getByRole('button', {name: /^Find alternatives/}).click();
  await page.getByRole('radio', {name: /Goblet squat/}).click();
  await page.getByRole('button', {name: /Learn goblet squat/i}).click();
  await expect(page.getByRole('heading', {name: 'Goblet squat', exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Use this exercise', exact: true}).click();
  await logSet(page, '25', '8');
  await page.reload();
  await page.getByRole('button', {name: 'Resume workout', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Edit set 1, 25 pounds, 8 reps', exact: true})).toBeVisible();
  await review(page);
  const saved = page.waitForResponse(response => response.url().endsWith('/api/workouts') && response.request().method() === 'POST');
  await page.getByRole('button', {name: 'Save workout', exact: true}).click();
  const response = await saved;
  expect(response.status(), await response.text()).toBe(201);
  const workout = await response.json();
  expect(workout.exercises).toEqual([expect.objectContaining({sets: [{weight: 25, reps: 8}]})]);
  await page.getByRole('button', {name: 'View saved session', exact: true}).click();
  await expect(page.getByText('Goblet squat', {exact: true})).toBeVisible();
  await page.getByRole('tab', {name: 'Progress', exact: true}).click();
  await page.getByRole('button', {name: 'Choose exercise', exact: true}).click();
  await page.getByRole('radio', {name: /Goblet squat/}).click();
  await expect(page.getByText('Exercise volume', {exact: true})).toBeVisible();
  await expect(page.getByText('200 lb', {exact: true}).first()).toBeVisible();
  await page.getByRole('tab', {name: 'You', exact: true}).click();
  await page.getByRole('button', {name: 'Sign out', exact: true}).click();
  await page.getByLabel('Email', {exact: true}).fill(email);
  await page.getByLabel('Password', {exact: true}).fill('correct horse battery staple');
  await page.getByRole('button', {name: 'Sign in', exact: true}).click();
  await page.getByRole('tab', {name: 'You', exact: true}).click();
  await page.getByRole('button', {name: 'View workout history', exact: true}).click();
  await expect(page.getByRole('button', {name: new RegExp(`^View Workout ${workout.id},`)})).toBeVisible();
  expect(errors).toEqual([]);
});

test('a lost save response survives reload and retries without duplication', async ({page}) => {
  await register(page, 'retry');
  await createWorkout(page, 'Goblet squat');
  await logSet(page, '30', '10');
  await review(page);
  let dropped = false;
  let savedId: number | undefined;
  await page.route('**/api/workouts', async route => {
    if (route.request().method() === 'POST' && !dropped) {
      dropped = true;
      const response = await route.fetch();
      expect(response.status(), await response.text()).toBe(201);
      savedId = (await response.json()).id;
      // The server saved the workout but the client never receives its receipt
      await route.abort();
    } else await route.continue();
  });
  await page.getByRole('button', {name: 'Save workout', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('Could not reach SpotMe');
  await expect(page.getByRole('button', {name: 'Keep training', exact: true})).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Review & finish', exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Confirm pending save', exact: true}).click();
  await expect(page.getByRole('button', {name: 'View saved session', exact: true})).toBeVisible();
  await page.getByRole('tab', {name: 'You', exact: true}).click();
  await page.getByRole('button', {name: 'View workout history', exact: true}).click();
  await expect(page.getByRole('button', {name: /^View Workout \d+,/})).toHaveCount(1);
  await expect(page.getByRole('button', {name: new RegExp(`^View Workout ${savedId},`)})).toBeVisible();
});

test('navigate Train, equipment settings and the consistency calendar', async ({page}) => {
  await register(page, 'navigation');
  await expect(page.getByRole('tab', {name: 'Today', exact: true})).toHaveCount(0);
  await page.getByRole('tab', {name: 'You', exact: true}).click();
  await page.getByRole('button', {name: 'Edit gym equipment', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Gym equipment', exact: true})).toBeVisible();
  const dumbbell = page.getByRole('checkbox', {name: 'dumbbell', exact: true});
  await expect(dumbbell).toBeChecked();
  await dumbbell.click();
  await expect(dumbbell).not.toBeChecked();
  await page.getByRole('button', {name: 'Save gym setup', exact: true}).click();
  await page.getByRole('tab', {name: 'Progress', exact: true}).click();
  await page.getByRole('tab', {name: 'Consistency', exact: true}).click();
  await expect(page.getByText('Every visit counts.', {exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Previous month', exact: true}).click();
  await page.getByRole('button', {name: 'Next month', exact: true}).click();
});

for (const name of ["  José 李  ", "", "   ", "Alex".repeat(12) + "Li"]) {
  test(`optional name greeting persists: ${JSON.stringify(name)}`, async ({
    page,
  }) => {
    const email = `name-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
    const greeting = name.trim() ? `Hi, ${name.trim()}!` : "Welcome back!";
    await page.goto("/");
    await expect(
      page.getByLabel("Name (optional)", { exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "New here? Create an account", exact: true })
      .click();
    const input = page.getByLabel("Name (optional)", { exact: true });
    await expect(input).toHaveAttribute("maxlength", "50");
    await input.fill(name);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByLabel("Password", { exact: true })
      .fill("correct horse battery staple");
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(page.getByText(greeting, { exact: true })).toBeVisible();
    await expect(page.getByText(email, { exact: true })).toHaveCount(0);
    await page.reload();
    const greetingText = page.getByText(greeting, { exact: true });
    await expect(greetingText).toBeVisible();
    const bounds = await greetingText.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await page.getByRole("tab", { name: "You", exact: true }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(
      page.getByLabel("Name (optional)", { exact: true }),
    ).toHaveCount(0);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByLabel("Password", { exact: true })
      .fill("correct horse battery staple");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText(greeting, { exact: true })).toBeVisible();
  });
}
