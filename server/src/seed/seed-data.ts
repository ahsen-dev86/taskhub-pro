import { Role, TaskPriority, TaskStatus } from '../common/enums';

export const SEED_PASSWORD = 'Password1!';

export const SEED_USERS = [
  { email: 'admin@orga.com', roles: [Role.Admin], orgId: 'orgA' },
  { email: 'manager@orga.com', roles: [Role.Manager], orgId: 'orgA' },
  { email: 'user1@orga.com', roles: [Role.User], orgId: 'orgA' },
  { email: 'user2@orga.com', roles: [Role.User], orgId: 'orgA' },
  { email: 'user3@orgb.com', roles: [Role.User], orgId: 'orgB' },
  { email: 'user4@orgb.com', roles: [Role.User], orgId: 'orgB' },
] as const;

/** [owner email, title]. 30 tasks in orgA, 15 in orgB. */
const TASKS: [string, string][] = [
  ['user1@orga.com', 'Fix login redirect loop on Safari'],
  ['user1@orga.com', 'Add pagination to invoices list'],
  ['user1@orga.com', 'Write unit tests for date utils'],
  ['user1@orga.com', 'Upgrade React Router to latest'],
  ['user1@orga.com', 'Refactor settings page form'],
  ['user1@orga.com', 'Investigate slow dashboard query'],
  ['user1@orga.com', 'Document deployment process'],
  ['user1@orga.com', 'Add dark mode toggle'],
  ['user1@orga.com', 'Fix broken avatar upload'],
  ['user1@orga.com', 'Review accessibility of modals'],
  ['user2@orga.com', 'Design onboarding checklist'],
  ['user2@orga.com', 'Set up error tracking'],
  ['user2@orga.com', 'Migrate cron jobs to queue'],
  ['user2@orga.com', 'Fix timezone bug in reports'],
  ['user2@orga.com', 'Add CSV export for tasks'],
  ['user2@orga.com', 'Improve search relevance'],
  ['user2@orga.com', 'Clean up unused feature flags'],
  ['user2@orga.com', 'Write API docs for webhooks'],
  ['user2@orga.com', 'Optimize image loading'],
  ['user2@orga.com', 'Add rate limiting to public API'],
  ['manager@orga.com', 'Plan Q1 roadmap review'],
  ['manager@orga.com', 'Prepare sprint retrospective'],
  ['manager@orga.com', 'Hire frontend contractor'],
  ['manager@orga.com', 'Update team on-call rotation'],
  ['manager@orga.com', 'Review security audit findings'],
  ['manager@orga.com', 'Approve design system budget'],
  ['admin@orga.com', 'Rotate production database credentials'],
  ['admin@orga.com', 'Audit admin access logs'],
  ['admin@orga.com', 'Renew SSL certificates'],
  ['admin@orga.com', 'Configure nightly backups'],
  ['user3@orgb.com', 'Build landing page hero section'],
  ['user3@orgb.com', 'Fix checkout total rounding'],
  ['user3@orgb.com', 'Add product image gallery'],
  ['user3@orgb.com', 'Integrate payment webhooks'],
  ['user3@orgb.com', 'Write integration tests for cart'],
  ['user3@orgb.com', 'Improve mobile navigation'],
  ['user3@orgb.com', 'Fix email template spacing'],
  ['user3@orgb.com', 'Set up staging environment'],
  ['user4@orgb.com', 'Research analytics providers'],
  ['user4@orgb.com', 'Add coupon code support'],
  ['user4@orgb.com', 'Fix inventory sync bug'],
  ['user4@orgb.com', 'Translate storefront to Urdu'],
  ['user4@orgb.com', 'Design order tracking page'],
  ['user4@orgb.com', 'Optimize product search index'],
  ['user4@orgb.com', 'Document return policy flow'],
];

const TAG_POOL = [
  'frontend',
  'backend',
  'bug',
  'feature',
  'docs',
  'devops',
  'design',
  'urgent',
  'testing',
  'research',
];

const STATUSES = [TaskStatus.Todo, TaskStatus.InProgress, TaskStatus.Done];
const PRIORITIES = [TaskPriority.Low, TaskPriority.Medium, TaskPriority.High];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export interface SeedTask {
  ownerEmail: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Deterministic (no randomness) so every run produces the same data and
 * the README / tests can rely on it. Dates are relative to `now` so there
 * are always overdue and upcoming tasks.
 */
export function buildSeedTasks(now = new Date()): SeedTask[] {
  return TASKS.map(([ownerEmail, title], i) => {
    // Tasks 10/11 and 20/21/22 share an updatedAt, so the cursor's
    // _id tie-breaker gets exercised by real data.
    const slot = i === 11 ? 10 : i === 21 || i === 22 ? 20 : i;
    const updatedAt = new Date(now.getTime() - slot * 3 * HOUR);
    const createdAt = new Date(updatedAt.getTime() - (2 + (i % 10)) * DAY);

    const tagCount = 1 + (i % 3);
    const tags = Array.from(
      { length: tagCount },
      (_, k) => TAG_POOL[(i * 3 + k * 4) % TAG_POOL.length],
    );

    // Pattern of due dates: none, overdue, upcoming, overdue, far future.
    let dueDate: Date | null;
    switch (i % 5) {
      case 0:
        dueDate = null;
        break;
      case 1:
      case 3:
        dueDate = new Date(now.getTime() - (1 + (i % 7)) * DAY);
        break;
      case 2:
        dueDate = new Date(now.getTime() + (1 + (i % 6)) * DAY);
        break;
      default:
        dueDate = new Date(now.getTime() + (14 + i) * DAY);
    }

    return {
      ownerEmail,
      title,
      status: STATUSES[i % 3],
      priority: PRIORITIES[Math.floor(i / 3) % 3],
      tags: [...new Set(tags)],
      dueDate,
      createdAt,
      updatedAt,
    };
  });
}
