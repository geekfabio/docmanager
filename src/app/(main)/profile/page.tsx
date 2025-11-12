
'use client'

import { useState, useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { useSupabase } from '@/lib/supabase/provider'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { FileText, Loader2 } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import type { User, ResponsibleArea } from '@/lib/types'
import toast from 'react-hot-toast'

const profileFormSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório.'),
  responsibleAreaId: z.string().optional(),
})

export default function ProfilePage() {
  const { supabase, session } = useSupabase()
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [totalDocuments, setTotalDocuments] = useState(0)
  const [responsibleAreas, setResponsibleAreas] = useState<ResponsibleArea[]>([])
  
  const form = useForm<z.infer<typeof profileFormSchema>>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      responsibleAreaId: '',
    },
  })

  useEffect(() => {
    const fetchInitialData = async () => {
      if (!session || !supabase) return
      setIsLoading(true)

      const userPromise = supabase
        .from('users')
        .select('*, responsible_areas ( name )')
        .eq('id', session.user.id)
        .single()
      const docCountPromise = supabase
        .from('documents')
        .select('*', { count: 'exact', head: true })
        .eq('ownerId', session.user.id)
      const areasPromise = supabase
        .from('responsible_areas')
        .select('*')
        .order('name', { ascending: true })

      const [
        { data: userData, error: userError },
        { count, error: docCountError },
        { data: areasData, error: areasError },
      ] = await Promise.all([userPromise, docCountPromise, areasPromise])

      if (userError) {
        console.error('Error fetching user:', userError)
        toast.error('Não foi possível carregar os dados do utilizador.')
      } else {
        setCurrentUser(userData)
        form.reset({
            name: userData.name,
            responsibleAreaId: userData.responsibleAreaId ?? '',
        })
      }

      if (docCountError) console.error('Error fetching doc count', docCountError)
      else setTotalDocuments(count || 0)

      if (areasError) console.error('Error fetching responsible areas:', areasError)
      else setResponsibleAreas(areasData || [])

      setIsLoading(false)
    }

    fetchInitialData()
  }, [session, supabase, form])
  
  async function onSubmit(values: z.infer<typeof profileFormSchema>) {
    if (!supabase || !currentUser) return;
    
    const toastId = toast.loading('A guardar alterações...');
    
    const { error } = await supabase
      .from('users')
      .update({
        name: values.name,
        responsibleAreaId: values.responsibleAreaId,
      })
      .eq('id', currentUser.id);

    if (error) {
      toast.error(`Erro ao atualizar perfil: ${error.message}`, { id: toastId });
    } else {
      toast.success('Perfil atualizado com sucesso!', { id: toastId });
      setCurrentUser(prev => prev ? { ...prev, name: values.name, responsibleAreaId: values.responsibleAreaId } : null);
    }
  }


  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!currentUser) {
    return <div>Não foi possível carregar os dados do utilizador.</div>
  }

  return (
     <div className="flex flex-col gap-6">
        <div>
            <h1 className="text-3xl font-bold tracking-tight">O meu Perfil</h1>
            <p className="text-muted-foreground">
            Atualize a sua foto e detalhes pessoais aqui.
            </p>
        </div>
        <Form {...form}>
         <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card>
            <CardContent className="pt-6 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarImage
                      src={currentUser.avatarUrl}
                      alt={currentUser.name}
                    />
                    <AvatarFallback>
                      {currentUser.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Alterar Foto de Perfil</p>
                    <Input id="picture" type="file" className="max-w-sm" />
                    <p className="text-xs text-muted-foreground">
                      JPG, GIF ou PNG. Tamanho máximo de 800K.
                    </p>
                  </div>
                </div>
                <Card className="flex-shrink-0">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Total de Documentos
                    </CardTitle>
                    <FileText className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{totalDocuments}</div>
                    <p className="text-xs text-muted-foreground">
                      documentos adicionados por si
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome Completo</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    defaultValue={currentUser.email}
                    readOnly
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Função</Label>
                  <Input
                    id="role"
                    defaultValue={currentUser.role}
                    readOnly
                    disabled
                  />
                </div>
                <FormField
                  control={form.control}
                  name="responsibleAreaId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Área Responsável</FormLabel>
                       <Select onValueChange={field.onChange} value={field.value || ''}>
                         <FormControl>
                          <SelectTrigger id="area">
                            <SelectValue placeholder="Selecione uma área" />
                          </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                             {responsibleAreas.map((area) => (
                               <SelectItem key={area.id} value={area.id}>
                                 {area.name}
                               </SelectItem>
                             ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
            <CardFooter className="border-t px-6 py-4">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Guardar Alterações
              </Button>
            </CardFooter>
          </Card>
          </form>
        </Form>
    </div>
  )
}

    