
'use client'

import Link from 'next/link'
import { Bell, Menu, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useSupabase } from '@/lib/supabase/provider'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetTrigger } from './ui/sheet'
import SidebarNav from './sidebar-nav'
import toast from 'react-hot-toast'

export default function Header() {
  const { supabase, session } = useSupabase()
  const router = useRouter()

  const user = session?.user

  const handleLogout = async () => {
    const loadingToast = toast.loading('A terminar sessão...')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      toast.success('Sessão terminada com sucesso.', { id: loadingToast })
      router.push('/login')
      router.refresh()
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'
      toast.error(`Erro ao terminar a sessão: ${errorMessage}`, {
        id: loadingToast,
      })
      console.error('Logout Error:', error)
    }
  }

  const userName = user?.user_metadata?.name || user?.email?.split('@')[0]
  const avatarUrl = user?.user_metadata?.avatar_url
  const fallback = userName ? userName.charAt(0).toUpperCase() : '?'

  return (
    <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-4 lg:h-[60px] lg:px-6">
      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="shrink-0 md:hidden"
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle navigation menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="flex flex-col p-0">
          <SidebarNav />
        </SheetContent>
      </Sheet>

      <div className="w-full flex-1">
        <form>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Pesquisar documentos..."
              className="w-full appearance-none bg-background pl-8 shadow-none md:w-2/3 lg:w-1/3"
            />
          </div>
        </form>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="secondary"
            size="icon"
            className="relative h-8 w-8 rounded-full"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex h-3 w-3 rounded-full bg-primary"></span>
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Notificações</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>Prazo final do Contrato X amanhã.</DropdownMenuItem>
          <DropdownMenuItem>Novo documento recebido.</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link
              href="#"
              className="text-center text-sm text-muted-foreground w-full cursor-pointer"
            >
              Ver todas
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="secondary"
            size="icon"
            className="h-9 w-9 rounded-full"
          >
            <Avatar className="h-9 w-9">
              <AvatarImage
                src={avatarUrl}
                alt={userName}
                data-ai-hint="person portrait"
              />
              <AvatarFallback>{fallback}</AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Minha Conta</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <Link href="/profile" passHref>
            <DropdownMenuItem>Perfil</DropdownMenuItem>
          </Link>
          <Link href="/settings" passHref>
            <DropdownMenuItem>Definições</DropdownMenuItem>
          </Link>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLogout} className="cursor-pointer">
            Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}

    