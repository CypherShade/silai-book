// Order detail: items, history, photos, payments, slip [C]
//
// Server Component: reads everything through the services in one go. The parts
// that change something (OrderPiece, PhotoUploader, OrderActions,
// OrderPayments) are Client Components that call the API and then
// router.refresh(), which runs this page again.

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import OrderActions from '@/components/orders/OrderActions';
import OrderHistory from '@/components/orders/OrderHistory';
import OrderPayments from '@/components/orders/OrderPayments';
import OrderSeam from '@/components/orders/OrderSeam';
import OrderPiece from '@/components/orders/OrderPiece';
import StatusBadge from '@/components/orders/StatusBadge';
import { requireSession } from '@/server/auth/session';
import { AppError } from '@/server/http/AppError';
import { getBookedOrder } from '@/server/services/booking';
import { labelMeasurements, listKarigars } from '@/server/services/karigars';
import { getOrderPayments } from '@/server/services/payments';
import { listGarmentTypes } from '@/server/services/shop';
import { listOrderPhotos } from '@/server/services/storage';
import { getOrderHistory } from '@/server/services/workflow';
import { formatDate, formatRs } from '@/lib/format';
import { orderIdSchema } from '@/lib/validators/order';
import { buttonClass } from '@/components/ui/Button';

export const metadata: Metadata = { title: 'Order' };

async function loadOrder(rawId: string) {
  const id = orderIdSchema.safeParse(rawId);
  if (!id.success) notFound();
  try {
    return await getBookedOrder(id.data);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
}

export default async function OwnerOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireSession(['owner']);
  const order = await loadOrder((await params).id);
  const [history, photos, payments, karigars, garmentTypes] = await Promise.all([
    getOrderHistory(order.id, user),
    listOrderPhotos(order.id),
    getOrderPayments(order.id, user),
    listKarigars(),
    listGarmentTypes({ forOwner: true }), // also types that are switched off: old orders still use them
  ]);

  const activeKarigars = karigars.filter((k) => k.isActive).map(({ id, name }) => ({ id, name }));
  const fieldsOf = new Map(garmentTypes.map((g) => [g.code, g.fieldDefinitions]));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/owner/board" className="-ml-1 inline-flex h-9 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
        <Icon name="left" className="size-4" />
        Board
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-semibold text-gray-900">
            {order.orderNo} <StatusBadge status={order.status} />
          </h1>
          <p className="text-sm text-gray-600">
            <Link href={`/owner/customers/${order.customer.id}`} className="font-medium text-brand-700 hover:underline">
              {order.customer.name}
            </Link>{' '}
            {order.customer.phone}
          </p>
          <p className="text-sm text-gray-600">
            Booked {formatDate(order.bookedOn)}, <span className="font-medium text-gray-900">due {formatDate(order.dueDate)}</span>
            {order.balance > 0 && `, ${formatRs(order.balance)} to pay`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* A plain link: the browser opens the PDF in a new tab, ready to print. */}
          <a
            href={`/api/orders/${order.id}/slip`}
            target="_blank"
            rel="noreferrer"
            className={buttonClass('secondary')}
          >
            <Icon name="printer" />
            Print slip
          </a>
          <OrderActions orderId={order.id} status={order.status} balance={order.balance} />
        </div>
      </header>

      {order.status !== 'cancelled' && (
        <section aria-label="Progress" className="rounded-2xl border border-gray-200 bg-white px-2 pt-5 pb-4 sm:px-5">
          <OrderSeam status={order.status} />
        </section>
      )}

      {order.notes && <p className="rounded-xl bg-tape-50 p-4 text-sm text-tape-900">Order note: {order.notes}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title={`Pieces (${order.items.length})`}>
            <ul className="divide-y divide-gray-200">
              {order.items.map((item) => (
                <OrderPiece
                  key={item.id}
                  orderId={order.id}
                  orderStatus={order.status}
                  item={item}
                  measurements={labelMeasurements(item.measurements, fieldsOf.get(item.garmentCode) ?? [])}
                  photos={photos.filter((p) => p.itemId === item.id)}
                  karigars={activeKarigars}
                />
              ))}
            </ul>
          </Card>
          {/* key: the panel keeps its first data, so start it again when the status changes (cancelled = nothing due) */}
          <OrderPayments key={order.status} orderId={order.id} data={payments} />
        </div>
        <Card title="History">
          <OrderHistory entries={history} />
        </Card>
      </div>
    </div>
  );
}
