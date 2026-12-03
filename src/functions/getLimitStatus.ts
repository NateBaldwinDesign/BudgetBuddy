import type { WarningLevels } from './validateWarningLevels';

/** ok → under every level; info → heads up; caution → getting close; danger → at or over. */
export type LimitStatus = 'ok' | 'info' | 'caution' | 'danger';

/** How close spending is to its limit, using the household's warning levels (in percent). */
export function getLimitStatus(
  usedCents: number,
  limitCents: number,
  levels: WarningLevels,
): LimitStatus {
  if (limitCents <= 0) return usedCents > 0 ? 'danger' : 'ok';
  const percent = (usedCents / limitCents) * 100;
  if (percent >= levels.danger) return 'danger';
  if (percent >= levels.caution) return 'caution';
  if (percent >= levels.info) return 'info';
  return 'ok';
}
