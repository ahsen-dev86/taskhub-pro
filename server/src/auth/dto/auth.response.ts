import { Role } from '../../common/enums';

export class PublicUserDto {
  id!: string;
  /** @example "manager@orga.com" */
  email!: string;
  /** @example "orgA" */
  orgId!: string;
  roles!: Role[];
  createdAt!: Date;
}

export class TokenPairDto {
  /** Short-lived (15 min). Send as "Authorization: Bearer <token>". */
  accessToken!: string;
  /** Long-lived (7 days), single use: every refresh returns a new one. */
  refreshToken!: string;
}

export class LoginResponseDto extends TokenPairDto {
  user!: PublicUserDto;
}
