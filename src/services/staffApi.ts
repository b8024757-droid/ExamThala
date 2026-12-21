import type {
  AdminRoleResponse,
  AdminUserResponse,
  InviteStaffRequest,
  InviteStaffResponse,
  PermissionResponse,
  UpdateRolePermissionsRequest,
  UpdateUserRoleRequest,
  UpdateUserStatusRequest,
} from '../types/api.ts';
import { apiClient, type ApiClient } from './apiClient.ts';

export function createStaffApi(client: ApiClient = apiClient) {
  return {
    listUsers(signal?: AbortSignal) {
      return client.get<AdminUserResponse[]>('/admin/users', {
        signal,
        retry: { retries: 1 },
      });
    },

    getUser(id: string, signal?: AbortSignal) {
      return client.get<AdminUserResponse>(`/admin/users/${encodeURIComponent(id)}`, {
        signal,
      });
    },

    inviteStaff(request: InviteStaffRequest, signal?: AbortSignal) {
      return client.post<InviteStaffResponse>('/admin/users/invite', request, {
        signal,
      });
    },

    revokeInvitations(userId: string, signal?: AbortSignal) {
      return client.post<void>(
        `/admin/users/${encodeURIComponent(userId)}/invitations/revoke`,
        undefined,
        {
          signal,
          responseType: 'void',
        }
      );
    },

    updateUserRole(userId: string, request: UpdateUserRoleRequest, signal?: AbortSignal) {
      return client.patch<AdminUserResponse>(
        `/admin/users/${encodeURIComponent(userId)}/role`,
        request,
        { signal }
      );
    },

    updateUserStatus(userId: string, request: UpdateUserStatusRequest, signal?: AbortSignal) {
      return client.patch<AdminUserResponse>(
        `/admin/users/${encodeURIComponent(userId)}/status`,
        request,
        { signal }
      );
    },

    listRoles(signal?: AbortSignal) {
      return client.get<AdminRoleResponse[]>('/admin/roles', {
        signal,
        retry: { retries: 1 },
      });
    },

    listPermissions(signal?: AbortSignal) {
      return client.get<PermissionResponse[]>('/admin/permissions', {
        signal,
        retry: { retries: 1 },
      });
    },

    updateRolePermissions(
      roleId: string,
      request: UpdateRolePermissionsRequest,
      signal?: AbortSignal
    ) {
      return client.put<AdminRoleResponse>(
        `/admin/roles/${encodeURIComponent(roleId)}/permissions`,
        request,
        { signal }
      );
    },
  };
}

export const staffApi = createStaffApi(apiClient);
