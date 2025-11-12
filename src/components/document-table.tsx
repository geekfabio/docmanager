
'use client'

import React from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { Document, DocumentStatus, ActionHistory, Directory } from '@/lib/types'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu'
import StatusLabel from './status-label'
import PriorityLabel from './priority-label'
import { useRouter } from 'next/navigation'
import { format, parseISO } from 'date-fns'
import { Checkbox } from './ui/checkbox'
import { useSupabase } from '@/lib/supabase/provider'
import toast from 'react-hot-toast'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from './ui/label'
import type { SupabaseClient } from '@supabase/supabase-js'

async function updateDocumentStatus(
  supabase: SupabaseClient,
  userId: string,
  document: Document,
  newStatus: DocumentStatus
): Promise<void> {
  if (document.currentStatus === newStatus) {
    return
  }

  const toastId = toast.loading('A alterar o estado do documento...')

  try {
    // 1. Update the document status
    const { error: updateError } = await supabase
      .from('documents')
      .update({ currentStatus: newStatus, updatedAt: new Date().toISOString() })
      .eq('id', document.id)
    
    if (updateError) throw updateError;

    // 2. Add a history entry for the status change
    const historyComment = `Estado alterado de "${document.currentStatus}" para "${newStatus}".`
    const newHistory: Omit<ActionHistory, 'id' | 'createdAt'> = {
      documentId: document.id,
      userId: userId,
      actionType: 'Alteração de Estado',
      comment: historyComment,
      timestamp: new Date().toISOString(),
    }
    const { error: historyError } = await supabase.from('action_history').insert([newHistory])
    if (historyError) throw historyError;


    toast.success('Estado do documento alterado com sucesso.', { id: toastId })
  } catch (error: unknown) {
    console.error('Error updating document status:', error)
    const errorMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'
    toast.error(`Ocorreu um erro: ${errorMessage}`, {
      id: toastId,
    })
  }
}

async function deleteDocument(
  supabase: SupabaseClient,
  userId: string,
  document: Document
): Promise<void> {
  const toastId = toast.loading('A apagar o documento...')

  try {
    // It's good practice to log the action before deleting
    const historyComment = `O documento "${document.title}" foi removido do sistema.`
    const newHistory: Omit<ActionHistory, 'id' | 'createdAt'> = {
      documentId: document.id,
      userId: userId,
      actionType: 'Remoção',
      comment: historyComment,
      timestamp: new Date().toISOString(),
    }
    const { error: historyError } = await supabase.from('action_history').insert([newHistory])
    if (historyError) {
        // Log but don't block deletion
        console.error("Failed to write history for deletion:", historyError);
    }
    
    const { error: deleteError } = await supabase
      .from('documents')
      .delete()
      .eq('id', document.id)

    if (deleteError) throw deleteError

    toast.success('Documento apagado com sucesso.', { id: toastId })
  } catch (error: unknown) {
    console.error('Error deleting document:', error)
    const errorMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'
    toast.error(`Ocorreu um erro: ${errorMessage}`, { id: toastId })
  }
}

export default function DocumentTable({
  documents,
}: {
  documents: Document[]
}) {
  const router = useRouter()
  const { supabase, session } = useSupabase()

  const [docToDelete, setDocToDelete] = React.useState<Document | null>(null)
  const [docToMove, setDocToMove] = React.useState<Document | null>(null)
  const [archiveTargetDir, setArchiveTargetDir] = React.useState<string | null>(null)
  const [directories, setDirectories] = React.useState<Directory[]>([])

  React.useEffect(() => {
    const fetchDirectories = async () => {
        if (!supabase) return;
        const { data, error } = await supabase.from('directories').select('*').order('name');
        if (error) {
            console.error("Error fetching directories for archiving", error);
        } else {
            setDirectories(data || []);
        }
    }
    if (docToMove) {
        fetchDirectories();
    }
  }, [docToMove, supabase]);

  const handleStatusChange = (doc: Document, newStatus: DocumentStatus) => {
    if (!supabase || !session) {
      toast.error('Não foi possível alterar o estado. Tente novamente.')
      return
    }
    if (newStatus === 'Arquivado') {
        setDocToMove(doc);
    } else {
        updateDocumentStatus(supabase, session.user.id, doc, newStatus)
    }
  }

  const handleDeleteConfirm = () => {
    if (docToDelete && supabase && session) {
      deleteDocument(supabase, session.user.id, docToDelete)
    }
    setDocToDelete(null)
  }

  const handleArchiveConfirm = async () => {
    if (!docToMove || !archiveTargetDir || !supabase || !session) {
        toast.error('Por favor, selecione um diretório de destino.');
        return;
    }
    const toastId = toast.loading('A arquivar o documento...');

    try {
        const { error: updateError } = await supabase
            .from('documents')
            .update({ 
                currentStatus: 'Arquivado', 
                directoryId: archiveTargetDir,
                updatedAt: new Date().toISOString()
            })
            .eq('id', docToMove.id);
        
        if (updateError) throw updateError;
        
        const targetDirName = directories.find(d => d.id === archiveTargetDir)?.name || 'desconhecido';
        
        const isMoving = docToMove.currentStatus === 'Arquivado';
        const actionType = isMoving ? 'Movimentação' : 'Arquivamento';
        const historyComment = isMoving
            ? `Documento movido para o diretório "${targetDirName}".`
            : `Documento arquivado no diretório "${targetDirName}".`;

        const newHistory: Omit<ActionHistory, 'id' | 'createdAt'> = {
            documentId: docToMove.id,
            userId: session.user.id,
            actionType: actionType,
            comment: historyComment,
            timestamp: new Date().toISOString(),
        };
        const { error: historyError } = await supabase.from('action_history').insert([newHistory]);
        if (historyError) throw historyError;

        toast.success(isMoving ? 'Documento movido com sucesso.' : 'Documento arquivado com sucesso.', { id: toastId });
    } catch (error: unknown) {
        console.error('Error archiving document:', error);
        const errorMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'
        toast.error(`Ocorreu um erro: ${errorMessage}`, { id: toastId });
    } finally {
        setDocToMove(null);
        setArchiveTargetDir(null);
    }
  }

  const availableStatuses: DocumentStatus[] = [
    'Recebido',
    'Em Tratamento',
    'Concluído',
  ]

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]">
                <Checkbox aria-label="Select all" />
              </TableHead>
              <TableHead className="hidden sm:table-cell">Protocolo</TableHead>
              <TableHead>Título</TableHead>
              <TableHead className="hidden md:table-cell">Remetente</TableHead>
              <TableHead className="hidden lg:table-cell">
                Área Responsável
              </TableHead>
              <TableHead className="hidden lg:table-cell">Data</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="hidden sm:table-cell">Prioridade</TableHead>
              <TableHead>
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => (
              <TableRow
                key={doc.id}
                className="cursor-pointer"
                onClick={() => router.push(`/documents/${doc.id}`)}
              >
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox aria-label={`Select document ${doc.id}`} />
                </TableCell>
                <TableCell className="hidden sm:table-cell font-mono text-xs">
                  {doc.protocolNumber}
                </TableCell>
                <TableCell className="font-medium">{doc.title}</TableCell>
                <TableCell className="hidden md:table-cell text-muted-foreground">
                  {doc.sender}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-muted-foreground">
                  {doc.responsible_areas?.name ?? 'N/A'}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-muted-foreground">
                  {format(parseISO(doc.entryDate), 'dd/MM/yyyy')}
                </TableCell>
                <TableCell>
                  <StatusLabel status={doc.currentStatus} />
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <PriorityLabel priority={doc.priority} />
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button aria-haspopup="true" size="icon" variant="ghost">
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">Toggle menu</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Ações</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => router.push(`/documents/${doc.id}`)}
                      >
                        Ver Detalhes
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => router.push(`/documents/${doc.id}/edit`)}
                      >
                        Editar
                      </DropdownMenuItem>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          Mudar Estado
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          {availableStatuses.map((status) => (
                            <DropdownMenuItem
                              key={status}
                              disabled={doc.currentStatus === status}
                              onSelect={() => handleStatusChange(doc, status)}
                            >
                              {status}
                            </DropdownMenuItem>
                          ))}
                           <DropdownMenuSeparator />
                           <DropdownMenuItem onSelect={() => handleStatusChange(doc, 'Arquivado')} disabled={doc.currentStatus !== 'Concluído'}>
                            Arquivar...
                           </DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      {doc.currentStatus === 'Arquivado' && (
                        <DropdownMenuItem onSelect={() => setDocToMove(doc)}>
                          Mover para...
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onSelect={() => setDocToDelete(doc)}
                      >
                        Apagar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <AlertDialog
        open={docToDelete !== null}
        onOpenChange={(open) => !open && setDocToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tem a certeza?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Isto irá apagar
              permanentemente o documento
              <span className="font-bold">
                {' '}
                &quot;{docToDelete?.title}&quot;{' '}
              </span>
              do sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDocToDelete(null)}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive hover:bg-destructive/90"
            >
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

       {/* Archive/Move Dialog */}
      <Dialog open={docToMove !== null} onOpenChange={(open) => !open && setDocToMove(null)}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{docToMove?.currentStatus === 'Arquivado' ? 'Mover Documento' : 'Arquivar Documento'}</DialogTitle>
                <p className="text-sm text-muted-foreground">
                    Selecione o diretório de destino para o documento &quot;{docToMove?.title}&quot;.
                </p>
            </DialogHeader>
            <div className="py-4 space-y-2">
                <Label htmlFor="archive-directory">Diretório de Destino</Label>
                <Select onValueChange={setArchiveTargetDir}>
                    <SelectTrigger id="archive-directory">
                        <SelectValue placeholder="Selecione um diretório..." />
                    </SelectTrigger>
                    <SelectContent>
                        {directories.map(dir => (
                            <SelectItem key={dir.id} value={dir.id}>{dir.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setDocToMove(null)}>Cancelar</Button>
                <Button onClick={handleArchiveConfirm} disabled={!archiveTargetDir}>
                  {docToMove?.currentStatus === 'Arquivado' ? 'Mover' : 'Arquivar'}
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

    