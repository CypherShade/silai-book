// Booking form: items, due date, advance [B]
//
// Client Component. React Hook Form with useFieldArray for the pieces and
// zodResolver(createOrderSchema): the same Zod schema POST /api/orders runs.
//
//   1. Customer   search (GET /api/customers?search=) or pre-picked from ?customer=
//   2. Pieces     garment, measurement profile, price, fabric note; add/remove rows
//   3. Due date   CapacityCalendar (GET /api/capacity): days without room are disabled
//   4. Advance    amount + method; total and balance update live
//
// Idempotency: one random key per order. Every retry of the same order
// (network error, double click) sends the same key, so the server books it at
// most once; a 200 replay shows the order it already booked. A new key is made
// only after a booking succeeds. A 409 DAY_FULL / DAY_CLOSED reloads the
// calendar and asks for another date (nothing was booked, so the key is reused).

'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button, { buttonClass } from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import GarmentIcon from '@/components/ui/GarmentIcon';
import Initials from '@/components/ui/Initials';
import Input, { fieldClass, textareaClass } from '@/components/ui/Input';
import CapacityCalendar from '@/components/booking/CapacityCalendar';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import { formatDate, formatRs } from '@/lib/format';
import { useDebounce } from '@/lib/useDebounce';
import {
  createOrderSchema,
  orderTotal,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type BookedOrder,
  type CapacityRange,
  type CreateOrderData,
  type CreateOrderInput,
  type DayCapacity,
} from '@/lib/validators/order';
import type { Customer, CustomerListItem } from '@/lib/validators/customer';
import type { MeasurementProfile } from '@/lib/validators/garments';

export interface BookingGarment {
  code: string;
  name: string;
  customerPrice: number;
}

interface Props {
  garmentTypes: BookingGarment[];
  today: string;
  initialCapacity: CapacityRange;
  initialCustomer: Customer | null;
  initialProfiles: MeasurementProfile[];
}

interface FormValues {
  customerId: number;
  dueDate: string;
  items: { garmentCode: string; profileId: number | null; price: number; fabricNote: string }[];
  advance: { amount: number; method: (typeof PAYMENT_METHODS)[number] };
  notes: string;
}

/** A random Idempotency-Key. randomUUID needs a secure context, so fall back to getRandomValues. */
function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Latest profile per garment and label (older ones are history). */
function latestProfiles(profiles: MeasurementProfile[]): MeasurementProfile[] {
  return profiles.filter((p) => p.isLatest);
}

/** The profile a new row should start with: "Self" first, else the newest. */
function defaultProfileFor(profiles: MeasurementProfile[], garmentCode: string): number | null {
  const forGarment = latestProfiles(profiles).filter((p) => p.garmentCode === garmentCode);
  return (forGarment.find((p) => p.label.toLowerCase() === 'self') ?? forGarment[0])?.id ?? null;
}

export default function NewOrderForm({ garmentTypes, today, initialCapacity, initialCustomer, initialProfiles }: Props) {
  const [customer, setCustomer] = useState<Customer | null>(initialCustomer);
  const [profiles, setProfiles] = useState<MeasurementProfile[]>(initialProfiles);
  const [booked, setBooked] = useState<{ order: BookedOrder; replayed: boolean } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [calendarKey, setCalendarKey] = useState(0);
  // The picked day as the calendar showed it, for the summary box.
  const [dueDay, setDueDay] = useState<DayCapacity | null>(null);
  const idempotencyKey = useRef<string>('');
  if (!idempotencyKey.current) idempotencyKey.current = newIdempotencyKey();

  const firstGarment = garmentTypes[0];
  const blankItem = (code = firstGarment?.code ?? '', list = profiles) => ({
    garmentCode: code,
    profileId: defaultProfileFor(list, code),
    price: garmentTypes.find((g) => g.code === code)?.customerPrice ?? 0,
    fabricNote: '',
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, CreateOrderData>({
    // The form's values are the schema's input; the resolver hands onSubmit the parsed output.
    resolver: zodResolver(createOrderSchema as never) as never,
    defaultValues: {
      customerId: initialCustomer?.id ?? 0,
      dueDate: '',
      items: [blankItem(firstGarment?.code, initialProfiles)],
      advance: { amount: 0, method: 'cash' },
      notes: '',
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const items = useWatch({ control, name: 'items' });
  const advance = useWatch({ control, name: 'advance.amount' });
  const total = orderTotal(items ?? []);
  const balance = Math.max(0, total - (Number.isFinite(advance) ? advance : 0));
  const pieces = items?.length ?? 0;
  const priced = pieces > 0 && items.every((i) => i.price > 0);

  async function pickCustomer(c: Customer) {
    setCustomer(c);
    setValue('customerId', c.id, { shouldValidate: true });
    setMessage(null);
    try {
      const { profiles: list } = await api.get<{ profiles: MeasurementProfile[] }>(`/customers/${c.id}/profiles`);
      setProfiles(list);
      // Point every row at this customer's profile for its garment.
      getValues('items').forEach((item, i) => setValue(`items.${i}.profileId`, defaultProfileFor(list, item.garmentCode)));
    } catch (err) {
      setProfiles([]);
      setMessage(errorMessage(err));
    }
  }

  function onGarmentChange(index: number, code: string) {
    setValue(`items.${index}.price`, garmentTypes.find((g) => g.code === code)?.customerPrice ?? 0, { shouldValidate: true });
    setValue(`items.${index}.profileId`, defaultProfileFor(profiles, code));
  }

  const onSubmit = handleSubmit(async (data) => {
    setMessage(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': idempotencyKey.current },
        body: JSON.stringify(data satisfies CreateOrderInput),
      }).catch(() => {
        throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Press Book order again: it will not book twice.');
      });
      const json = (await res.json().catch(() => null)) as
        | { order?: BookedOrder; error?: { code: string; message: string; requestId?: string; details?: unknown } }
        | null;
      if (!res.ok || !json?.order) {
        const e = json?.error;
        throw new ApiError(res.status, e?.code ?? `HTTP_${res.status}`, e?.message ?? `Request failed (${res.status})`, e?.requestId, e?.details);
      }
      setBooked({ order: json.order, replayed: res.headers.get('Idempotent-Replayed') === 'true' });
      idempotencyKey.current = newIdempotencyKey(); // the next order is a new order
      setCalendarKey((k) => k + 1);
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'DAY_FULL' || err.code === 'DAY_CLOSED')) {
        setError('dueDate', { message: err.message });
        setValue('dueDate', '');
        setDueDay(null);
        setCalendarKey((k) => k + 1); // fresh numbers: someone else took the slot
      } else if (err instanceof ApiError && err.fieldIssues.length > 0) {
        for (const issue of err.fieldIssues) setError(issue.path as FieldPath<FormValues>, { message: issue.message });
      }
      setMessage(errorMessage(err));
    }
  });

  function bookAnother() {
    setBooked(null);
    setDueDay(null);
    setMessage(null);
    reset({
      customerId: customer?.id ?? 0,
      dueDate: '',
      items: [blankItem()],
      advance: { amount: 0, method: 'cash' },
      notes: '',
    });
  }

  if (booked) return <BookedPanel {...booked} onAnother={bookAnother} />;

  const latest = latestProfiles(profiles);

  return (
    <form onSubmit={onSubmit} noValidate aria-label="New order" className="grid gap-4 xl:grid-cols-[1.52fr_1fr]">
      <div className="flex min-w-0 flex-col gap-4">
      {/* 1. Customer */}
      <section className="rounded-3xl bg-white p-5">
        <div className="mb-3">
          <StepTitle done={customer !== null}>1. Customer</StepTitle>
        </div>
        {customer ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-lilac px-4 py-3">
            <Initials name={customer.name} className="size-10 bg-brand-900 text-sm text-white" />
            <p className="min-w-0 flex-1 text-sm text-gray-700" data-testid="picked-customer">
              <strong className="mr-2 text-base font-semibold text-gray-900">{customer.name}</strong>
              {customer.isWalkIn && <span className="rounded-full bg-white px-2.5 py-0.5 text-xs whitespace-nowrap">Walk-in</span>}
              <span className="block tabular-nums">{customer.phone}</span>
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setCustomer(null);
                setProfiles([]);
                setValue('customerId', 0);
                getValues('items').forEach((_, i) => setValue(`items.${i}.profileId`, null));
              }}
            >
              Change
            </Button>
          </div>
        ) : (
          <CustomerPicker onPick={pickCustomer} />
        )}
        <input type="hidden" {...register('customerId', { valueAsNumber: true })} />
        {errors.customerId && <p className="mt-2 text-sm text-red-600">{errors.customerId.message}</p>}
        {customer && latest.length === 0 && (
          <p className="mt-2 text-sm text-tape-800">
            No measurements saved for this customer yet.{' '}
            <Link href={`/owner/customers/${customer.id}`} className="font-semibold text-gray-900 hover:text-tape-700">
              Take measurements
            </Link>{' '}
            first, or book now and measure later.
          </p>
        )}
      </section>

      {/* 2. Pieces */}
      <section className="@container flex-1 rounded-3xl bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <StepTitle done={priced}>
            2. Pieces <span className="text-gray-600">({fields.length})</span>
          </StepTitle>
          <Button size="sm" variant="secondary" onClick={() => append(blankItem())} disabled={fields.length >= 20}>
            <Icon name="plus" className="size-4" />
            Add piece
          </Button>
        </div>
        <ol className="divide-y divide-gray-100">
          {fields.map((field, index) => {
            const code = items?.[index]?.garmentCode ?? field.garmentCode;
            const options = latest.filter((p) => p.garmentCode === code);
            const itemErrors = errors.items?.[index];
            return (
              <li key={field.id} className="py-3 first:pt-0 last:pb-0 not-first:animate-open" data-testid="order-item">
                {/* One line per piece where it fits; only the first line shows the labels. */}
                <div
                  className={`grid grid-cols-2 items-start gap-3 @min-[40rem]:grid-cols-[2.75rem_minmax(0,1.4fr)_minmax(0,1.3fr)_minmax(0,.7fr)_minmax(0,1.45fr)_1.5rem] ${
                    index > 0 ? '@min-[40rem]:[&_label]:sr-only' : ''
                  }`}
                >
                  <GarmentIcon garment={code} className={`hidden size-11 @min-[40rem]:flex ${index === 0 ? 'mt-6' : ''}`} />
                  <div>
                    <label htmlFor={`item-${index}-garment`} className="mb-1 block text-sm font-semibold text-gray-800">
                      Garment
                    </label>
                    <select
                      id={`item-${index}-garment`}
                      className={fieldClass}
                      {...register(`items.${index}.garmentCode`, { onChange: (e) => onGarmentChange(index, e.target.value) })}
                    >
                      {garmentTypes.map((g) => (
                        <option key={g.code} value={g.code}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`item-${index}-profile`} className="mb-1 block text-sm font-semibold text-gray-800">
                      Measurements
                    </label>
                    {/* Controlled: its options change with the garment, so the value is set after they render. */}
                    <Controller
                      control={control}
                      name={`items.${index}.profileId`}
                      render={({ field: f }) => (
                        <select
                          id={`item-${index}-profile`}
                          name={f.name}
                          ref={f.ref}
                          onBlur={f.onBlur}
                          value={f.value ?? ''}
                          onChange={(e) => f.onChange(e.target.value === '' ? null : Number(e.target.value))}
                          aria-invalid={itemErrors?.profileId ? true : undefined}
                          className={fieldClass}
                        >
                          <option value="">Measure later</option>
                          {options.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}, {formatDate(p.takenAt.slice(0, 10))}
                            </option>
                          ))}
                        </select>
                      )}
                    />
                    {itemErrors?.profileId && <p className="mt-1 text-sm text-red-600">{itemErrors.profileId.message}</p>}
                  </div>
                  <Input
                    // No arrows in the box: they would cover the price.
                    className="[&_input]:[appearance:textfield] [&_input::-webkit-inner-spin-button]:appearance-none"
                    label="Price (Rs)"
                    inputMode="numeric"
                    type="number"
                    min={0}
                    step={1}
                    error={itemErrors?.price?.message}
                    {...register(`items.${index}.price`, { valueAsNumber: true })}
                  />
                  <Input
                    label="Fabric / design note"
                    placeholder="Own cloth, 2 pockets…"
                    autoComplete="off"
                    error={itemErrors?.fabricNote?.message}
                    {...register(`items.${index}.fabricNote`)}
                  />
                  <div className={index === 0 ? '@min-[40rem]:mt-6' : ''}>
                    <Button
                      variant="ghost"
                      className="w-6 px-0!"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      aria-label={`Remove piece ${index + 1}`}
                    >
                      <Icon name="trash" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        {errors.items?.root?.message && <p className="mt-2 text-sm text-red-600">{errors.items.root.message}</p>}
        {errors.items?.message && <p className="mt-2 text-sm text-red-600">{errors.items.message}</p>}
      </section>

      </div>

      {/* 3. Due date */}
      <section className="min-w-0 rounded-3xl bg-white p-5">
        <Controller
          control={control}
          name="dueDate"
          render={({ field }) => (
            <CapacityCalendar
              title={<StepTitle done={dueDay !== null && dueDay.remaining >= pieces}>3. Due date</StepTitle>}
              today={today}
              initial={initialCapacity}
              value={field.value}
              onChange={(day) => {
                field.onChange(day.date);
                setDueDay(day);
                clearErrors('dueDate');
              }}
              piecesNeeded={Math.max(1, pieces)}
              refreshKey={calendarKey}
              error={errors.dueDate?.message}
            />
          )}
        />
      </section>

      {/* 4. Payment */}
      <section className="rounded-3xl bg-white p-5">
        <div className="mb-3">
          <StepTitle done={advance > 0}>4. Advance and notes</StepTitle>
        </div>
        <div className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_2fr]">
          <Input
            label="Advance (Rs)"
            inputMode="numeric"
            type="number"
            min={0}
            step={1}
            error={errors.advance?.amount?.message}
            {...register('advance.amount', { valueAsNumber: true })}
          />
          <div>
            <label htmlFor="advance-method" className="mb-1 block text-sm font-semibold text-gray-800">
              Paid by
            </label>
            <select
              id="advance-method"
              className={fieldClass}
              {...register('advance.method')}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="order-notes" className="mb-1 block text-sm font-semibold text-gray-800">
              Order notes <span className="font-normal text-gray-600">(optional)</span>
            </label>
            <textarea
              id="order-notes"
              rows={1}
              placeholder="Wedding on the 28th, call before delivery…"
              className={`${textareaClass} min-h-11 py-2.5!`}
              {...register('notes')}
            />
            {errors.notes && <p className="mt-1 text-sm text-red-600">{errors.notes.message}</p>}
          </div>
        </div>
      </section>

      {/* The order in short, and the button */}
      <section aria-label="Summary" className="flex flex-col justify-between gap-3 rounded-3xl bg-brand-900 p-5 text-xs text-brand-200">
        <dl className="flex justify-between gap-3">
          <div>
            <dt>Due</dt>
            <dd>
              <span className="block font-display text-xl text-white">{dueDay ? formatDate(dueDay.date).replace(/ \d{4}$/, '') : 'Pick a date'}</span>
              {dueDay && `${dueDay.remaining} of ${dueDay.capacity} places left`}
            </dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>
              <span className="block font-display text-xl text-white" data-testid="order-total">{formatRs(total)}</span>
              {pieces} {pieces === 1 ? 'piece' : 'pieces'}
            </dd>
          </div>
          <div className="text-right">
            <dt>Balance</dt>
            <dd>
              <span className="block font-display text-xl text-ember-light" data-testid="order-balance">{formatRs(balance)}</span>
              {advance > 0 ? `after ${formatRs(advance)} advance` : 'no advance'}
            </dd>
          </div>
        </dl>
        {message && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {message}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" className="flex-1" loading={isSubmitting} disabled={garmentTypes.length === 0}>
            Book order
          </Button>
          <p className="w-44">Safe to press again if the connection drops: it books only once.</p>
        </div>
      </section>
    </form>
  );
}

// ---------------------------------------------------------------------------

/** The heading of a step, with a green tick once it is filled in. */
function StepTitle({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`flex size-7 items-center justify-center rounded-full ${done ? 'bg-thread-100 text-thread-700' : 'bg-tape-400 text-brand-900'}`}>
        <Icon name={done ? 'check' : 'right'} className="size-4" />
      </span>
      <h2 className="text-xl text-gray-900">{children}</h2>
    </div>
  );
}

function CustomerPicker({ onPick }: { onPick: (c: Customer) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CustomerListItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const search = useDebounce(query.trim(), 300);

  useEffect(() => {
    if (search.length < 2) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    api
      .get<{ customers: CustomerListItem[] }>(`/customers?search=${encodeURIComponent(search)}`, { signal: controller.signal })
      .then((r) => {
        setResults(r.customers);
        setError(null);
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== 'AbortError') setError(errorMessage(err));
      });
    return () => controller.abort();
  }, [search]);

  return (
    <div className="space-y-2">
      <label htmlFor="order-customer-search" className="block text-sm font-medium text-gray-800">
        Find customer by name or phone
      </label>
      <input
        id="order-customer-search"
        type="search"
        autoComplete="off"
        maxLength={50}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="e.g. Ahmed or 0300"
        className={fieldClass}
      />
      {results.length > 0 && (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200" aria-label="Matching customers">
          {results.slice(0, 8).map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onPick(c)}
                className="flex w-full items-center justify-between px-3 py-3 text-left text-sm transition-colors hover:bg-brand-50"
              >
                <span className="font-medium text-gray-900">{c.name}</span>
                <span className="text-gray-600">{c.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && results.length === 0 && !error && (
        <p className="text-sm text-gray-600">
          No match. <Link href="/owner/customers" className="font-semibold text-gray-900 hover:text-tape-700">Add a walk-in customer</Link> first.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function BookedPanel({ order, replayed, onAnother }: { order: BookedOrder; replayed: boolean; onAnother: () => void }) {
  return (
    <section className="space-y-4 rounded-3xl bg-white p-6" aria-live="polite">
      {/* A tick sewn in thread, like the one on the logo */}
      <svg viewBox="0 0 72 56" className="h-16 w-auto" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <mask id="booked-tick" maskUnits="userSpaceOnUse" x="0" y="0" width="72" height="56">
          <path d="M8 28 L28 48 L64 8" pathLength={1} strokeDasharray={1} stroke="#fff" strokeWidth="14" className="animate-draw" />
        </mask>
        <path d="M8 28 L28 48 L64 8" mask="url(#booked-tick)" strokeWidth="7" strokeDasharray="9 9" className="stroke-thread-400" />
      </svg>
      <div>
        <p className="font-semibold text-thread-700">{replayed ? 'Already booked (same request sent again)' : 'Order booked'}</p>
        <h2 className="text-4xl font-medium text-gray-900" data-testid="order-no">{order.orderNo}</h2>
        <p className="text-sm text-gray-700">
          {order.customer.name}, {order.customer.phone}, due {formatDate(order.dueDate)}
        </p>
      </div>
      <ul className="text-sm text-gray-800">
        {order.items.map((i) => (
          <li key={i.id}>
            {i.garmentName}
            {i.profileLabel ? ` (${i.profileLabel})` : ' (measure later)'}, {formatRs(i.price)}
            {i.fabricNote ? `, ${i.fabricNote}` : ''}
          </li>
        ))}
      </ul>
      <dl className="grid max-w-xs grid-cols-2 gap-1 text-sm">
        <dt className="text-gray-600">Total</dt>
        <dd className="text-right font-semibold tabular-nums">{formatRs(order.total)}</dd>
        <dt className="text-gray-600">Advance{order.advance ? ` (${PAYMENT_METHOD_LABELS[order.advance.method]})` : ''}</dt>
        <dd className="text-right tabular-nums">{formatRs(order.paid)}</dd>
        <dt className="text-gray-600">Balance</dt>
        <dd className="text-right font-semibold tabular-nums">{formatRs(order.balance)}</dd>
      </dl>
      <div className="flex flex-wrap gap-2">
        <Link
          href={`/owner/orders/${order.id}`}
          className={buttonClass()}
        >
          Open order
        </Link>
        <Link
          href={`/owner/customers/${order.customer.id}`}
          className={buttonClass('secondary')}
        >
          Customer page
        </Link>
        <Button variant="secondary" onClick={onAnother}>
          Book another order
        </Button>
      </div>
    </section>
  );
}
