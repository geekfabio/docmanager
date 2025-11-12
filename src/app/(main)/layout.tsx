
'use client'

import { useSupabase } from '@/lib/supabase/provider'
import { Sidebar, SidebarProvider } from '@/components/ui/sidebar'
import Header from '@/components/header'
import SidebarNav from '@/components/sidebar-nav'
import { Loader2 } from 'lucide-react'

export default function MainLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { isLoading } = useSupabase()

  // The middleware is now responsible for protecting routes.
  // This client-side check is no longer necessary.

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <SidebarProvider>
      <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
        <Sidebar>
          <SidebarNav />
        </Sidebar>
        <div className="flex flex-col">
          <Header />
          <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}

    