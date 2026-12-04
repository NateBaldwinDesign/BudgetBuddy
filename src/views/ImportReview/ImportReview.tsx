import { useState } from 'react';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { Select } from '../../components/Select';
import type { ImportChoices } from '../../data/stores/importActions';
import type { ImportReviewData } from '../../functions/buildImportReview';
import { describeSchedule } from '../../functions/describeSchedule';
import { formatMoney } from '../../functions/formatMoney';
import './ImportReview.css';

export interface ImportReviewProps {
  review: ImportReviewData;
  categories: readonly { id: string; name: string }[];
  onImport: (choices: ImportChoices) => void;
  isPending?: boolean;
}

const CREATE_NEW = 'create-new';

const toggle = (set: ReadonlySet<string>, key: string, isSelected: boolean) => {
  const next = new Set(set);
  if (isSelected) next.add(key);
  else next.delete(key);
  return next;
};

/** Lets us check which bills, limits, and balances from old tabs to bring in. */
export function ImportReview({ review, categories, onImport, isPending }: ImportReviewProps) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () =>
      new Set([
        ...review.bills.filter((bill) => bill.isSelected).map((bill) => `bill:${bill.key}`),
        ...review.limits.map((limit) => `limit:${limit.categoryName}`),
        ...review.locations.map((location) => `location:${location.nickname}`),
      ]),
  );
  const [matches, setMatches] = useState(review.categoryMatches);
  const isChecked = (key: string) => selected.has(key);
  const check = (key: string) => (isSelected: boolean) =>
    setSelected((current) => toggle(current, key, isSelected));

  const choices: ImportChoices = {
    bills: review.bills
      .filter((bill) => isChecked(`bill:${bill.key}`))
      .map(({ key, name, categoryName, amountCents, amountKind, autoPay, schedule }) => ({
        key,
        name,
        categoryName,
        amountCents,
        amountKind,
        autoPay,
        schedule,
      })),
    limits: review.limits.filter((limit) => isChecked(`limit:${limit.categoryName}`)),
    planned: review.planned
      .filter((item) => isChecked(`planned:${item.key}`))
      .map(({ name, categoryName, amountCents }) => ({ name, categoryName, amountCents })),
    locations: review.locations
      .filter((location) => isChecked(`location:${location.nickname}`))
      .map(({ nickname, balanceCents }) => ({ nickname, balanceCents })),
    categoryMatches: matches,
  };
  const count =
    choices.bills.length +
    choices.limits.length +
    choices.planned.length +
    choices.locations.length;
  const categoryOptions = (name: string) => [
    { value: CREATE_NEW, label: `Create “${name}”` },
    ...categories.map((category) => ({ value: category.id, label: category.name })),
  ];

  return (
    <div className="import-review">
      {review.bills.length > 0 && (
        <section className="import-review__section" aria-labelledby="import-bills">
          <h2 id="import-bills">Bills</h2>
          <p className="import-review__hint">
            We guessed each schedule from the dates in your tabs. You can change any of them later.
          </p>
          {review.bills.map((bill) => (
            <Checkbox
              key={bill.key}
              label={bill.name}
              description={[
                bill.categoryName,
                describeSchedule(bill.schedule),
                `${bill.amountKind === 'estimated' ? 'about ' : ''}${formatMoney(bill.amountCents)}`,
                bill.autoPay ? 'Auto-pay' : '',
                bill.alreadyExists ? 'Already in Budget Buddy' : '',
              ]
                .filter(Boolean)
                .join(' · ')}
              isSelected={isChecked(`bill:${bill.key}`)}
              onChange={check(`bill:${bill.key}`)}
            />
          ))}
        </section>
      )}
      {review.limits.length > 0 && (
        <section className="import-review__section" aria-labelledby="import-limits">
          <h2 id="import-limits">Everyday spending</h2>
          <p className="import-review__hint">From your latest tab, used for every paycheck.</p>
          {review.limits.map((limit) => (
            <Checkbox
              key={limit.categoryName}
              label={limit.categoryName}
              description={`${formatMoney(limit.amountCents)} per paycheck`}
              isSelected={isChecked(`limit:${limit.categoryName}`)}
              onChange={check(`limit:${limit.categoryName}`)}
            />
          ))}
        </section>
      )}
      {review.planned.length > 0 && (
        <section className="import-review__section" aria-labelledby="import-planned">
          <h2 id="import-planned">One-time planned expenses</h2>
          <p className="import-review__hint">
            From your latest tab. Check any you still plan to pay this paycheck.
          </p>
          {review.planned.map((item) => (
            <Checkbox
              key={item.key}
              label={item.name}
              description={`${item.categoryName} · ${formatMoney(item.amountCents)}`}
              isSelected={isChecked(`planned:${item.key}`)}
              onChange={check(`planned:${item.key}`)}
            />
          ))}
        </section>
      )}
      {review.locations.length > 0 && (
        <section className="import-review__section" aria-labelledby="import-locations">
          <h2 id="import-locations">Where our money is</h2>
          {review.locations.map((location) => (
            <Checkbox
              key={location.nickname}
              label={location.nickname}
              description={`${formatMoney(location.balanceCents)}${location.alreadyExists ? ' · Updates the balance we have' : ''}`}
              isSelected={isChecked(`location:${location.nickname}`)}
              onChange={check(`location:${location.nickname}`)}
            />
          ))}
        </section>
      )}
      {review.unknownCategoryNames.length > 0 && (
        <section className="import-review__section" aria-labelledby="import-categories">
          <h2 id="import-categories">Categories to match</h2>
          <p className="import-review__hint">
            These names aren’t in Budget Buddy yet. Create them, or use a category we already have.
          </p>
          {review.unknownCategoryNames.map((name) => (
            <Select
              key={name}
              label={name}
              options={categoryOptions(name)}
              value={matches[name] ?? CREATE_NEW}
              onChange={(value) =>
                setMatches((current) => ({
                  ...current,
                  [name]: value === CREATE_NEW ? null : value,
                }))
              }
            />
          ))}
        </section>
      )}
      <Button
        variant="primary"
        isFullWidth
        isDisabled={count === 0}
        isPending={isPending}
        onPress={() => onImport(choices)}
      >
        {`Import ${count} ${count === 1 ? 'item' : 'items'}`}
      </Button>
    </div>
  );
}
