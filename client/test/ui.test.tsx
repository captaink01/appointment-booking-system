// @vitest-environment jsdom
import { expect, it, afterEach, vi } from 'vitest';
import { cleanup, render, screen, fireEvent, act, renderHook } from '@testing-library/react';
import { Theme } from '../src/components/Controls';
import { demo, resetDemo } from '../src/api/demo';
import { today, money } from '../src/lib';
import { useLoad } from '../src/api/useLoad';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('persists the selected theme with an accessible toggle', () => {
  render(<Theme />);
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(localStorage.getItem('bookly.theme')).toBe('dark');
  fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(localStorage.getItem('bookly.theme')).toBe('light');
});
it('keeps the latest selection when the old request finishes last', async () => {
  const old = Promise.withResolvers<string>();
  const { result, rerender } = renderHook(
    ({ id }) => useLoad(id, () => (id === 'old' ? old.promise : Promise.resolve('new'))),
    { initialProps: { id: 'old' } },
  );
  await act(async () => rerender({ id: 'new' }));
  expect(result.current.data).toBe('new');
  await act(async () => old.resolve('stale'));
  expect(result.current.data).toBe('new');
});
it('a local request removes a slot and cancellation releases it without an API call', async () => {
  const fetch = vi.spyOn(window, 'fetch');
  resetDemo();
  const date = today('UTC').plus({ days: 2 }).toISODate()!;
  const [start] = await demo.slots(1, date);
  const visit = await demo.reserve(1, start);
  expect(await demo.slots(1, date)).not.toContain(start);
  await demo.status(visit.id, 'CANCELLED', false);
  expect(await demo.slots(1, date)).toContain(start);
  expect(fetch).not.toHaveBeenCalled();
});
it('represents a fractional dollar price without losing the trailing zero', () => {
  expect(money('14.5')).toBe('$14.50');
});
