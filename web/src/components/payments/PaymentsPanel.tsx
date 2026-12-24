// Payments panel [B]
//
// Client Component: an order's money position (total, paid, balance due), the
// list of payments, and a form to record a new one. Built to drop into the
// order detail page (owner/orders/[id], Tehreem) and anywhere else an order's
// payments are shown.
//
// Props
//   orderId      number, required. The order's database id (orders.id), not
//                the SB-1042 order number.
//   initialData  OrderPayments, optional. { payments, summary } as
//                GET /api/orders/:id/payments returns it. Pass it from a Server
//                Component so the panel renders with data and no loading state:
//                  const data = await getOrderPayments(order.id, user);  // '@/server/services/payments'
//                Left out, the panel fetches it on mount.
//   canRecord    boolean, default true. False hides the "Record payment" form
//                (read-only view, e.g. for a customer). The form also hides by
//                itself when nothing is due or the order is cancelled.
//   onChange     (summary: PaymentSummary) => void, optional. Called after each
//                payment is saved, with the new { total, paid, balance, ... },
//                e.g. to enable a "Mark delivered" button once balance is 0.
//                Only a Client Component parent can pass a function, so a
//                Server Component page leaves it out.
//   className    string, optional. Extra classes on the outer Card.
//
// Example (Server Component page):
//
//   import PaymentsPanel from '@/components/payments/PaymentsPanel';
//   import { getOrderPayments } from '@/server/services/payments';
//
//   const payments = await getOrderPayments(order.id, user);
//   <PaymentsPanel orderId={order.id} initialData={payments} />
//
// Calls POST /api/orders/:id/payments (owner only). The form runs the same
// Zod schema as the server (recordPaymentSchema), and also checks the amount
// against the balance shown. If the server still refuses (422 OVERPAYMENT,
// because someone else took a payment meanwhile), the panel reloads the
// latest figures and says so.

'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import { formatRs } from '@/lib/format';
import {
  PAYMENT_KIND_LABELS,
  PAYMENT_KINDS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  recordPaymentSchema,
  type OrderPayments,
  type Payment,
  type PaymentKind,
  type PaymentMethod,
  type PaymentSummary,
  type RecordPaymentData,
} from '@/lib/validators/order';

export interface PaymentsPanelProps {
  orderId: number;
  initialData?: OrderPayments;
  canRecord?: boolean;
  onChange?: (summary: PaymentSummary) => void;
  className?: string;
}

interface FormValues {
  amount: number;
  method: PaymentMethod;
  kind: PaymentKind;
  note: string;
}

const SELECT_CLASS =
  'block h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 focus:outline-2 focus:outline-teal-700';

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

export default function PaymentsPanel({ orderId, initialData, canRecord = true, onChange, className = '' }: PaymentsPanelProps) {
  const [data, setData] = useState<OrderPayments | null>(initialData ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, RecordPaymentData>({
    // The form's values are the schema's input; the resolver hands onSubmit the parsed output.
    resolver: zodResolver(recordPaymentSchema as never) as never,
    defaultValues: { amount: initialData?.summary.balance ?? 0, method: 'cash', kind: 'balance', note: '' },
  });
  const amount = useWatch({ control, name: 'amount' });

  const load = useCallback(async (): Promise<OrderPayments | null> => {
    try {
      const fresh = await api.get<OrderPayments>(`/orders/${orderId}/payments`);
      setData(fresh);
      setLoadError(null);
      return fresh;
    } catch (err) {
      setLoadError(errorMessage(err));
      return null;
    }
  }, [orderId]);

  useEffect(() => {
    if (initialData) return;
    void load().then((fresh) => {
      if (fresh) setValue('amount', fresh.summary.balance);
    });
  }, [initialData, load, setValue]);

  async function onSubmit(values: RecordPaymentData) {
    setMessage(null);
    const balance = data?.summary.balance ?? 0;
    if (values.amount > balance) {
      setError('amount', { message: `Only ${formatRs(balance)} is due` });
      return;
    }
    try {
      const { payment, summary } = await api.post<{ payment: Payment; summary: PaymentSummary }>(
        `/orders/${orderId}/payments`,
        values,
      );
      setData((prev) => ({ payments: [...(prev?.payments ?? []), payment], summary }));
      reset({ amount: summary.balance, method: values.method, kind: 'balance', note: '' });
      setMessage({
        tone: 'ok',
        text:
          summary.balance === 0
            ? `${formatRs(payment.amount)} received. ${summary.orderNo} is fully paid.`
            : `${formatRs(payment.amount)} received. ${formatRs(summary.balance)} still due.`,
      });
      onChange?.(summary);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.fieldIssues.length) {
        for (const issue of err.fieldIssues) {
          if (issue.path === 'amount' || issue.path === 'method' || issue.path === 'kind' || issue.path === 'note') {
            setError(issue.path, { message: issue.message });
          }
        }
        return;
      }
      if (err instanceof ApiError && err.status === 422) {
        // The figures changed under us (another payment, a cancellation): show the latest.
        const fresh = await load();
        if (fresh) setValue('amount', fresh.summary.balance);
      }
      setMessage({ tone: 'error', text: errorMessage(err) });
    }
  }

  const summary = data?.summary;
  const payments = data?.payments ?? [];
  const cancelled = summary?.status === 'cancelled';
  const showForm = canRecord && !!summary && !cancelled && summary.balance > 0;

  return (
    <Card title="Payments" className={className}>
      {loadError && !data ? (
        <div className="text-sm text-red-600" role="alert">
          <p>{loadError}</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : !summary ? (
        <p className="text-sm text-gray-500" aria-busy="true">
          Loading payments...
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-3 rounded-lg bg-gray-50 p-3 text-sm" aria-label="Payment totals">
            <div>
              <dt className="text-gray-600">Total</dt>
              <dd className="font-semibold tabular-nums text-gray-900" data-testid="payments-total">
                {formatRs(summary.total)}
              </dd>
            </div>
            <div>
              <dt className="text-gray-600">Paid</dt>
              <dd className="font-semibold tabular-nums text-gray-900" data-testid="payments-paid">
                {formatRs(summary.paid)}
              </dd>
            </div>
            <div>
              <dt className="text-gray-600">Balance due</dt>
              <dd
                className={`font-semibold tabular-nums ${summary.balance > 0 ? 'text-amber-700' : 'text-teal-700'}`}
                data-testid="payments-balance"
              >
                {cancelled ? 'Cancelled' : summary.balance > 0 ? formatRs(summary.balance) : 'Paid in full'}
              </dd>
            </div>
          </dl>

          {payments.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">No payments yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto contain-inline-size">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-gray-200 text-gray-600">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">Date</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Kind</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Method</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Note</th>
                    <th scope="col" className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 whitespace-nowrap text-gray-700">{formatWhen(p.createdAt)}</td>
                      <td className="py-2 pr-3 text-gray-900">{PAYMENT_KIND_LABELS[p.kind] ?? p.kind}</td>
                      <td className="py-2 pr-3 text-gray-700">{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</td>
                      <td className="py-2 pr-3 text-gray-600">{p.note ?? ''}</td>
                      <td className="py-2 text-right font-medium tabular-nums text-gray-900">{formatRs(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {message && (
            <p
              className={`mt-4 text-sm ${message.tone === 'ok' ? 'text-teal-700' : 'text-red-600'}`}
              role={message.tone === 'ok' ? 'status' : 'alert'}
            >
              {message.text}
            </p>
          )}

          {showForm && (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 border-t border-gray-200 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-gray-900">Record payment</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Input
                    label="Amount (Rs)"
                    type="number"
                    min={1}
                    max={summary.balance}
                    step={1}
                    inputMode="numeric"
                    error={errors.amount?.message}
                    {...register('amount', { valueAsNumber: true })}
                  />
                  {amount !== summary.balance && (
                    <button
                      type="button"
                      className="mt-1 text-sm font-medium text-teal-700 hover:underline"
                      onClick={() => setValue('amount', summary.balance, { shouldValidate: true })}
                    >
                      Full balance ({formatRs(summary.balance)})
                    </button>
                  )}
                </div>
                <div>
                  <label htmlFor={`payment-method-${orderId}`} className="mb-1 block text-sm font-medium text-gray-800">
                    Paid by
                  </label>
                  <select id={`payment-method-${orderId}`} className={SELECT_CLASS} {...register('method')}>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`payment-kind-${orderId}`} className="mb-1 block text-sm font-medium text-gray-800">
                    Kind
                  </label>
                  <select id={`payment-kind-${orderId}`} className={SELECT_CLASS} {...register('kind')}>
                    {PAYMENT_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {PAYMENT_KIND_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Note (optional)"
                  maxLength={200}
                  placeholder="e.g. Paid by brother"
                  error={errors.note?.message}
                  {...register('note')}
                />
              </div>
              <Button type="submit" className="mt-4" loading={isSubmitting}>
                Record payment
              </Button>
            </form>
          )}
        </>
      )}
    </Card>
  );
}
