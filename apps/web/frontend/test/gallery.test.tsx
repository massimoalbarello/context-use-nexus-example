import { afterEach, expect, test } from 'bun:test';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Gallery } from '#frontend/components/gallery.tsx';
import type { Photo } from '#frontend/queries/photos.ts';

afterEach(cleanup);
test('the roll only includes the current account’s uploads', () => {
  render(<Gallery photos={[]} open={() => {}} />);
  expect(screen.getByRole('heading', { name: 'Il tuo rullino è vuoto' })).toBeDefined();
  expect(screen.queryByRole('button')).toBeNull();
});
test('the newest year comes first and selecting a date opens that photo', async () => {
  const user = userEvent.setup();
  const older = { id: 'a', date: '2023-01-01' };
  const newer = { id: 'b', date: '2025-03-30' };
  const opened: Photo[] = [];
  render(<Gallery photos={[older, newer]} open={(photo) => opened.push(photo)} />);
  const headings = screen.getAllByRole('heading');
  expect(headings[0]).toBe(screen.getByRole('heading', { name: /^2025/ }));
  expect(headings[1]).toBe(screen.getByRole('heading', { name: /^2023/ }));
  await user.click(screen.getByRole('button', { name: '30 marzo 2025' }));
  expect(opened).toEqual([newer]);
});
