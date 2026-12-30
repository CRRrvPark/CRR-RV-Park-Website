/**
 * ReservationsAdmin — read-only staff search of imported Firefly stays,
 * plus a card to import the Reservations CSV and optional Reservation Guests CSV.
 */

import { useEffect, useState, type FormEvent } from 'react';
import { AdminProviders } from './AdminProviders';
import { AuthGuard } from './AuthGuard';
import { useToast } from './Toast';
import { apiPost } from './api-client';
import { Card, CardHeader } from './ui/Card';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';
import { IconSearch, IconUpload } from './ui/Icon';

interface StaffReservation {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  site: string | null;
  arrivalDate: string;
  departureDate: string;
  status: string;
  lookupCode: string;
}

interface SearchResponse {
  ok: boolean;
  lastImportedAt: string | null;
  page: number;
  pageSize: number;
  total: number;
  rows: StaffReservation[];
}

function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsText(file);
  });
}

function formatImported(iso: string | null): string {
  if (!iso) return 'No import yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function ReservationsAdminInner() {
  const { toast } = useToast();
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [reservationsFile, setReservationsFile] = useState<File | null>(null);
  const [guestsFile, setGuestsFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);

  const load = async (nextPage = page) => {
    setBusy(true);
    try {
      const data = await apiPost<SearchResponse>('/api/admin/reservations', {
        q,
        from,
        to,
        page: nextPage,
      });
      setResult(data);
      setPage(data.page);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not search reservations.';
      toast.error('Search failed', { detail: message });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load(1);
    // Initial list only. Search runs on submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    void load(1);
  };

  const onImport = async (event: FormEvent) => {
    event.preventDefault();
    if (!reservationsFile || importing) return;
    setImporting(true);
    try {
      const csv = await readFileText(reservationsFile);
      const guestsCsv = guestsFile ? await readFileText(guestsFile) : '';
      const data = await apiPost<{
        upserted: number;
        skipped: number;
        filledEmails?: number;
      }>('/api/guest/reservations-import', { csv, guestsCsv });
      toast.success('Import finished', {
        detail: `${data.upserted} stays saved${data.filledEmails ? `, ${data.filledEmails} emails filled` : ''}.`,
      });
      await load(1);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not import that file.';
      toast.error('Import failed', { detail: message });
    } finally {
      setImporting(false);
    }
  };

  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  return (
    <div style={{ display: 'grid', gap: 'var(--sp-4)' }}>
      <Card>
        <CardHeader
          title="Import Firefly file"
          subtitle="Upload the Reservations report. Optionally add the Reservation Guests report to fill missing emails."
        />
        <form onSubmit={onImport} style={{ display: 'grid', gap: 'var(--sp-3)' }}>
          <label>
            <div className="text-sm" style={{ marginBottom: 6 }}>Reservations CSV</div>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setReservationsFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            <div className="text-sm" style={{ marginBottom: 6 }}>Reservation Guests CSV (optional)</div>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setGuestsFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <p className="text-sm text-muted" style={{ margin: 0 }}>
            Emails join on first and last name. If two guests share a name, the phone number must match.
            Address columns are ignored and never stored.
          </p>
          <div>
            <Button type="submit" loading={importing} disabled={!reservationsFile} leading={<IconUpload size={16} />}>
              Import Firefly file
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader
          title="Find a reservation"
          subtitle="Search by last name, first name, email, phone, site, or Firefly lookup code."
        />
        <p className="text-sm" style={{ marginTop: 0 }}>
          Last imported: <strong>{formatImported(result?.lastImportedAt ?? null)}</strong>
        </p>
        <form onSubmit={onSearch} style={{ display: 'grid', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)' }}>
          <label>
            <div className="text-sm" style={{ marginBottom: 6 }}>Search</div>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, email, phone, site, or lookup code"
              style={{ width: '100%' }}
            />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)' }}>
            <label>
              <div className="text-sm" style={{ marginBottom: 6 }}>Arrival from</div>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: '100%' }} />
            </label>
            <label>
              <div className="text-sm" style={{ marginBottom: 6 }}>Arrival to</div>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: '100%' }} />
            </label>
          </div>
          <div>
            <Button type="submit" loading={busy} leading={<IconSearch size={16} />}>Search</Button>
          </div>
        </form>

        {!result || result.rows.length === 0 ? (
          <EmptyState title="No reservations found" body="Try another name, phone, site, or lookup code." />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>First name</th>
                  <th>Last name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Site</th>
                  <th>Arrival</th>
                  <th>Departure</th>
                  <th>Status</th>
                  <th>Lookup code</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.lookupCode}>
                    <td>{row.firstName}</td>
                    <td>{row.lastName}</td>
                    <td>{row.email || '—'}</td>
                    <td>{row.phone || '—'}</td>
                    <td>{row.site || '—'}</td>
                    <td>{row.arrivalDate}</td>
                    <td>{row.departureDate}</td>
                    <td>{row.status}</td>
                    <td>{row.lookupCode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result && result.total > result.pageSize && (
          <div style={{ display: 'flex', gap: 'var(--sp-2)', marginTop: 'var(--sp-3)', alignItems: 'center' }}>
            <Button
              type="button"
              variant="secondary"
              disabled={page <= 1 || busy}
              onClick={() => void load(page - 1)}
            >
              Previous
            </Button>
            <span className="text-sm">Page {page} of {totalPages}</span>
            <Button
              type="button"
              variant="secondary"
              disabled={page >= totalPages || busy}
              onClick={() => void load(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}

export function ReservationsAdmin() {
  return (
    <AdminProviders>
      <AuthGuard requireCapability="view_guest_reservations">
        <ReservationsAdminInner />
      </AuthGuard>
    </AdminProviders>
  );
}
