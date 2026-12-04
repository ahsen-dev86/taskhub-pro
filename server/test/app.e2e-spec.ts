import { createTestApp, login, TestContext } from './utils/test-app';

describe('App-wide behaviour (e2e)', () => {
  let ctx: TestContext;
  let token: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    token = (await login(ctx, 'user1@orga.com')).accessToken;
  });

  afterAll(async () => {
    await ctx.close();
  });

  const expectErrorShape = (body: Record<string, unknown>, status: number) => {
    expect(body).toMatchObject({
      statusCode: status,
      error: expect.any(String),
      message: expect.any(String),
      path: expect.any(String),
      timestamp: expect.any(String),
    });
  };

  it('validation errors: one message plus per-field details', async () => {
    const res = await ctx
      .http()
      .post('/auth/login')
      .send({ email: 'nope', password: '' })
      .expect(400);

    expectErrorShape(res.body, 400);
    expect(res.body.error).toBe('Bad Request');
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.details).toEqual(
      expect.arrayContaining([expect.stringMatching(/email/)]),
    );
  });

  it('401, 403 and 404 use the same shape', async () => {
    const unauthorized = await ctx.http().get('/tasks').expect(401);
    expectErrorShape(unauthorized.body, 401);

    const forbidden = await ctx
      .http()
      .get('/tasks?scope=org')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expectErrorShape(forbidden.body, 403);
    expect(forbidden.body.path).toBe('/tasks?scope=org');

    const notFound = await ctx
      .http()
      .patch('/tasks/64b7f0000000000000000000')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'x' })
      .expect(404);
    expectErrorShape(notFound.body, 404);
    expect(notFound.body).not.toHaveProperty('details');
  });

  it('unknown routes are a 404 in the same shape', async () => {
    const res = await ctx
      .http()
      .get('/nope')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    expectErrorShape(res.body, 404);
  });

  it('sets security headers (helmet)', async () => {
    const res = await ctx
      .http()
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows the configured CORS origin only', async () => {
    const allowed = await ctx
      .http()
      .options('/tasks')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );

    const blocked = await ctx
      .http()
      .options('/tasks')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'GET');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('serves the OpenAPI document publicly', async () => {
    const res = await ctx.http().get('/docs-json').expect(200);
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining([
        '/auth/login',
        '/tasks',
        '/tasks/bulk',
        '/tasks/{id}',
      ]),
    );
  });

  it('reports health without a token', async () => {
    const res = await ctx.http().get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
