import { IsJWT } from 'class-validator';

/** Body for both /auth/refresh and /auth/logout. */
export class RefreshTokenDto {
  @IsJWT()
  refreshToken!: string;
}
