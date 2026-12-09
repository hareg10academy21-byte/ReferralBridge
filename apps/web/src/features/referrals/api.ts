import type {
  CreateReferralData,
  HealthResponseDto,
  ListReferralsQuery,
  ReferralDetailResponseDto,
  ReferralDto,
  ReferralListResponseDto,
} from '@referralbridge/shared';
import { apiRequest } from '../../lib/apiClient';

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponseDto> {
  return apiRequest<HealthResponseDto>('/health', { signal });
}

export function fetchReferrals(
  query: ListReferralsQuery = {},
  signal?: AbortSignal,
): Promise<ReferralListResponseDto> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set('search', query.search.trim());
  if (query.status) params.set('status', query.status);
  if (query.urgency) params.set('urgency', query.urgency);

  const qs = params.toString();
  return apiRequest<ReferralListResponseDto>(
    qs ? `/referrals?${qs}` : '/referrals',
    { signal },
  );
}

export function fetchReferralById(
  id: string,
  signal?: AbortSignal,
): Promise<ReferralDetailResponseDto> {
  return apiRequest<ReferralDetailResponseDto>(
    `/referrals/${encodeURIComponent(id)}`,
    { signal },
  );
}

export async function createReferral(
  payload: CreateReferralData,
): Promise<ReferralDto> {
  const response = await apiRequest<{ referral: ReferralDto }>('/referrals', {
    method: 'POST',
    body: payload,
  });
  return response.referral;
}
