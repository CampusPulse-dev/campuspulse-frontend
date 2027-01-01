'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth-context';
import {
  currentPushState,
  notificationsKey,
  useNotifications,
  vapidKeyBytes,
  type PushState,
} from '@/lib/notifications';
import { DEMO_MODE, safeNext } from '@/lib/mode';
import { attendeeRequest, writeLocal } from '@/lib/attendee-data';
import { ListRow } from '@/components/ui/ListRow';
import { Section } from '@/components/ui/Section';
import { Button } from '@/components/ui/Button';
import { AccountGate, PageFrame, ResourceState, styles } from './Shared';

const PUSH_COPY: Record<PushState, string> = {
  unsupported:
    'Push is unavailable in this browser. On iPhone, add CampusPulse to your Home Screen first. In-app alerts still work.',
  blocked: 'Notifications are blocked for CampusPulse. Allow them in your browser settings.',
  enabled: 'Push notifications are on for this device.',
  available: 'Choose whether this device receives push notifications.',
};

export function Notifications() {
  const { user, accessToken } = useAuth();
  const query = useNotifications();
  const client = useQueryClient();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [pushState, setPushState] = useState<PushState | null>(null);
  const key = notificationsKey(user?.id);
  const unread = query.data?.filter((n) => !n.readAt).length ?? 0;

  useEffect(() => {
    let live = true;
    currentPushState()
      .then((state) => live && setPushState(state))
      .catch(() => live && setPushState('available'));
    return () => {
      live = false;
    };
  }, []);

  function markLocally(match: (id: string) => boolean) {
    const now = new Date().toISOString();
    writeLocal(
      `notifications:${user!.id}`,
      query.data?.map((n) => (match(n.id) && !n.readAt ? { ...n, readAt: now } : n)),
    );
  }

  async function read(id: string) {
    setPending(id);
    try {
      if (DEMO_MODE) markLocally((n) => n === id);
      else
        await attendeeRequest(
          'AttendeeNotification',
          `/notifications/${id}/read`,
          accessToken,
          'POST',
        );
      await client.invalidateQueries({ queryKey: key });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Unable to mark as read.');
    } finally {
      setPending(null);
    }
  }

  async function readAll() {
    setMarkingAll(true);
    try {
      if (DEMO_MODE) markLocally(() => true);
      else
        await attendeeRequest(
          'ReadAllNotificationsResponse',
          '/notifications/read-all',
          accessToken,
          'POST',
        );
      await client.invalidateQueries({ queryKey: key });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Unable to mark everything as read.');
    } finally {
      setMarkingAll(false);
    }
  }

  async function enablePush() {
    setBusy(true);
    setMessage('');
    try {
      const state = await currentPushState();
      if (state === 'unsupported' || state === 'blocked') {
        setPushState(state);
        return;
      }
      if (DEMO_MODE) {
        setMessage('Demo mode: push delivery requires the live notification service.');
        return;
      }
      const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapid) {
        setMessage('Push delivery is not configured yet. In-app alerts are still available.');
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushState(permission === 'denied' ? 'blocked' : 'available');
        setMessage(
          permission === 'denied' ? '' : 'Notifications were not enabled. Try again later.',
        );
        return;
      }
      await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vapidKeyBytes(vapid),
        }));
      await attendeeRequest(
        'PushSubscriptionBody',
        '/notifications/push-subscribe',
        accessToken,
        'POST',
        sub.toJSON(),
      );
      setPushState('enabled');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not enable notifications. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  const canEnable = pushState === 'available';
  return (
    <PageFrame
      title="Stay in the loop"
      subtitle="Your event updates, reminders, and campus connections."
    >
      <AccountGate>
        <section className={styles.panel}>
          <div className={styles.spread}>
            <div>
              <h2>Catch the important moments</h2>
              <p className={styles.muted}>{PUSH_COPY[pushState ?? 'available']}</p>
            </div>
            {canEnable ? (
              <Button onClick={enablePush} isLoading={busy}>
                Enable push
              </Button>
            ) : null}
          </div>
          {message ? <p role="status">{message}</p> : null}
        </section>
        <ResourceState pending={query.isPending} error={query.error} retry={query.refetch} />
        <Section
          title={unread > 0 ? `Your updates · ${unread} unread` : 'Your updates'}
          action={
            unread > 1 ? (
              <Button variant="ghost" onClick={readAll} isLoading={markingAll}>
                Mark all as read
              </Button>
            ) : undefined
          }
        >
          {query.data?.map((n) => (
            <article key={n.id} className={n.readAt ? '' : styles.unread}>
              <ListRow
                title={n.title}
                meta={
                  <time dateTime={n.createdAt}>
                    {new Date(n.createdAt).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })}{' '}
                    WAT
                  </time>
                }
                trailing={
                  !n.readAt ? (
                    <Button
                      variant="ghost"
                      onClick={() => read(n.id)}
                      isLoading={pending === n.id}
                      disabled={markingAll}
                    >
                      Mark as read
                    </Button>
                  ) : null
                }
              >
                <p>{n.body}</p>
                <Link
                  className={styles.textLink}
                  href={safeNext(n.href)}
                  onClick={() => {
                    if (!n.readAt) void read(n.id);
                  }}
                >
                  View update
                </Link>
              </ListRow>
            </article>
          ))}
        </Section>
        {query.data?.length === 0 ? <p>You are all caught up.</p> : null}
      </AccountGate>
    </PageFrame>
  );
}
