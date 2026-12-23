// Kanban board [C]
//
// Server Component that loads the karigars for the dropdowns. The board itself
// is a Client Component: it filters, moves and assigns without reloading the
// page, so its orders live in the Redux store.

import type { Metadata } from 'next';
import OrdersBoard from '@/components/board/OrdersBoard';
import { shopToday } from '@/lib/validators/reports';
import { listKarigars } from '@/server/services/karigars';

export const metadata: Metadata = { title: 'Board' };

export default async function OwnerBoardPage() {
  const karigars = (await listKarigars()).filter((k) => k.isActive).map(({ id, name }) => ({ id, name }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Board</h1>
      <OrdersBoard karigars={karigars} today={shopToday()} />
    </div>
  );
}
