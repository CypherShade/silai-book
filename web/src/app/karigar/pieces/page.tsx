// "My work" [C]
//
// Server Component: the logged-in karigar's own pieces, read through the
// karigars service directly (filtered by the session's user id), soonest due
// first. MyWork shows them: the list on the left, the chosen piece on the right.

import type { Metadata } from 'next';
import MyWork from '@/components/karigars/MyWork';
import { requireSession } from '@/server/auth/session';
import { findActiveUser } from '@/server/services/auth';
import { listKarigarPieces } from '@/server/services/karigars';
import { shopToday } from '@/lib/validators/reports';

export const metadata: Metadata = { title: 'My work' };

export default async function KarigarPiecesPage() {
  const user = await requireSession(['karigar']);
  const [pieces, profile] = await Promise.all([listKarigarPieces(user.id), findActiveUser(user.id)]);

  return <MyWork pieces={pieces} today={shopToday()} profile={{ name: profile?.name ?? user.name, phone: profile?.phone ?? '' }} />;
}
