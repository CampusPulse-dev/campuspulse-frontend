import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/Toast';
import { attendeeRequest } from '@/lib/attendee-data';
import { markTicketCancelled, type OfflineTicketPass } from '@/lib/offline-tickets';
import { CancelRsvp } from './CancelRsvp';

vi.mock('@/lib/mode', () => ({ DEMO_MODE: false }));
vi.mock('@/lib/auth-context', () => ({ useAuth: () => ({ accessToken: 'token' }) }));
vi.mock('@/lib/attendee-data', () => ({ attendeeRequest: vi.fn() }));
vi.mock('@/lib/offline-tickets', () => ({ markTicketCancelled: vi.fn() }));
vi.mock('./Shared', () => ({ styles: {} }));

const pass = {
  rsvpId: 'rsvp-1',
  eventId: 'event-1',
  eventTitle: 'Havana Night',
  status: 'CONFIRMED',
} as OfflineTicketPass;

function open(status: OfflineTicketPass['status'] = 'CONFIRMED') {
  const onCancelled = vi.fn().mockResolvedValue(undefined);
  render(
    <ToastProvider>
      <CancelRsvp pass={{ ...pass, status }} onCancelled={onCancelled} />
    </ToastProvider>,
  );
  const label = status === 'WAITLISTED' ? 'Leave waitlist' : 'Cancel RSVP';
  fireEvent.click(screen.getByRole('button', { name: label }));
  const buttons = screen.getAllByRole('button', { name: label });
  return { onCancelled, confirm: buttons[buttons.length - 1]! };
}

beforeEach(() => {
  vi.mocked(attendeeRequest).mockResolvedValue({ cancelled: true, promotedRsvpId: null } as never);
  vi.mocked(markTicketCancelled).mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('asks first, then cancels on the server and on this device', async () => {
  const { onCancelled, confirm } = open();
  expect(attendeeRequest).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  await waitFor(() => expect(onCancelled).toHaveBeenCalledTimes(1));
  expect(attendeeRequest).toHaveBeenCalledWith(
    'CancelRsvpResponse',
    '/attendance/rsvps/event-1',
    'token',
    'DELETE',
  );
  expect(markTicketCancelled).toHaveBeenCalledWith('rsvp-1');
});

it('keeps the pass valid and shows the reason when the server refuses', async () => {
  vi.mocked(attendeeRequest).mockRejectedValue(new Error('RSVP not found'));
  const { onCancelled, confirm } = open();
  fireEvent.click(confirm);
  expect((await screen.findByRole('alert')).textContent).toBe('RSVP not found');
  expect(markTicketCancelled).not.toHaveBeenCalled();
  expect(onCancelled).not.toHaveBeenCalled();
});

it('does not pretend to cancel while offline', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const { confirm } = open();
  fireEvent.click(confirm);
  expect((await screen.findByRole('alert')).textContent).toContain('offline');
  expect(attendeeRequest).not.toHaveBeenCalled();
});

it('offers to leave the waitlist instead when the RSVP is waitlisted', () => {
  open('WAITLISTED');
  expect(screen.getByRole('dialog', { name: 'Leave the waitlist?' })).toBeDefined();
});
