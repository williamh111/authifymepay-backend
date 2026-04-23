// -----------------------------------------------------------------------------
// src/components/Pagination.jsx
// Contrôles de pagination : Précédent / Page X sur Y / Suivant.
// Volontairement minimaliste (pas de numéros de page, pas de saut direct).
// -----------------------------------------------------------------------------

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function Pagination({ pagination, onChange, disabled }) {
  if (!pagination) return null;
  const { page, totalPages, total } = pagination;
  const isFirst = page <= 1;
  const isLast = totalPages === 0 || page >= totalPages;

  return (
    <div className="flex items-center justify-between gap-4 border-t pt-4">
      <p className="text-sm text-muted-foreground">
        {total === 0
          ? 'Aucun résultat'
          : `Page ${page} sur ${totalPages} · ${total} résultat${total > 1 ? 's' : ''}`}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(page - 1)}
          disabled={disabled || isFirst}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Précédent
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(page + 1)}
          disabled={disabled || isLast}
        >
          Suivant
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
