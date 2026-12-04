import { Role } from '../common/enums';

/** Claims inside the access token (required by the spec). */
export interface AccessTokenPayload {
  sub: string; // user id
  email: string;
  orgId: string;
  roles: Role[];
}

/** Claims inside the refresh token: only who it belongs to plus a unique id. */
export interface RefreshTokenPayload {
  sub: string;
  jti: string;
}

/** What controllers get from @CurrentUser(). */
export interface AuthUser {
  id: string;
  email: string;
  orgId: string;
  roles: Role[];
}
