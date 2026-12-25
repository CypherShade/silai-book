// Garment types: prices, karigar rates, active (Client Component) [A]
//
// Each row saves on its own with PUT /api/garment-types/:code. The measurement
// fields are sent back unchanged (PUT replaces the whole garment type).
'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import GarmentIcon from '@/components/ui/GarmentIcon';
import { fieldClass } from '@/components/ui/Input';
import { api, errorMessage } from '@/lib/apiClient';
import { useRefresh } from '@/lib/useRefresh';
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
  const { refresh } = useRefresh();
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
      refresh();
    } catch (err) {
      setStatus({ kind: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  const numberInput = `${fieldClass} max-w-32 text-right`;

  return (
    <tr className="grid grid-cols-2 gap-3 border-t border-gray-200 py-4 align-top first:border-t-0 md:table-row md:py-0">
      <td className="col-span-2 md:py-3 md:pr-4">
        <div className="flex gap-3">
          <GarmentIcon garment={garment.code} />
          <div>
            <p className="font-semibold text-gray-900">{garment.name}</p>
            <p className="text-xs text-gray-600">{garment.fieldDefinitions.map((f) => f.label).join(', ')}</p>
          </div>
        </div>
      </td>
      <td className="md:py-3 md:pr-4">
        <span className="mb-1 block font-semibold text-gray-800 md:hidden" aria-hidden="true">Price (Rs)</span>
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
      <td className="md:py-3 md:pr-4">
        <span className="mb-1 block font-semibold text-gray-800 md:hidden" aria-hidden="true">Karigar rate (Rs)</span>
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
      <td className="md:py-3 md:pr-4">
        <label className="inline-flex h-11 items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            className="size-5"
            checked={row.isActive}
            onChange={(e) => setRow({ ...row, isActive: e.target.checked })}
          />
          Active
        </label>
      </td>
      <td className="md:py-3">
        <div className="flex items-center justify-end gap-2 md:justify-start">
          <Button onClick={save} loading={saving} disabled={!dirty}>
            Save
          </Button>
          {status && (
            <span role="status" className={status.kind === 'ok' ? 'text-xs text-thread-700' : 'text-xs text-red-600'}>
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
      <table className="block w-full text-left text-sm md:table">
        <thead className="hidden text-sm md:table-header-group text-gray-600">
          <tr>
            <th className="pb-2 font-medium">Garment</th>
            <th className="pb-2 font-medium">Customer price (Rs)</th>
            <th className="pb-2 font-medium">Karigar rate (Rs)</th>
            <th className="pb-2 font-medium">Bookable</th>
            <th className="pb-2" />
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {garmentTypes.map((g) => (
            // key includes the saved values so a refresh resets the row's local state
            <GarmentRow key={`${g.code}:${g.customerPrice}:${g.karigarRate}:${g.isActive}`} garment={g} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
