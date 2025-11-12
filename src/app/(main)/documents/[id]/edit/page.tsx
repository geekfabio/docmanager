
'use client'

import { use, useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Calendar as CalendarIcon, Loader2 } from 'lucide-react'
import { useRouter, notFound } from 'next/navigation'
import { useSupabase } from '@/lib/supabase/provider'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'
import type {
  Document as DocumentType,
  DocumentPriority,
  ActionHistory,
  ResponsibleArea,
} from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import type { SupabaseClient } from '@supabase/supabase-js'

const formSchema = z.object({
  title: z.string().min(1, { message: 'O título é obrigatório.' }),
  sender: z.string().min(1, { message: 'O remetente é obrigatório.' }),
  entryDate: z.date({
    required_error: 'A data de entrada é obrigatória.',
  }),
  priority: z.enum(['Baixa', 'Média', 'Alta', 'Urgente'], {
    required_error: 'A prioridade é obrigatória.',
  }),
  responsibleAreaId: z.string({
    required_error: 'A área responsável é obrigatória.',
  }),
  currentStatus: z.enum(['Recebido', 'Em Tratamento', 'Concluído', 'Arquivado']),
  details: z.string().optional(),
})

async function findDocument(
  supabase: SupabaseClient,
  docId: string
): Promise<DocumentType | null> {
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('id', docId)
    .single()

  if (error) {
    console.error('Error finding document:', error)
    return null
  }
  return data
}

async function addHistoryEntry(
  supabase: SupabaseClient,
  documentId: string,
  userId: string,
  actionType: string,
  comment: string
) {
  const newHistory: Omit<ActionHistory, 'id' | 'createdAt'> = {
    documentId: documentId,
    userId: userId,
    actionType,
    comment,
    timestamp: new Date().toISOString(),
  }
  await supabase.from('action_history').insert(newHistory)
}

export default function EditDocumentPage({
  params: paramsPromise,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: docId } = use(paramsPromise)
  const router = useRouter()
  const { supabase, session } = useSupabase()

  const [documentData, setDocumentData] = useState<DocumentType | null>(null)
  const [responsibleAreas, setResponsibleAreas] = useState<ResponsibleArea[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      sender: '',
      priority: 'Média',
      details: '',
      currentStatus: 'Recebido',
    },
  })

  useEffect(() => {
    const fetchData = async () => {
      if (!supabase || !docId) return;

      const docPromise = findDocument(supabase, docId);
      const areasPromise = supabase.from('responsible_areas').select('*');

      const [docResult, { data: areasData, error: areasError }] = await Promise.all([docPromise, areasPromise]);
      
      if (areasError) {
        toast.error("Erro ao carregar áreas responsáveis.");
        console.error(areasError);
      } else {
        setResponsibleAreas(areasData || []);
      }

      if (docResult) {
        setDocumentData(docResult);
        form.reset({
          ...docResult,
          entryDate: parseISO(docResult.entryDate),
        });
      } else {
        notFound();
      }

      setIsLoading(false);
    };

    fetchData();
  }, [supabase, docId, form]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!session || !supabase || !documentData) {
      toast.error('Erro ao guardar as alterações. Tente novamente.')
      return
    }

    const toastId = toast.loading('A guardar as alterações...')

    try {
      const updatedData = {
        title: values.title,
        sender: values.sender,
        entryDate: values.entryDate.toISOString(),
        priority: values.priority as DocumentPriority,
        responsibleAreaId: values.responsibleAreaId,
        currentStatus: values.currentStatus,
        details: values.details || '',
        updatedAt: new Date().toISOString(),
      }

      const { error: updateError } = await supabase
        .from('documents')
        .update(updatedData)
        .eq('id', documentData.id)

      if (updateError) throw updateError

      const hasStatusChanged =
        values.currentStatus !== documentData.currentStatus

      if (hasStatusChanged) {
        await addHistoryEntry(
          supabase,
          documentData.id,
          session.user.id,
          'Alteração de Estado',
          `Estado alterado de "${documentData.currentStatus}" para "${values.currentStatus}".`
        )
      } else {
        await addHistoryEntry(
          supabase,
          documentData.id,
          session.user.id,
          'Edição de Detalhes',
          `Detalhes do documento "${values.title}" foram atualizados.`
        )
      }

      toast.success('Documento atualizado com sucesso.', { id: toastId })
      router.push(`/documents/${documentData.id}`)
      router.refresh() // To refetch server data
    } catch (error: unknown) {
      console.error('Error updating document:', error)
      const errorMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'
      toast.error(`Ocorreu um erro: ${errorMessage}`, { id: toastId })
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Editar Documento</h1>
        <p className="text-muted-foreground">
          Modifique os detalhes do documento abaixo.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <div className="grid grid-cols-1 gap-8">
            <Card>
              <CardHeader>
                <CardTitle>Detalhes do Documento</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Título</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex: Contrato de Serviço"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Remetente</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: Cliente A" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="entryDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Data de Entrada</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant={'outline'}
                                className={cn(
                                  'pl-3 text-left font-normal',
                                  !field.value && 'text-muted-foreground'
                                )}
                              >
                                {field.value ? (
                                  format(field.value, 'PPP', { locale: ptBR })
                                ) : (
                                  <span>Selecione uma data</span>
                                )}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              disabled={(date) =>
                                date > new Date() ||
                                date < new Date('1900-01-01')
                              }
                              initialFocus
                              locale={ptBR}
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prioridade</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Selecione a prioridade" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Baixa">Baixa</SelectItem>
                            <SelectItem value="Média">Média</SelectItem>
                            <SelectItem value="Alta">Alta</SelectItem>
                            <SelectItem value="Urgente">Urgente</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="responsibleAreaId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Área Responsável</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Atribuir a..." />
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
                  <FormField
                    control={form.control}
                    name="currentStatus"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estado</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Selecione o estado" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Recebido">Recebido</SelectItem>
                            <SelectItem value="Em Tratamento">
                              Em Tratamento
                            </SelectItem>
                            <SelectItem value="Concluído">Concluído</SelectItem>
                            <SelectItem value="Arquivado">Arquivado</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="details"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Detalhes (Opcional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Adicione notas, observações ou um resumo do documento aqui..."
                          className="resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  A Guardar...
                </>
              ) : (
                'Guardar Alterações'
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}

    