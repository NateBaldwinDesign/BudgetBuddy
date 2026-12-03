import { z } from 'zod';
import { isPlainDate } from '../../functions/plainDate';

export const IdSchema = z.string().trim().min(1);
export const PlainDateSchema = z.string().refine(isPlainDate, 'Use a real date written YYYY-MM-DD');
/** Money in whole cents; may be negative (refunds, adjustments). */
export const CentsSchema = z.int();
export const PositiveCentsSchema = z.int().positive();
export const NonNegativeCentsSchema = z.int().nonnegative();

/** Fields every stored row has, so sync can find, compare, and soft-delete it. */
export const EntityBaseSchema = z.object({
  id: IdSchema,
  updatedAt: z.iso.datetime(),
  updatedBy: z.string(),
  deleted: z.boolean().default(false),
});
