import { createBrowserRouter, Navigate } from 'react-router'
import { RequireAuth } from '@/auth/RequireAuth'
import { FullPageSpinner } from '@/components/FullPageSpinner'

/**
 * Each page is its own JS chunk, downloaded the first time its route is
 * visited: the login screen doesn't load the tasks table, dialogs, etc.
 */
export const router = createBrowserRouter([
  {
    // Shown while the first page's chunk downloads.
    HydrateFallback: FullPageSpinner,
    children: [
      {
        path: '/login',
        lazy: async () => ({ Component: (await import('@/pages/LoginPage')).LoginPage }),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            lazy: async () => ({ Component: (await import('@/components/AppLayout')).AppLayout }),
            children: [
              {
                path: '/tasks',
                lazy: async () => ({ Component: (await import('@/pages/TasksPage')).TasksPage }),
              },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/tasks" replace /> },
    ],
  },
])
