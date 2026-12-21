import type { AcceptInvitationRequest, AdminUserResponse } from '../types/api.ts';
import { apiClient, type ApiClient } from './apiClient.ts';
import { AuthSessionManager } from './authSession.ts';

export const authSessionManager = new AuthSessionManager(apiClient);

export function createAuthApi(client: ApiClient = apiClient) {
  return {
    acceptInvitation(request: AcceptInvitationRequest, signal?: AbortSignal) {
      return client.post<AdminUserResponse>('/invitations/accept', request, {
        skipAuth: true,
        skipRefresh: true,
        signal,
      });
    },
  };
}

export const authApi = createAuthApi(apiClient);
