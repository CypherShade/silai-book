// One measurement input, e.g. "Chest (in)" [B]
//
//   <MeasurementField field={f} error={errors.measurements?.[f.key]?.message}
//                     {...register(`measurements.${f.key}`)} />
//
// Takes one entry of the garment's field list as a prop, so MeasurementForm
// can draw any garment by mapping over its fields.

import Input, { type InputProps } from '@/components/ui/Input';
import type { FieldDefinition } from '@/lib/validators/shop';

export interface MeasurementFieldProps extends Omit<InputProps, 'label'> {
  field: FieldDefinition;
}

export default function MeasurementField({ field, ...rest }: MeasurementFieldProps) {
  return (
    <Input label={`${field.label} (${field.unit})`} inputMode="decimal" autoComplete="off" placeholder="0" {...rest} />
  );
}
