import { z } from 'zod';
export const id = z.number().int().positive().max(2147483647);
export const param = z.coerce.number().pipe(id);
export const time = z.iso.datetime({ offset: true });
export const service = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(600).nullable().optional(),
  duration: z.number().int().min(1).max(1440),
  price: z.number().min(0).max(99999999).multipleOf(0.01),
});
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const hours = z
  .strictObject({
    blocks: z
      .array(
        z.strictObject({
          dayOfWeek: z.number().int().min(0).max(6),
          startTime: clock,
          endTime: clock,
        }),
      )
      .max(70),
    closures: z.array(z.iso.date()).max(366).optional(),
  })
  .refine(({ blocks }) =>
    blocks.every(
      (a, i) =>
        a.startTime < a.endTime &&
        !blocks
          .slice(i + 1)
          .some(
            (b) =>
              a.dayOfWeek === b.dayOfWeek && a.startTime < b.endTime && a.endTime > b.startTime,
          ),
    ),
  );
