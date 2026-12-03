import type { ImportReviewData } from '../../functions/buildImportReview';

export const SAMPLE_CATEGORIES = [
  { id: 'c-internet', name: 'Internet' },
  { id: 'c-groceries', name: 'Groceries' },
  { id: 'c-misc', name: 'Misc' },
];

export const SAMPLE_REVIEW: ImportReviewData = {
  bills: [
    {
      key: 'fiber co|internet|0',
      name: 'Fiber Co',
      categoryName: 'Internet',
      amountCents: 8000,
      amountKind: 'fixed',
      autoPay: true,
      schedule: { kind: 'monthlyOnDay', day: 23 },
      isSelected: true,
      alreadyExists: false,
    },
    {
      key: 'gym|fitness|0',
      name: 'Gym',
      categoryName: 'Fitness',
      amountCents: 2000,
      amountKind: 'estimated',
      autoPay: false,
      schedule: { kind: 'monthlyOnDay', day: 10 },
      isSelected: false,
      alreadyExists: true,
    },
  ],
  limits: [{ categoryName: 'Groceries', amountCents: 100000 }],
  planned: [
    { key: 'date night|misc|0', name: 'Date night', categoryName: 'Misc', amountCents: 10000 },
  ],
  locations: [{ nickname: 'Checking', balanceCents: 250000, alreadyExists: true }],
  categoryMatches: {
    Internet: 'c-internet',
    Fitness: null,
    Groceries: 'c-groceries',
    Misc: 'c-misc',
  },
  unknownCategoryNames: ['Fitness'],
  warnings: [],
};
