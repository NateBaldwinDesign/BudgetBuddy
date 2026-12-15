import { expect, test, type Page } from '@playwright/test';
import { type FakeSheet, reconnect, useFakeGoogle as installFakeGoogle } from './fakeGoogle.js';

const dates = [
  '2027-01-01',
  '2027-01-15',
  '2027-01-29',
  '2027-02-12',
  '2027-02-26',
  '2027-03-12',
  '2027-03-26',
  '2027-04-09',
  '2027-04-23',
  '2027-05-07',
  '2027-05-21',
  '2027-06-04',
  '2027-06-18',
  '2027-07-02',
  '2027-07-16',
  '2027-07-30',
  '2027-08-13',
  '2027-08-27',
  '2027-09-10',
  '2027-09-24',
  '2027-10-08',
  '2027-10-22',
  '2027-11-05',
  '2027-11-19',
  '2027-12-03',
  '2027-12-17',
  '2027-12-31',
];

function seed(sheet: FakeSheet, title: string, cells: Record<string, unknown>) {
  const rows = sheet.tabs.get(title);
  if (!rows) throw new Error(`Missing fake tab ${title}`);
  const values: Record<string, unknown> = {
    Updated: '2026-12-14T10:00:00.000Z',
    'Updated By': 'test@example.com',
    Deleted: false,
    ...cells,
  };
  rows.push((rows[0] ?? []).map((header) => values[String(header)] ?? ''));
}

async function openCalendar(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-14T10:00:00'));
  // All external requests are blocked unless a fake Google handler below answers them.
  await page.route('https://**/*', (route) => route.abort());
  const sheet = await installFakeGoogle(page, 'test@example.com');
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect.poll(() => sheet.rows('Pay Periods').length).toBeGreaterThanOrEqual(13);
  await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
  const sourceId = sheet.rows('Income')[0]?.[0];
  if (!sourceId) throw new Error('The fake budget is missing its paycheck source');
  seed(sheet, 'Categories', { ID: 'home', Name: 'Home' });
  seed(sheet, 'Pay Periods', {
    ID: 'pay-2026-12-04',
    'Paycheck Date': '2026-12-04',
    'End Date': '2026-12-17',
    Status: 'Open',
  });
  seed(sheet, 'Income Received', {
    ID: 'salary_2026-12-04',
    'Source ID': sourceId,
    Name: 'Paycheck',
    Source: 'Paycheck',
    Date: '2026-12-04',
    'Pay Period': 'pay-2026-12-04',
    Expected: 3200,
    Actual: 3200,
    'Received?': true,
  });
  seed(sheet, 'Bills', {
    ID: 'internet',
    'Name / Company': 'Internet',
    Type: 'Bill',
    'Category ID': 'home',
    'Fixed or Estimated': 'Fixed',
    Amount: 75,
    'Auto Pay?': false,
    'Grace Days': 0,
    'Schedule Details': JSON.stringify({ kind: 'monthlyOnDay', day: 20 }),
    Active: true,
  });
  seed(sheet, 'Scheduled Bills', {
    ID: 'internet_2026-12-20',
    'Item ID': 'internet',
    Kind: 'Bill',
    Name: 'Internet',
    'Category ID': 'home',
    'Due Date': '2026-12-20',
    'Original Due Date': '2026-12-20',
    'Pay Period': 'pay-2026-12-04',
    'Planned Amount': 75,
    'Paid?': true,
    'Date Paid': '2026-12-10',
    'Actual Amount': 75,
    Locked: true,
  });
  seed(sheet, 'Purchases', {
    ID: 'food',
    Date: '2026-12-10',
    Amount: 40,
    'Pay Period': 'pay-2026-12-04',
  });
  await page.goto('./#/more/pay-calendar');
  await page.reload();
  await reconnect(page);
  await expect.poll(() => sheet.rows('Pay Periods').length).toBeGreaterThanOrEqual(14);
  await expect.poll(() => sheet.rows('Scheduled Bills').length).toBeGreaterThan(1);
  await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Pay calendar' })).toBeVisible();
  return sheet;
}

test('next-year review, cancel, offline save and reimport keep existing spreadsheet budgets intact', async ({
  page,
  context,
}) => {
  const sheet = await openCalendar(page);
  const existing = structuredClone(
    ['Pay Periods', 'Scheduled Bills', 'Income Received', 'Purchases'].map((tab) => ({
      tab,
      rows: sheet.rows(tab),
    })),
  );
  await page.getByLabel('Paydays', { exact: true }).fill(dates.join('\n'));
  await page.getByRole('button', { name: 'Review calendar' }).click();
  await expect(page.getByRole('heading', { name: 'Review 2027 calendar' })).toBeFocused();
  await page.getByRole('button', { name: 'Cancel review' }).click();
  await expect(page.getByRole('button', { name: 'Review calendar' })).toBeFocused();
  for (const { tab, rows } of existing) expect(sheet.rows(tab)).toEqual(rows);

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Review calendar' }).click();
  await page.getByRole('button', { name: 'Save reviewed calendar' }).click();
  await expect(
    page.getByText('Calendar saved on this device. Existing budgets were not changed.'),
  ).toBeVisible();
  for (const { tab, rows } of existing) expect(sheet.rows(tab)).toEqual(rows);
  await context.setOffline(false);
  await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
  await expect.poll(() => sheet.rows('Pay Periods').length).toBe(29);
  for (const { tab, rows } of existing) {
    const currentRows = sheet.rows(tab);
    for (const row of rows)
      expect(currentRows.find((current) => current[0] === row[0])).toEqual(row);
    const ids = currentRows.map((row) => row[0]);
    expect(new Set(ids).size).toBe(ids.length);
  }
  await page.getByRole('button', { name: 'Review calendar' }).click();
  await expect(
    page.getByText('These paydays already match. There is nothing to change.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save reviewed calendar' })).toHaveCount(0);
});

test('changing a budgeted future payday is blocked without touching the fake sheet', async ({
  page,
}) => {
  const sheet = await openCalendar(page);
  const before = structuredClone([...sheet.tabs]);
  const shifted = dates.map((date) => (date === '2027-01-15' ? '2027-01-16' : date));
  await page.getByLabel('Paydays', { exact: true }).fill(shifted.join('\n'));
  await page.getByRole('button', { name: 'Review calendar' }).click();
  await expect(
    page.getByText(/Nothing will change. These paychecks need separate attention/),
  ).toBeVisible();
  await expect(page.getByText(/2027-01-15 has an existing budget/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save reviewed calendar' })).toHaveCount(0);
  expect([...sheet.tabs]).toEqual(before);
});
