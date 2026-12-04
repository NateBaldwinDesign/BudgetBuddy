import { useState } from 'react';
import { Link } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { FileDropField } from '../../components/FileDropField';
import { TextField } from '../../components/TextField';
import {
  useBillsStore,
  useCategories,
  useDebtsStore,
  useMoneyLocationsStore,
} from '../../data/stores/entityStores';
import {
  importFromOldSheets,
  type ImportChoices,
  type ImportSummary,
} from '../../data/stores/importActions';
import { describeImportSummary } from '../../functions/describeImportSummary';
import { buildImportReview, type LoadedTab } from '../../functions/buildImportReview';
import { parseLegacyPeriodCsv } from '../../functions/parseLegacyPeriodCsv';
import { todayPlainDate } from '../../functions/plainDate';
import { ImportReview } from '../../views/ImportReview';
import './ImportPage.css';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const visibleNames = <Row extends { deleted: boolean }>(
  byId: Record<string, Row>,
  name: (row: Row) => string,
) =>
  Object.values(byId)
    .filter((row) => !row.deleted)
    .map(name);

/** Bring bills, limits, and balances in from old Google Sheets pay-period tabs. */
export function ImportPage() {
  const [tabs, setTabs] = useState<LoadedTab[]>([]);
  const [pasted, setPasted] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const categories = useCategories();
  const billNames = useBillsStore(
    useShallow((state) => visibleNames(state.byId, (bill) => bill.name)),
  );
  const debtNames = useDebtsStore(
    useShallow((state) => visibleNames(state.byId, (debt) => debt.name)),
  );
  const locationNicknames = useMoneyLocationsStore(
    useShallow((state) =>
      visibleNames(
        Object.fromEntries(Object.entries(state.byId).filter(([, location]) => !location.periodId)),
        (location) => location.nickname,
      ),
    ),
  );

  const addTab = (fileName: string, text: string) => {
    const period = parseLegacyPeriodCsv(text, todayPlainDate());
    setTabs((current) => [
      ...current.filter((tab) => tab.fileName !== fileName),
      { fileName, period },
    ]);
  };
  const handleFiles = async (files: File[]) => {
    for (const file of files) addTab(file.name, await file.text());
  };
  const handlePaste = () => {
    addTab(`Pasted tab ${tabs.length + 1}`, pasted);
    setPasted('');
  };
  const handleImport = async (choices: ImportChoices) => {
    setIsImporting(true);
    setSummary(await importFromOldSheets(choices));
    setIsImporting(false);
  };

  if (summary) {
    return (
      <>
        <Link href="/more">← More</Link>
        <h1>Import finished</h1>
        <p role="status">{describeImportSummary(summary)}</p>
        <p>Check the schedules and amounts we guessed, and change anything that’s off.</p>
        <Link href="/bills">See your bills</Link>
      </>
    );
  }

  const review = buildImportReview({
    tabs,
    existingBillNames: [...billNames, ...debtNames],
    existingLocationNicknames: locationNicknames,
    categories,
  });

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Import from old sheets</h1>
      <p>
        Bring in your bills, everyday spending, and balances from your old pay-period tabs. Add a
        few recent tabs so we can guess each bill’s schedule. Nothing is saved until you choose what
        to import.
      </p>
      <div className="import-page__input">
        <FileDropField
          label="Drop your old pay-period tabs here"
          description="In Google Sheets, open a tab, then File → Download → Comma-separated values (.csv)."
          acceptedFileTypes={['.csv', 'text/csv']}
          onFiles={(files) => void handleFiles(files)}
        />
        <TextField
          label="Or paste a tab"
          description="Select all the cells in a tab, copy, and paste them here."
          isMultiline
          value={pasted}
          onChange={setPasted}
        />
        <Button variant="secondary" isDisabled={!pasted.trim()} onPress={handlePaste}>
          Add pasted tab
        </Button>
      </div>
      {tabs.length > 0 && (
        <section className="import-page__tabs" aria-labelledby="loaded-heading">
          <h2 id="loaded-heading">{plural(tabs.length, 'tab', 'tabs')} added</h2>
          <ul>
            {tabs.map((tab) => (
              <li key={tab.fileName}>
                <span className="import-page__tab-name">{tab.fileName}</span>{' '}
                <span className="import-page__note">
                  ({plural(tab.period.bills.length, 'bill', 'bills')})
                </span>
              </li>
            ))}
          </ul>
          {review.warnings.length > 0 && (
            <div className="import-page__note" role="status">
              <p>A few rows were skipped:</p>
              <ul>
                {review.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      {tabs.length > 0 && (
        <div className="import-page__review">
          <ImportReview
            key={tabs.map((tab) => tab.fileName).join('|')}
            review={review}
            categories={categories}
            onImport={(choices) => void handleImport(choices)}
            isPending={isImporting}
          />
        </div>
      )}
    </>
  );
}

export default ImportPage;
