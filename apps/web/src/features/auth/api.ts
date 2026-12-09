import type {
  AuthUserDto,
  LoginData,
  LoginResponseDto,
  LogoutResponseDto,
  MeResponseDto,
} from '@referralbridge/shared';
import { apiRequest } from '../../lib/apiClient';

export async function loginWithCredentials(
  payload: LoginData,
): Promise<AuthUserDto> {
  const response = await apiRequest<LoginResponseDto>('/auth/login', {
    method: 'POST',
    body: payload,
  });
  return response.user;
}

export async function logoutSession(): Promise<void> {
  await apiRequest<LogoutResponseDto>('/auth/logout', {
    method: 'POST',
  });
}

export async function fetchCurrentUser(
  signal?: AbortSignal,
): Promise<AuthUserDto> {
  const response = await apiRequest<MeResponseDto>('/me', { signal });
  return response.user;
}
