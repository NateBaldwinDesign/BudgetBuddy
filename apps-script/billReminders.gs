/**
 * Budget Buddy — bill reminder emails.
 *
 * Every morning this emails you a list of bills that are NOT on auto-pay, aren't paid yet,
 * and are due within the next few days. If nothing is due, no email is sent.
 * Setup steps are in apps-script/README.md.
 */

// ---- Change these two lines ----
var REMINDER_EMAILS = ['you@example.com', 'partner@example.com'];
var REMINDER_DAYS_AHEAD = 3;
// --------------------------------

var REMINDER_HOUR = 7;
var MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
var DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
var TRUE_WORDS = ['true', 'yes', 'y', 'x', '✓', '1'];

/** Run this once to turn on the daily email. Running it again won't add a second one. */
function setUpDailyReminder() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'sendBillReminders') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('sendBillReminders').timeBased().everyDays(1).atHour(REMINDER_HOUR).create();
}

/** Run this once to turn the daily email off. */
function turnOffDailyReminder() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'sendBillReminders') ScriptApp.deleteTrigger(trigger);
  });
}

/** Checks the sheet and sends the email (if anything is due). Runs every morning. */
function sendBillReminders() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  var timeZone = spreadsheet.getSpreadsheetTimeZone();
  var today = Utilities.formatDate(new Date(), timeZone, 'yyyy-MM-dd');
  var occurrences = readTab(spreadsheet, 'Scheduled Bills', timeZone);
  var autoPayItemIds = findAutoPayItemIds(
    readTab(spreadsheet, 'Bills', timeZone).concat(readTab(spreadsheet, 'Debts', timeZone)),
  );
  var bills = findBillsToRemind(occurrences, autoPayItemIds, today, REMINDER_DAYS_AHEAD);
  if (bills.length === 0) return;
  var email = buildReminderEmail(bills);
  MailApp.sendEmail(REMINDER_EMAILS.join(','), email.subject, email.body);
}

/** Reads a tab into one object per row, keyed by the header row (so column order doesn't matter). */
function readTab(spreadsheet, title, timeZone) {
  var sheet = spreadsheet.getSheetByName(title);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0] || [];
  return values.slice(1).map(function (cells) {
    var row = {};
    headers.forEach(function (header, index) {
      var value = cells[index];
      row[String(header).trim()] =
        value instanceof Date ? Utilities.formatDate(value, timeZone, 'yyyy-MM-dd') : value;
    });
    return row;
  });
}

function findAutoPayItemIds(items) {
  var ids = new Set();
  items.forEach(function (item) {
    if (isTrue(item['Auto Pay?']) && !isTrue(item['Deleted'])) ids.add(String(item['ID']));
  });
  return ids;
}

/** Unpaid, manual (not auto-pay) bills due from today through `daysAhead` days from now. */
function findBillsToRemind(occurrences, autoPayItemIds, today, daysAhead) {
  var lastDay = addDays(today, daysAhead);
  return occurrences
    .map(function (row) {
      var actual = toCents(row['Actual Amount']);
      return {
        row: row,
        bill: {
          name: String(row['Name'] || '').trim(),
          dueDate: toPlainDate(row['Due Date']),
          amountCents: actual === null ? toCents(row['Planned Amount']) || 0 : actual,
        },
      };
    })
    .filter(function (entry) {
      var row = entry.row;
      var dueDate = entry.bill.dueDate;
      return (
        entry.bill.name !== '' &&
        dueDate !== null &&
        dueDate >= today &&
        dueDate <= lastDay &&
        !isTrue(row['Paid?']) &&
        !isTrue(row['Deleted']) &&
        !isTrue(row['Payoff Planned?']) &&
        !autoPayItemIds.has(String(row['Item ID']))
      );
    })
    .map(function (entry) {
      return entry.bill;
    })
    .sort(function (a, b) {
      return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.name.localeCompare(b.name);
    });
}

function buildReminderEmail(bills) {
  var subject =
    'Budget Buddy: ' +
    bills.length +
    (bills.length === 1 ? ' bill' : ' bills') +
    ' to pay by hand soon';
  var lines = bills.map(function (bill) {
    return (
      '• ' + bill.name + ' — ' + formatMoney(bill.amountCents) + ' — due ' + formatDay(bill.dueDate)
    );
  });
  var body =
    'These bills aren’t on auto-pay and still need paying:\n\n' +
    lines.join('\n') +
    '\n\nOnce they’re paid, mark them paid in Budget Buddy.';
  return { subject: subject, body: body };
}

function isTrue(value) {
  if (value === true) return true;
  return TRUE_WORDS.indexOf(String(value).trim().toLowerCase()) !== -1;
}

function toCents(value) {
  if (typeof value === 'number') return Math.round(value * 100);
  var text = String(value === undefined || value === null ? '' : value).replace(/[$,\s]/g, '');
  if (text === '' || isNaN(Number(text))) return null;
  return Math.round(Number(text) * 100);
}

function toPlainDate(value) {
  var text = String(value === undefined || value === null ? '' : value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  var match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  return match[3] + '-' + ('0' + match[1]).slice(-2) + '-' + ('0' + match[2]).slice(-2);
}

function toUtcDate(plainDate) {
  var parts = plainDate.split('-').map(Number);
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}

function addDays(plainDate, days) {
  var date = toUtcDate(plainDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatMoney(cents) {
  var dollars = (Math.abs(cents) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (cents < 0 ? '−$' : '$') + dollars;
}

function formatDay(plainDate) {
  var date = toUtcDate(plainDate);
  return (
    DAY_NAMES[date.getUTCDay()] + ', ' + MONTH_NAMES[date.getUTCMonth()] + ' ' + date.getUTCDate()
  );
}
