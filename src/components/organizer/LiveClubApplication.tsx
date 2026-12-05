'use client';
import { useState } from 'react';
import Link from 'next/link';
import { apiFetch, type Schemas } from '@/lib/api';
import { useMyClubs, type DemoClub } from '@/lib/organizer-data';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import styles from './Organizer.module.css';

/** "UI Drama Society!" → "ui-drama-society". Mirrors the backend Slug rule. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '');
}

const STATUS_TITLE: Record<DemoClub['verification']['status'], string> = {
  VERIFIED: 'Club verified',
  PENDING: 'Application submitted',
  MORE_INFO: 'Reviewers need more information',
  REJECTED: 'Application not approved',
};

function EvidenceField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextField
      label="Verification evidence URL"
      type="url"
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
      hint="Official university registration or a public club affiliation link. Do not upload student IDs here."
    />
  );
}

function ClubStatus({ club }: { club: DemoClub }) {
  const queries = useQueryClient();
  const { organizer, verification } = club;
  const status = verification.status;
  const canResubmit = status === 'MORE_INFO' || status === 'REJECTED';
  const [evidence, setEvidence] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const base = `/organizer/${organizer.slug}`;

  async function resubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body: Schemas['ResubmitOrganizerVerificationBody'] = { evidenceUrl: evidence.trim() };
      await apiFetch<Schemas['OrganizerMembership']>('/organizers/mine/resubmit', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSent(true);
      await queries.invalidateQueries({ queryKey: ['my-organizers'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resubmit. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.banner} role="status" aria-label="Club application status">
      <h2>{sent ? STATUS_TITLE.PENDING : STATUS_TITLE[status]}</h2>
      <p>
        <strong>{organizer.name}</strong>
      </p>
      {!sent && verification.reviewerNote ? (
        <p>Reviewer note: {verification.reviewerNote}</p>
      ) : null}
      {status === 'VERIFIED' ? (
        <p>You can publish events and post stories.</p>
      ) : sent || status === 'PENDING' ? (
        <p>
          Reviewers usually decide within 48 hours. You will get a notification when they do. In the
          meantime you can draft your first event.
        </p>
      ) : null}
      {canResubmit && !sent ? (
        <form className={styles.stepSection} onSubmit={resubmit}>
          <p>Send a new evidence link to put your club back in the review queue.</p>
          <EvidenceField value={evidence} onChange={setEvidence} />
          {error ? <p role="alert">{error}</p> : null}
          <Button type="submit" isLoading={busy}>
            Resubmit for review
          </Button>
        </form>
      ) : null}
      <div className={styles.clubActions}>
        <Link href={`${base}/events/new`} className={styles.linkButton}>
          {status === 'VERIFIED' ? 'Create an event' : 'Draft your first event'}
        </Link>
        <Link href={base} className={styles.quietLink}>
          Open club dashboard
        </Link>
      </div>
    </section>
  );
}

export function LiveClubApplication() {
  const mine = useMyClubs();
  const queries = useQueryClient();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [evidence, setEvidence] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const owned = mine.status === 'ready' ? mine.clubs.find((c) => c.role === 'OWNER') : undefined;

  if (mine.status === 'loading') return <p role="status">Checking your clubs…</p>;

  return (
    <div className={styles.page}>
      <header className={styles.headerText}>
        <div className={styles.eyebrow}>Host on CampusPulse</div>
        <h1>{owned ? 'Your club' : 'Apply for your club'}</h1>
        {!owned ? (
          <p className={styles.muted}>
            One application per club owner. Once a reviewer verifies it, you can publish events,
            post stories and add your team.
          </p>
        ) : null}
      </header>
      {mine.status === 'unavailable' ? (
        <p role="alert">We could not load your clubs. Check your connection and reload.</p>
      ) : owned ? (
        <ClubStatus club={owned} />
      ) : (
        <form
          className={styles.stepSection}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              const body: Schemas['SubmitOrganizerVerificationBody'] = {
                organizerName: name.trim(),
                slug: slug.trim(),
                evidenceUrl: evidence.trim(),
                note: null,
              };
              await apiFetch<Schemas['OrganizerMembership']>('/organizers', {
                method: 'POST',
                body: JSON.stringify(body),
              });
              await queries.invalidateQueries({ queryKey: ['my-organizers'] });
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Application failed. Please retry.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <TextField
            label="Club name"
            required
            maxLength={120}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugEdited) setSlug(slugify(e.target.value));
            }}
          />
          <TextField
            label="Club link"
            hint={`Your page will be campuspulse.ng/o/${slug || 'your-club'}. Lowercase words separated by hyphens.`}
            required
            minLength={3}
            maxLength={120}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => {
              setSlugEdited(true);
              setSlug(e.target.value.toLowerCase());
            }}
          />
          <EvidenceField value={evidence} onChange={setEvidence} />
          {error ? <p role="alert">{error}</p> : null}
          <Button type="submit" isLoading={busy}>
            Submit application
          </Button>
        </form>
      )}
    </div>
  );
}
