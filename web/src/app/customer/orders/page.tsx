// My orders [B]
//
// Server Component: the logged-in customer's own orders, read through the
// reports service directly (the query is filtered by the session's user id,
// so no other customer's order can appear). Open orders come first, soonest
// due; delivered and cancelled ones after, newest first. An order whose
// pieces are all ready gets a "ready to collect" notice at the top.

import type { Metadata } from 'next';
import CustomerOrderActions from '@/components/orders/CustomerOrderActions';
import Card from '@/components/ui/Card';
import { requireSession } from '@/server/auth/session';
import { listCustomerOrders } from '@/server/services/reports';
import { formatDate, formatRs, statusLabel } from '@/lib/format';
import type { CustomerOrder } from '@/lib/validators/reports';

export const metadata: Metadata = { title: 'My orders' };

const BADGE: Record<string, string> = {
  booked: 'bg-gray-100 text-gray-800',
  cutting: 'bg-sky-50 text-sky-800',
  stitching: 'bg-indigo-50 text-indigo-800',
  alteration_requested: 'bg-amber-50 text-amber-900',
  ready: 'bg-green-50 text-green-800',
  delivered: 'bg-teal-50 text-teal-800',
  cancelled: 'bg-gray-100 text-gray-500 line-through',
};

function Badge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[status] ?? BADGE.booked}`}>
      {statusLabel(status)}
    </span>
  );
}

function OrderCard({ order }: { order: CustomerOrder }) {
  const closed = order.status === 'delivered' || order.status === 'cancelled';
  return (
    <li className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900">
            {order.orderNo} <Badge status={order.status} />
          </p>
          <p className="text-sm text-gray-600">
            Booked {formatDate(order.bookedOn)} ·{' '}
            {order.status === 'delivered' && order.deliveredAt
              ? `delivered ${formatDate(order.deliveredAt)}`
              : `due ${formatDate(order.dueDate)}`}
          </p>
        </div>
        <div className="text-right text-sm tabular-nums">
          <p className="text-gray-900">{formatRs(order.total)}</p>
          {order.status !== 'cancelled' && (
            <p className={order.balance > 0 ? 'font-medium text-gray-900' : 'text-gray-500'}>
              {order.balance > 0 ? `${formatRs(order.balance)} to pay` : 'Paid'}
            </p>
          )}
        </div>
      </div>

      <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100 text-sm">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2">
            <span className="text-gray-800">{item.garmentName}</span>
            <span className="flex items-center gap-3">
              {!closed && <Badge status={item.status} />}
              <span className="tabular-nums text-gray-600">{formatRs(item.price)}</span>
            </span>
          </li>
        ))}
      </ul>

      <CustomerOrderActions orderId={order.id} orderNo={order.orderNo} status={order.status} />
    </li>
  );
}

export default async function CustomerOrdersPage() {
  const user = await requireSession(['customer']);
  const orders = await listCustomerOrders(user.id);
  const ready = orders.filter((o) => o.status === 'ready');
  const open = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const past = orders.filter((o) => o.status === 'delivered' || o.status === 'cancelled');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-gray-900">My orders</h1>
        <p className="mt-1 text-sm text-gray-600">Track your stitching and what is left to pay.</p>
      </header>

      {ready.length > 0 && (
        <section aria-label="Ready to collect" className="space-y-2">
          {ready.map((o) => (
            <p key={o.id} role="status" className="flex items-start gap-2 rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900">
              <span aria-hidden="true">✓</span>
              <span>
                <strong>{o.orderNo} is ready to collect.</strong>{' '}
                {o.balance > 0 ? `Please bring ${formatRs(o.balance)} for the balance.` : 'It is fully paid.'}
              </span>
            </p>
          ))}
        </section>
      )}

      {orders.length === 0 ? (
        <Card>
          <p className="text-sm text-gray-600">You have no orders yet. Your orders show here once the shop books them.</p>
        </Card>
      ) : (
        <>
          <section aria-labelledby="open-orders" className="space-y-3">
            <h2 id="open-orders" className="text-base font-semibold text-gray-900">
              In progress ({open.length})
            </h2>
            {open.length === 0 ? (
              <p className="text-sm text-gray-600">Nothing in progress right now.</p>
            ) : (
              <ul className="space-y-3">
                {open.map((o) => (
                  <OrderCard key={o.id} order={o} />
                ))}
              </ul>
            )}
          </section>

          {past.length > 0 && (
            <section aria-labelledby="past-orders" className="space-y-3">
              <h2 id="past-orders" className="text-base font-semibold text-gray-900">
                Delivered and cancelled ({past.length})
              </h2>
              <ul className="space-y-3">
                {past.map((o) => (
                  <OrderCard key={o.id} order={o} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
