// -----------------------------------------------------------------------------
// src/pages/Appointments.jsx
// Admin : tableau paginé de tous les RDV + filtre status + actions
// Confirmer / Annuler + Dialog détail.
// -----------------------------------------------------------------------------

import { useEffect, useState, useCallback } from 'react';
import {
  Phone,
  Video,
  Building2,
  CheckCircle2,
  XCircle,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';

import { api } from '@/lib/api';
import {
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_TYPE_LABELS,
} from '@/lib/labels';
import { formatDateTime } from '@/lib/date';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import DataTable from '@/components/DataTable';
import Pagination from '@/components/Pagination';
import StatusBadge from '@/components/StatusBadge';

const TYPE_ICONS = { PHONE: Phone, VIDEO: Video, OFFICE: Building2 };

function candidateName(appt) {
  const c = appt.user?.candidate;
  if (c?.firstName || c?.lastName) return `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim();
  return appt.user?.email ?? '—';
}

export default function Appointments() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null); // id en cours d'action
  const [detail, setDetail] = useState(null); // appointment ouvert dans la Dialog

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const { data } = await api.get('/api/appointments', { params });
      setRows(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error('[APPOINTMENTS] load failed', err);
      toast.error('Chargement des rendez-vous impossible.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleConfirm(appt) {
    setActing(appt.id);
    try {
      await api.put(`/api/appointments/${appt.id}`, { status: 'CONFIRMED' });
      toast.success(`RDV confirmé pour ${candidateName(appt)}.`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action impossible.');
    } finally {
      setActing(null);
    }
  }

  async function handleCancel(appt) {
    setActing(appt.id);
    try {
      await api.delete(`/api/appointments/${appt.id}`);
      toast.success(`RDV annulé pour ${candidateName(appt)}.`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action impossible.');
    } finally {
      setActing(null);
    }
  }

  const columns = [
    {
      key: 'scheduledAt',
      header: 'Date / Heure',
      render: (r) => (
        <span className="whitespace-nowrap text-sm font-medium">
          {formatDateTime(r.scheduledAt)}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (r) => {
        const Icon = TYPE_ICONS[r.type] ?? Phone;
        return (
          <span className="inline-flex items-center gap-1.5 text-sm">
            <Icon className="h-4 w-4 text-muted-foreground" />
            {APPOINTMENT_TYPE_LABELS[r.type] ?? r.type}
          </span>
        );
      },
    },
    {
      key: 'name',
      header: 'Candidat',
      render: (r) => <span className="font-medium">{candidateName(r)}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      render: (r) => (
        <span className="text-sm text-muted-foreground">{r.user?.email}</span>
      ),
    },
    {
      key: 'status',
      header: 'Statut',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      cellClass: 'text-right',
      headerClass: 'text-right',
      render: (r) => {
        const isBusy = acting === r.id;
        const canConfirm = r.status === 'SCHEDULED';
        const canCancel = r.status === 'SCHEDULED' || r.status === 'CONFIRMED';
        return (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => setDetail(r)}>
              <Eye className="h-4 w-4" />
            </Button>
            {canConfirm && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleConfirm(r)}
                disabled={isBusy}
                className="text-green-700 hover:bg-green-50 hover:text-green-800"
                title="Confirmer"
              >
                <CheckCircle2 className="h-4 w-4" />
              </Button>
            )}
            {canCancel && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleCancel(r)}
                disabled={isBusy}
                className="text-destructive hover:bg-red-50"
                title="Annuler"
              >
                <XCircle className="h-4 w-4" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-brand-blue">Rendez-vous</h1>
        <p className="mt-1 text-muted-foreground">
          Gestion des rendez-vous pris via le site et via l'administration.
        </p>
      </div>

      {/* Filtre */}
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">Statut :</span>
        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[220px] bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous</SelectItem>
            {Object.entries(APPOINTMENT_STATUS_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyMessage="Aucun rendez-vous à afficher pour ce filtre."
        getRowKey={(r) => r.id}
      />

      <Pagination
        pagination={pagination}
        onChange={setPage}
        disabled={loading}
      />

      {/* Dialog détail */}
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Détail du rendez-vous</DialogTitle>
            <DialogDescription>
              {detail && formatDateTime(detail.scheduledAt)} — durée{' '}
              {detail?.durationMinutes} min
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <DetailRow label="Candidat" value={candidateName(detail)} />
              <DetailRow label="Email" value={detail.user?.email} />
              {detail.user?.candidate?.phone && (
                <DetailRow label="Téléphone" value={detail.user.candidate.phone} />
              )}
              <DetailRow
                label="Type"
                value={APPOINTMENT_TYPE_LABELS[detail.type] ?? detail.type}
              />
              <DetailRow
                label="Statut"
                value={<StatusBadge status={detail.status} />}
              />
              {detail.notes && (
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    Notes
                  </p>
                  <p className="whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-sm">
                    {detail.notes}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-24 shrink-0 text-xs font-medium uppercase text-muted-foreground">
        {label}
      </span>
      <span className="flex-1 text-sm">{value}</span>
    </div>
  );
}
