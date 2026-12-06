'use client';
import Link from 'next/link';
import { Building2, CalendarPlus, ShieldCheck, Share2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useMyClubs, type DemoClub } from '@/lib/organizer-data';
import { Icon } from '@/components/ui/Icon';
import { Badge } from '@/components/ui/Badge';
import { TextLink } from '@/components/ui/TextLink';
import { PageFrame, styles } from './Shared';
import host from './HostEvent.module.css';

const STEPS = [
  {
    icon: Building2,
    title: 'Apply for your club',
    body: 'Tell us the club name and share a link that proves it is a real UI club.',
  },
  {
    icon: ShieldCheck,
    title: 'Get verified',
    body: 'A reviewer checks it, usually within 48 hours. You can draft events while you wait.',
  },
  {
    icon: CalendarPlus,
    title: 'Publish your event',
    body: 'Pick a template, set the RSVP limit, and publish.',
  },
  {
    icon: Share2,
    title: 'Share and run the door',
    body: 'Share the link on WhatsApp, then scan tickets at the door. Scanning works offline.',
  },
] as const;

function ClubRow({ club }: { club: DemoClub }) {
  const { organizer, verification } = club;
  const base = `/organizer/${organizer.slug}`;
  const verified = verification.status === 'VERIFIED';
  const needsOwner = verification.status === 'MORE_INFO' || verification.status === 'REJECTED';
  return (
    <li className={host.club}>
      <div>
        <strong>{organizer.name}</strong>{' '}
        <Badge variant={verified ? 'success' : 'warning'}>
          {verified
            ? 'Verified'
            : needsOwner
              ? verification.status === 'REJECTED'
                ? 'Not approved'
                : 'More info requested'
              : 'Awaiting verification'}
        </Badge>
        <p className={styles.muted}>
          {verified
            ? 'Ready to publish.'
            : needsOwner
              ? 'Send new evidence to get back in the review queue.'
              : 'Drafts are saved now. Publishing opens once you are verified.'}
        </p>
      </div>
      <div className={host.actions}>
        {needsOwner && club.role === 'OWNER' ? (
          <Link className={host.secondary} href="/organizer/apply">
            Respond to reviewer
          </Link>
        ) : null}
        <Link className={host.primary} href={`${base}/events/new`}>
          {verified ? 'Create event' : 'Draft event'}
        </Link>
      </div>
    </li>
  );
}

function NextStep() {
  const { ready } = useAuth();
  const mine = useMyClubs();
  if (!ready || mine.status === 'loading') return <p role="status">Checking your clubs…</p>;
  if (mine.status === 'signed-out')
    return (
      <section className={styles.panel}>
        <h2>Start with your CampusPulse account</h2>
        <p className={styles.muted}>Sign in, or join, then apply for your club in a few minutes.</p>
        <div className={host.actions}>
          <Link className={host.primary} href={'/sign-in?next=' + encodeURIComponent('/host')}>
            Sign in
          </Link>
          <Link className={host.secondary} href={'/sign-up?next=' + encodeURIComponent('/host')}>
            Join CampusPulse
          </Link>
        </div>
      </section>
    );
  if (mine.status === 'unavailable')
    return (
      <p role="alert" className={styles.muted}>
        We could not load your clubs. Check your connection and reload.
      </p>
    );
  if (mine.status !== 'ready') return null;
  if (mine.clubs.length === 0)
    return (
      <section className={styles.panel}>
        <h2>You are one application away</h2>
        <p className={styles.muted}>
          Every event on CampusPulse is hosted by a verified club. Apply once and you are set for
          the year.
        </p>
        <div className={host.actions}>
          <Link className={host.primary} href="/organizer/apply">
            Apply for a club
          </Link>
        </div>
        <p className={styles.muted}>
          Joining a club that is already here? Ask its owner to add you from their Team page.
        </p>
      </section>
    );
  return (
    <section className={styles.panel} aria-labelledby="host-clubs">
      <h2 id="host-clubs">Host as…</h2>
      <ul className={host.clubs}>
        {mine.clubs.map((club) => (
          <ClubRow key={club.organizer.id} club={club} />
        ))}
      </ul>
      <TextLink href="/organizer">Open the organizer portal →</TextLink>
    </section>
  );
}

export function HostEvent() {
  return (
    <PageFrame title="Host an event" subtitle="From club application to a full room in four steps.">
      <NextStep />
      <ol className={host.steps} aria-label="How hosting works">
        {STEPS.map((step, index) => (
          <li key={step.title} className={host.step}>
            <span className={host.stepIcon} aria-hidden="true">
              <Icon icon={step.icon} size={20} />
            </span>
            <div>
              <strong>
                {index + 1}. {step.title}
              </strong>
              <p className={styles.muted}>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </PageFrame>
  );
}
