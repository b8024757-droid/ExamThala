import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  Ban,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { staffApi } from '@/services/staffApi';
import { ApiError } from '@/services/apiClient';
import { PERMISSIONS, ROLE_CODES } from '@/utils/rbac';
import type {
  AdminRoleResponse,
  AdminUserResponse,
  InviteStaffResponse,
  PermissionResponse,
} from '@/types/api';
import { AdminAccessDenied } from '@/components/admin/AdminAccessDenied';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select } from '@/components/ui/Input';
import { Tabs } from '@/components/ui/Tabs';

export default function UserRoleManagementPage() {
  const { user: currentUser, hasPermission, canManageRolePermissions } = useAuth();
  const canManageUsers = hasPermission(PERMISSIONS.USERS_MANAGE);

  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<AdminUserResponse[]>([]);
  const [roles, setRoles] = useState<AdminRoleResponse[]>([]);
  const [permissions, setPermissions] = useState<PermissionResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Invite modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteCorrelationId, setInviteCorrelationId] = useState<string | null>(null);

  // One-time manual out-of-band invitation token display modal
  const [issuedInvite, setIssuedInvite] = useState<InviteStaffResponse | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Role permission editing state (SUPER_ADMIN only)
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [draftPermissions, setDraftPermissions] = useState<Set<string>>(new Set());
  const [savingRolePerms, setSavingRolePerms] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const fetchAll = useCallback(async () => {
    if (!canManageUsers) {
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setLoadError(null);

    try {
      const [userList, roleList, permissionList] = await Promise.all([
        staffApi.listUsers(controller.signal),
        staffApi.listRoles(controller.signal),
        staffApi.listPermissions(controller.signal),
      ]);
      if (controller.signal.aborted) return;

      setUsers(userList);
      setRoles(roleList);
      setPermissions(permissionList);

      const defaultInviteRole =
        roleList.find((r) => r.code === ROLE_CODES.CONTENT_EDITOR) || roleList[0];
      if (defaultInviteRole && !inviteRoleId) {
        setInviteRoleId(defaultInviteRole.id);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.isAborted) return;
      const apiErr =
        err instanceof ApiError
          ? err
          : new ApiError({
              message: 'Failed to load staff and role records from the backend.',
              status: 0,
              isNetworkError: true,
              cause: err,
            });
      setLoadError(apiErr);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [canManageUsers, inviteRoleId]);

  useEffect(() => {
    void fetchAll();
    return () => {
      abortRef.current?.abort();
    };
  }, [fetchAll]);

  const permissionsByModule = useMemo(() => {
    const grouped = new Map<string, PermissionResponse[]>();
    permissions.forEach((perm) => {
      const key = perm.module || 'general';
      const existing = grouped.get(key) || [];
      existing.push(perm);
      grouped.set(key, existing);
    });
    return Array.from(grouped.entries());
  }, [permissions]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  // Never fetch or render unauthorized staff management UI
  if (!canManageUsers) {
    return (
      <AdminAccessDenied
        title="Staff Management Restricted (403)"
        message="You need the users:manage permission to view staff accounts, send invitations, or inspect role assignments."
        requiredPermissions={[PERMISSIONS.USERS_MANAGE]}
      />
    );
  }

  if (loadError?.isForbidden) {
    return (
      <AdminAccessDenied
        title="Permission Denied by Server (403)"
        message={loadError.message}
        requiredPermissions={[PERMISSIONS.USERS_MANAGE]}
        correlationId={loadError.correlationId}
      />
    );
  }

  const openInviteDialog = () => {
    setInviteError(null);
    setInviteCorrelationId(null);
    if (!inviteRoleId && roles.length > 0) {
      const defaultRole =
        roles.find((r) => r.code === ROLE_CODES.CONTENT_EDITOR) || roles[0];
      setInviteRoleId(defaultRole.id);
    }
    setInviteOpen(true);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteCorrelationId(null);

    if (!inviteName.trim() || !inviteEmail.trim() || !inviteRoleId) {
      setInviteError('Display name, email, and role are required.');
      return;
    }

    setInviteSubmitting(true);
    try {
      const result = await staffApi.inviteStaff({
        displayName: inviteName.trim(),
        email: inviteEmail.trim(),
        roleId: inviteRoleId,
      });
      setUsers((prev) => [result.user, ...prev.filter((u) => u.id !== result.user.id)]);
      setInviteName('');
      setInviteEmail('');
      setInviteOpen(false);
      setCopiedToken(false);
      setIssuedInvite(result);
      toast.success(`Invitation created for ${result.user.displayName} (manual delivery required).`);
    } catch (err) {
      if (err instanceof ApiError) {
        const detail =
          err.fieldErrors.length > 0
            ? ` ${err.fieldErrors.map((f) => `${f.field}: ${f.message}`).join(' ')}`
            : '';
        setInviteError(`${err.message}${detail}`);
        setInviteCorrelationId(err.correlationId);
      } else {
        setInviteError('Unable to create staff invitation.');
      }
    } finally {
      setInviteSubmitting(false);
    }
  };

  const handleCopyToken = async () => {
    if (!issuedInvite) return;
    try {
      await navigator.clipboard.writeText(issuedInvite.invitationToken);
      setCopiedToken(true);
      toast.success('Invitation token copied to clipboard.');
    } catch {
      toast.error('Clipboard copy blocked. Please select and copy the token manually.');
    }
  };

  const handleRoleChange = async (userId: string, newRoleId: string) => {
    setActionBusyId(`role:${userId}`);
    try {
      const updated = await staffApi.updateUserRole(userId, { roleId: newRoleId });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`Updated role for ${updated.displayName}. Active sessions invalidated.`);
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(
          err.correlationId
            ? `${err.message} (Ref: ${err.correlationId})`
            : err.message
        );
      } else {
        toast.error('Unable to update staff role.');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleStatus = async (target: AdminUserResponse) => {
    const nextStatus: 'active' | 'suspended' =
      target.status === 'suspended' ? 'active' : 'suspended';
    setActionBusyId(`status:${target.id}`);
    try {
      const updated = await staffApi.updateUserStatus(target.id, { status: nextStatus });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(
        `${updated.displayName} is now ${updated.status}.${
          nextStatus === 'suspended' ? ' Active sessions invalidated.' : ''
        }`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(
          err.correlationId
            ? `${err.message} (Ref: ${err.correlationId})`
            : err.message
        );
      } else {
        toast.error('Unable to update staff status.');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRevokeInvitation = async (target: AdminUserResponse) => {
    setActionBusyId(`revoke:${target.id}`);
    try {
      await staffApi.revokeInvitations(target.id);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, hasPendingInvitation: false } : u
        )
      );
      toast.success(`Pending invitations revoked for ${target.displayName}.`);
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(
          err.correlationId
            ? `${err.message} (Ref: ${err.correlationId})`
            : err.message
        );
      } else {
        toast.error('Unable to revoke pending invitations.');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const openRoleEditor = (role: AdminRoleResponse) => {
    setSelectedRoleId(role.id);
    setDraftPermissions(new Set(role.permissions));
  };

  const toggleDraftPermission = (code: string) => {
    if (selectedRole?.code === ROLE_CODES.SUPER_ADMIN && code === PERMISSIONS.USERS_MANAGE) {
      return;
    }
    setDraftPermissions((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  const handleSaveRolePermissions = async () => {
    if (!selectedRole) return;
    if (draftPermissions.size === 0) {
      toast.error('At least one permission must remain assigned to a role.');
      return;
    }

    setSavingRolePerms(true);
    try {
      const updated = await staffApi.updateRolePermissions(selectedRole.id, {
        permissionCodes: Array.from(draftPermissions),
      });
      setRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedRoleId(null);
      toast.success(
        `Updated permissions for ${updated.name}. Users holding this role must sign in again.`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(
          err.correlationId
            ? `${err.message} (Ref: ${err.correlationId})`
            : err.message
        );
      } else {
        toast.error('Unable to update role permissions.');
      }
    } finally {
      setSavingRolePerms(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-xl border border-primary/30 bg-primary-container/40 p-4 text-xs leading-relaxed text-on-surface">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          <strong>Live Spring Boot RBAC Management:</strong> Changes here persist directly to the backend database. Staff invitations use <strong>manual out-of-band delivery</strong> — automated email sending is not configured, so newly generated single-use tokens are shown once for you to share securely.
        </span>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error bg-error-container p-4 text-xs text-on-error-container"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-0.5">
              <div className="font-semibold">{loadError.message}</div>
              {loadError.correlationId && (
                <div className="font-mono text-[11px] opacity-80">
                  Reference ID: {loadError.correlationId}
                </div>
              )}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void fetchAll()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'users' | 'roles')}
          items={[
            {
              id: 'users',
              label: 'Staff Profiles',
              count: users.length,
            },
            {
              id: 'roles',
              label: 'Roles & Permissions',
              count: roles.length,
            },
          ]}
        />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchAll()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={openInviteDialog} disabled={roles.length === 0}>
            <Plus className="h-4 w-4" />
            Invite Staff Member
          </Button>
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-on-surface-variant">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>Loading staff accounts and RBAC definitions from backend...</span>
          </CardContent>
        </Card>
      ) : tab === 'users' ? (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            {users.length === 0 ? (
              <div className="p-8 text-center text-sm text-on-surface-variant">
                No staff accounts were returned by the backend.
              </div>
            ) : (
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
                  {users.map((usr) => {
                    const isSelf = currentUser?.id === usr.id;
                    const roleBusy = actionBusyId === `role:${usr.id}`;
                    const statusBusy = actionBusyId === `status:${usr.id}`;
                    const revokeBusy = actionBusyId === `revoke:${usr.id}`;
                    const isInvited = usr.status === 'invited';

                    return (
                      <tr key={usr.id} className="et-table-row">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">
                              {usr.avatarInitial || usr.displayName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 font-semibold text-on-surface">
                                <span>{usr.displayName}</span>
                                {isSelf && (
                                  <span className="rounded bg-primary-container px-1.5 py-0.5 text-[10px] font-semibold text-on-primary-container">
                                    You
                                  </span>
                                )}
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
                            value={usr.roleId || ''}
                            disabled={roleBusy || isSelf}
                            onChange={(e) => void handleRoleChange(usr.id, e.target.value)}
                            className="h-9 w-full min-w-[10rem] text-xs sm:w-52"
                          >
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <div className="font-semibold capitalize text-on-surface">
                            {usr.status}
                          </div>
                          {usr.hasPendingInvitation && (
                            <div className="text-[11px] text-warning">
                              Pending invitation token
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-2">
                            {usr.hasPendingInvitation && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={revokeBusy}
                                onClick={() => void handleRevokeInvitation(usr)}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                <span>{revokeBusy ? 'Revoking...' : 'Revoke Invite'}</span>
                              </Button>
                            )}
                            {!isInvited && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isSelf || statusBusy}
                                title={
                                  isSelf
                                    ? 'You cannot suspend your own account.'
                                    : undefined
                                }
                                onClick={() => void handleToggleStatus(usr)}
                              >
                                {usr.status === 'suspended' ? (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5" />
                                    <span>{statusBusy ? 'Activating...' : 'Reactivate'}</span>
                                  </>
                                ) : (
                                  <>
                                    <UserX className="h-3.5 w-3.5" />
                                    <span>{statusBusy ? 'Suspending...' : 'Suspend'}</span>
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {roles.map((role) => (
            <Card key={role.id} className="flex flex-col">
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-primary">
                    <Shield className="h-4 w-4 shrink-0" />
                    <CardTitle className="text-base">{role.name}</CardTitle>
                  </div>
                  <div className="font-mono text-[11px] text-outline">
                    {role.code}
                  </div>
                </div>
                {canManageRolePermissions && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openRoleEditor(role)}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                )}
              </CardHeader>
              <CardContent className="flex-1 space-y-3 text-xs">
                <p className="text-on-surface-variant">{role.description}</p>
                <div className="space-y-1.5">
                  <div className="font-semibold text-on-surface">
                    Assigned Permissions ({role.permissions.length})
                  </div>
                  <ul className="space-y-1 font-mono text-[11px] text-on-surface">
                    {role.permissions.map((p) => (
                      <li
                        key={p}
                        className="rounded border border-outline-variant/60 bg-surface-container-low px-2 py-1"
                      >
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Invite Staff Dialog */}
      <Dialog
        open={inviteOpen}
        onClose={() => !inviteSubmitting && setInviteOpen(false)}
        title="Invite Staff Member (Manual Out-of-Band)"
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          <p className="text-xs leading-relaxed text-on-surface-variant">
            No email provider is configured on the backend. Submitting creates an invited staff account and displays a single-use token once for you to deliver securely.
          </p>

          {inviteError && (
            <div className="flex items-start gap-2 rounded-xl border border-error bg-error-container p-3 text-xs text-on-error-container">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <span>{inviteError}</span>
                {inviteCorrelationId && (
                  <div className="font-mono text-[11px] opacity-80">
                    Reference ID: {inviteCorrelationId}
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <FieldLabel htmlFor="st-name">Display Name</FieldLabel>
            <Input
              id="st-name"
              required
              minLength={2}
              maxLength={120}
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="st-email">Staff Email</FieldLabel>
            <Input
              id="st-email"
              type="email"
              required
              maxLength={190}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="st-role">Role</FieldLabel>
            <Select
              id="st-role"
              value={inviteRoleId}
              onChange={(e) => setInviteRoleId(e.target.value)}
              required
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.code})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={inviteSubmitting}
              onClick={() => setInviteOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={inviteSubmitting}>
              {inviteSubmitting ? 'Creating Invite...' : 'Generate Invitation Token'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* One-time Manual Invitation Token Display Dialog */}
      <Dialog
        open={Boolean(issuedInvite)}
        onClose={() => setIssuedInvite(null)}
        title="Manual Out-of-Band Invitation Token"
      >
        {issuedInvite && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-warning/40 bg-warning-container p-3 text-on-warning-container">
              <strong>No Email Was Sent.</strong> Share this single-use token directly with{' '}
              <strong>{issuedInvite.user.displayName}</strong> ({issuedInvite.user.email}) over a secure channel. It will not be shown again after you close this dialog.
            </div>

            {issuedInvite.notice && (
              <p className="text-on-surface-variant">{issuedInvite.notice}</p>
            )}

            <div className="space-y-1.5">
              <div className="font-semibold text-on-surface">
                Invitation Token ({issuedInvite.deliveryMode})
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded-lg border border-outline-variant bg-surface-container p-2.5 font-mono text-[11px] break-all text-on-surface">
                  {issuedInvite.invitationToken}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyToken()}
                >
                  {copiedToken ? (
                    <Check className="h-4 w-4 text-success" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="text-on-surface-variant">
              Expires at:{' '}
              <span className="font-semibold text-on-surface">
                {new Date(issuedInvite.expiresAt).toLocaleString()}
              </span>
            </div>

            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-3 text-on-surface-variant">
              Instruct the staff member to open <strong>/admin/login</strong>, switch to the{' '}
              <strong>Accept Invitation</strong> tab, paste the token, and choose a strong password.
            </div>

            <div className="flex justify-end">
              <Button type="button" onClick={() => setIssuedInvite(null)}>
                I Have Copied the Token
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Role Permission Matrix Editor (SUPER_ADMIN only) */}
      <Dialog
        open={Boolean(selectedRole)}
        onClose={() => !savingRolePerms && setSelectedRoleId(null)}
        title={selectedRole ? `Edit Permissions: ${selectedRole.name}` : 'Edit Permissions'}
      >
        {selectedRole && (
          <div className="space-y-4 text-xs">
            <p className="text-on-surface-variant">
              Saving replaces the permission set for <strong>{selectedRole.code}</strong> and invalidates all active sessions for users holding this role.
            </p>

            <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
              {permissionsByModule.map(([mod, perms]) => (
                <div key={mod} className="space-y-2">
                  <div className="font-semibold uppercase tracking-wider text-outline">
                    {mod.replace('_', ' ')}
                  </div>
                  <div className="space-y-1.5">
                    {perms.map((perm) => {
                      const checked = draftPermissions.has(perm.code);
                      const locked =
                        selectedRole.code === ROLE_CODES.SUPER_ADMIN &&
                        perm.code === PERMISSIONS.USERS_MANAGE;
                      return (
                        <label
                          key={perm.id}
                          className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-outline-variant/70 bg-surface-container-low p-2.5"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={locked || savingRolePerms}
                            onChange={() => toggleDraftPermission(perm.code)}
                            className="mt-0.5 h-4 w-4 accent-primary"
                          />
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-semibold text-on-surface">
                              {perm.code}
                              {locked && (
                                <span className="ml-1.5 font-sans text-[10px] font-normal text-warning">
                                  (required for SUPER_ADMIN)
                                </span>
                              )}
                            </div>
                            <div className="text-on-surface-variant">
                              {perm.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={savingRolePerms}
                onClick={() => setSelectedRoleId(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={savingRolePerms || draftPermissions.size === 0}
                onClick={() => void handleSaveRolePermissions()}
              >
                <Save className="h-4 w-4" />
                <span>{savingRolePerms ? 'Saving...' : 'Save Permissions'}</span>
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
