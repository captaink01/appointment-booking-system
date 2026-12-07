export type AvailabilityBlock = { startTime: string; endTime: string };
export type BusyBlock = { startTime: Date; endTime: Date };

/**
 * Generates candidate start times for a given day.
 *
 * - The target date is passed at 00:00 UTC.
 * - Availability strings "HH:MM" are interpreted as UTC.
 * - Slot step equals the service duration (so slots don't overlap each other).
 * - A slot is returned only if it fits inside the availability window
 *   AND does not overlap any existing booking.
 */
export function generateSlots(
  availability: AvailabilityBlock[],
  existingBookings: BusyBlock[],
  date: Date,
  serviceDurationMinutes: number,
): Date[] {
  if (serviceDurationMinutes <= 0) {
    throw new Error('serviceDurationMinutes must be > 0');
  }

  const stepMs = serviceDurationMinutes * 60_000;
  const slots: Date[] = [];

  for (const block of availability) {
    const [startH, startM] = block.startTime.split(':').map(Number);
    const [endH, endM] = block.endTime.split(':').map(Number);

    const windowStart = new Date(date);
    windowStart.setUTCHours(startH, startM, 0, 0);

    const windowEnd = new Date(date);
    windowEnd.setUTCHours(endH, endM, 0, 0);

    let cursor = windowStart.getTime();
    const windowEndMs = windowEnd.getTime();

    while (cursor + stepMs <= windowEndMs) {
      const slotStart = cursor;
      const slotEnd = cursor + stepMs;

      const overlaps = existingBookings.some(
        (b) => slotStart < b.endTime.getTime() && slotEnd > b.startTime.getTime(),
      );

      if (!overlaps) slots.push(new Date(slotStart));

      cursor += stepMs;
    }
  }

  // Sort just in case availability blocks are out of order
  return slots.sort((a, b) => a.getTime() - b.getTime());
}