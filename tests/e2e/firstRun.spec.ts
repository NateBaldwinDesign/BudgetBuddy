import { expect, test } from '@playwright/test';
import { useFakeGoogle } from './fakeGoogle.js';

test('first run: sign in, create a budget, and land on this paycheck', async ({ page }) => {
  await useFakeGoogle(page);
  await page.goto('./');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Budget Buddy' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Getting started' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();

  await page.goto('./#/paycheck');
  await expect(page.getByRole('navigation', { name: 'Pay periods' })).toBeVisible();
  await expect(page.getByText('$3,200.00').first()).toBeVisible();
});
