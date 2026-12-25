// The form that records a payment [B]
//
//   <RecordPaymentForm orderId={order.id} summary={summary} onSaved={(text) => ...} />
//
// Calls POST /api/orders/:id/payments (owner only). The form runs the same Zod
// schema as the server (recordPaymentSchema), and also checks the amount
// against the balance shown. If the server still refuses (422 OVERPAYMENT,
// because someone else took a payment meanwhile), the page loads the latest
// figures and the form says so.

'use client';

import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import Input, { fieldClass } from '@/components/ui/Input';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import { formatRs } from '@/lib/format';
import { useRefresh } from '@/lib/useRefresh';
import {
  PAYMENT_KIND_LABELS,
  PAYMENT_KINDS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  recordPaymentSchema,
  type Payment,
  type PaymentKind,
  type PaymentMethod,
  type PaymentSummary,
  type RecordPaymentData,
} from '@/lib/validators/order';

export interface RecordPaymentFormProps {
  /** The order's database id (orders.id), not the SB-1042 order number. */
  orderId: number;
  summary: PaymentSummary;
  /** Called after the payment is saved, with a sentence that says so. */
  onSaved: (message: string) => void;
}

interface FormValues {
  amount: number;
  method: PaymentMethod;
  kind: PaymentKind;
  note: string;
}

export default function RecordPaymentForm({ orderId, summary, onSaved }: RecordPaymentFormProps) {
  const { refresh, refreshing } = useRefresh();
  const [failed, setFailed] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, RecordPaymentData>({
    // The form's values are the schema's input; the resolver hands onSubmit the parsed output.
    resolver: zodResolver(recordPaymentSchema as never) as never,
    defaultValues: { amount: summary.balance, method: 'cash', kind: 'balance', note: '' },
  });
  const amount = useWatch({ control, name: 'amount' });

  // The balance changed under us (another payment): offer the new one.
  useEffect(() => setValue('amount', summary.balance), [summary.balance, setValue]);

  async function onSubmit(values: RecordPaymentData) {
    setFailed(null);
    if (values.amount > summary.balance) {
      setError('amount', { message: `Only ${formatRs(summary.balance)} is due` });
      return;
    }
    try {
      const { payment, summary: now } = await api.post<{ payment: Payment; summary: PaymentSummary }>(
        `/orders/${orderId}/payments`,
        values,
      );
      onSaved(
        now.balance === 0
          ? `${formatRs(payment.amount)} received. ${now.orderNo} is fully paid.`
          : `${formatRs(payment.amount)} received. ${formatRs(now.balance)} still due.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.fieldIssues.length) {
        for (const issue of err.fieldIssues) {
          if (issue.path === 'amount' || issue.path === 'method' || issue.path === 'kind' || issue.path === 'note') {
            setError(issue.path, { message: issue.message });
          }
        }
        return;
      }
      // The figures changed under us (another payment, a cancellation): show the latest.
      if (err instanceof ApiError && err.status === 422) refresh();
      setFailed(errorMessage(err));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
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
              className="mt-1 text-sm font-medium text-brand-700 hover:underline"
              onClick={() => setValue('amount', summary.balance, { shouldValidate: true })}
            >
              Full balance ({formatRs(summary.balance)})
            </button>
          )}
        </div>
        <div>
          <label htmlFor={`payment-method-${orderId}`} className="mb-1 block text-sm font-semibold text-gray-800">
            Paid by
          </label>
          <select id={`payment-method-${orderId}`} className={fieldClass} {...register('method')}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`payment-kind-${orderId}`} className="mb-1 block text-sm font-semibold text-gray-800">
            Kind
          </label>
          <select id={`payment-kind-${orderId}`} className={fieldClass} {...register('kind')}>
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
      <Button type="submit" className="mt-5" fullWidth loading={isSubmitting || refreshing}>
        Record payment
      </Button>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {failed}
        </p>
      )}
    </form>
  );
}
