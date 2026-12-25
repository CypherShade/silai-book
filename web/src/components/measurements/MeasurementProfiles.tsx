// Measurement profiles of one customer, with history (Client Component) [B]
//
// Used by the owner's customer detail page and the customer's "My measurements"
// page. Shows the latest profile for each garment + label, older ones under
// "History", and opens <MeasurementForm> to add, re-measure or correct.
// After a save, router.refresh() re-runs the Server Component that loaded the list.

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import GarmentIcon from '@/components/ui/GarmentIcon';
import MeasurementForm, { type GarmentOption, type MeasurementFormMode } from '@/components/measurements/MeasurementForm';
import Icon from '@/components/ui/Icon';
import { formatDate } from '@/lib/format';
import { formatMeasurement, type MeasurementProfile } from '@/lib/validators/garments';

interface Props {
  customerId: number;
  profiles: MeasurementProfile[];
  garmentTypes: GarmentOption[];
  /** Text when there are no profiles yet. */
  emptyText?: string;
}

/** taken_at is a timestamp; show the date in Pakistan time. */
function takenOn(iso: string): string {
  const local = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });
  return formatDate(local);
}

function Values({ profile }: { profile: MeasurementProfile }) {
  // The garment's current fields first, then any older keys it no longer has.
  const known = new Set(profile.fieldDefinitions.map((f) => f.key));
  const rows = [
    ...profile.fieldDefinitions.map((f) => ({ key: f.key, label: f.label, unit: f.unit })),
    ...Object.keys(profile.measurements)
      .filter((k) => !known.has(k))
      .map((k) => ({ key: k, label: k.replace(/_/g, ' '), unit: 'in' as const })),
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3 lg:grid-cols-5">
      {rows.map((r) => (
        <div key={r.key} className="flex justify-between gap-2 border-b border-dotted border-gray-300 py-1.5">
          <dt className="text-gray-600">{r.label}</dt>
          <dd className="whitespace-nowrap font-semibold tabular-nums text-gray-900">{formatMeasurement(profile.measurements[r.key], r.unit)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function MeasurementProfiles({ customerId, profiles, garmentTypes, emptyText }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<MeasurementFormMode | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const latest = profiles.filter((p) => p.isLatest);
  const historyOf = (p: MeasurementProfile) =>
    profiles.filter(
      (h) => !h.isLatest && h.garmentCode === p.garmentCode && h.label.toLowerCase() === p.label.toLowerCase(),
    );

  function open(next: MeasurementFormMode) {
    setSaved(null);
    setMode(next);
  }

  function done(profile: MeasurementProfile) {
    const what = mode?.kind === 'edit' ? 'corrected' : 'saved';
    setMode(null);
    setSaved(`${profile.garmentName} for ${profile.label} ${what}.`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">
          {latest.length === 0
            ? (emptyText ?? 'No measurements saved yet.')
            : `${latest.length} current ${latest.length === 1 ? 'profile' : 'profiles'}, ${profiles.length - latest.length} older in history.`}
        </p>
        {mode?.kind !== 'new' && garmentTypes.length > 0 && (
          <Button size="sm" onClick={() => open({ kind: 'new' })}>
            <Icon name="plus" className="size-4" />
            Add measurements
          </Button>
        )}
      </div>

      {saved && (
        <p role="status" className="text-sm font-medium text-thread-700">
          {saved}
        </p>
      )}

      {mode?.kind === 'new' && (
        <MeasurementForm
          customerId={customerId}
          garmentTypes={garmentTypes}
          mode={mode}
          onDone={done}
          onCancel={() => setMode(null)}
        />
      )}

      <ul className="space-y-4">
        {latest.map((p) => {
          const history = historyOf(p);
          const editing = mode && mode.kind !== 'new' && mode.profile.id === p.id ? mode : null;
          return (
            <li key={p.id} className="rounded-2xl border border-gray-200 p-4" data-profile-id={p.id}>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <GarmentIcon garment={p.garmentCode} />
                  <div>
                    <h3 className="text-lg leading-tight font-semibold text-gray-900">
                      {p.garmentName} <span className="font-normal text-gray-600">for {p.label}</span>
                    </h3>
                    <p className="text-sm text-gray-600">Taken {takenOn(p.takenAt)}</p>
                  </div>
                </div>
                {!editing && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => open({ kind: 'remeasure', profile: p })}>
                      Re-measure
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => open({ kind: 'edit', profile: p })}>
                      Correct
                    </Button>
                  </div>
                )}
              </div>

              {editing ? (
                <MeasurementForm
                  key={editing.kind}
                  customerId={customerId}
                  garmentTypes={garmentTypes}
                  mode={editing}
                  onDone={done}
                  onCancel={() => setMode(null)}
                />
              ) : (
                <>
                  <Values profile={p} />
                  {p.notes && <p className="mt-2 text-sm text-gray-700">Notes: {p.notes}</p>}
                </>
              )}

              {history.length > 0 && (
                <details className="mt-3 text-sm">
                  <summary className="py-1 font-medium text-brand-700">History ({history.length})</summary>
                  <ul className="mt-2 space-y-3 border-l-2 border-gray-100 pl-3">
                    {history.map((h) => (
                      <li key={h.id}>
                        <p className="mb-1 text-xs text-gray-600">Taken {takenOn(h.takenAt)}</p>
                        <Values profile={h} />
                        {h.notes && <p className="mt-1 text-xs text-gray-600">Notes: {h.notes}</p>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
