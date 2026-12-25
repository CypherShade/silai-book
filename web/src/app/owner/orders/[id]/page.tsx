// Order detail: items, history, photos, payments, slip [C]
//
// Server Component: reads everything through the services in one go. The parts
// that change something (OrderNextStep, OrderPayments, OrderActions,
// PhotoUploader) are Client Components that call the API and then
// router.refresh(), which runs this page again.

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import OrderActions from '@/components/orders/OrderActions';
import OrderDue from '@/components/orders/OrderDue';
import OrderHistory from '@/components/orders/OrderHistory';
import OrderNextStep from '@/components/orders/OrderNextStep';
import OrderPayments from '@/components/orders/OrderPayments';
import OrderSeam from '@/components/orders/OrderSeam';
import OrderPiece from '@/components/orders/OrderPiece';
import StatusBadge from '@/components/orders/StatusBadge';
import PaymentsPanel from '@/components/payments/PaymentsPanel';
import { requireSession } from '@/server/auth/session';
import { AppError } from '@/server/http/AppError';
import { getBookedOrder } from '@/server/services/booking';
import { labelMeasurements, listKarigars } from '@/server/services/karigars';
import { getOrderPayments } from '@/server/services/payments';
import { listGarmentTypes } from '@/server/services/shop';
import { listOrderPhotos } from '@/server/services/storage';
import { getOrderHistory } from '@/server/services/workflow';
import { formatDate } from '@/lib/format';
import { orderIdSchema } from '@/lib/validators/order';
import { shopToday } from '@/lib/validators/reports';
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

  // A short note sits beside the name; a long one gets its own line.
  const note = order.notes && (
    <p className="rounded-2xl bg-apricot px-4 py-2.5 text-sm break-words text-tape-900">
      <span className="font-bold">Note:</span> {order.notes}
    </p>
  );
  const shortNote = (order.notes?.length ?? 0) <= 40;

  return (
    <div className="@container mx-auto max-w-6xl space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <Link
          href="/owner/board"
          aria-label="Back to the board"
          title="Back to the board"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-900 hover:border-brand-400 hover:bg-brand-50"
        >
          <Icon name="left" />
        </Link>
        <div className="mr-auto min-w-0">
          <h1 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-3xl text-gray-900">
            <Link href={`/owner/customers/${order.customer.id}`} className="hover:text-brand-600 hover:underline">
              {order.customer.name}
            </Link>
            <StatusBadge status={order.status} />
          </h1>
          <p className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{order.orderNo}</span>, {order.customer.phone}, booked {formatDate(order.bookedOn)}
          </p>
        </div>
        {shortNote && note}
        {/* A plain link: the browser opens the PDF in a new tab, ready to print. */}
        <a href={`/api/orders/${order.id}/slip`} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
          <Icon name="printer" />
          Print slip
        </a>
        <OrderActions orderId={order.id} status={order.status} balance={order.balance} />
      </header>

      {!shortNote && note}

      {order.status !== 'cancelled' && (
        <section aria-label="Progress">
          <OrderSeam status={order.status} />
        </section>
      )}

      <div className="grid gap-4 @4xl:grid-cols-[1.25fr_1.1fr_0.8fr]">
        <OrderNextStep orderId={order.id} orderStatus={order.status} items={order.items} karigars={activeKarigars} />
        <OrderPayments orderId={order.id} summary={payments.summary} />
        <OrderDue status={order.status} dueDate={order.dueDate} today={shopToday()} />
      </div>

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_21rem]">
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
              />
            ))}
          </ul>
        </Card>
        <div className="space-y-4">
          <PaymentsPanel payments={payments.payments} />
          <OrderHistory entries={history} />
        </div>
      </div>
    </div>
  );
}
