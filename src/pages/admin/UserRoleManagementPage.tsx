import React, { useState } from 'react';
import { Info, Plus, Shield } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';

export default function UserRoleManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [inviteOpen, setInviteOpen] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState(state.adminRoles[1]?.id || 'role-content-editor');

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !email.trim()) return;
    adminAdapter.inviteAdminUser({
      displayName,
      email,
      roleId,
    });
    setDisplayName('');
    setEmail('');
    setInviteOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-warning/40 bg-warning-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-warning mt-0.5" />
        <span>
          <strong>Demonstration Role Management UI:</strong> Changes here model role assignment workflows in memory. Real permission enforcement, invitations, and account security require a backend identity service.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'users' | 'roles')}
          items={[
            {
              id: 'users',
              label: 'Staff Profiles',
              count: state.adminUsers.length,
            },
            {
              id: 'roles',
              label: 'Roles & Permissions',
              count: state.adminRoles.length,
            },
          ]}
        />
        <Button onClick={() => setInviteOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Staff Member
        </Button>
      </div>

      {tab === 'users' ? (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low text-xs uppercase text-outline">
                  <th className="px-5 py-3.5">Staff Member</th>
                  <th className="px-5 py-3.5">Role Assignment</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {state.adminUsers.map((usr) => (
                  <tr key={usr.id} className="et-table-row">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">
                          {usr.avatarInitial}
                        </div>
                        <div>
                          <div className="font-semibold text-on-surface">
                            {usr.displayName}
                          </div>
                          <div className="text-xs text-on-surface-variant">
                            {usr.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <Select
                        aria-label={`Role for ${usr.displayName}`}
                        value={usr.roleId}
                        onChange={(e) =>
                          adminAdapter.updateAdminUserRole(usr.id, e.target.value)
                        }
                        className="h-9 min-w-[10rem] w-full sm:w-48 text-xs"
                      >
                        {state.adminRoles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold capitalize">
                      {usr.status}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={usr.id === 'usr-admini'}
                        onClick={() => adminAdapter.toggleAdminUserStatus(usr.id)}
                      >
                        {usr.status === 'suspended' ? 'Activate' : 'Suspend'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {state.adminRoles.map((role) => (
            <Card key={role.id}>
              <CardHeader>
                <div className="flex items-center gap-2 text-primary">
                  <Shield className="h-4 w-4" />
                  <CardTitle className="text-base">{role.name}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="text-on-surface-variant">{role.description}</p>
                <ul className="list-disc space-y-1 pl-4 text-on-surface">
                  {role.permissions.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Add Demonstration Staff Member"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <FieldLabel htmlFor="st-name">Display Name</FieldLabel>
            <Input
              id="st-name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="st-email">Staff Email</FieldLabel>
            <Input
              id="st-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="st-role">Role</FieldLabel>
            <Select
              id="st-role"
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
            >
              {state.adminRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setInviteOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Staff Profile</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
