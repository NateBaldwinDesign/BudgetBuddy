import { expect, test, type Page } from '@playwright/test';
import { reconnect, useFakeGoogle as installFakeGoogle, type FakeSheet } from './fakeGoogle.js';

function readRows(sheet: FakeSheet, title: string): Record<string, unknown>[] {
  const table = sheet.tabs.get(title);
  const headers = table?.[0];
  if (!table || !headers) throw new Error(`Missing fake tab ${title}`);
  return table
    .slice(1)
    .map((cells) =>
      Object.fromEntries(headers.map((header, index) => [String(header), cells[index]])),
    );
}

async function startBudget(page: Page) {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await page.route('https://**/*', (route) => route.abort());
  const sheet = await installFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
  return sheet;
}

async function addMiniBudget(page: Page) {
  await page.goto('./#/allowances');
  await page.getByRole('button', { name: 'Add an allowance' }).click();
  const form = page.getByRole('dialog', { name: 'Add an allowance' });
  await form.getByText('Mini budget', { exact: true }).click();
  await form.getByRole('textbox', { name: 'Name' }).fill('Holiday');
  await form.getByLabel('Start date').fill('2026-12-01');
  await form.getByLabel(/End date/).fill('2027-02-28');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Holiday' })).toBeVisible();
  await page.getByRole('button', { name: 'Add a group', exact: true }).click();
  const group = page.getByRole('dialog', { name: 'Add a group', exact: true });
  await group.getByRole('textbox', { name: 'Name', exact: true }).fill('Gifts');
  await group.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Add a line to Gifts', exact: true }).click();
  const line = page.getByRole('dialog');
  await line.getByRole('textbox', { name: 'Name', exact: true }).fill('Recipient');
  await line.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(line).toHaveCount(0);
  return page.url();
}

async function allocate(page: Page, budgetUrl: string, paycheck: RegExp, amount: string) {
  await page.goto(budgetUrl);
  await page.getByRole('button', { name: 'Add money', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add money', exact: true });
  await expect(form).toBeVisible();
  await form.getByRole('button', { name: /Paycheck/ }).click();
  await page.getByRole('option', { name: paycheck }).click();
  await form.getByRole('textbox', { name: 'Amount', exact: true }).fill(amount);
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toHaveCount(0);
}

async function buy(page: Page, amount: string) {
  await page.goto('./#/paycheck');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Purchase', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Log a purchase' });
  await form.getByRole('textbox', { name: 'Amount', exact: true }).fill(amount);
  await form.getByLabel('Date', { exact: true }).fill('2026-12-20');
  await form.getByText('Holiday', { exact: true }).click();
  await form.getByRole('button', { name: /What’s it for\?/ }).click();
  await page.getByRole('option', { name: 'Gifts · Recipient', exact: true }).click();
  await form.getByRole('button', { name: 'Save purchase' }).click();
  await expect(form).toHaveCount(0);
}

function summary(page: Page) {
  return page.getByRole('region', { name: 'Pay period summary', exact: true });
}

test('we plan Christmas as a mini budget, fund it, and log a gift to a line', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await installFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();

  // Create the mini budget.
  await page.goto('./#/allowances');
  await page.getByRole('button', { name: 'Add an allowance' }).click();
  const addSheet = page.getByRole('dialog', { name: 'Add an allowance' });
  await addSheet.getByText('Mini budget', { exact: true }).click();
  await addSheet.getByRole('textbox', { name: 'Name' }).fill('Christmas');
  await addSheet.getByLabel('Start date').fill('2026-12-01');
  await addSheet.getByLabel(/End date/).fill('2026-12-24');
  await addSheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Christmas' })).toBeVisible();

  // Plan: one group with one line.
  await page.getByRole('button', { name: 'Add a group' }).click();
  const groupSheet = page.getByRole('dialog', { name: 'Add a group' });
  await groupSheet.getByRole('textbox', { name: 'Name' }).fill('Kids');
  await groupSheet.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Add a line to Kids' }).click();
  const lineSheet = page.getByRole('dialog');
  await lineSheet.getByRole('textbox', { name: 'Name' }).fill('Ava');
  await lineSheet.getByRole('button', { name: 'Save' }).click();
  const planned = page.getByRole('textbox', { name: 'Ava planned' });
  await planned.fill('100.00');
  await planned.blur();

  // Money in from this paycheck.
  await page.getByRole('button', { name: 'Add money' }).click();
  const moneySheet = page.getByRole('dialog', { name: 'Add money' });
  await moneySheet.getByRole('button', { name: /Paycheck/ }).click();
  await page.getByRole('option', { name: /Dec 18 paycheck/ }).click();
  await moneySheet.getByRole('textbox', { name: 'Amount' }).fill('150.00');
  await moneySheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('list', { name: 'Money in' })).toContainText('$150.00');

  // Log a gift to Ava from the paycheck's Add menu (paychecks start Dec 18).
  await page.clock.setFixedTime(new Date('2026-12-19T10:00:00'));
  await page.goto('./#/paycheck/allowances');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Purchase' }).click();
  const purchaseSheet = page.getByRole('dialog', { name: 'Log a purchase' });
  await purchaseSheet.getByRole('textbox', { name: 'Amount' }).fill('40.00');
  await purchaseSheet.getByLabel('Date').fill('2026-12-19');
  await purchaseSheet.getByText('Christmas', { exact: true }).click();
  await purchaseSheet.getByRole('button', { name: /What’s it for\?/ }).click();
  await page.getByRole('option', { name: 'Kids · Ava' }).click();
  await purchaseSheet.getByRole('button', { name: 'Save purchase' }).click();
  await expect(purchaseSheet).toHaveCount(0);

  // The gift counts on the mini budget, and the simple view shows it.
  await page.getByRole('button', { name: 'Open Christmas' }).click();
  await page.getByRole('tab', { name: 'Simple view' }).click();
  const kids = page.getByRole('region', { name: 'Kids' });
  await expect(kids.getByText('$40.00 spent of $100.00').first()).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Simple view' }).click();
  await expect(page.getByRole('region', { name: 'Totals' })).toContainText('$110.00');
});

test('future funding never reimburses this paycheck after saving and reload', async ({ page }) => {
  const sheet = await startBudget(page);
  const budgetUrl = await addMiniBudget(page);
  const target = page.getByRole('textbox', { name: 'Spending target', exact: true });
  await target.fill('1500.00');
  await target.blur();
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await buy(page, '370.00');
  await expect(summary(page).getByText('$2,830.00', { exact: true }).first()).toBeVisible();

  await allocate(page, budgetUrl, /Jan 1 paycheck/, '500.00');
  await expect
    .poll(() => readRows(sheet, 'Mini Budget Funding').filter((row) => !row.Deleted).length)
    .toBe(1);
  await page.goto('./#/paycheck');
  await expect(summary(page).getByText('$2,830.00', { exact: true }).first()).toBeVisible();
  await page.reload();
  await reconnect(page);
  await expect(summary(page).getByText('$2,830.00', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Next pay period' }).click();
  await expect(summary(page).getByText('$5,530.00', { exact: true }).first()).toBeVisible();
  await expect(summary(page).getByText('-$500.00', { exact: true })).toBeVisible();
  expect(readRows(sheet, 'Mini Budget Funding').find((row) => !row.Deleted)).toMatchObject({
    'Pay Period': 'pay-2027-01-01',
    Amount: 500,
  });
});

test('linked savings count once and unlinking preserves spent savings across reload', async ({
  page,
}) => {
  const sheet = await startBudget(page);
  await page.goto('./#/savings');
  await page.getByRole('button', { name: 'Add a goal' }).click();
  const goal = page.getByRole('dialog');
  await goal.getByRole('textbox', { name: 'Name', exact: true }).fill('Holiday savings');
  await goal.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(goal).toHaveCount(0);
  const budgetUrl = await addMiniBudget(page);
  await page.getByRole('button', { name: 'Link savings goal', exact: true }).click();
  const link = page.getByRole('dialog', { name: 'Link savings goal', exact: true });
  await expect(link).toBeVisible();
  await link.getByRole('button', { name: /Dedicated savings goal/ }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.getByRole('option', { name: /Holiday savings/ }).click();
  await link.getByRole('button', { name: 'Link savings goal', exact: true }).click();
  await expect(link).toHaveCount(0);

  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await allocate(page, budgetUrl, /Dec 18 paycheck/, '500.00');
  await buy(page, '100.00');
  await expect(summary(page).getByText('$2,700.00', { exact: true }).first()).toBeVisible();
  await summary(page)
    .getByRole('button', { name: /Still to do/ })
    .click();
  await summary(page)
    .getByRole('region', { name: 'Savings to transfer' })
    .getByRole('button', { name: /Holiday savings/ })
    .click();
  const transfer = page.getByRole('dialog', { name: 'Review savings' });
  await transfer.getByRole('radio', { name: /Planned/ }).press('ArrowRight');
  await expect(transfer.getByRole('radio', { name: 'Transferred', exact: true })).toBeChecked();
  await transfer.getByRole('button', { name: 'Save transfer' }).click();
  await expect(transfer).toHaveCount(0);
  await page.goto('./#/savings');
  await expect(page.getByText('$400.00 saved', { exact: true })).toBeVisible();

  await page.goto(budgetUrl);
  await page.getByRole('button', { name: 'Unlink savings goal', exact: true }).click();
  const unlink = page.getByRole('dialog', { name: 'Unlink savings goal', exact: true });
  await unlink.getByRole('button', { name: 'Unlink savings goal', exact: true }).click();
  await expect(unlink).toHaveCount(0);
  await buy(page, '50.00');
  await expect(summary(page).getByText('$2,650.00', { exact: true }).first()).toBeVisible();
  await page.reload();
  await reconnect(page);
  await expect(summary(page).getByText('$2,650.00', { exact: true }).first()).toBeVisible();
  await page.goto('./#/savings');
  await expect(page.getByText('$400.00 saved', { exact: true })).toBeVisible();
  await expect.poll(() => readRows(sheet, 'Savings Plans').length).toBe(1);
  expect(readRows(sheet, 'Savings Plans')[0]).toMatchObject({ Amount: 500 });
  expect(
    readRows(sheet, 'Savings Activity')
      .filter((row) => !row.Deleted && Number(row.Amount) < 0)
      .reduce((sum, row) => sum + Number(row.Amount), 0),
  ).toBe(-100);
});

test('releasing carried reserve credits one paycheck once after offline retry and reload', async ({
  page,
  context,
}) => {
  const sheet = await startBudget(page);
  const budgetUrl = await addMiniBudget(page);
  await allocate(page, budgetUrl, /Dec 18 paycheck/, '500.00');
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await buy(page, '100.00');
  await expect(summary(page).getByText('$2,700.00', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();

  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00'));
  await page.reload();
  await reconnect(page);
  const ended = page.getByRole('dialog', { name: 'Dec 18 – Dec 31 is done' });
  await ended.getByRole('radio', { name: 'Roll over', exact: true }).press('ArrowLeft');
  await expect(ended.getByRole('radio', { name: 'Leave it', exact: true })).toBeChecked();
  await ended.getByRole('button', { name: /^(Done|Continue anyway)$/ }).click();
  await expect(ended).toHaveCount(0);
  await expect
    .poll(
      () =>
        readRows(sheet, 'Pay Periods').find((row) => row.ID === 'pay-2026-12-18')?.[
          'Leftover Choice'
        ],
    )
    .toBe('Left');
  await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
  await page.goto(budgetUrl);
  await page.getByRole('button', { name: 'Release reserved money', exact: true }).click();
  const release = page.getByRole('dialog', { name: 'Release reserved money', exact: true });
  await release.getByRole('textbox', { name: 'Amount to release', exact: true }).fill('80.00');
  await release.getByLabel('Release date', { exact: true }).fill('2027-01-02');
  await release.getByRole('button', { name: /Destination paycheck/ }).click();
  await page.getByRole('option', { name: /Jan 1 paycheck/ }).click();
  await context.setOffline(true);
  await release.getByRole('button', { name: 'Release reserved money', exact: true }).click();
  await expect(release).toHaveCount(0);
  await expect(page.getByRole('status').getByText('Waiting to sync')).toBeVisible();
  await context.setOffline(false);
  await expect.poll(() => readRows(sheet, 'Mini Budget Releases').length).toBe(1);
  await page.goto('./#/paycheck');
  await expect(summary(page).getByText('$3,280.00', { exact: true }).first()).toBeVisible();
  await expect(summary(page).getByText('Released reserve', { exact: true })).toBeVisible();
  await page.reload();
  await reconnect(page);
  await expect(summary(page).getByText('$3,280.00', { exact: true }).first()).toBeVisible();
  expect(readRows(sheet, 'Mini Budget Releases')).toHaveLength(1);
  expect(readRows(sheet, 'Mini Budget Releases')[0]).toMatchObject({
    'Pay Period': 'pay-2027-01-01',
    Amount: 80,
  });
  expect(readRows(sheet, 'Mini Budget Funding').find((row) => !row.Deleted)?.Amount).toBe(500);
  await page.goto(budgetUrl);
  await page.getByRole('tab', { name: 'Simple view', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Totals', exact: true })).toContainText('$320.00');
});
