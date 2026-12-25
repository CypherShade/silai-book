// Measurement profile form per garment type (Client Component) [B]
//
//   <MeasurementForm customerId={3} garmentTypes={types} mode={{ kind: 'new' }} onDone={...} />
//     new        POST /api/customers/:id/profiles (pick any active garment)
//     remeasure  POST again for the same garment + label, starting from the old values;
//                the old profile stays as history
//     edit       PUT /api/profiles/:id to correct a profile in place
//
// The inputs swap when the garment changes: each garment has its own field
// list (garment_types.field_definitions). The resolver is rebuilt from the
// selected garment's fields with profileSchemaFor(), the same Zod schema the
// Route Handlers run, so the browser and the server apply the same rules.

'use client';

import { useState } from 'react';
import { useForm, useWatch, type FieldPath, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Button from '@/components/ui/Button';
import Input, { fieldClass, textareaClass } from '@/components/ui/Input';
import MeasurementField from '@/components/measurements/MeasurementField';
import MeasurementGuide from '@/components/measurements/MeasurementGuide';
import { api, ApiError, errorMessage } from '@/lib/apiClient';
import {
  profileSchemaFor,
  type MeasurementProfile,
  type ProfileData,
  type ProfileFormValues,
} from '@/lib/validators/garments';
import type { FieldDefinition } from '@/lib/validators/shop';

export interface GarmentOption {
  code: string;
  name: string;
  fieldDefinitions: FieldDefinition[];
}

export type MeasurementFormMode =
  | { kind: 'new' }
  | { kind: 'remeasure'; profile: MeasurementProfile }
  | { kind: 'edit'; profile: MeasurementProfile };

interface Props {
  customerId: number;
  /** Active garment types, in the shop's order. */
  garmentTypes: GarmentOption[];
  mode: MeasurementFormMode;
  onDone: (profile: MeasurementProfile) => void;
  onCancel: () => void;
}

const SUBMIT_LABEL = { new: 'Save measurements', remeasure: 'Save new measurements', edit: 'Save correction' };

export default function MeasurementForm({ customerId, garmentTypes, mode, onDone, onCancel }: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const profile = mode.kind === 'new' ? null : mode.profile;

  /** Field list for a garment: the live one, or the profile's own if the garment was switched off. */
  function fieldsFor(code: string): FieldDefinition[] {
    return (
      garmentTypes.find((g) => g.code === code)?.fieldDefinitions ??
      (profile?.garmentCode === code ? profile.fieldDefinitions : [])
    );
  }

  // Rebuilt on every validation, so it always matches the garment picked now.
  const resolver: Resolver<ProfileFormValues, unknown, ProfileData> = async (values, context, options) => {
    if (!values.garmentCode) {
      return { values: {}, errors: { garmentCode: { type: 'required', message: 'Choose a garment' } } };
    }
    const schema = profileSchemaFor(fieldsFor(values.garmentCode));
    return (zodResolver(schema) as unknown as Resolver<ProfileFormValues, unknown, ProfileData>)(
      values,
      context,
      options,
    );
  };

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues, unknown, ProfileData>({
    resolver,
    // Inputs of the previous garment are dropped when they unmount, so a kurta
    // never carries a "pancha" value; fields both garments share keep theirs.
    shouldUnregister: true,
    defaultValues: {
      garmentCode: profile?.garmentCode ?? garmentTypes[0]?.code ?? '',
      label: profile?.label ?? 'Self',
      notes: mode.kind === 'edit' ? (profile?.notes ?? '') : '',
      measurements: Object.fromEntries(
        Object.entries(profile?.measurements ?? {}).map(([k, v]) => [k, String(v)]),
      ),
    },
  });

  const garmentCode = useWatch({ control, name: 'garmentCode' });
  const fields = fieldsFor(garmentCode);
  // The input being filled in, for the figure that shows where to measure.
  const [focused, setFocused] = useState<string | null>(null);
  const focusedField = fields.find((f) => f.key === focused);
  const garmentLocked = mode.kind !== 'new';

  const onSubmit = handleSubmit(async (data) => {
    setMessage(null);
    try {
      const result =
        mode.kind === 'edit'
          ? await api.put<{ profile: MeasurementProfile }>(`/profiles/${mode.profile.id}`, data)
          : await api.post<{ profile: MeasurementProfile }>(`/customers/${customerId}/profiles`, {
              garmentCode,
              ...data,
            });
      onDone(result.profile);
    } catch (err) {
      if (err instanceof ApiError && err.fieldIssues.length > 0) {
        // "measurements.chest" from the server lands on the Chest input.
        for (const issue of err.fieldIssues) {
          setError(issue.path as FieldPath<ProfileFormValues>, { message: issue.message });
        }
      }
      setMessage(errorMessage(err));
    }
  });

  const title =
    mode.kind === 'new'
      ? 'New measurements'
      : mode.kind === 'remeasure'
        ? `Re-measure: ${mode.profile.garmentName}, ${mode.profile.label}`
        : `Correct: ${mode.profile.garmentName}, ${mode.profile.label}`;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label={title}
      className="animate-open space-y-5 rounded-2xl border border-brand-200 bg-brand-50 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {mode.kind === 'remeasure' && (
          <p className="text-xs text-gray-600">Saved as a new dated profile. The old one stays in the history.</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {garmentLocked && profile ? (
          <div>
            <p className="mb-1 block text-sm font-semibold text-gray-800">Garment</p>
            <p className="flex h-11 items-center rounded-xl border border-gray-200 bg-gray-100 px-3 text-sm text-gray-900">
              {profile.garmentName}
            </p>
            <input type="hidden" {...register('garmentCode')} />
          </div>
        ) : (
          <div>
            <label htmlFor="mf-garment" className="mb-1 block text-sm font-semibold text-gray-800">
              Garment
            </label>
            <select
              id="mf-garment"
              aria-invalid={errors.garmentCode ? true : undefined}
              className={fieldClass}
              {...register('garmentCode')}
            >
              {garmentTypes.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.name}
                </option>
              ))}
            </select>
            {errors.garmentCode && <p className="mt-1 text-sm text-red-600">{errors.garmentCode.message}</p>}
          </div>
        )}
        <Input
          label="For"
          hint="Self, Son, Father… One person can have several profiles."
          autoComplete="off"
          readOnly={mode.kind === 'remeasure'}
          error={errors.label?.message}
          {...register('label')}
        />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-gray-800">
          Measurements <span className="font-normal text-gray-600">({fields.length} fields)</span>
        </legend>
        {fields.length === 0 ? (
          <p className="text-sm text-gray-600">This garment has no measurement fields yet. Add them in Settings.</p>
        ) : (
          <div className="gap-4 lg:grid lg:grid-cols-[13rem_1fr]">
            {/* Phones: stays under the top bar while the inputs scroll */}
            <div className="sticky top-15 z-10 mb-3 self-start md:top-3">
              <MeasurementGuide garmentCode={garmentCode} fieldKey={focusedField?.key ?? null} label={focusedField?.label ?? null} />
            </div>
            <div
              className="grid grid-cols-2 content-start gap-3 sm:grid-cols-3"
              data-garment={garmentCode}
              onFocus={(e) => setFocused((e.target as HTMLInputElement).name.replace('measurements.', ''))}
            >
              {fields.map((f) => (
                <MeasurementField
                  // Keyed by field key: switching garments keeps shared fields (chest, waist).
                  key={f.key}
                  field={f}
                  error={errors.measurements?.[f.key]?.message}
                  {...register(`measurements.${f.key}`)}
                />
              ))}
            </div>
          </div>
        )}
      </fieldset>

      <div>
        <label htmlFor="mf-notes" className="mb-1 block text-sm font-semibold text-gray-800">
          Notes <span className="font-normal text-gray-600">(optional)</span>
        </label>
        <textarea
          id="mf-notes"
          rows={2}
          placeholder="Loose fit, slanted shoulder, fabric shrinks…"
          aria-invalid={errors.notes ? true : undefined}
          className={textareaClass}
          {...register('notes')}
        />
        {errors.notes && <p className="mt-1 text-sm text-red-600">{errors.notes.message}</p>}
      </div>

      {message && (
        <p role="alert" className="text-sm text-red-600">
          {message}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={isSubmitting} disabled={fields.length === 0}>
          {SUBMIT_LABEL[mode.kind]}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
