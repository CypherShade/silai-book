// Payments panel [B]
//
//   <PaymentsPanel payments={payments} />
//
// The list of an order's payments, oldest first: kind, when, how, note and
// amount. The totals and the "Record payment" button are in the balance box
// of the order page (components/orders/OrderPayments).

import Card from '@/components/ui/Card';
import { formatRs } from '@/lib/format';
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, type Payment } from '@/lib/validators/order';

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    // Shop time on the server and in the browser, or the two would not match.
    timeZone: 'Asia/Karachi',
  });
}

export default function PaymentsPanel({ payments }: { payments: Payment[] }) {
  return (
    <Card title={`Payments (${payments.length})`}>
      {payments.length === 0 ? (
        <p className="text-sm text-gray-600">No payments yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 text-sm">
          {payments.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="font-semibold text-gray-900">{PAYMENT_KIND_LABELS[p.kind] ?? p.kind}</p>
                <p className="text-xs text-gray-600">
                  {formatWhen(p.createdAt)}, {PAYMENT_METHOD_LABELS[p.method] ?? p.method}
                </p>
                {p.note && <p className="text-xs break-words text-gray-700">{p.note}</p>}
              </div>
              <span className="shrink-0 font-semibold tabular-nums text-thread-700">{formatRs(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
