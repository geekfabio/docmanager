
'use client'

import { useMemo, useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useSupabase } from '@/lib/supabase/provider'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  MoreHorizontal,
  PlusCircle,
  Loader2,
  ShieldAlert,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import type { User } from '@/lib/types'

export default function UsersPage() {
  const { supabase, session } = useSupabase()
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const canManageUsers = useMemo(() => {
    if (!currentUser) return false
    return (
      currentUser.role === 'Administrador' ||
      currentUser.role === 'Gestor documental'
    )
  }, [currentUser])

  useEffect(() => {
    const fetchData = async () => {
      if (!session || !supabase) return
      setIsLoading(true)

      // Fetch current user's role
      const { data: currentUserData, error: currentUserError } =
        await supabase
          .from('users')
          .select('*')
          .eq('id', session.user.id)
          .single()

      if (currentUserError) {
        console.error('Error fetching current user:', currentUserError)
        setCurrentUser(null)
      } else {
        setCurrentUser(currentUserData)
        // If user has rights, fetch all users
        if (
          currentUserData.role === 'Administrador' ||
          currentUserData.role === 'Gestor documental'
        ) {
          const { data: allUsersData, error: allUsersError } = await supabase
            .from('users')
            .select('*, responsible_areas ( name )')
          
          if (allUsersError) {
            console.error('Error fetching all users:', allUsersError)
          } else {
            setUsers(allUsersData || [])
          }
        }
      }

      setIsLoading(false)
    }

    fetchData()
  }, [session, supabase])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!canManageUsers) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 text-center h-full">
        <ShieldAlert className="h-16 w-16 text-destructive" />
        <h1 className="text-2xl font-bold">Acesso Negado</h1>
        <p className="text-muted-foreground">
          Não tem permissão para aceder a esta página.
        </p>
        <Button onClick={() => window.history.back()}>Voltar</Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Gestão de Utilizadores
        </h1>
        <p className="text-muted-foreground">
          Adicione, remova e edite os acessos dos utilizadores da plataforma.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Todos os Utilizadores</CardTitle>
            <CardDescription>
              A lista completa de utilizadores registados no sistema.
            </CardDescription>
          </div>
          <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            Adicionar Utilizador
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Área Responsável</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead>
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users?.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage
                          src={user.avatarUrl}
                          alt={user.name}
                        />
                        <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                      {user.name}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{user.role}</Badge>
                  </TableCell>
                  <TableCell>
                    {user.responsible_areas?.name ?? <span className="text-muted-foreground">N/A</span>}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {user.email}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          aria-haspopup="true"
                          size="icon"
                          variant="ghost"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Ações</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>Editar Perfil</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive">
                          Remover
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

    