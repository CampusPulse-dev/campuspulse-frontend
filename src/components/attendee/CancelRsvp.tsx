'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { attendeeRequest } from '@/lib/attendee-data';
import { useAuth } from '@/lib/auth-context';
import { DEMO_MODE } from '@/lib/mode';
import { markTicketCancelled, type OfflineTicketPass } from '@/lib/offline-tickets';
import { styles } from './Shared';

/** Gives a spot back. The server promotes the next person on the waitlist. */
export function CancelRsvp({
  pass,
  onCancelled,
}: {
  pass: OfflineTicketPass;
  onCancelled: () => Promise<unknown>;
}) {
  const { accessToken } = useAuth();
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const waitlisted = pass.status === 'WAITLISTED';
  const label = waitlisted ? 'Leave waitlist' : 'Cancel RSVP';

  function close() {
    if (!busy) setOpen(false);
  }

  async function confirm() {
    setError('');
    if (!DEMO_MODE && !navigator.onLine) {
      setError('You are offline. Reconnect to give up your spot.');
      return;
    }
    setBusy(true);
    try {
      if (!DEMO_MODE)
        await attendeeRequest(
          'CancelRsvpResponse',
          `/attendance/rsvps/${encodeURIComponent(pass.eventId)}`,
          accessToken,
          'DELETE',
        );
      // Saved first, so the pass stays cancelled even if the sync below fails.
      await markTicketCancelled(pass.rsvpId);
      setOpen(false);
      pushToast(waitlisted ? 'You left the waitlist.' : 'RSVP cancelled.', 'success');
      await onCancelled();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to cancel. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        variant="ghostDanger"
        onClick={() => {
          setError('');
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Modal
        isOpen={open}
        title={waitlisted ? 'Leave the waitlist?' : 'Cancel your RSVP?'}
        subtitle={pass.eventTitle}
        onClose={close}
      >
        <div className={styles.list}>
          <p>
            {waitlisted
              ? 'You will lose your place in line. If you join again, you start at the back.'
              : 'Your pass will stop working and your spot can go to someone else. You can RSVP again if there is still room.'}
          </p>
          {error ? (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          ) : null}
          <Button variant="danger" fullWidth isLoading={busy} onClick={confirm}>
            {label}
          </Button>
          <Button variant="secondary" fullWidth disabled={busy} onClick={close}>
            {waitlisted ? 'Stay on the waitlist' : 'Keep my spot'}
          </Button>
        </div>
      </Modal>
    </>
  );
}
