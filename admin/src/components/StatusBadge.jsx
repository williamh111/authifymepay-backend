// -----------------------------------------------------------------------------
// src/components/StatusBadge.jsx
// Badge coloré pour les statuts d'appointment (SCHEDULED, CONFIRMED, ...).
// Consomme le mapping APPOINTMENT_STATUS_VARIANT défini dans lib/labels.js.
// -----------------------------------------------------------------------------

import { Badge } from '@/components/ui/badge';
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUS_VARIANT,
} from '@/lib/labels';
import { cn } from '@/lib/utils';

export default function StatusBadge({ status }) {
  const label = APPOINTMENT_STATUS_LABELS[status] ?? status;
  const variant = APPOINTMENT_STATUS_VARIANT[status] ?? 'bg-gray-100 text-gray-800';
  return (
    <Badge variant="outline" className={cn('border-0 font-medium', variant)}>
      {label}
    </Badge>
  );
}
