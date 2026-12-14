import { expect, test } from '@playwright/test';
import { useConnectedBudget, useFakeGoogle } from './fakeGoogle.js';

test('app loads with its name, home page, and main navigation', async ({ page }) => {
  await useFakeGoogle(page);
  await useConnectedBudget(page);
  await page.goto('./');
  await expect(page.getByRole('banner')).toContainText('Budget Buddy');
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();
  await page.getByRole('link', { name: 'Allowances' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Allowances' })).toBeVisible();
});
