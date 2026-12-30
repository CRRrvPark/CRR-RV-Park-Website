import { useEffect, useState } from 'react';
import { AdminProviders } from './AdminProviders';
import { AuthGuard } from './AuthGuard';
import { useAuth } from './AuthContext';
import { useToast } from './Toast';
import { apiGet, apiPatch, apiPost } from './api-client';
import { can } from '@lib/rbac';
import { Card } from './ui/Card';
import { Button } from './ui/Button';

interface Policy {
  id: string;
  slug: string;
  title: string;
  body: string;
  version: number;
  active: boolean;
  sort_order: number;
}

function PoliciesAdminInner() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = can(user?.role, 'manage_policies');
  const [policies, setPolicies] = useState<Policy[] | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = () =>
    apiGet<{ policies: Policy[] }>('/api/policies')
      .then((res) => setPolicies(res.policies))
      .catch((err) => toast.error('Could not load policies', { detail: err.message }));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(policy: Policy) {
    setSavingId(policy.id);
    try {
      const res = await apiPatch<{ policy: Policy }>(`/api/policies/${policy.id}`, {
        title: policy.title,
        body: policy.body,
        active: policy.active,
        sort_order: policy.sort_order,
      });
      setPolicies((current) =>
        (current || []).map((item) => (item.id === policy.id ? res.policy : item)),
      );
      toast.success('Policy saved', { detail: `Guests now see version ${res.policy.version}.` });
    } catch (err: any) {
      toast.error('Could not save policy', { detail: err.message });
    } finally {
      setSavingId(null);
    }
  }

  async function addPolicy() {
    try {
      const res = await apiPost<{ policy: Policy }>('/api/policies', {
        title: 'New park policy (PLACEHOLDER)',
        body: 'PLACEHOLDER — the park office will replace this text.',
        sort_order: ((policies || []).at(-1)?.sort_order || 0) + 10,
        active: false,
      });
      setPolicies((current) => [...(current || []), res.policy]);
      toast.success('Draft policy added');
    } catch (err: any) {
      toast.error('Could not add policy', { detail: err.message });
    }
  }

  function update(id: string, patch: Partial<Policy>) {
    setPolicies((current) =>
      (current || []).map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  if (!policies) return <p>Loading policies…</p>;

  return (
    <div style={{ display: 'grid', gap: 'var(--sp-4)' }}>
      <p>
        Edits here update /park-policies and the Guest Portal immediately. Changing the title or body
        raises the version number so signed copies keep the wording the guest agreed to.
      </p>
      {canEdit ? (
        <div>
          <Button type="button" onClick={addPolicy}>Add policy</Button>
        </div>
      ) : null}
      {policies.map((policy) => (
        <Card key={policy.id}>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            <label>
              Title
              <input
                value={policy.title}
                disabled={!canEdit}
                onChange={(event) => update(policy.id, { title: event.target.value })}
                style={{ width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              Body
              <textarea
                value={policy.body}
                disabled={!canEdit}
                rows={7}
                onChange={(event) => update(policy.id, { body: event.target.value })}
                style={{ width: '100%', marginTop: 4 }}
              />
            </label>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <label>
                Sort order
                <input
                  type="number"
                  value={policy.sort_order}
                  disabled={!canEdit}
                  onChange={(event) => update(policy.id, { sort_order: Number(event.target.value) })}
                  style={{ width: 90, marginLeft: 8 }}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={policy.active}
                  disabled={!canEdit}
                  onChange={(event) => update(policy.id, { active: event.target.checked })}
                />{' '}
                Active (shown to guests)
              </label>
              <span>Version {policy.version}</span>
            </div>
            {canEdit ? (
              <div>
                <Button type="button" onClick={() => save(policy)} disabled={savingId === policy.id}>
                  {savingId === policy.id ? 'Saving…' : 'Save policy'}
                </Button>
              </div>
            ) : null}
          </div>
        </Card>
      ))}
    </div>
  );
}

export function PoliciesAdmin() {
  return (
    <AdminProviders>
      <AuthGuard>
        <PoliciesAdminInner />
      </AuthGuard>
    </AdminProviders>
  );
}
