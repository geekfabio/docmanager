
'use client'

import { useState, useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Calendar as CalendarIcon, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type { UppyFile } from '@uppy/core'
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
  DocumentStatus,
  ResponsibleArea,
} from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import UppyUploader from '@/components/uppy-uploader'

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
  details: z.string().optional(),
})

export default function NewDocumentPage() {
  const router = useRouter()
  const { supabase, session } = useSupabase()
  const [uploadedFiles, setUploadedFiles] = useState<UppyFile[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [responsibleAreas, setResponsibleAreas] = useState<ResponsibleArea[]>([])

  useEffect(() => {
    const fetchAreas = async () => {
      if (!supabase) return
      const { data, error } = await supabase
        .from('responsible_areas')
        .select('*')
        .order('name')
      if (error) {
        toast.error('Erro ao carregar áreas responsáveis.')
      } else {
        setResponsibleAreas(data || [])
      }
    }
    fetchAreas()
  }, [supabase])

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      sender: '',
      priority: 'Média',
      details: '',
    },
  })

  function handleUploadComplete(files: UppyFile[]) {
    setUploadedFiles(files)
    toast.success(
      `${files.length} ficheiro(s) carregado(s) com sucesso! Pode agora registar os documentos.`
    )
  }

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (!session || !supabase) {
      toast.error('Erro de autenticação. Por favor, tente novamente.')
      return
    }

    if (uploadedFiles.length === 0) {
      toast.error('Por favor, carregue pelo menos um ficheiro antes de registar.')
      return
    }

    setIsSubmitting(true)
    const toastId = toast.loading(`A registar ${uploadedFiles.length} documento(s)...`)

    try {
      const documentsToInsert: Omit<DocumentType, 'id' | 'createdAt' | 'updatedAt'>[] = []
      
      for (const file of uploadedFiles) {
        const protocolDate = format(new Date(), 'yyyyMMdd')
        const protocolNumber = `${protocolDate}-${String(Date.now()).slice(-4)}-${Math.random().toString(36).substr(2, 4)}`

        documentsToInsert.push({
          title: values.title || file.name,
          sender: values.sender,
          entryDate: values.entryDate.toISOString(),
          priority: values.priority as DocumentPriority,
          responsibleAreaId: values.responsibleAreaId,
          details: values.details || '',
          fileUrl: file.uploadURL,
          fileName: file.name,
          fileSize: file.size,
          documentType: file.type,
          protocolNumber,
          currentStatus: 'Recebido' as DocumentStatus,
          ownerId: session.user.id,
        })
      }

      const { data: insertedDocs, error: insertError } = await supabase
        .from('documents')
        .insert(documentsToInsert)
        .select()
      
      if (insertError) throw insertError;

      // Add history entries for each created document
      if (insertedDocs) {
        const historyToInsert = insertedDocs.map(doc => ({
            documentId: doc.id,
            userId: session.user.id,
            actionType: "Criação de Documento",
            comment: `Documento "${doc.title}" registado no sistema.`,
            timestamp: new Date().toISOString(),
        }));

        const { error: historyError } = await supabase.from('action_history').insert(historyToInsert);
        if (historyError) {
            // Log the error but don't block the success message
            console.error("Error creating history entries:", historyError);
            toast.error("Documentos registados, mas ocorreu um erro ao guardar o histórico.");
        }
      }

      toast.success(`${uploadedFiles.length} documento(s) registado(s) com sucesso.`, { id: toastId })
      form.reset()
      setUploadedFiles([])
      router.push('/')
      router.refresh() // To refetch data on the dashboard
    } catch (error: unknown) {
      console.error('Error creating documents:', error)
      const errorMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'
      toast.error(`Ocorreu um erro: ${errorMessage}`, { id: toastId })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Registar Novo Documento
        </h1>
        <p className="text-muted-foreground">
          Preencha os detalhes abaixo e anexe um ou mais ficheiros.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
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
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                                    format(field.value, 'PPP', {
                                      locale: ptBR,
                                    })
                                  ) : (
                                    <span>Selecione uma data</span>
                                  )}
                                  <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent
                              className="w-auto p-0"
                              align="start"
                            >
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
                            defaultValue={field.value}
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
                  <FormField
                    control={form.control}
                    name="responsibleAreaId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Área Responsável</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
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

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Ficheiros</CardTitle>
                </CardHeader>
                <CardContent>
                  <UppyUploader onUploadComplete={handleUploadComplete} />
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || uploadedFiles.length === 0}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  A Registar...
                </>
              ) : (
                'Registar Documentos'
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}

    