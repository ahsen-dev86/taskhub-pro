import { createTestApp, login, TestContext } from './utils/test-app';

interface Task {
  id: string;
  orgId: string;
  owner: { id: string; email: string | null };
  title: string;
  status: string;
  priority: string;
  tags: string[];
  dueDate: string | null;
  isOverdue: boolean;
  updatedAt: string;
}
interface Page {
  items: Task[];
  scope: string;
  nextCursor: string | null;
  prevCursor: string | null;
}

describe('Tasks (e2e)', () => {
  let ctx: TestContext;
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });

  const getPage = (who: string, query: Record<string, unknown> = {}) =>
    ctx.http().get('/tasks').query(query).set(auth(who));

  /** Follow nextCursor until the end and return every row. */
  const getAll = async (who: string, query: Record<string, unknown> = {}) => {
    const all: Task[] = [];
    let cursor: string | null = null;
    do {
      const res = await getPage(who, {
        ...query,
        limit: 100,
        ...(cursor && { cursor }),
      }).expect(200);
      const page = res.body as Page;
      all.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  };

  const ownTaskId = async (who: string) =>
    (await getAll(who, { scope: 'mine' }))[0].id;

  /** Seeding recreates users with new ids, so log everyone in again. */
  const loginAll = async () => {
    for (const who of ['admin', 'manager', 'user1', 'user2', 'user3']) {
      const email = who === 'user3' ? 'user3@orgb.com' : `${who}@orga.com`;
      const body = await login(ctx, email);
      tokens[who] = body.accessToken;
      ids[who] = body.user.id;
    }
  };

  const reseed = async () => {
    await ctx.reseed();
    await loginAll();
  };

  beforeAll(async () => {
    ctx = await createTestApp();
    await loginAll();
  });

  afterAll(async () => {
    await ctx.close();
  });

  describe('RBAC on reads', () => {
    it('401 without a token', async () => {
      await ctx.http().get('/tasks').expect(401);
    });

    it('user: defaults to "mine" and only ever sees own tasks', async () => {
      const page = (await getPage('user1').expect(200)).body as Page;
      expect(page.scope).toBe('mine');

      const all = await getAll('user1');
      expect(all).toHaveLength(10);
      expect(all.every((t) => t.owner.id === ids.user1)).toBe(true);
    });

    it('user: asking for org or all scope is a 403', async () => {
      await getPage('user1', { scope: 'org' }).expect(403);
      await getPage('user1', { scope: 'all' }).expect(403);
    });

    it('manager: sees the whole org (default) but not other orgs', async () => {
      const page = (await getPage('manager').expect(200)).body as Page;
      expect(page.scope).toBe('org');

      const org = await getAll('manager', { scope: 'org' });
      expect(org).toHaveLength(30);
      expect(org.every((t) => t.orgId === 'orgA')).toBe(true);

      const mine = await getAll('manager', { scope: 'mine' });
      expect(mine).toHaveLength(6);

      await getPage('manager', { scope: 'all' }).expect(403);
    });

    it('admin: sees every org with scope=all, own org with scope=org', async () => {
      expect(await getAll('admin', { scope: 'all' })).toHaveLength(45);
      expect(await getAll('admin', { scope: 'org' })).toHaveLength(30);
    });

    it('orgB user never sees orgA tasks', async () => {
      const all = await getAll('user3');
      expect(all.length).toBeGreaterThan(0);
      expect(all.every((t) => t.orgId === 'orgB')).toBe(true);
    });

    it('rejects an unknown scope (400)', async () => {
      await getPage('admin', { scope: 'everything' }).expect(400);
    });
  });

  describe('Cursor pagination', () => {
    const sortKey = (t: Task) => `${t.updatedAt}|${t.id}`;

    it('walks every org task once, in (updatedAt, _id) desc order', async () => {
      const seen: Task[] = [];
      let cursor: string | null = null;
      let pages = 0;
      do {
        const res = await getPage('manager', {
          limit: 7,
          ...(cursor && { cursor }),
        });
        expect(res.status).toBe(200);
        const page = res.body as Page;
        if (pages === 0) expect(page.prevCursor).toBeNull();
        expect(page.items.length).toBeLessThanOrEqual(7);
        seen.push(...page.items);
        cursor = page.nextCursor;
        pages++;
      } while (cursor);

      expect(pages).toBe(5); // 30 tasks / 7 per page
      expect(new Set(seen.map((t) => t.id)).size).toBe(30);
      const keys = seen.map(sortKey);
      expect([...keys].sort().reverse()).toEqual(keys);
    });

    it('prev returns exactly the previous page, back to the first', async () => {
      const p1 = (await getPage('manager', { limit: 7 })).body as Page;
      const p2 = (await getPage('manager', { limit: 7, cursor: p1.nextCursor }))
        .body as Page;
      const p3 = (await getPage('manager', { limit: 7, cursor: p2.nextCursor }))
        .body as Page;

      const back2 = (
        await getPage('manager', { limit: 7, cursor: p3.prevCursor })
      ).body as Page;
      expect(back2.items.map((t) => t.id)).toEqual(p2.items.map((t) => t.id));
      expect(back2.nextCursor).not.toBeNull();

      const back1 = (
        await getPage('manager', { limit: 7, cursor: back2.prevCursor })
      ).body as Page;
      expect(back1.items.map((t) => t.id)).toEqual(p1.items.map((t) => t.id));
      expect(back1.prevCursor).toBeNull();
    });

    it('400 for a malformed cursor or an out-of-range limit', async () => {
      await getPage('manager', { cursor: 'not-a-cursor' }).expect(400);
      await getPage('manager', {
        cursor: Buffer.from('{"u":"x"}').toString('base64url'),
      }).expect(400);
      await getPage('manager', { limit: 0 }).expect(400);
      await getPage('manager', { limit: 101 }).expect(400);
    });
  });

  describe('Filters and search', () => {
    it('filters by several statuses (comma list)', async () => {
      const all = await getAll('admin', { scope: 'all', status: 'todo,done' });
      expect(all.length).toBeGreaterThan(0);
      expect(all.every((t) => ['todo', 'done'].includes(t.status))).toBe(true);
    });

    it('combines status and priority', async () => {
      const all = await getAll('admin', {
        scope: 'all',
        status: 'in_progress',
        priority: 'high',
      });
      expect(all.length).toBeGreaterThan(0);
      expect(
        all.every((t) => t.status === 'in_progress' && t.priority === 'high'),
      ).toBe(true);
    });

    it('tags match any of the given tags', async () => {
      const all = await getAll('admin', { scope: 'all', tags: 'bug,docs' });
      expect(all.length).toBeGreaterThan(0);
      expect(
        all.every((t) => t.tags.includes('bug') || t.tags.includes('docs')),
      ).toBe(true);
    });

    it('q searches titles and still paginates with a cursor', async () => {
      const all = await getAll('admin', { scope: 'all', q: 'fix' });
      expect(all).toHaveLength(6);
      expect(all.every((t) => /fix/i.test(t.title))).toBe(true);

      const ids: string[] = [];
      let cursor: string | null = null;
      do {
        const page = (
          await getPage('admin', {
            scope: 'all',
            q: 'fix',
            limit: 4,
            ...(cursor && { cursor }),
          }).expect(200)
        ).body as Page;
        ids.push(...page.items.map((t) => t.id));
        cursor = page.nextCursor;
      } while (cursor);
      expect(new Set(ids).size).toBe(6);
    });

    it('search respects the scope', async () => {
      const all = await getAll('user1', { q: 'fix' });
      expect(all.every((t) => t.owner.id === ids.user1)).toBe(true);
    });

    it('rejects unknown filter values (400)', async () => {
      await getPage('admin', { status: 'archived' }).expect(400);
      await getPage('admin', { priority: 'urgent' }).expect(400);
    });

    it('flags overdue tasks', async () => {
      const all = await getAll('admin', { scope: 'all' });
      const overdue = all.filter((t) => t.isOverdue);
      expect(overdue).toHaveLength(12);
      expect(
        overdue.every(
          (t) => t.status !== 'done' && new Date(t.dueDate!) < new Date(),
        ),
      ).toBe(true);
    });
  });

  describe('CRUD', () => {
    beforeAll(reseed);

    it('creates a task owned by the caller in the caller org', async () => {
      const res = await ctx
        .http()
        .post('/tasks')
        .set(auth('user1'))
        .send({
          title: '  Ship it  ',
          priority: 'high',
          tags: ['Release', 'release', ' QA '],
          dueDate: '2030-01-01',
        })
        .expect(201);

      expect(res.body).toMatchObject({
        title: 'Ship it',
        status: 'todo',
        priority: 'high',
        tags: ['release', 'qa'],
        orgId: 'orgA',
        owner: { id: ids.user1, email: 'user1@orga.com' },
      });
    });

    it("can't spoof orgId/ownerId and validates fields (400)", async () => {
      const post = (body: object) =>
        ctx.http().post('/tasks').set(auth('user1')).send(body);
      await post({ title: 'x', orgId: 'orgB' }).expect(400);
      await post({ title: 'x', ownerId: ids.user3 }).expect(400);
      await post({ title: '   ' }).expect(400);
      await post({ title: 'x', status: 'archived' }).expect(400);
      await post({ title: 'x', dueDate: 'tomorrow' }).expect(400);
    });

    it('a new or updated task moves to the top of the list', async () => {
      const id = (await getAll('user2'))[5].id;
      await ctx
        .http()
        .patch(`/tasks/${id}`)
        .set(auth('user2'))
        .send({ status: 'done' })
        .expect(200);

      const first = (await getPage('user2', { limit: 1 })).body as Page;
      expect(first.items[0].id).toBe(id);
    });

    it("user can update own task but gets 404 for someone else's", async () => {
      const own = await ownTaskId('user1');
      const other = await ownTaskId('user2');

      const res = await ctx
        .http()
        .patch(`/tasks/${own}`)
        .set(auth('user1'))
        .send({ title: 'Renamed', dueDate: null })
        .expect(200);
      expect(res.body).toMatchObject({ title: 'Renamed', dueDate: null });

      await ctx
        .http()
        .patch(`/tasks/${other}`)
        .set(auth('user1'))
        .send({ title: 'Hijack' })
        .expect(404);
    });

    it('manager can update any task in the org, not in another org', async () => {
      await ctx
        .http()
        .patch(`/tasks/${await ownTaskId('user1')}`)
        .set(auth('manager'))
        .send({ priority: 'low' })
        .expect(200);
      await ctx
        .http()
        .patch(`/tasks/${await ownTaskId('user3')}`)
        .set(auth('manager'))
        .send({ priority: 'low' })
        .expect(404);
    });

    it('admin can update tasks in any org', async () => {
      await ctx
        .http()
        .patch(`/tasks/${await ownTaskId('user3')}`)
        .set(auth('admin'))
        .send({ priority: 'high' })
        .expect(200);
    });

    it('400 for an invalid id or an empty update', async () => {
      await ctx
        .http()
        .patch('/tasks/123')
        .set(auth('admin'))
        .send({ title: 'x' })
        .expect(400);
      await ctx
        .http()
        .patch(`/tasks/${await ownTaskId('admin')}`)
        .set(auth('admin'))
        .send({})
        .expect(400);
    });

    it('delete: 404 for others, 204 for own, 404 the second time', async () => {
      const own = await ownTaskId('user1');
      await ctx.http().delete(`/tasks/${own}`).set(auth('user2')).expect(404);
      await ctx.http().delete(`/tasks/${own}`).set(auth('user1')).expect(204);
      await ctx.http().delete(`/tasks/${own}`).set(auth('user1')).expect(404);
    });
  });

  describe('PATCH /tasks/bulk', () => {
    beforeAll(reseed);

    const bulk = (who: string, body: object) =>
      ctx.http().patch('/tasks/bulk').set(auth(who)).send(body);

    it("updates all of the caller's own tasks", async () => {
      const mine = (await getAll('user1')).slice(0, 4).map((t) => t.id);
      const res = await bulk('user1', {
        ids: mine,
        set: { status: 'done', priority: 'low' },
      }).expect(200);
      expect(res.body).toEqual({ matched: 4, modified: expect.any(Number) });

      const after = await getAll('user1');
      for (const id of mine) {
        expect(after.find((t) => t.id === id)).toMatchObject({
          status: 'done',
          priority: 'low',
        });
      }
    });

    it('is all-or-nothing: one foreign id means 403 and nothing changes', async () => {
      const before = await getAll('user1');
      const mine = before.slice(0, 3).map((t) => t.id);
      const foreign = await ownTaskId('user2');

      await bulk('user1', {
        ids: [...mine, foreign],
        set: { status: 'in_progress' },
      }).expect(403);

      const after = await getAll('user1');
      for (const id of mine) {
        expect(after.find((t) => t.id === id)!.status).toBe(
          before.find((t) => t.id === id)!.status,
        );
      }
    });

    it('manager can bulk update tasks of different owners in the org', async () => {
      const org = (await getAll('manager', { scope: 'org' }))
        .slice(0, 10)
        .map((t) => t.id);
      const res = await bulk('manager', {
        ids: org,
        set: { priority: 'high' },
      }).expect(200);
      expect(res.body.matched).toBe(10);
    });

    it('validates the body (400)', async () => {
      const id = await ownTaskId('user1');
      await bulk('user1', { ids: [], set: { status: 'done' } }).expect(400);
      await bulk('user1', { ids: ['nope'], set: { status: 'done' } }).expect(
        400,
      );
      await bulk('user1', { ids: [id, id], set: { status: 'done' } }).expect(
        400,
      );
      await bulk('user1', { ids: [id], set: {} }).expect(400);
      await bulk('user1', { ids: [id], set: { title: 'x' } }).expect(400);
      await bulk('user1', { ids: [id] }).expect(400);
    });
  });
});
