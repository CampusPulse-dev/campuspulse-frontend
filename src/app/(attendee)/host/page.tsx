import type { Metadata } from 'next';
import { HostEvent } from '@/components/attendee/HostEvent';

export const metadata: Metadata = {
  title: 'Host an event · CampusPulse',
  description: 'Apply for your club, get verified, and publish events students RSVP to.',
};

export default function Page() {
  return <HostEvent />;
}
