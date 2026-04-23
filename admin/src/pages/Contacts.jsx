// -----------------------------------------------------------------------------
// src/pages/Contacts.jsx
// Admin : table des messages de contact + filtre non traités + checkbox
// "Traité" → PATCH /api/contact/:id + Dialog pour lire le message complet.
// -----------------------------------------------------------------------------

import { useEffect, useState, useCallback } from 'react';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';

import { api } from '@/lib/api';
import { CONTACT_TYPE_LABELS, CONTACT_TYPE_VARIANT } from '@/lib/labels';
import { formatDateTime } from '@/lib/date';
import { cn } from '@/lib/utils';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import DataTable from '@/components/DataTable';
import Pagination from '@/components/Pagination';

function truncate(text, max = 80) {
  if (!text) return '';
  if (text.length <= max) return text;
  return text.slice(0, max) + '…';
}

function fullName(c) {
  const n = `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim();
  return n || '—';
}

export default function Contacts() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [onlyUnhandled, setOnlyUnhandled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(null);
  const [detail, setDetail] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (onlyUnhandled) params.handled = 'false';
      const { data } = await api.get('/api/contact', { params });
      setRows(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error('[CONTACTS] load failed', err);
      toast.error('Chargement des contacts impossible.');
    } finally {
      setLoading(false);
    }
  }, [page, onlyUnhandled]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleToggleHandled(contact, newValue) {
    setActing(contact.id);
    try {
      await api.patch(`/api/contact/${contact.id}`, { handled: newValue });
      toast.success(
        newValue ? 'Contact marqué comme traité.' : 'Contact remis en attente.'
      );
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action impossible.');
    } finally {
      setActing(null);
    }
  }

  const columns = [
    {
      key: 'createdAt',
      header: 'Date',
      render: (r) => (
        <span className="whitespace-nowrap text-sm">
          {formatDateTime(r.createdAt)}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Nom',
      render: (r) => <span className="font-medium">{fullName(r)}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      render: (r) => (
        <a
          href={`mailto:${r.email}`}
          className="text-sm text-brand-blue hover:underline"
        >
          {r.email}
        </a>
      ),
    },
    {
      key: 'subject',
      header: 'Sujet',
      render: (r) => (
        <span className="text-sm">
          {r.subject || (r.type === 'NEWSLETTER' ? 'Newsletter' : '—')}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (r) => (
        <Badge
          variant="outline"
          className={cn('border-0 font-medium', CONTACT_TYPE_VARIANT[r.type])}
        >
          {CONTACT_TYPE_LABELS[r.type] ?? r.type}
        </Badge>
      ),
    },
    {
      key: 'message',
      header: 'Message',
      render: (r) => (
        <span className="text-sm text-muted-foreground">
          {truncate(r.message, 80)}
        </span>
      ),
    },
    {
      key: 'handled',
      header: 'Traité',
      cellClass: 'text-center',
      headerClass: 'text-center',
      render: (r) => (
        <Switch
          checked={r.handled}
          disabled={acting === r.id}
          onCheckedChange={(v) => handleToggleHandled(r, v)}
          aria-label={r.handled ? 'Marquer non traité' : 'Marquer traité'}
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      cellClass: 'text-right',
      render: (r) => (
        <Button size="sm" variant="ghost" onClick={() => setDetail(r)}>
          <Eye className="mr-1 h-4 w-4" />
          Lire
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-brand-blue">Contacts</h1>
        <p className="mt-1 text-muted-foreground">
          Messages reçus via le formulaire de contact et inscriptions à la newsletter.
        </p>
      </div>

      {/* Filtre */}
      <div className="flex items-center gap-3 rounded-md border bg-white px-4 py-3">
        <Switch
          id="unhandled-switch"
          checked={onlyUnhandled}
          onCheckedChange={(v) => {
            setOnlyUnhandled(v);
            setPage(1);
          }}
        />
        <Label htmlFor="unhandled-switch" className="cursor-pointer">
          Afficher uniquement les messages non traités
        </Label>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        emptyMessage={
          onlyUnhandled
            ? 'Aucun message en attente — tout est traité 🎉'
            : 'Aucun message à afficher.'
        }
        getRowKey={(r) => r.id}
      />

      <Pagination
        pagination={pagination}
        onChange={setPage}
        disabled={loading}
      />

      {/* Dialog détail */}
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{detail?.subject || 'Message de contact'}</DialogTitle>
            <DialogDescription>
              {detail && `${fullName(detail)} · ${detail.email} · ${formatDateTime(detail.createdAt)}`}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3">
              <Badge
                variant="outline"
                className={cn('border-0 font-medium', CONTACT_TYPE_VARIANT[detail.type])}
              >
                {CONTACT_TYPE_LABELS[detail.type] ?? detail.type}
              </Badge>
              <div className="whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm">
                {detail.message}
              </div>
              <div className="flex items-center gap-2 pt-2">
                <Switch
                  id="detail-handled"
                  checked={detail.handled}
                  onCheckedChange={(v) => {
                    handleToggleHandled(detail, v);
                    setDetail({ ...detail, handled: v });
                  }}
                />
                <Label htmlFor="detail-handled" className="cursor-pointer">
                  Marquer comme {detail.handled ? 'non traité' : 'traité'}
                </Label>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
