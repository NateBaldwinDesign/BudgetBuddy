import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Button } from '../../components/Button';
import { FileDropField } from '../../components/FileDropField';
import { Select } from '../../components/Select';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import {
  importPastPaychecks,
  listPastPaycheckChoices,
  type PastPaycheckSummary,
} from '../../data/stores/pastPaycheckActions';
import { formatDateRange } from '../../functions/formatShortDate';
import { nearestPeriod } from '../../functions/listPastPeriodDates';
import { parseLegacyPeriodCsv, type LegacyPeriod } from '../../functions/parseLegacyPeriodCsv';
import { todayPlainDate } from '../../functions/plainDate';
import './PastPaychecksImportPage.css';

/** How many paychecks before the earliest one we offer (about a year). */
const EXTRA_CHOICES = 26;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

interface LoadedTab {
  fileName: string;
  tab: LegacyPeriod;
  periodId: string | null;
}

const describeTab = (tab: LegacyPeriod) =>
  [
    plural(tab.bills.length, 'bill', 'bills'),
    `${tab.planned.length} planned`,
    `${tab.limits.length} everyday spending`,
    plural(tab.locations.length, 'balance', 'balances'),
  ].join(' · ');

const describeSummary = (summary: PastPaycheckSummary) =>
  `Brought in ${plural(summary.paychecks, 'past paycheck', 'past paychecks')} with ${plural(
    summary.bills,
    'bill',
    'bills',
  )} and ${plural(summary.planned, 'planned item', 'planned items')}.`;

/** Bring old pay-period tabs in as past paychecks, to look back on and check against the sheet. */
export function PastPaychecksImportPage() {
  const [tabs, setTabs] = useState<LoadedTab[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [summary, setSummary] = useState<PastPaycheckSummary | null>(null);
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const today = todayPlainDate();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when pay periods change
  const choices = useMemo(
    () => listPastPaycheckChoices(EXTRA_CHOICES, today),
    [periodsById, today],
  );
  const options = choices.map((period) => ({
    value: period.id,
    label: formatDateRange(period.startDate, period.endDate),
  }));

  const handleFiles = async (files: File[]) => {
    for (const file of files) {
      const tab = parseLegacyPeriodCsv(await file.text(), today);
      const periodId = nearestPeriod(tab.payday, choices)?.id ?? null;
      setTabs((current) => [
        ...current.filter((loaded) => loaded.fileName !== file.name),
        { fileName: file.name, tab, periodId },
      ]);
    }
  };
  const choose = (fileName: string, periodId: string) =>
    setTabs((current) =>
      current.map((loaded) => (loaded.fileName === fileName ? { ...loaded, periodId } : loaded)),
    );
  const handleImport = async () => {
    setIsImporting(true);
    const picked = tabs.flatMap((loaded) => {
      const period = choices.find((choice) => choice.id === loaded.periodId);
      return period ? [{ period, tab: loaded.tab }] : [];
    });
    setSummary(await importPastPaychecks(picked, today));
    setIsImporting(false);
  };

  if (summary) {
    return (
      <>
        <Link href="/more/past-paychecks">← Past paychecks</Link>
        <h1>All set</h1>
        <p role="status">{describeSummary(summary)}</p>
        <p>Open each one to check it against your old sheet, and fix anything that’s off.</p>
        <Link href="/more/past-paychecks">See past paychecks</Link>
      </>
    );
  }

  const chosenIds = tabs.map((loaded) => loaded.periodId);
  const hasDuplicate = new Set(chosenIds).size < chosenIds.length;
  const isMissing = chosenIds.some((id) => !id);
  const warnings = tabs.flatMap((loaded) =>
    loaded.tab.warnings.map((warning) => `${loaded.fileName}: ${warning}`),
  );

  return (
    <>
      <Link href="/more/past-paychecks">← Past paychecks</Link>
      <h1>Bring in past paychecks</h1>
      <p>
        Add your old pay-period tabs to look back on them here. Bills keep the paid status from your
        sheet. Nothing you’ve set up changes, and bringing in a tab again updates it.
      </p>
      <div className="past-import-page__input">
        <FileDropField
          label="Drop your old pay-period tabs here"
          description="In Google Sheets, open a tab, then File → Download → Comma-separated values (.csv)."
          acceptedFileTypes={['.csv', 'text/csv']}
          onFiles={(files) => void handleFiles(files)}
        />
      </div>
      {tabs.length > 0 && (
        <section className="past-import-page__tabs" aria-labelledby="past-tabs-heading">
          <h2 id="past-tabs-heading">{plural(tabs.length, 'tab', 'tabs')} added</h2>
          <ul className="past-import-page__list">
            {tabs.map((loaded) => (
              <li key={loaded.fileName} className="past-import-page__tab">
                <p className="past-import-page__tab-name">{loaded.fileName}</p>
                <p className="past-import-page__note">{describeTab(loaded.tab)}</p>
                <Select
                  label="Paycheck"
                  options={options}
                  value={loaded.periodId}
                  onChange={(periodId) => choose(loaded.fileName, periodId)}
                  placeholder="Choose a paycheck"
                />
              </li>
            ))}
          </ul>
          {hasDuplicate && (
            <p className="past-import-page__error" role="alert">
              Two tabs are set to the same paycheck. Choose a different paycheck for one of them.
            </p>
          )}
          {warnings.length > 0 && (
            <div className="past-import-page__note" role="status">
              <p>A few rows were skipped:</p>
              <ul>
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
          <Button
            isDisabled={hasDuplicate || isMissing || isImporting}
            onPress={() => void handleImport()}
          >
            {`Bring in ${plural(tabs.length, 'past paycheck', 'past paychecks')}`}
          </Button>
        </section>
      )}
    </>
  );
}

export default PastPaychecksImportPage;
