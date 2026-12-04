import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import { AccessTokenPayload, RefreshTokenPayload } from './auth.types';
import { RefreshToken } from './schemas/refresh-token.schema';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface PublicUser {
  id: string;
  email: string;
  orgId: string;
  roles: string[];
  createdAt: Date;
}

// Compared against when the email doesn't exist, so a wrong email and a
// wrong password take about the same time (no user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectModel(RefreshToken.name)
    private readonly refreshTokens: Model<RefreshToken>,
  ) {}

  async login(
    email: string,
    password: string,
  ): Promise<TokenPair & { user: PublicUser }> {
    const user = await this.users.findByEmailWithPassword(email);
    const valid = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    // Same message for both cases: don't reveal which emails exist.
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const tokens = await this.issueTokens(user);
    return { ...tokens, user: this.toPublicUser(user) };
  }

  /**
   * Rotation: the presented refresh token is revoked and a new pair issued.
   * Presenting an already-revoked token means it was copied and used twice
   * (stolen), so every session of that user is revoked.
   */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const payload = await this.verifyRefreshToken(refreshToken);
    const tokenHash = sha256(refreshToken);

    // Atomic "revoke if still active": two concurrent requests with the
    // same token can't both succeed.
    const current = await this.refreshTokens.findOneAndUpdate(
      { tokenHash, revokedAt: null },
      { revokedAt: new Date() },
    );

    if (!current) {
      const known = await this.refreshTokens.exists({ tokenHash });
      if (known) {
        await this.revokeAllForUser(payload.sub);
        throw new UnauthorizedException(
          'Refresh token reuse detected; all sessions were signed out',
        );
      }
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException('Invalid refresh token');

    return this.issueTokens(user);
  }

  /** Idempotent: logging out with an unknown or expired token is not an error. */
  async logout(refreshToken: string): Promise<void> {
    await this.refreshTokens.updateOne(
      { tokenHash: sha256(refreshToken), revokedAt: null },
      { revokedAt: new Date() },
    );
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException('User no longer exists');
    return this.toPublicUser(user);
  }

  // --- helpers -------------------------------------------------------------

  private async issueTokens(user: UserDocument): Promise<TokenPair> {
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      orgId: user.orgId,
      roles: user.roles,
    };
    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      jti: randomUUID(), // makes every refresh token unique
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(accessPayload, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.config.getOrThrow<string>('JWT_ACCESS_TTL'),
      }),
      this.jwt.signAsync(refreshPayload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.getOrThrow<string>('JWT_REFRESH_TTL'),
      }),
    ]);

    const { exp } = this.jwt.decode<{ exp: number }>(refreshToken);
    await this.refreshTokens.create({
      userId: user._id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(exp * 1000),
    });

    return { accessToken, refreshToken };
  }

  private async verifyRefreshToken(token: string) {
    try {
      return await this.jwt.verifyAsync<RefreshTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokens.updateMany(
      { userId, revokedAt: null },
      { revokedAt: new Date() },
    );
  }

  private toPublicUser(user: UserDocument): PublicUser {
    return {
      id: user.id,
      email: user.email,
      orgId: user.orgId,
      roles: user.roles,
      createdAt: user.createdAt,
    };
  }
}
