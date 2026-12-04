import { JwtService } from '@nestjs/jwt';
import { createTestApp, login, PASSWORD, TestContext } from './utils/test-app';

describe('Auth (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  describe('POST /auth/login', () => {
    it('returns an access + refresh token and the user (no password hash)', async () => {
      const body = await login(ctx, 'manager@orga.com');

      expect(body.accessToken).toEqual(expect.any(String));
      expect(body.refreshToken).toEqual(expect.any(String));
      expect(body.user).toMatchObject({
        email: 'manager@orga.com',
        orgId: 'orgA',
        roles: ['manager'],
      });
      expect(body.user).not.toHaveProperty('passwordHash');
    });

    it('puts sub, email, orgId and roles in the access token', async () => {
      const { accessToken, user } = await login(ctx, 'user3@orgb.com');
      const claims = new JwtService().decode(accessToken);

      expect(claims).toMatchObject({
        sub: user.id,
        email: 'user3@orgb.com',
        orgId: 'orgB',
        roles: ['user'],
      });
    });

    it('accepts the email case-insensitively', async () => {
      await ctx
        .http()
        .post('/auth/login')
        .send({ email: 'ADMIN@OrgA.com', password: PASSWORD })
        .expect(200);
    });

    it('rejects a wrong password and an unknown email with the same 401', async () => {
      const wrongPassword = await ctx
        .http()
        .post('/auth/login')
        .send({ email: 'user1@orga.com', password: 'nope' })
        .expect(401);
      const unknownEmail = await ctx
        .http()
        .post('/auth/login')
        .send({ email: 'ghost@orga.com', password: PASSWORD })
        .expect(401);

      expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
    });

    it('validates the body (400 for a bad email or an unknown field)', async () => {
      await ctx
        .http()
        .post('/auth/login')
        .send({ email: 'not-an-email', password: PASSWORD })
        .expect(400);
      await ctx
        .http()
        .post('/auth/login')
        .send({ email: 'user1@orga.com', password: PASSWORD, roles: ['admin'] })
        .expect(400);
    });
  });

  describe('GET /auth/me (protected route)', () => {
    it('returns the current user with a valid token', async () => {
      const { accessToken } = await login(ctx, 'user1@orga.com');
      const res = await ctx
        .http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toMatchObject({
        email: 'user1@orga.com',
        orgId: 'orgA',
      });
    });

    it('401 without a token, with garbage, or with a refresh token', async () => {
      const { refreshToken } = await login(ctx, 'user1@orga.com');

      await ctx.http().get('/auth/me').expect(401);
      await ctx
        .http()
        .get('/auth/me')
        .set('Authorization', 'Bearer not.a.jwt')
        .expect(401);
      // Signed with the refresh secret, so the access check must reject it.
      await ctx
        .http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${refreshToken}`)
        .expect(401);
    });

    it('401 with an expired access token', async () => {
      const { user } = await login(ctx, 'user1@orga.com');
      const expired = new JwtService().sign(
        {
          sub: user.id,
          email: user.email,
          orgId: user.orgId,
          roles: user.roles,
        },
        { secret: process.env.JWT_ACCESS_SECRET, expiresIn: -10 },
      );

      await ctx
        .http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
    });
  });

  describe('POST /auth/refresh', () => {
    it('rotates: returns a new working pair', async () => {
      const first = await login(ctx, 'user2@orga.com');
      const res = await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: first.refreshToken })
        .expect(200);

      expect(res.body.refreshToken).not.toBe(first.refreshToken);
      await ctx
        .http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${res.body.accessToken}`)
        .expect(200);
    });

    it('detects reuse of an old token and signs out every session', async () => {
      const stolen = await login(ctx, 'user4@orgb.com');
      const otherDevice = await login(ctx, 'user4@orgb.com');

      // Legit client rotates the token...
      const rotated = await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: stolen.refreshToken })
        .expect(200);

      // ...then an attacker replays the old one.
      const replay = await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: stolen.refreshToken })
        .expect(401);
      expect(replay.body.message).toMatch(/reuse/i);

      // Every refresh token of that user is now dead.
      for (const token of [
        rotated.body.refreshToken,
        otherDevice.refreshToken,
      ]) {
        await ctx
          .http()
          .post('/auth/refresh')
          .send({ refreshToken: token })
          .expect(401);
      }
    });

    it('401 for a token that was never issued, 400 for a non-JWT', async () => {
      const forged = new JwtService().sign(
        { sub: '000000000000000000000000', jti: 'x' },
        { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '1h' },
      );
      await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: forged })
        .expect(401);
      await ctx
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: 'hello' })
        .expect(400);
    });
  });

  describe('POST /auth/logout', () => {
    it('revokes the refresh token and is idempotent', async () => {
      const { refreshToken } = await login(ctx, 'admin@orga.com');

      await ctx.http().post('/auth/logout').send({ refreshToken }).expect(204);
      await ctx.http().post('/auth/logout').send({ refreshToken }).expect(204);
      await ctx.http().post('/auth/refresh').send({ refreshToken }).expect(401);
    });
  });
});
