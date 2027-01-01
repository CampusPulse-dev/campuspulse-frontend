'use client';
import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './auth-context';
import { DEMO_MODE } from './mode';
import { attendeeRequest, demoNotices, readLocal, type Notice } from './attendee-data';

/** Unread badges stay fresh without a socket: poll while visible, refetch on focus and on push. */
export const NOTIFICATIONS_POLL_MS = 60_000;
export const PUSH_RECEIVED_MESSAGE = 'cp:push-received';

export function notificationsKey(userId: string | undefined) {
  return ['notifications', userId] as const;
}

export function useNotifications() {
  const { user, accessToken, ready } = useAuth();
  const client = useQueryClient();
  const userId = user?.id;

  // The service worker posts a message when a push lands while a tab is open.
  useEffect(() => {
    if (!userId || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if ((event.data as { type?: unknown } | null)?.type === PUSH_RECEIVED_MESSAGE)
        void client.invalidateQueries({ queryKey: notificationsKey(userId) });
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [client, userId]);

  return useQuery({
    queryKey: notificationsKey(userId),
    enabled: ready && !!user,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: DEMO_MODE ? false : NOTIFICATIONS_POLL_MS,
    refetchIntervalInBackground: false,
    queryFn: async () =>
      DEMO_MODE
        ? readLocal<Notice[]>(`notifications:${user!.id}`, demoNotices)
        : (await attendeeRequest('NotificationsResponse', '/notifications', accessToken)).items,
  });
}

/** Base64url VAPID key → bytes for `pushManager.subscribe`. */
export function vapidKeyBytes(key: string): Uint8Array<ArrayBuffer> {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const decoded = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(decoded.length));
  for (let i = 0; i < decoded.length; i += 1) bytes[i] = decoded.charCodeAt(i);
  return bytes;
}

export type PushState = 'unsupported' | 'blocked' | 'enabled' | 'available';

/** What this device can do right now, without prompting the user. */
export async function currentPushState(): Promise<PushState> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  )
    return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'available';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'enabled' : 'available';
}
