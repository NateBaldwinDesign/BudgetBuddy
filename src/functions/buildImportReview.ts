import { guessSchedulesFromHistory, type GuessedBill } from './guessSchedulesFromHistory';
import { mapCategoryNames } from './mapCategoryNames';
import type { LegacyPeriod } from './parseLegacyPeriodCsv';

export interface LoadedTab {
  fileName: string;
  period: LegacyPeriod;
}

export interface ReviewBill extends GuessedBill {
  /** Checked by default unless a bill with this name is already in the app. */
  isSelected: boolean;
  alreadyExists: boolean;
}

export interface ReviewPlannedItem {
  key: string;
  name: string;
  categoryName: string;
  amountCents: number;
}

export interface ImportReviewData {
  bills: ReviewBill[];
  limits: { categoryName: string; amountCents: number }[];
  planned: ReviewPlannedItem[];
  locations: { nickname: string; balanceCents: number; alreadyExists: boolean }[];
  /** Every category name found, matched to an existing category id (or null). */
  categoryMatches: Record<string, string | null>;
  unknownCategoryNames: string[];
  warnings: string[];
}

export interface BuildImportReviewInput {
  tabs: readonly LoadedTab[];
  existingBillNames: readonly string[];
  existingLocationNicknames: readonly string[];
  categories: readonly { id: string; name: string }[];
}

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

const latestDate = (period: LegacyPeriod) =>
  period.bills.reduce((latest, bill) => (bill.date > latest ? bill.date : latest), '');

/** Turns parsed old pay-period tabs into a list of things we can choose to import. */
export function buildImportReview({
  tabs,
  existingBillNames,
  existingLocationNicknames,
  categories,
}: BuildImportReviewInput): ImportReviewData {
  const periods = tabs.map((tab) => tab.period);
  const latest = [...periods].sort((first, second) =>
    latestDate(second).localeCompare(latestDate(first)),
  )[0];
  const billNames = new Set(existingBillNames.map(normalize));
  const locationNames = new Set(existingLocationNicknames.map(normalize));

  const bills = guessSchedulesFromHistory(periods).map((bill) => {
    const alreadyExists = billNames.has(normalize(bill.name));
    return { ...bill, isSelected: !alreadyExists, alreadyExists };
  });
  const limits = latest?.limits ?? [];
  const planned = (latest?.planned ?? []).map((item, index, all) => {
    const base = `${normalize(item.name)}|${normalize(item.categoryName)}`;
    const repeat = all
      .slice(0, index)
      .filter(
        (other) => `${normalize(other.name)}|${normalize(other.categoryName)}` === base,
      ).length;
    const { name, categoryName, amountCents } = item;
    return { key: `${base}|${repeat}`, name, categoryName, amountCents };
  });
  const locations = (latest?.locations ?? []).map((location) => ({
    ...location,
    alreadyExists: locationNames.has(normalize(location.nickname)),
  }));

  const names = [...new Set([...bills, ...limits, ...planned].map((item) => item.categoryName))];
  const categoryMatches = mapCategoryNames(names, categories);
  return {
    bills,
    limits,
    planned,
    locations,
    categoryMatches,
    unknownCategoryNames: names.filter((name) => categoryMatches[name] === null),
    warnings: tabs.flatMap((tab) =>
      tab.period.warnings.map((warning) => `${tab.fileName}: ${warning}`),
    ),
  };
}
