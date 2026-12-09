import type { NextFunction, Request, Response } from 'express';
import type {
  LoginData,
  LoginResponseDto,
  LogoutResponseDto,
  MeResponseDto,
} from '@referralbridge/shared';
import { getAuthenticatedUser } from '../../middleware/auth.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
} from '../../utils/authCookies.js';
import { authService, serializeAuthUser } from './auth.service.js';

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const credentials = req.body as LoginData;
    const { token, user } = await authService.login(credentials);

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    const payload: LoginResponseDto = { user };
    res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
}

export function logoutHandler(_req: Request, res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
  const payload: LogoutResponseDto = { ok: true };
  res.status(200).json(payload);
}

export function meHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    const authUser = getAuthenticatedUser(req);
    const payload: MeResponseDto = {
      user: serializeAuthUser(authUser),
    };
    res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
}
