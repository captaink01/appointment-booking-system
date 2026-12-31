import { DateTime } from 'luxon';
export type AvailabilityBlock = { startTime: string; endTime: string };
export type BusyBlock = { startTime: Date; endTime: Date };

// Anchor the slot grid to opening time, even when a shorter break intervenes.
// Local window boundaries, elapsed service minutes, UTC comparisons.
export function generateSlots(
  windows: AvailabilityBlock[],
  busy: BusyBlock[],
  day: DateTime,
  duration: number,
  now = Date.now(),
) {
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) return [];
  const step = duration * 60000;
  const slots = new Set<number>();
  for (const block of windows) {
    const at = (time: string) =>
      DateTime.fromISO(day.toISODate() + 'T' + time, { zone: day.zoneName! });
    const open = at(block.startTime),
      close = at(block.endTime);
    if (
      !open.isValid ||
      !close.isValid ||
      open.toFormat('HH:mm') !== block.startTime ||
      close.toFormat('HH:mm') !== block.endTime
    )
      continue;
    for (let start = open.toMillis(); start + step <= close.toMillis(); start += step) {
      if (
        start > now &&
        !busy.some((b) => start < b.endTime.getTime() && start + step > b.startTime.getTime())
      )
        slots.add(start);
    }
  }
  return [...slots].sort((a, b) => a - b).map((s) => new Date(s).toISOString());
}
