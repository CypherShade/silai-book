// The balance box of the order page [C]
//
//   <OrderPayments orderId={order.id} summary={payments.summary} />
//
// How much is still due, how much of the total is paid, and "Record payment",
// which opens the form in a dialog. After a payment is saved the page's data is
// loaded again, so the balance, the list and the "Mark delivered" question
// are up to date.

'use client';

import { useRef, useState } from 'react';
import RecordPaymentForm from '@/components/payments/RecordPaymentForm';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { formatRs } from '@/lib/format';
import { useRefresh } from '@/lib/useRefresh';
import type { PaymentSummary } from '@/lib/validators/order';

export default function OrderPayments({ orderId, summary }: { orderId: number; summary: PaymentSummary }) {
  const { refresh, refreshing } = useRefresh();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const { total, paid, balance } = summary;
  const cancelled = summary.status === 'cancelled';
  const due = balance > 0 && !cancelled;
  // Never "100%" while a few rupees are still due.
  const percent = total > 0 ? Math.min(Math.floor((paid / total) * 100), 100) : 100;

  return (
    <section aria-label="Balance" className="flex flex-col justify-between gap-3 rounded-3xl bg-brand-900 p-5 text-white">
      <div className="flex items-center gap-4">
        <div className="relative size-20 shrink-0">
          <svg viewBox="0 0 80 80" className="size-full -rotate-90" fill="none" strokeWidth="9" aria-hidden="true">
            <circle cx="40" cy="40" r="34" className="stroke-brand-700" />
            {percent > 0 && (
              <circle cx="40" cy="40" r="34" pathLength="100" strokeDasharray={`${percent} 100`} className={due ? 'stroke-ember-light' : 'stroke-thread-300'} />
            )}
          </svg>
          <p className="absolute inset-0 flex flex-col items-center justify-center text-xs leading-tight text-brand-200">
            <span className="text-base font-bold text-white">{percent}%</span>
            paid
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-brand-200">{cancelled ? 'Cancelled order' : 'Balance due'}</p>
          <p className={`font-display text-2xl ${due ? 'text-ember-light' : 'text-thread-200'}`}>
            {cancelled ? 'Nothing due' : due ? formatRs(balance) : 'Paid in full'}
          </p>
          <p className="text-xs text-brand-200">
            {formatRs(paid)} paid of {formatRs(total)}
          </p>
        </div>
      </div>
      {saved && (
        <p role="status" className="text-sm text-thread-200">
          {saved}
        </p>
      )}
      {due && (
        <Button
          fullWidth
          loading={refreshing}
          onClick={() => {
            setSaved(null);
            setOpen(true);
            dialog.current?.showModal();
          }}
        >
          Record payment
        </Button>
      )}

      <dialog
        ref={dialog}
        aria-label="Record payment"
        onClose={() => setOpen(false)}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl bg-white p-6 text-gray-900 open:animate-open backdrop:bg-brand-900/50"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl text-gray-900">Record payment</h2>
            <p className="text-sm text-gray-600">
              {summary.orderNo}, {formatRs(balance)} due
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="-mt-1 -mr-2 flex size-11 items-center justify-center rounded-xl text-gray-700 hover:bg-brand-50"
          >
            <Icon name="close" />
          </button>
        </div>
        {/* Only while open, so it always starts with the current balance. */}
        {open && (
          <RecordPaymentForm
            orderId={orderId}
            summary={summary}
            onSaved={(message) => {
              dialog.current?.close();
              setSaved(message);
              refresh();
            }}
          />
        )}
      </dialog>
    </section>
  );
}
