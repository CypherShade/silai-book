// My orders [B]
//
// Server Component: the logged-in customer's own orders, read through the
// reports service directly (the query is filtered by the session's user id,
// so no other customer's order can appear). Open orders come first, soonest
// due; delivered and cancelled ones after, newest first. An order whose
// pieces are all ready gets a "ready to collect" notice at the top.

import type { Metadata } from 'next';
import OrderSeam from '@/components/orders/OrderSeam';
import StatusBadge from '@/components/orders/StatusBadge';
import CustomerOrderActions from '@/components/orders/CustomerOrderActions';
import Card from '@/components/ui/Card';
import GarmentIcon from '@/components/ui/GarmentIcon';
import Icon from '@/components/ui/Icon';
import { requireSession } from '@/server/auth/session';
import { listCustomerOrders } from '@/server/services/reports';
import { formatDate, formatRs } from '@/lib/format';
import type { CustomerOrder } from '@/lib/validators/reports';

export const metadata: Metadata = { title: 'My orders' };

function OrderCard({ order }: { order: CustomerOrder }) {
  const closed = order.status === 'delivered' || order.status === 'cancelled';
  return (
    <li className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
            {order.orderNo} {closed && <StatusBadge status={order.status} />}
          </h3>
          <p className="text-sm text-gray-600">
            {order.status === 'delivered' && order.deliveredAt
              ? `Delivered ${formatDate(order.deliveredAt)}`
              : `Due ${formatDate(order.dueDate)}`}
            , booked {formatDate(order.bookedOn)}
          </p>
        </div>
        <div className="flex w-full items-baseline justify-between text-sm tabular-nums sm:block sm:w-auto sm:text-right">
          <p className="text-gray-900">{formatRs(order.total)}</p>
          {order.status !== 'cancelled' && (
            <p className={order.balance > 0 ? 'font-medium text-gray-900' : 'text-gray-600'}>
              {order.balance > 0 ? `${formatRs(order.balance)} to pay` : 'Paid'}
            </p>
          )}
        </div>
      </div>

      {!closed && (
        <div className="-mx-2 mt-5 mb-5">
          <OrderSeam status={order.status} sewIn />
        </div>
      )}

      <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100 text-sm">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2">
            <span className="flex items-center gap-3 font-medium text-gray-800">
              <GarmentIcon garment={item.garmentName} className="size-9" />
              {item.garmentName}
            </span>
            <span className="flex items-center gap-3">
              {!closed && <StatusBadge status={item.status} />}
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
        <h1 className="text-3xl font-semibold text-gray-900">My orders</h1>
        <p className="mt-1 text-sm text-gray-600">Track your stitching and what is left to pay.</p>
      </header>

      {ready.length > 0 && (
        <section aria-label="Ready to collect" className="space-y-2">
          {ready.map((o) => (
            <p key={o.id} role="status" className="flex items-start gap-2 rounded-2xl border border-thread-300 bg-thread-50 px-4 py-4 text-thread-900">
              <Icon name="check" className="size-6 text-thread-600" />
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
            <h2 id="open-orders" className="text-xl font-semibold text-gray-900">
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
              <h2 id="past-orders" className="text-xl font-semibold text-gray-900">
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
