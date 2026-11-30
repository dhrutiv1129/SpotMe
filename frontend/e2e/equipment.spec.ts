import {test, expect} from '@playwright/test';
import type {Page} from '@playwright/test';

test.beforeEach(async ({page}) => {
  // Mock only HTTP so the tests use the real screens and device storage
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown;
    if (path === '/api/auth/login') {
      const {email} = route.request().postDataJSON();
      body = {token: 'test-session', user: {id: email === 'first@example.com' ? 1 : 2, email}};
    } else if (path === '/api/auth/me') {
      body = {id: 1, email: 'first@example.com'};
    } else if (path === '/api/auth/logout') {
      await route.fulfill({status: 204});
      return;
    } else if (path === '/api/exercises') {
      body = [{id: 1, name: 'Goblet squat', muscleGroup: 'quads',
        requiredEquipment: ['bodyweight', 'dumbbell', 'bench'], difficulty: 'BEGINNER',
        bodyweight: false, instructions: 'Hold one dumbbell at your chest.'}];
    } else if (path === '/api/workouts') {
      body = [];
    } else {
      throw new Error(`Unexpected API request: ${route.request().method()} ${path}`);
    }
    await route.fulfill({json: body});
  });
  await page.goto('/');
  await signIn(page, 'first@example.com');
});

async function signIn(page: Page, email: string) {
  await page.getByLabel('Email', {exact: true}).fill(email);
  await page.getByLabel('Password', {exact: true}).fill('password-for-ui-tests');
  await page.getByRole('button', {name: 'Sign in', exact: true}).click();
  await page.getByRole('tab', {name: 'You', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Your setup', exact: true})).toBeVisible();
}

async function openEquipment(page: Page) {
  await page.getByRole('button', {name: 'Edit gym equipment', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Save gym setup', exact: true})).toBeVisible();
}

test('Cancel discards edits and Save persists equipment and the beginner filter after reload', async ({page}) => {
  await openEquipment(page);
  const save = page.getByRole('button', {name: 'Save gym setup', exact: true});
  const bench = page.getByRole('checkbox', {name: 'bench', exact: true});
  const beginner = page.getByRole('checkbox', {name: 'Beginner alternatives only', exact: true});
  await expect(save).toBeDisabled();
  await bench.click();
  await beginner.click();
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  await openEquipment(page);
  await expect(bench).not.toBeChecked();
  await expect(beginner).not.toBeChecked();
  await expect(save).toBeDisabled();
  await bench.click();
  await beginner.click();
  await save.click();
  await expect(save).toBeHidden();
  await page.reload();
  await page.getByRole('tab', {name: 'You', exact: true}).click();
  await openEquipment(page);
  await expect(bench).toBeChecked();
  await expect(beginner).toBeChecked();
  await expect(save).toBeDisabled();
});

test('switching accounts does not share equipment settings', async ({page}) => {
  await openEquipment(page);
  await page.getByRole('checkbox', {name: 'bench', exact: true}).click();
  await page.getByRole('button', {name: 'Save gym setup', exact: true}).click();
  await page.getByRole('button', {name: 'Sign out', exact: true}).click();
  await signIn(page, 'second@example.com');
  await openEquipment(page);
  await expect(page.getByRole('checkbox', {name: 'bench', exact: true})).not.toBeChecked();
  await page.getByRole('button', {name: 'Cancel', exact: true}).click();
  await page.getByRole('button', {name: 'Sign out', exact: true}).click();
  await signIn(page, 'first@example.com');
  await openEquipment(page);
  await expect(page.getByRole('checkbox', {name: 'bench', exact: true})).toBeChecked();
});

test('saving an empty selection does not restore the defaults', async ({page}) => {
  await openEquipment(page);
  await page.getByRole('checkbox', {name: 'bodyweight', exact: true}).click();
  await page.getByRole('checkbox', {name: 'dumbbell', exact: true}).click();
  await page.getByRole('button', {name: 'Save gym setup', exact: true}).click();
  await expect(page.getByText('No equipment selected', {exact: true})).toBeVisible();
  await page.reload();
  await page.getByRole('tab', {name: 'You', exact: true}).click();
  await openEquipment(page);
  await expect(page.getByRole('checkbox', {checked: true})).toHaveCount(0);
});

test('a failed save keeps edits available for retry', async ({page}) => {
  // Simulate full device storage without changing application code
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.startsWith('spotme-equipment-v1-')) throw new Error('Storage full');
      return write.call(this, key, value);
    };
    (window as unknown as {restoreEquipmentStorage: () => void}).restoreEquipmentStorage = () => {
      Storage.prototype.setItem = write;
    };
  });
  await openEquipment(page);
  await page.getByRole('checkbox', {name: 'bench', exact: true}).click();
  await page.getByRole('button', {name: 'Save gym setup', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('Your choices are still here');
  await expect(page.getByRole('checkbox', {name: 'bench', exact: true})).toBeChecked();
  await expect(page.getByRole('button', {name: 'Cancel', exact: true})).toBeEnabled();
  await page.evaluate(() => {
    (window as unknown as {restoreEquipmentStorage: () => void}).restoreEquipmentStorage();
  });
  await page.getByRole('button', {name: 'Save gym setup', exact: true}).click();
  await openEquipment(page);
  await expect(page.getByRole('checkbox', {name: 'bench', exact: true})).toBeChecked();
});
