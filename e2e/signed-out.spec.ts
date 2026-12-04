import { expect, test } from '@playwright/test';

// What a brand-new user (and App Review) sees first: the sign-in screen, outside the app's navigation.
test('sign-in screen renders without crashing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByText('Create account').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Sign in').first()).toBeVisible();
  expect(errors).toEqual([]);
});
