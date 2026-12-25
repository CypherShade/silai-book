// Shop details + daily capacity form (Client Component) [A]
'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { api, errorMessage } from '@/lib/apiClient';
import { useRefresh } from '@/lib/useRefresh';
import { shopSchema, type Shop, type ShopInput, type ShopUpdate } from '@/lib/validators/shop';

export default function ShopForm({ shop }: { shop: Shop | null }) {
  const { refresh } = useRefresh();
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
    reset,
  } = useForm<ShopInput, unknown, ShopUpdate>({
    resolver: zodResolver(shopSchema),
    defaultValues: {
      name: shop?.name ?? '',
      phone: shop?.phone ?? '',
      address: shop?.address ?? '',
      dailyCapacity: shop?.dailyCapacity ?? 10,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      const { shop: saved } = await api.put<{ shop: Shop }>('/shop', values);
      reset({ name: saved.name, phone: saved.phone ?? '', address: saved.address ?? '', dailyCapacity: saved.dailyCapacity });
      setMessage({ kind: 'ok', text: 'Settings saved.' });
      refresh();
    } catch (err) {
      setMessage({ kind: 'error', text: errorMessage(err) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Input label="Shop name" error={errors.name?.message} {...register('name')} />
      <Input label="Phone" type="tel" inputMode="tel" error={errors.phone?.message} {...register('phone')} />
      <Input label="Address" className="sm:col-span-2" error={errors.address?.message} {...register('address')} />
      <Input
        label="Daily capacity (pieces)"
        type="number"
        min={0}
        inputMode="numeric"
        hint="How many pieces the shop can finish per day. Bookings stop when a day is full."
        error={errors.dailyCapacity?.message}
        {...register('dailyCapacity', { valueAsNumber: true })}
      />
      <div className="flex items-end gap-3 sm:col-span-2">
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Save settings
        </Button>
        {message && (
          <p role="status" className={message.kind === 'ok' ? 'text-sm text-thread-700' : 'text-sm text-red-600'}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
