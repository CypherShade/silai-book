'use client';

// Recharts report charts [B]
//
// Client Components: Recharts draws SVG in the browser and needs hover state.
// The owner Reports page (a Server Component) loads the data and passes it in
// as plain props, so no data is fetched from here.
//
// Every chart has a table next to it on the page, so nothing relies on colour
// or hover alone. One value axis per chart (no dual axes). Thin bars with
// rounded data ends, recessive grid and axes, text in text colours.

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRs } from '@/lib/format';
import type { GarmentTurnaround, KarigarPayout, LoadDay, RevenueMonth } from '@/lib/validators/reports';

// Indigo and marigold from the theme (checked for colour-blind separation), the
// critical status red for full days, and neutral greys for capacity, grid and axes.
const SERIES_1 = '#5d4f99';
const SERIES_2 = '#d98e14';
const STATUS_FULL = '#d03b3b';
const REFERENCE = '#6b6488';
const GRID = '#e2def0';
const AXIS_TEXT = '#5b547c';

/** The part of Recharts tooltip props these tooltips read. */
type TipProps = { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }> };

const BAR_RADIUS_UP: [number, number, number, number] = [4, 4, 0, 0];
const BAR_RADIUS_RIGHT: [number, number, number, number] = [0, 4, 4, 0];
const axisTick = { fill: AXIS_TEXT, fontSize: 12 };

/** 1500000 -> 'Rs 1.5M', 12000 -> 'Rs 12k' (axis ticks only; tooltips show the full amount). */
function shortRs(n: number): string {
  if (n >= 1_000_000) return `Rs ${Math.round(n / 100_000) / 10}M`;
  if (n >= 1000) return `Rs ${Math.round(n / 100) / 10}k`;
  return `Rs ${n}`;
}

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

function legendText(value: string) {
  return <span className="text-xs text-gray-700">{value}</span>;
}

// ---------------------------------------------------------------------------
// Eid-rush load: pieces booked per due date (bars) against capacity (step line)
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
        { label: 'Capacity', value: String(d.capacity), color: REFERENCE },
      ]}
    />
  );
}

export function LoadChart({ days }: { days: LoadDay[] }) {
  // Closed days show no capacity, so the line drops to the floor there.
  const data = days.map((d) => ({ ...d, capacityLine: d.closed ? 0 : d.capacity }));
  return (
    <div className="h-72 w-full" role="img" aria-label="Pieces booked per due date against daily capacity. The same numbers are in the table below.">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={axisTick}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            interval={Math.max(0, Math.ceil(days.length / 10) - 1)}
          />
          <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
          <Tooltip content={LoadTooltip} cursor={{ fill: '#f1eff9' }} />
          <Legend formatter={legendText} iconSize={10} itemSorter={() => 0} />
          <Bar dataKey="booked" name="Pieces booked" legendType="square" fill={SERIES_1} radius={BAR_RADIUS_UP} maxBarSize={18}>
            {data.map((d) => (
              <Cell key={d.date} fill={isFull(d) ? STATUS_FULL : SERIES_1} />
            ))}
          </Bar>
          <Line
            dataKey="capacityLine"
            name="Capacity"
            type="stepAfter"
            stroke={REFERENCE}
            strokeWidth={2}
            strokeDasharray="4 3"
            dot={false}
            activeDot={false}
            legendType="plainline"
            isAnimationActive={false}
          />
        </ComposedChart>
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
    <div className="h-72 w-full" role="img" aria-label="Money received and value of orders booked per month. The same numbers are in the table below.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={months} margin={{ top: 8, right: 8, bottom: 0, left: 4 }} barGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="month" tickFormatter={monthLabel} tick={axisTick} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis tickFormatter={shortRs} tick={axisTick} tickLine={false} axisLine={false} width={64} />
          <Tooltip content={RevenueTooltip} cursor={{ fill: '#f1eff9' }} />
          <Legend formatter={legendText} iconSize={10} itemSorter={() => 0} />
          <Bar dataKey="received" name="Received" legendType="square" fill={SERIES_1} radius={BAR_RADIUS_UP} maxBarSize={28} />
          <Bar dataKey="booked" name="Orders booked" legendType="square" fill={SERIES_2} radius={BAR_RADIUS_UP} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Karigar payouts: earned per karigar this month (one series, horizontal)
// ---------------------------------------------------------------------------

function PayoutTooltip({ active, payload }: TipProps) {
  const k = payload?.[0]?.payload as KarigarPayout | undefined;
  if (!active || !k) return null;
  return (
    <TooltipBox
      title={k.name}
      lines={[
        { label: 'Earned', value: formatRs(k.amount), color: SERIES_1 },
        { label: 'Pieces', value: String(k.pieces) },
        { label: 'Unpaid', value: formatRs(k.unpaid) },
      ]}
    />
  );
}

export function PayoutsChart({ karigars }: { karigars: KarigarPayout[] }) {
  const height = Math.max(120, karigars.length * 40 + 40);
  return (
    <div className="w-full" style={{ height }} role="img" aria-label="Payout earned per karigar this month. The same numbers are in the table below.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={karigars} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" tickFormatter={shortRs} tick={axisTick} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="name" tick={axisTick} tickLine={false} axisLine={false} width={120} />
          <Tooltip content={PayoutTooltip} cursor={{ fill: '#f1eff9' }} />
          <Bar dataKey="amount" name="Earned" legendType="square" fill={SERIES_1} radius={BAR_RADIUS_RIGHT} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Turnaround: average days from booking to delivery per garment type
// ---------------------------------------------------------------------------

function TurnaroundTooltip({ active, payload }: TipProps) {
  const g = payload?.[0]?.payload as GarmentTurnaround | undefined;
  if (!active || !g) return null;
  return (
    <TooltipBox
      title={g.garmentName}
      lines={[
        { label: 'Days to deliver', value: String(g.avgDaysToDeliver), color: SERIES_1 },
        { label: 'Days to ready', value: g.avgDaysToReady === null ? '–' : String(g.avgDaysToReady) },
        { label: 'On time', value: `${g.onTimePct}% of ${g.pieces}` },
      ]}
    />
  );
}

export function TurnaroundChart({ garments }: { garments: GarmentTurnaround[] }) {
  const height = Math.max(120, garments.length * 40 + 40);
  return (
    <div className="w-full" style={{ height }} role="img" aria-label="Average days from booking to delivery per garment type. The same numbers are in the table below.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={garments} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} unit=" d" />
          <YAxis type="category" dataKey="garmentName" tick={axisTick} tickLine={false} axisLine={false} width={120} />
          <Tooltip content={TurnaroundTooltip} cursor={{ fill: '#f1eff9' }} />
          <Bar dataKey="avgDaysToDeliver" name="Days to deliver" legendType="square" fill={SERIES_1} radius={BAR_RADIUS_RIGHT} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
