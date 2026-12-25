// Kanban board [C]
//
// Server Component that loads the karigars for the dropdowns. The board itself
// is a Client Component: it filters, moves and assigns without reloading the
// page, so its orders live in the Redux store.

import type { Metadata } from 'next';
import OrdersBoard from '@/components/board/OrdersBoard';
import { ORDER_STATUSES } from '@/lib/validators/order';
import { shopToday } from '@/lib/validators/reports';
import { listKarigars } from '@/server/services/karigars';

export const metadata: Metadata = { title: 'Board' };

/** /owner/board?status=cutting (the dashboard's tiles) opens the board on that column. */
export default async function OwnerBoardPage({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  const { status } = await searchParams;
  const column = ORDER_STATUSES.find((s) => s === status) ?? '';
  const karigars = (await listKarigars()).filter((k) => k.isActive).map(({ id, name }) => ({ id, name }));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-gray-900">Board</h1>
      <OrdersBoard key={column} karigars={karigars} today={shopToday()} initialStatus={column} />
    </div>
  );
}
