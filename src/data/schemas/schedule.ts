import { z } from 'zod';
import { PlainDateSchema } from './common';

/** How often a bill, debt payment, or income repeats. Expanded only by listScheduleDates(). */
export const ScheduleSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('interval'),
    every: z.int().min(1),
    unit: z.enum(['day', 'week']),
    startDate: PlainDateSchema,
  }),
  z.object({
    kind: z.literal('monthlyOnDay'),
    /** 29–31 fall back to the last day of shorter months. */
    day: z.int().min(1).max(31),
    startDate: PlainDateSchema.optional(),
  }),
  z.object({
    kind: z.literal('monthlyOnWeekday'),
    /** 0 = Sunday … 6 = Saturday. */
    weekday: z.int().min(0).max(6),
    /** 1–4 = first–fourth, -1 = last. */
    week: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(-1)]),
    startDate: PlainDateSchema.optional(),
  }),
  z.object({
    kind: z.literal('everyFewMonths'),
    /** 3 = quarterly, 6 = twice a year, 12 = yearly. The start date sets the day and month. */
    months: z.union([z.literal(3), z.literal(6), z.literal(12)]),
    startDate: PlainDateSchema,
  }),
  z.object({
    kind: z.literal('once'),
    date: PlainDateSchema,
  }),
]);
export type Schedule = z.infer<typeof ScheduleSchema>;
