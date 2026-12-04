// Garment types: prices, karigar rates, active (Client Component) [A]
//
// Each row saves on its own with PUT /api/garment-types/:code. The measurement
// fields are sent back unchanged (PUT replaces the whole garment type).
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { api, errorMessage } from '@/lib/apiClient';
import { garmentTypeSchema, type GarmentType } from '@/lib/validators/shop';

interface RowState {
  customerPrice: string;
  karigarRate: string;
  isActive: boolean;
}

const toRowState = (g: GarmentType): RowState => ({
  customerPrice: String(g.customerPrice),
  karigarRate: String(g.karigarRate ?? 0),
  isActive: g.isActive,
});

function GarmentRow({ garment }: { garment: GarmentType }) {
  const router = useRouter();
  const [row, setRow] = useState<RowState>(() => toRowState(garment));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const initial = toRowState(garment);
  const dirty =
    row.customerPrice !== initial.customerPrice || row.karigarRate !== initial.karigarRate || row.isActive !== initial.isActive;

  async function save() {
    setStatus(null);
    const parsed = garmentTypeSchema.safeParse({
      name: garment.name,
      fieldDefinitions: garment.fieldDefinitions,
      customerPrice: Number(row.customerPrice),
      karigarRate: Number(row.karigarRate),
      isActive: row.isActive,
      sortOrder: garment.sortOrder,
    });
    if (!parsed.success) {
      setStatus({ kind: 'error', text: parsed.error.issues[0]?.message ?? 'Invalid values' });
      return;
    }
    setSaving(true);
    try {
      await api.put(`/garment-types/${garment.code}`, parsed.data);
      setStatus({ kind: 'ok', text: 'Saved' });
      router.refresh();
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  const numberInput =
    'h-9 w-28 rounded-lg border border-gray-300 px-2 text-right text-sm focus:outline-2 focus:outline-teal-700';

  return (
    <tr className="border-t border-gray-100 align-top">
      <td className="py-3 pr-4">
        <p className="font-medium text-gray-900">{garment.name}</p>
        <p className="text-xs text-gray-500">{garment.fieldDefinitions.map((f) => f.label).join(', ')}</p>
      </td>
      <td className="py-3 pr-4">
        <input
          aria-label={`${garment.name} customer price`}
          type="number"
          min={0}
          inputMode="numeric"
          className={numberInput}
          value={row.customerPrice}
          onChange={(e) => setRow({ ...row, customerPrice: e.target.value })}
        />
      </td>
      <td className="py-3 pr-4">
        <input
          aria-label={`${garment.name} karigar rate`}
          type="number"
          min={0}
          inputMode="numeric"
          className={numberInput}
          value={row.karigarRate}
          onChange={(e) => setRow({ ...row, karigarRate: e.target.value })}
        />
      </td>
      <td className="py-3 pr-4">
        <label className="inline-flex h-9 items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            className="size-4 accent-teal-700"
            checked={row.isActive}
            onChange={(e) => setRow({ ...row, isActive: e.target.checked })}
          />
          Active
        </label>
      </td>
      <td className="py-3">
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={save} loading={saving} disabled={!dirty}>
            Save
          </Button>
          {status && (
            <span role="status" className={status.kind === 'ok' ? 'text-xs text-teal-700' : 'text-xs text-red-600'}>
              {status.text}
            </span>
          )}
        </div>
      </td>
    </tr>
  );
}

export default function GarmentRatesTable({ garmentTypes }: { garmentTypes: GarmentType[] }) {
  if (garmentTypes.length === 0) {
    return <p className="text-sm text-gray-600">No garment types yet. Run the seed, or add one with PUT /api/garment-types/:code.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-gray-500">
          <tr>
            <th className="pb-2 font-medium">Garment</th>
            <th className="pb-2 font-medium">Customer price (Rs)</th>
            <th className="pb-2 font-medium">Karigar rate (Rs)</th>
            <th className="pb-2 font-medium">Bookable</th>
            <th className="pb-2" />
          </tr>
        </thead>
        <tbody>
          {garmentTypes.map((g) => (
            // key includes the saved values so a refresh resets the row's local state
            <GarmentRow key={`${g.code}:${g.customerPrice}:${g.karigarRate}:${g.isActive}`} garment={g} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
