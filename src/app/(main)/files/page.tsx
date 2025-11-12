
'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Loader2,
  Download,
  Search,
  Pencil,
  List,
  LayoutGrid,
  File as FileIcon,
  FileText,
  ImageIcon,
  FileCode,
  FileQuestion,
  ListFilter,
} from 'lucide-react'
import { useSupabase } from '@/lib/supabase/provider'
import type { Document, ActionHistory } from '@/lib/types'
import { format } from 'date-fns'
import Link from 'next/link'
import toast from 'react-hot-toast'

const formatBytes = (bytes: number, decimals = 2): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

const getFileIcon = (fileType?: string): React.ReactElement => {
  if (!fileType) return <FileQuestion className="h-8 w-8 text-muted-foreground" />

  const type = fileType.split('/')[0]
  const subtype = fileType.split('/')[1]

  if (type === 'image') return <ImageIcon className="h-8 w-8 text-blue-500" />
  if (subtype === 'pdf') return <FileText className="h-8 w-8 text-red-500" />
  if (subtype.includes('word') || subtype.includes('document'))
    return <FileText className="h-8 w-8 text-blue-700" />
  if (type === 'text') return <FileCode className="h-8 w-8 text-gray-600" />

  return <FileIcon className="h-8 w-8 text-muted-foreground" />
}

const getFileTypeLabel = (fileType?: string): string => {
    if (!fileType) return "Outro";

    const type = fileType.split('/')[0];
    const subtype = fileType.split('/')[1];

    if (type === 'image') return "Imagem";
    if (type === 'application' && (subtype === 'pdf' || subtype.includes('word') || subtype.includes('document'))) {
        return "Documento";
    }
    return "Outro";
}


export default function FilesPage() {
  const { supabase, session } = useSupabase()
  const [files, setFiles] = useState<Document[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid')
  const [typeFilters, setTypeFilters] = useState<string[]>([])

  const [fileToEdit, setFileToEdit] = useState<Document | null>(null)
  const [newFileName, setNewFileName] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchFiles = useCallback(async () => {
    if (!supabase || !session) return
    setIsLoading(true)

    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .not('fileUrl', 'is', null)
      .eq('ownerId', session.user.id)
      .order('createdAt', { ascending: false })

    if (error) {
      console.error('Error fetching files:', error)
    } else {
      setFiles((data as Document[]) || [])
    }
    setIsLoading(false)
  }, [supabase, session])

  useEffect(() => {
    fetchFiles()
  }, [fetchFiles])

  const availableFileTypes = useMemo(() => {
    const types = new Set(files.map(file => getFileTypeLabel(file.documentType)));
    return Array.from(types) as string[];
  }, [files])

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      const searchMatch =
        (file.fileName &&
          file.fileName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (file.title &&
          file.title.toLowerCase().includes(searchTerm.toLowerCase()))
      const typeMatch =
        typeFilters.length === 0 ||
        typeFilters.includes(getFileTypeLabel(file.documentType))
      return searchMatch && typeMatch
    })
  }, [files, searchTerm, typeFilters])

  const handleEditClick = (file: Document) => {
    setFileToEdit(file)
    const currentName = file.fileName || ''
    const lastDotIndex = currentName.lastIndexOf('.')
    if (lastDotIndex !== -1) {
      setNewFileName(currentName.substring(0, lastDotIndex))
    } else {
      setNewFileName(currentName)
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
    const extension = oldName.includes('.')
      ? oldName.substring(oldName.lastIndexOf('.'))
      : ''
    const finalNewName = `${newFileName.trim()}${extension}`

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

      const { error: historyError } = await supabase
        .from('action_history')
        .insert(historyEntry)
      if (historyError) throw historyError

      toast.success('Nome do ficheiro atualizado.', { id: toastId })
      setFileToEdit(null)
      setNewFileName('')
      fetchFiles()
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.'
      toast.error(`Erro: ${errorMessage}`, { id: toastId })
      console.error('Error updating file name:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex justify-center items-center p-8">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )
    }
    if (filteredFiles.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center min-h-[300px]">
          <p className="text-muted-foreground">
            {searchTerm || typeFilters.length > 0
              ? 'Nenhum ficheiro encontrado para a sua pesquisa.'
              : 'Não foram encontrados ficheiros anexados a documentos.'}
          </p>
        </div>
      )
    }
    if (viewMode === 'list') {
      return (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome do Ficheiro</TableHead>
              <TableHead>Documento Associado</TableHead>
              <TableHead className="hidden md:table-cell">Tamanho</TableHead>
              <TableHead className="hidden lg:table-cell">
                Data de Adição
              </TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredFiles.map((file) => (
              <TableRow key={file.id}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    {React.cloneElement(getFileIcon(file.documentType), {
                      className: 'h-4 w-4',
                    })}
                    <span
                      className="truncate"
                      title={file.fileName || file.title}
                    >
                      {file.fileName || file.title}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <Link
                    href={`/documents/${file.id}`}
                    className="hover:underline text-primary"
                  >
                    {file.title}
                  </Link>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {file.fileSize ? formatBytes(file.fileSize) : 'N/A'}
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  {format(new Date(file.createdAt), 'dd/MM/yyyy')}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleEditClick(file)}
                    className="mr-2"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <a
                      href={file.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={file.fileName}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download
                    </a>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )
    }
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {filteredFiles.map((file) => (
          <Card key={file.id} className="flex flex-col">
            <CardContent className="p-4 pt-4 flex-grow flex flex-col justify-center items-center">
              {getFileIcon(file.documentType)}
              <p
                className="font-semibold text-sm truncate mt-2 text-center"
                title={file.fileName || file.title}
              >
                {file.fileName || file.title}
              </p>
              <Link
                href={`/documents/${file.id}`}
                className="text-xs text-muted-foreground hover:underline truncate text-center"
                title={file.title}
              >
                {file.title}
              </Link>
            </CardContent>
            <div className="p-4 pt-0 flex flex-col gap-2">
               <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => handleEditClick(file)}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Renomear
              </Button>
              <Button size="sm" className="w-full" asChild>
                <a
                  href={file.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={file.fileName}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </a>
              </Button>
            </div>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Repositório de Ficheiros
          </h1>
          <p className="text-muted-foreground">
            Navegue, pesquise e gira todos os ficheiros anexados no sistema.
          </p>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex-grow">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Pesquisar por nome ou título..."
                    className="w-full appearance-none bg-background pl-8 shadow-none"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="gap-1">
                      <ListFilter className="h-4 w-4" />
                      <span>Filtrar</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Filtrar por Tipo</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {availableFileTypes.map((type) => (
                      <DropdownMenuCheckboxItem
                        key={type}
                        checked={typeFilters.includes(type)}
                        onCheckedChange={(checked) => {
                          setTypeFilters((prev) =>
                            checked
                              ? [...prev, type]
                              : prev.filter((t) => t !== type)
                          )
                        }}
                      >
                        {type}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <div className="flex items-center rounded-md bg-muted p-1">
                  <Button
                    variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                    size="icon"
                    onClick={() => setViewMode('grid')}
                    className="h-8 w-8 p-1.5"
                  >
                    <LayoutGrid className="h-5 w-5" />
                  </Button>
                  <Button
                    variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                    size="icon"
                    onClick={() => setViewMode('list')}
                    className="h-8 w-8 p-1.5"
                  >
                    <List className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
          <CardContent>{renderContent()}</CardContent>
        </Card>
      </div>

      {/* Edit File Name Dialog */}
      <Dialog
        open={!!fileToEdit}
        onOpenChange={(open) => !open && setFileToEdit(null)}
      >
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
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

