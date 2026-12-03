import { expect, test } from '@playwright/test';

test('app loads with its name, home page, and main navigation', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('banner')).toContainText('Budget Buddy');
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  await page.getByRole('link', { name: 'Spending' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Spending' })).toBeVisible();
});
