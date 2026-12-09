import type { Role } from '../constants/referral.js';

export interface AuthUserDto {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  facilityId: string | null;
  departmentId: string | null;
}

export interface LoginResponseDto {
  user: AuthUserDto;
}

export interface MeResponseDto {
  user: AuthUserDto;
}

export interface LogoutResponseDto {
  ok: true;
}
