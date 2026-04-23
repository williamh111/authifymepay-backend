// -----------------------------------------------------------------------------
// src/components/StatCard.jsx
// Carte de statistique du dashboard : titre + grand nombre + icône colorée.
// -----------------------------------------------------------------------------

import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export default function StatCard({ label, value, icon: Icon, loading, tone = 'blue' }) {
  const toneClasses = {
    blue: 'bg-brand-blue/5 text-brand-blue',
    gold: 'bg-brand-gold/15 text-amber-800',
    green: 'bg-green-50 text-green-700',
    orange: 'bg-orange-50 text-orange-700',
  };

  return (
    <Card className="overflow-hidden">
      <CardContent className="flex items-center justify-between p-6">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="h-8 w-16" />
          ) : (
            <p className="text-3xl font-semibold text-brand-blue">{value ?? '—'}</p>
          )}
        </div>
        {Icon && (
          <div className={cn('flex h-12 w-12 items-center justify-center rounded-full', toneClasses[tone])}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
