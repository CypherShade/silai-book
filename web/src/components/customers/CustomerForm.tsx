// Add a walk-in customer / edit a customer (Client Component) [B]
//
//   <CustomerForm />                      POST /api/customers, then opens the new customer
//   <CustomerForm customer={customer} />  PUT /api/customers/:id, then refreshes the page
//
// Uses the same Zod schema as the Route Handler, so the rules match exactly.

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import { useRefresh } from '@/lib/useRefresh';
import {
  customerSchema,
  type Customer,
  type CustomerData,
  type CustomerInput,
} from '@/lib/validators/customer';

export default function CustomerForm({ customer }: { customer?: Customer }) {
  const router = useRouter();
  const { refresh } = useRefresh();
  const isEdit = Boolean(customer);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [existingId, setExistingId] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CustomerInput, unknown, CustomerData>({
    resolver: zodResolver(customerSchema),
    defaultValues: { name: customer?.name ?? '', phone: customer?.phone ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    setExistingId(null);
    try {
      if (customer) {
        const { customer: saved } = await api.put<{ customer: Customer }>(`/customers/${customer.id}`, values);
        reset({ name: saved.name, phone: saved.phone });
        setMessage({ kind: 'ok', text: 'Customer saved.' });
        refresh();
      } else {
        const { customer: created } = await api.post<{ customer: Customer }>('/customers', values);
        reset();
        router.push(`/owner/customers/${created.id}`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        // Show server-side field errors next to the right input.
        for (const issue of err.fieldIssues) {
          if (issue.path === 'name' || issue.path === 'phone') setError(issue.path, { message: issue.message });
        }
        if (err.code === 'PHONE_TAKEN') {
          setError('phone', { message: err.message });
          const id = (err.details as { customerId?: number } | undefined)?.customerId;
          if (id) setExistingId(id);
          return;
        }
      }
      setMessage({ kind: 'error', text: errorMessage(err) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className={`grid gap-4 sm:items-start ${isEdit ? 'sm:grid-cols-[1fr_1fr_auto]' : 'sm:grid-cols-2'}`}>
      <Input label="Name" autoComplete="off" error={errors.name?.message} {...register('name')} />
      <Input
        label="Phone"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="03001234567"
        error={errors.phone?.message}
        {...register('phone')}
      />
      <div className={isEdit ? 'sm:pt-6' : 'sm:col-span-2'}>
        <Button type="submit" loading={isSubmitting} disabled={isEdit && !isDirty} fullWidth>
          {isEdit ? 'Save' : 'Add customer'}
        </Button>
      </div>
      {existingId && (
        <p className="text-sm sm:col-span-full">
          <Link href={`/owner/customers/${existingId}`} className="font-medium text-brand-700 hover:underline">
            Open the customer with this number
          </Link>
        </p>
      )}
      {message && (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`text-sm sm:col-span-full ${message.kind === 'ok' ? 'text-thread-700' : 'text-red-600'}`}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
