// -----------------------------------------------------------------------------
// src/pages/Candidates.jsx
// Admin : tableau paginé + filtres roleType/availability + téléchargement CV.
// Lecture seule (pas de CRUD côté UI à ce scope).
// -----------------------------------------------------------------------------

import { useEffect, useState, useCallback } from 'react';
import { Download, Minus } from 'lucide-react';
import { toast } from 'sonner';

import { api } from '@/lib/api';
import {
  ROLE_TYPE_LABELS,
  ROLE_TYPE_VARIANT,
  WORK_MODE_LABELS,
  AVAILABILITY_LABELS,
} from '@/lib/labels';
import { formatDate } from '@/lib/date';
import { cn } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import DataTable from '@/components/DataTable';
import Pagination from '@/components/Pagination';

export default function Candidates() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [roleTypeFilter, setRoleTypeFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (roleTypeFilter !== 'ALL') params.roleType = roleTypeFilter;
      if (availabilityFilter !== 'ALL') params.availability = availabilityFilter;
      const { data } = await api.get('/api/candidates', { params });
      setRows(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error('[CANDIDATES] load failed', err);
      toast.error('Chargement des candidats impossible.');
    } finally {
      setLoading(false);
    }
  }, [page, roleTypeFilter, availabilityFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns = [
    {
      key: 'name',
      header: 'Nom',
      render: (r) => (
        <span className="font-medium">
          {r.firstName} {r.lastName}
        </span>
      ),
    },
    {
      key: 'roleType',
      header: 'Domaine',
      render: (r) => (
        <Badge
          variant="outline"
          className={cn('border-0 font-medium', ROLE_TYPE_VARIANT[r.roleType])}
        >
          {ROLE_TYPE_LABELS[r.roleType] ?? r.roleType}
        </Badge>
      ),
    },
    {
      key: 'experienceYears',
      header: 'Expérience',
      render: (r) => (
        <span className="text-sm">
          {r.experienceYears} {r.experienceYears <= 1 ? 'an' : 'ans'}
        </span>
      ),
    },
    {
      key: 'workMode',
      header: 'Mobilité',
      render: (r) => (
        <span className="text-sm">
          {WORK_MODE_LABELS[r.workMode] ?? r.workMode}
        </span>
      ),
    },
    {
      key: 'availability',
      header: 'Disponibilité',
      render: (r) => (
        <span className="text-sm">
          {AVAILABILITY_LABELS[r.availability] ?? r.availability}
        </span>
      ),
    },
    {
      key: 'cv',
      header: 'CV',
      render: (r) =>
        r.cvUrl ? (
          <a
            href={r.cvUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-blue hover:underline"
          >
            <Download className="h-4 w-4" />
            Télécharger
          </a>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Minus className="h-4 w-4" />
            Non fourni
          </span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Inscrit le',
      render: (r) => (
        <span className="text-sm text-muted-foreground">{formatDate(r.createdAt)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-brand-blue">Candidats</h1>
        <p className="mt-1 text-muted-foreground">
          Profils inscrits via le site ou saisis manuellement.
        </p>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Domaine :</span>
          <Select
            value={roleTypeFilter}
            onValueChange={(v) => {
              setRoleTypeFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[180px] bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tous</SelectItem>
              {Object.entries(ROLE_TYPE_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Disponibilité :</span>
          <Select
            value={availabilityFilter}
            onValueChange={(v) => {
              setAvailabilityFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[220px] bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Toutes</SelectItem>
              {Object.entries(AVAILABILITY_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyMessage="Aucun candidat ne correspond aux filtres."
        getRowKey={(r) => r.id}
      />

      <Pagination
        pagination={pagination}
        onChange={setPage}
        disabled={loading}
      />
    </div>
  );
}
