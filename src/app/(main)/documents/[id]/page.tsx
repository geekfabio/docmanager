
'use client'

import { use, useEffect, useState, useCallback } from 'react'
import { notFound, useRouter } from 'next/navigation'
import { MoreVertical, FileText, Loader2, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import StatusLabel from '@/components/status-label'
import PriorityLabel from '@/components/priority-label'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { useSupabase } from '@/lib/supabase/provider'
import type { DocumentWithDetails, ActionHistory, Document } from '@/lib/types'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import toast from 'react-hot-toast'

export default function DocumentDetailPage({
  params: paramsPromise,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: docId } = use(paramsPromise)
  const { supabase, session } = useSupabase()
  const router = useRouter()
  const [documentDetails, setDocumentDetails] =
    useState<DocumentWithDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // State for editing file name
  const [fileToEdit, setFileToEdit] = useState<Document | null>(null)
  const [newFileName, setNewFileName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchDocumentDetails = useCallback(async () => {
    if (!supabase || !docId) return
    setIsLoading(true)

    const { data, error } = await supabase
      .rpc('get_document_details', { doc_id: docId })
      .single()

    if (error || !data) {
      console.error('Error fetching document details:', error)
      notFound()
    } else {
      setDocumentDetails(data)
    }

    setIsLoading(false)
  }, [supabase, docId])

  useEffect(() => {
    fetchDocumentDetails()
  }, [fetchDocumentDetails])

  const handleEditClick = (file: Document) => {
    setFileToEdit(file);
    const currentName = file.fileName || '';
    const lastDotIndex = currentName.lastIndexOf('.');
    if (lastDotIndex !== -1) {
        setNewFileName(currentName.substring(0, lastDotIndex));
    } else {
        setNewFileName(currentName);
    }
  }

  const handleEditFileName = async () => {
    if (!fileToEdit || !newFileName.trim() || !supabase || !session) {
      toast.error('O nome do ficheiro não pode estar vazio.')
      return
    }

    setIsSubmitting(true)
    const toastId = toast.loading('A atualizar o nome do ficheiro...')

    const oldName = fileToEdit.fileName || fileToEdit.title
    const extension = oldName.includes('.') ? oldName.substring(oldName.lastIndexOf('.')) : '';
    const finalNewName = `${newFileName.trim()}${extension}`;

    try {
      const { error: updateError } = await supabase
        .from('documents')
        .update({ fileName: finalNewName, updatedAt: new Date().toISOString() })
        .eq('id', fileToEdit.id)

      if (updateError) throw updateError

      const comment = `Nome do ficheiro alterado de "${oldName}" para "${finalNewName}".`
      const historyEntry: Omit<ActionHistory, 'id' | 'createdAt'> = {
        documentId: fileToEdit.id,
        userId: session.user.id,
        actionType: 'Edição de Ficheiro',
        comment,
        timestamp: new Date().toISOString(),
      }

      const { error: historyError } = await supabase.from('action_history').insert(historyEntry)
      if (historyError) throw historyError

      toast.success('Nome do ficheiro atualizado.', { id: toastId })
      setFileToEdit(null)
      setNewFileName('')
      fetchDocumentDetails() // Refetch all details
    } catch (error: unknown) {
      toast.error(`Erro: ${error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'}`, { id: toastId })
      console.error('Error updating file name:', error)
    } finally {
      setIsSubmitting(false)
    }
  }


  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!documentDetails) {
    notFound()
  }
  
  const { document, history } = documentDetails

  return (
    <>
    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
      <div className="grid auto-rows-max items-start gap-4 md:col-span-2 lg:col-span-3">
        <Card>
          <CardHeader className="flex flex-row items-start bg-muted/50 p-4">
            <div className="grid gap-0.5">
              <CardTitle className="group flex items-center gap-2 text-lg">
                {document.title}
              </CardTitle>
              <CardDescription>
                Protocolo: {document.protocolNumber}
              </CardDescription>
            </div>
            <div className="ml-auto flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="outline" className="h-8 w-8">
                    <MoreVertical className="h-3.5 w-3.5" />
                    <span className="sr-only">Mais</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onSelect={() => router.push(`/documents/${docId}/edit`)}
                  >
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem>Exportar</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive">
                    Apagar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent className="p-6 text-sm">
            {document.details && (
              <>
                <div className="grid gap-3">
                  <div className="font-semibold">Detalhes Adicionais</div>
                  <p className="text-muted-foreground">{document.details}</p>
                </div>
                <Separator className="my-4" />
              </>
            )}
            <div className="grid gap-3">
              <div className="font-semibold">Detalhes do Documento</div>
              <ul className="grid gap-3">
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Remetente</span>
                  <span>{document.sender}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Área Responsável
                  </span>
                  <span>{document.responsibleAreaName ?? 'N/A'}</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Data de Entrada</span>
                  <span>
                    {format(parseISO(document.entryDate), "dd 'de' MMMM, yyyy", {
                      locale: ptBR,
                    })}
                  </span>
                </li>
              </ul>
              <Separator className="my-2" />
              <ul className="grid gap-3">
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Estado</span>
                  <StatusLabel status={document.currentStatus} />
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Prioridade</span>
                  <PriorityLabel priority={document.priority} />
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="p-4">
            <CardTitle>Histórico de Ações</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 p-6 pt-0">
            {history && history.length > 0 ? (
              history.map((action) => (
                <div
                  key={action.id}
                  className="grid grid-cols-[25px_1fr] items-start pb-4 last:mb-0 last:pb-0"
                >
                  <span className="flex h-2 w-2 translate-y-1 rounded-full bg-primary" />
                  <div className="grid gap-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium leading-none">
                        <span className="font-semibold text-primary">{action.userName ?? 'Utilizador do Sistema'}</span>{' '}
                        {action.actionType}
                      </p>
                      <time className="text-sm text-muted-foreground">
                        {format(parseISO(action.timestamp), 'dd/MM/yy HH:mm')}
                      </time>
                    </div>
                    {action.comment && (
                      <p className="text-sm text-muted-foreground italic">
                        &quot;{action.comment}&quot;
                      </p>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                Não existem ações registadas para este documento.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="grid auto-rows-max items-start gap-4 lg:col-span-1">
        <Card>
          <CardHeader className="p-4">
            <CardTitle>Ficheiro Anexado</CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-0">
            {document.fileUrl ? (
                <div className="grid gap-2">
                <div className="flex items-center justify-between rounded-lg border p-3">
                    <div className="flex items-center gap-2">
                    <FileText className="h-6 w-6" />
                    <span className="font-medium text-sm truncate" title={document.fileName ?? document.title}>
                        {document.fileName ?? document.title}
                    </span>
                    </div>
                    <div className="flex items-center">
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => handleEditClick(document)}>
                            <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="sm" asChild className="ml-2 h-8">
                            <a
                                href={document.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Download
                            </a>
                        </Button>
                    </div>
                </div>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">Não há ficheiro anexado a este documento.</p>
            )}
            </CardContent>
        </Card>
      </div>
    </div>
    
    {/* Edit File Name Dialog */}
    <Dialog open={!!fileToEdit} onOpenChange={(open) => !open && setFileToEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Nome do Ficheiro</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="fileName" className="text-right">
                Nome
              </Label>
              <Input
                id="fileName"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                className="col-span-3"
              />
            </div>
             <div className="grid grid-cols-4 items-center gap-4">
                <div className="col-start-2 col-span-3 text-xs text-muted-foreground">
                    A extensão do ficheiro será preservada.
                </div>
             </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFileToEdit(null)}>
              Cancelar
            </Button>
            <Button onClick={handleEditFileName} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

    