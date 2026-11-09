import { createFileRoute, Outlet } from '@tanstack/react-router'
import { LandingHeader } from '#/components/home/landing-header'
import { LandingFooter } from '#/components/home/landing-footer'

export const Route = createFileRoute('/_home')({
  component: HomeLayout,
})

function HomeLayout() {
  return (
    <div
      id="beranda"
      className="min-h-screen bg-[#fcfbf7] font-sans text-[#253e32] [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-[#a6b784] motion-reduce:**:transition-none"
    >
      <LandingHeader />
      <Outlet />
      <LandingFooter />
    </div>
  )
}
