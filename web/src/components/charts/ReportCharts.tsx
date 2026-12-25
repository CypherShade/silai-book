'use client';

// Recharts report charts [B]
//
// Client Components: Recharts draws SVG in the browser and needs hover state.
// The owner Reports page (a Server Component) loads the data and passes it in
// as plain props, so no data is fetched from here.
//
// Every chart has a table and a colour key next to it on the page, so nothing relies on colour
// or hover alone. One value axis per chart (no dual axes). Thin bars with
// rounded data ends, recessive grid and axes, text in text colours.

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRs } from '@/lib/format';
import type { LoadDay, RevenueMonth } from '@/lib/validators/reports';

// Violet and orange from the theme (checked for colour-blind separation), the
// critical status red for full days, and neutral tints for free places, grid and axes.
const SERIES_1 = '#7a5496';
const SERIES_2 = '#e0701f';
const STATUS_FULL = '#b9391f';
const FREE = '#e6deec';
const GRID = '#e6ddd4';
const AXIS_TEXT = '#5d5165';

/** The part of Recharts tooltip props these tooltips read. */
type TipProps = { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }> };

const BAR_RADIUS_UP: [number, number, number, number] = [4, 4, 0, 0];
const axisTick = { fill: AXIS_TEXT, fontSize: 12 };
const barLabel = { fill: '#2a2033', fontSize: 12, fontWeight: 600 };

/** 1500000 -> 'Rs 1.5M', 12000 -> 'Rs 12k' (axis ticks only; tooltips show the full amount). */
function shortRs(n: number): string {
  if (n >= 1_000_000) return `Rs ${Math.round(n / 100_000) / 10}M`;
  if (n >= 1000) return `Rs ${Math.round(n / 100) / 10}k`;
  return `Rs ${n}`;
}

/** Above a bar: '34.7k', and nothing for an empty month. */
const moneyLabel = (n: unknown) => (Number(n) > 0 ? shortRs(Number(n)).slice(3) : '');

/** '2026-12-20' -> '20 Dec' */
function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** '2026-12' -> 'Dec 2026' */
function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function TooltipBox({ title, lines }: { title: string; lines: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg shadow-brand-900/10">
      <p className="mb-1 font-medium text-gray-900">{title}</p>
      {lines.map((l) => (
        <p key={l.label} className="flex items-center gap-2 text-gray-700">
          {l.color && <span aria-hidden="true" className="inline-block h-2 w-2 rounded-sm" style={{ background: l.color }} />}
          <span>{l.label}</span>
          <span className="ml-auto pl-3 font-medium tabular-nums text-gray-900">{l.value}</span>
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Eid-rush load: each day is a column of its places, filled from below by the booked ones
// ---------------------------------------------------------------------------

function isFull(d: LoadDay) {
  return !d.closed && d.capacity > 0 && d.booked >= d.capacity;
}

function LoadTooltip({ active, payload }: TipProps) {
  const d = payload?.[0]?.payload as LoadDay | undefined;
  if (!active || !d) return null;
  if (d.closed) {
    return <TooltipBox title={shortDate(d.date)} lines={[{ label: 'Closed', value: d.closedReason ?? '' }]} />;
  }
  const state = isFull(d) ? 'Full' : d.capacity > 0 && d.booked / d.capacity >= 0.8 ? 'Nearly full' : 'Open';
  return (
    <TooltipBox
      title={`${shortDate(d.date)}, ${state.toLowerCase()}`}
      lines={[
        { label: 'Pieces booked', value: String(d.booked), color: isFull(d) ? STATUS_FULL : SERIES_1 },
        { label: 'Free', value: String(Math.max(0, d.capacity - d.booked)), color: FREE },
      ]}
    />
  );
}

export function LoadChart({ days }: { days: LoadDay[] }) {
  // A closed day has no places: its column is striped, as tall as the others.
  const tallest = Math.max(1, ...days.map((d) => d.capacity));
  const data = days.map((d) => ({
    ...d,
    free: d.closed ? 0 : Math.max(0, d.capacity - d.booked),
    shut: d.closed ? Math.max(0, (d.capacity || tallest) - d.booked) : 0,
  }));
  return (
    <div className="h-52 w-full" role="img" aria-label="Pieces booked and places free per due date. The same numbers are in the table below.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 0, bottom: 0, left: -28 }} barCategoryGap={days.length > 45 ? 1 : 2}>
          <defs>
            <pattern id="closed-day" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#f8f3ed" />
              <rect width="4" height="8" fill="#cfc3b8" />
            </pattern>
          </defs>
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            interval={Math.max(0, Math.ceil(days.length / 7) - 1)}
          />
          <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
          <Tooltip content={LoadTooltip} cursor={{ fill: '#f4eff6' }} />
          <Bar dataKey="booked" stackId="day" fill={SERIES_1} radius={3}>
            {data.map((d) => (
              <Cell key={d.date} fill={isFull(d) ? STATUS_FULL : SERIES_1} />
            ))}
            {days.length <= 31 && <LabelList dataKey="booked" position="top" formatter={(n) => (Number(n) > 0 ? String(n) : '')} style={barLabel} />}
          </Bar>
          <Bar dataKey="free" stackId="day" fill={FREE} radius={3} />
          <Bar dataKey="shut" stackId="day" fill="url(#closed-day)" radius={3} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Revenue: received vs booked value per month (two series, one Rs axis)
// ---------------------------------------------------------------------------

function RevenueTooltip({ active, payload }: TipProps) {
  const m = payload?.[0]?.payload as RevenueMonth | undefined;
  if (!active || !m) return null;
  return (
    <TooltipBox
      title={monthLabel(m.month)}
      lines={[
        { label: 'Received', value: formatRs(m.received), color: SERIES_1 },
        { label: 'Orders booked', value: `${formatRs(m.booked)} (${m.orders})`, color: SERIES_2 },
      ]}
    />
  );
}

export function RevenueChart({ months }: { months: RevenueMonth[] }) {
  return (
    <div className="h-60 w-full" role="img" aria-label="Money received and value of orders booked per month. The same numbers are in the table below.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={months} margin={{ top: 20, right: 0, bottom: 0, left: -8 }} barGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="month" tickFormatter={(m: string) => monthLabel(m).split(' ')[0]!} tick={axisTick} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis tickFormatter={shortRs} tick={axisTick} tickLine={false} axisLine={false} width={64} />
          <Tooltip content={RevenueTooltip} cursor={{ fill: '#f4eff6' }} />
          <Bar dataKey="received" fill={SERIES_1} radius={BAR_RADIUS_UP} maxBarSize={32}>
            <LabelList dataKey="received" position="top" formatter={moneyLabel} style={barLabel} />
          </Bar>
          <Bar dataKey="booked" fill={SERIES_2} radius={BAR_RADIUS_UP} maxBarSize={32}>
            <LabelList dataKey="booked" position="top" formatter={moneyLabel} style={barLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
