
import type { Metadata } from 'next'
import { PT_Sans, Source_Code_Pro } from 'next/font/google'
import './globals.css'
import SupabaseProvider from '@/lib/supabase/provider'
import { Toaster } from 'react-hot-toast'
import { cn } from '@/lib/utils'
import { createSupabaseServerClient } from '@/lib/supabase/server'

const ptSans = PT_Sans({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-pt-sans',
})

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-source-code-pro',
})

export const metadata: Metadata = {
  title: 'Document Lifecycle Manager',
  description: 'Gerenciador do ciclo de vida de documentos',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const supabase = createSupabaseServerClient()
  const { data: { session } } = await supabase.auth.getSession()

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={cn(
          'font-body antialiased',
          ptSans.variable,
          sourceCodePro.variable
        )}
      >
        <SupabaseProvider session={session}>{children}</SupabaseProvider>
        <Toaster />
      </body>
    </html>
  )
}
