// -----------------------------------------------------------------------------
// src/pages/Dashboard.jsx
// Accueil admin : 4 StatCards + timeline des 5 dernières activités (merge
// RDV / candidats / contacts, triée desc. par createdAt).
// -----------------------------------------------------------------------------

import { useEffect, useState, useCallback } from 'react';
import {
  Calendar,
  Users,
  Mail,
  UserCheck,
  UserPlus,
  CalendarClock,
  MessageSquare,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';

import { api } from '@/lib/api';
import { formatRelative } from '@/lib/date';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import StatCard from '@/components/StatCard';

// Un item de timeline unifié, typé par sa source.
function buildTimeline({ appointments, candidates, contacts }) {
  const items = [];
  appointments.forEach((a) =>
    items.push({
      id: `appt-${a.id}`,
      kind: 'appointment',
      createdAt: a.createdAt,
      title:
        a.user?.candidate?.firstName
          ? `Nouveau RDV : ${a.user.candidate.firstName} ${a.user.candidate.lastName}`
          : `Nouveau RDV : ${a.user?.email ?? '—'}`,
    })
  );
  candidates.forEach((c) =>
    items.push({
      id: `cand-${c.id}`,
      kind: 'candidate',
      createdAt: c.createdAt,
      title: `Nouvelle candidature : ${c.firstName} ${c.lastName}`,
    })
  );
  contacts.forEach((c) =>
    items.push({
      id: `cont-${c.id}`,
      kind: 'contact',
      createdAt: c.createdAt,
      title: `Nouveau message : ${c.subject || c.email}`,
    })
  );
  return items
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);
}

const TIMELINE_ICONS = {
  appointment: CalendarClock,
  candidate: UserPlus,
  contact: MessageSquare,
};

const TIMELINE_TONES = {
  appointment: 'bg-blue-100 text-blue-700',
  candidate: 'bg-brand-gold/20 text-amber-800',
  contact: 'bg-emerald-100 text-emerald-700',
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [statsRes, apptRes, candRes, contactRes] = await Promise.all([
        api.get('/api/stats/dashboard'),
        api.get('/api/appointments', { params: { limit: 5 } }),
        api.get('/api/candidates', { params: { limit: 5 } }),
        api.get('/api/contact', { params: { limit: 5 } }),
      ]);
      setStats(statsRes.data);
      setTimeline(
        buildTimeline({
          appointments: apptRes.data.data,
          candidates: candRes.data.data,
          contacts: contactRes.data.data,
        })
      );
    } catch (err) {
      console.error('[DASHBOARD] load failed', err);
      setError(true);
      toast.error('Impossible de charger le tableau de bord.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-brand-blue">Tableau de bord</h1>
          <p className="mt-1 text-muted-foreground">
            Bienvenue Richard — aperçu de votre cabinet ce jour.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchAll}
          disabled={loading}
          className="gap-2"
        >
          <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          Actualiser
        </Button>
      </div>

      {/* StatCards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="RDV cette semaine"
          value={stats?.appointmentsThisWeek}
          icon={Calendar}
          tone="blue"
          loading={loading}
        />
        <StatCard
          label="Candidatures ce mois"
          value={stats?.candidaturesThisMonth}
          icon={Users}
          tone="gold"
          loading={loading}
        />
        <StatCard
          label="Contacts non traités"
          value={stats?.contactsUnhandled}
          icon={Mail}
          tone="orange"
          loading={loading}
        />
        <StatCard
          label="Candidats totaux"
          value={stats?.totalCandidates}
          icon={UserCheck}
          tone="green"
          loading={loading}
        />
      </div>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dernières activités</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <AlertCircle className="h-6 w-6 text-destructive" />
              <p className="text-sm text-muted-foreground">
                Une erreur est survenue lors du chargement.
              </p>
              <Button size="sm" onClick={fetchAll}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Réessayer
              </Button>
            </div>
          ) : timeline.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Aucune activité récente.
            </p>
          ) : (
            <ul className="divide-y">
              {timeline.map((item) => {
                const Icon = TIMELINE_ICONS[item.kind];
                return (
                  <li key={item.id} className="flex items-center gap-4 py-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TIMELINE_TONES[item.kind]}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatRelative(item.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
