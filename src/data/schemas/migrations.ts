import { SCHEMA_VERSION } from './version';

type Row = Record<string, unknown>;
/** All stored rows grouped by entity name, as read before validation. */
export type Snapshot = Record<string, Row[] | undefined>;
/** migrations[n] converts version n−1 data into version n. */
export type Migrations = Record<number, (data: Snapshot) => Snapshot>;

export const MIGRATIONS: Migrations = {};

export function migrateSnapshot(
  data: Snapshot,
  fromVersion: number,
  {
    migrations = MIGRATIONS,
    toVersion = SCHEMA_VERSION,
  }: { migrations?: Migrations; toVersion?: number } = {},
): Snapshot {
  if (fromVersion > toVersion) {
    throw new Error(
      `This data was saved by a newer version of Budget Buddy (v${fromVersion}). Reload to update the app.`,
    );
  }
  let result = data;
  for (let version = fromVersion + 1; version <= toVersion; version += 1) {
    const step = migrations[version];
    if (!step) throw new Error(`Missing data migration to version ${version}.`);
    result = step(result);
  }
  return result;
}
