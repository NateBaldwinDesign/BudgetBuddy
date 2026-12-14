import { splitCents } from './splitCents';

export interface PlannedLine {
  id: string;
  groupId: string;
  plannedCents: number;
}

function toPlan(lines: readonly PlannedLine[], amounts: readonly number[]): Map<string, number> {
  return new Map(lines.map((line, index) => [line.id, amounts[index] ?? 0]));
}

/** New planned amounts when a group's total changes: same proportions, or even if all are zero. */
export function rescaleGroup(
  lines: readonly PlannedLine[],
  groupId: string,
  newTotalCents: number,
): Map<string, number> {
  const groupLines = lines.filter((line) => line.groupId === groupId);
  return toPlan(
    groupLines,
    splitCents(
      newTotalCents,
      groupLines.map((line) => line.plannedCents),
    ),
  );
}

/** Makes every line in a group the same (some may differ by a cent), keeping the group's total. */
export function makeGroupEven(lines: readonly PlannedLine[], groupId: string): Map<string, number> {
  const groupLines = lines.filter((line) => line.groupId === groupId);
  const total = groupLines.reduce((sum, line) => sum + line.plannedCents, 0);
  return toPlan(
    groupLines,
    splitCents(
      total,
      groupLines.map(() => 1),
    ),
  );
}

/** Scales every line so the plan uses the whole total ("Use the full total"). */
export function fillToTotal(
  lines: readonly PlannedLine[],
  totalCents: number,
): Map<string, number> {
  return toPlan(
    lines,
    splitCents(
      totalCents,
      lines.map((line) => line.plannedCents),
    ),
  );
}
