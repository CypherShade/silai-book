// Closed dates: add and remove (Client Component) [A]
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { api, errorMessage } from '@/lib/apiClient';
import { closedDateSchema, type ClosedDate } from '@/lib/validators/shop';
import { formatDate } from '@/lib/format';

export default function ClosedDatesPanel({ closedDates, today }: { closedDates: ClosedDate[]; today: string }) {
  const router = useRouter();
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = closedDateSchema.safeParse({ date, reason });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid date');
      return;
    }
    setAdding(true);
    try {
      await api.post('/closed-dates', parsed.data);
      setDate('');
      setReason('');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function remove(d: string) {
    setError(null);
    setRemoving(d);
    try {
      await api.delete(`/closed-dates/${d}`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={add} noValidate className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
        <Input label="Date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        <Input
          label="Reason (optional)"
          placeholder="Eid ul Adha"
          maxLength={100}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button type="submit" loading={adding} disabled={!date}>
          Close date
        </Button>
      </form>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {closedDates.length === 0 ? (
        <p className="text-sm text-gray-600">No upcoming closed dates. Bookings are open every day.</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {closedDates.map((c) => (
            <li key={c.date} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-gray-900">{formatDate(c.date)}</p>
                {c.reason && <p className="text-xs text-gray-500">{c.reason}</p>}
              </div>
              <Button variant="ghost" size="sm" loading={removing === c.date} onClick={() => remove(c.date)}>
                Reopen
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
