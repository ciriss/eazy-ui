import type { AvatarStatus } from '../../components/Avatar';
import summit from '../../assets/summit.webp';
import spire from '../../assets/spire.webp';

// Use the same portraits in the roster, the group and the picker.
// Members without a picture demonstrate the initials fallback.
export const REVIEWERS: { name: string; src?: string; status?: AvatarStatus }[] = [
  { name: 'Mara Lindqvist', src: summit, status: 'online' },
  { name: 'Jonas Weber', status: 'away' },
  { name: 'Aiko Tanaka', src: spire, status: 'busy' },
  { name: 'Noor Haddad' },
  { name: 'Emilia Santos' },
];
