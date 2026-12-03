export interface WarningLevels {
  info: number;
  caution: number;
  danger: number;
}

/** Checks the spending-limit warning levels (in percent): whole numbers 1–100, each higher than the last. */
export function validateWarningLevels({ info, caution, danger }: WarningLevels): string | null {
  const levels = [info, caution, danger];
  if (levels.some((level) => !Number.isInteger(level) || level < 1 || level > 100)) {
    return 'Use whole numbers from 1 to 100';
  }
  if (!(info < caution && caution < danger))
    return 'Each level should be higher than the one before';
  return null;
}
