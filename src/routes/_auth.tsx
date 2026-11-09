import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { AuthLayout } from '#/modules/auth/components/auth-layout'
import { getSession } from '#/lib/auth/auth-session'

export const Route = createFileRoute('/_auth')({
  beforeLoad: async () => {
    if (await getSession()) throw redirect({ to: '/' })
  },
  component: () => (
    <AuthLayout>
      <Outlet />
    </AuthLayout>
  ),
})
