
'use client'

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSupabase } from '@/lib/supabase/provider'
import { Loader2, PlusCircle, Trash2, Pencil, Folder } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import type { User, ResponsibleArea, Directory } from '@/lib/types'
import { Switch } from '@/components/ui/switch'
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import toast from 'react-hot-toast'

export default function SettingsPage() {
  const { supabase, session } = useSupabase()
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [responsibleAreas, setResponsibleAreas] = useState<ResponsibleArea[]>([])
  const [directories, setDirectories] = useState<Directory[]>([])
  
  // State for adding a new area
  const [newAreaName, setNewAreaName] = useState('')
  const [isAddAreaDialogOpen, setIsAddAreaDialogOpen] = useState(false)
  const [isSubmittingArea, setIsSubmittingArea] = useState(false)
  
  // State for editing an area
  const [areaToEdit, setAreaToEdit] = useState<ResponsibleArea | null>(null)
  const [editedAreaName, setEditedAreaName] = useState('')
  const [isEditAreaDialogOpen, setIsEditAreaDialogOpen] = useState(false)
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false)

  // State for adding a new directory
  const [newDirectoryName, setNewDirectoryName] = useState('')
  const [newDirectoryParentId, setNewDirectoryParentId] = useState<string | null>(null)
  const [isAddDirectoryDialogOpen, setIsAddDirectoryDialogOpen] = useState(false)
  const [isSubmittingDirectory, setIsSubmittingDirectory] = useState(false)

  // State for editing a directory
  const [directoryToEdit, setDirectoryToEdit] = useState<Directory | null>(null)
  const [editedDirectoryName, setEditedDirectoryName] = useState('')
  const [editedDirectoryParentId, setEditedDirectoryParentId] = useState<string | null | undefined>(null)
  const [isEditDirectoryDialogOpen, setIsEditDirectoryDialogOpen] = useState(false)
  const [isSubmittingDirEdit, setIsSubmittingDirEdit] = useState(false)

  const isAdmin = currentUser?.role === 'Administrador'

  const fetchResponsibleAreas = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('responsible_areas')
      .select('*')
      .order('name', { ascending: true })
    if (error) {
      console.error('Error fetching responsible areas:', error)
    } else {
      setResponsibleAreas(data || [])
    }
  }, [supabase]);

  const fetchDirectories = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase
        .from('directories')
        .select('*, parent:directories(name)')
        .order('name', { ascending: true })
    if(error) {
        console.error('Error fetching directories', error)
    } else {
        setDirectories(data || [])
    }
  }, [supabase]);

  useEffect(() => {
    const fetchInitialData = async () => {
      if (!session || !supabase) return
      setIsLoading(true)

      const userPromise = supabase
        .from('users')
        .select('*, responsible_areas(name)')
        .eq('id', session.user.id)
        .single()
      
      const areasPromise = fetchResponsibleAreas()
      const directoriesPromise = fetchDirectories()

      const [{ data: userData, error: userError }] = await Promise.all([userPromise, areasPromise, directoriesPromise])

      if (userError) {
        console.error('Error fetching user:', userError)
        setCurrentUser(null)
      }
      else setCurrentUser(userData)
      
      setIsLoading(false)
    }

    fetchInitialData()
  }, [session, supabase, fetchDirectories, fetchResponsibleAreas])

  const handleAddArea = async () => {
    if (!supabase || !newAreaName.trim()) {
      toast.error('O nome da área não pode estar vazio.')
      return
    }
    setIsSubmittingArea(true)
    const toastId = toast.loading('A adicionar área...')

    const { error } = await supabase
      .from('responsible_areas')
      .insert([{ name: newAreaName.trim() }])

    if (error) {
      toast.error(`Erro ao adicionar área: ${error.message}`, { id: toastId })
    } else {
      toast.success('Área adicionada com sucesso.', { id: toastId })
      setNewAreaName('')
      setIsAddAreaDialogOpen(false)
      await fetchResponsibleAreas()
    }
    setIsSubmittingArea(false)
  }

  const handleEditAreaClick = (area: ResponsibleArea) => {
    setAreaToEdit(area);
    setEditedAreaName(area.name);
    setIsEditAreaDialogOpen(true);
  }

  const handleUpdateArea = async () => {
    if (!supabase || !areaToEdit || !editedAreaName.trim()) {
      toast.error('O nome da área não pode estar vazio.')
      return
    }
    setIsSubmittingEdit(true)
    const toastId = toast.loading('A guardar alterações...')

    const { error } = await supabase
      .from('responsible_areas')
      .update({ name: editedAreaName.trim() })
      .eq('id', areaToEdit.id)

    if (error) {
      toast.error(`Erro ao atualizar área: ${error.message}`, { id: toastId })
    } else {
      toast.success('Área atualizada com sucesso.', { id: toastId })
      setIsEditAreaDialogOpen(false)
      setAreaToEdit(null)
      await fetchResponsibleAreas()
    }
    setIsSubmittingEdit(false)
  }

  const handleDeleteArea = async (areaId: string) => {
    if (!supabase) return
    
    const { count: usersCount, error: usersError } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('responsibleAreaId', areaId)

    if (usersError) {
      toast.error('Erro ao verificar utilizadores associados.');
      return;
    }
    if (usersCount && usersCount > 0) {
      toast.error('Não é possível apagar a área, pois existem utilizadores associados a ela.');
      return;
    }

    const { count: docsCount, error: docsError } = await supabase
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .eq('responsibleAreaId', areaId)

    if (docsError) {
        toast.error('Erro ao verificar documentos associados.');
        return;
    }
    if (docsCount && docsCount > 0) {
        toast.error('Não é possível apagar a área, pois existem documentos associados a ela.');
        return;
    }
    
    const toastId = toast.loading('A apagar área...')

    const { error } = await supabase
      .from('responsible_areas')
      .delete()
      .eq('id', areaId)

    if (error) {
      toast.error(`Erro ao apagar área: ${error.message}`, { id: toastId })
    } else {
      toast.success('Área apagada com sucesso.', { id: toastId })
      await fetchResponsibleAreas()
    }
  }

  const handleAddDirectory = async () => {
    if (!supabase || !newDirectoryName.trim() || !session) {
      toast.error('O nome do diretório não pode estar vazio.')
      return
    }
    setIsSubmittingDirectory(true)
    const toastId = toast.loading('A adicionar diretório...')

    const { error } = await supabase
      .from('directories')
      .insert([{ 
        name: newDirectoryName.trim(),
        ownerId: session.user.id,
        parentId: newDirectoryParentId,
      }])

    if (error) {
      toast.error(`Erro ao adicionar diretório: ${error.message}`, { id: toastId })
    } else {
      toast.success('Diretório adicionado com sucesso.', { id: toastId })
      setNewDirectoryName('')
      setNewDirectoryParentId(null)
      setIsAddDirectoryDialogOpen(false)
      await fetchDirectories()
    }
    setIsSubmittingDirectory(false)
  }

  const handleEditDirectoryClick = (directory: Directory) => {
    setDirectoryToEdit(directory);
    setEditedDirectoryName(directory.name);
    setEditedDirectoryParentId(directory.parentId);
    setIsEditDirectoryDialogOpen(true);
  }

  const handleUpdateDirectory = async () => {
    if (!supabase || !directoryToEdit || !editedDirectoryName.trim()) {
      toast.error('O nome do diretório não pode estar vazio.')
      return
    }
    setIsSubmittingDirEdit(true)
    const toastId = toast.loading('A guardar alterações...')

    const { error } = await supabase
      .from('directories')
      .update({ 
        name: editedDirectoryName.trim(),
        parentId: editedDirectoryParentId
      })
      .eq('id', directoryToEdit.id)

    if (error) {
      toast.error(`Erro ao atualizar diretório: ${error.message}`, { id: toastId })
    } else {
      toast.success('Diretório atualizado com sucesso.', { id: toastId })
      setIsEditDirectoryDialogOpen(false)
      setDirectoryToEdit(null)
      await fetchDirectories()
    }
    setIsSubmittingDirEdit(false)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!currentUser) {
    return <div>Não foi possível carregar as definições.</div>
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Definições</h1>
        <p className="text-muted-foreground">
          Gerencie as configurações da sua conta e da aplicação.
        </p>
      </div>
      <Tabs defaultValue={isAdmin ? "areas" : "retention"} className="w-full">
        <TabsList>
          {isAdmin && (
             <TabsTrigger value="areas">Áreas Responsáveis</TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="directories">Diretórios</TabsTrigger>
          )}
          <TabsTrigger value="retention">Políticas de Retenção</TabsTrigger>
          <TabsTrigger value="notifications">Notificações</TabsTrigger>
        </TabsList>

        {isAdmin && (
          <TabsContent value="areas">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Gerir Áreas Responsáveis</CardTitle>
                  <CardDescription>
                    Adicione, edite ou remova as áreas responsáveis utilizadas no
                    sistema.
                  </CardDescription>
                </div>
                <Dialog
                  open={isAddAreaDialogOpen}
                  onOpenChange={setIsAddAreaDialogOpen}
                >
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Nova Área
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Adicionar Nova Área</DialogTitle>
                      <DialogDescription>
                        Insira o nome da nova área responsável.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                      <Label htmlFor="area-name">Nome da Área</Label>
                      <Input
                        id="area-name"
                        value={newAreaName}
                        onChange={(e) => setNewAreaName(e.target.value)}
                        placeholder="Ex: Contabilidade"
                      />
                    </div>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setIsAddAreaDialogOpen(false)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        onClick={handleAddArea}
                        disabled={isSubmittingArea}
                      >
                        {isSubmittingArea ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : null}
                        Adicionar
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome da Área</TableHead>
                      <TableHead className="text-right w-[100px]">
                        Ações
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {responsibleAreas.map((area) => (
                      <TableRow key={area.id}>
                        <TableCell className="font-medium">
                          {area.name}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEditAreaClick(area)}
                            className="hover:text-primary"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteArea(area.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}
         {isAdmin && (
          <TabsContent value="directories">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Gerir Diretórios</CardTitle>
                  <CardDescription>
                    Adicione ou edite a estrutura de pastas do arquivo.
                  </CardDescription>
                </div>
                <Dialog
                  open={isAddDirectoryDialogOpen}
                  onOpenChange={setIsAddDirectoryDialogOpen}
                >
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Novo Diretório
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Adicionar Novo Diretório</DialogTitle>
                      <DialogDescription>
                        Crie uma nova pasta no arquivo. Pode ser uma pasta de topo ou uma subpasta.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="dir-name" className="text-right">Nome</Label>
                        <Input
                          id="dir-name"
                          value={newDirectoryName}
                          onChange={(e) => setNewDirectoryName(e.target.value)}
                          placeholder="Ex: Contratos 2024"
                          className="col-span-3"
                        />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="dir-parent" className="text-right">Pasta Pai</Label>
                        <Select
                          onValueChange={(value) => setNewDirectoryParentId(value)}
                        >
                          <SelectTrigger id="dir-parent" className="col-span-3">
                            <SelectValue placeholder="Opcional: Selecione uma pasta pai" />
                          </SelectTrigger>
                          <SelectContent>
                             <SelectItem value="null">Nenhuma (Diretório de Topo)</SelectItem>
                             {directories.map((dir) => (
                               <SelectItem key={dir.id} value={dir.id}>
                                 {dir.name}
                               </SelectItem>
                             ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setIsAddDirectoryDialogOpen(false)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        onClick={handleAddDirectory}
                        disabled={isSubmittingDirectory}
                      >
                        {isSubmittingDirectory ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : null}
                        Adicionar
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                 <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome do Diretório</TableHead>
                      <TableHead>Pasta Pai</TableHead>
                      <TableHead className="text-right w-[100px]">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {directories.map((dir) => (
                      <TableRow key={dir.id}>
                        <TableCell className="font-medium flex items-center gap-2">
                           <Folder className="h-4 w-4 text-primary" /> {dir.name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                            {dir.parent?.name ?? 'N/A (Raiz)'}
                        </TableCell>
                        <TableCell className="text-right">
                           <Button variant="ghost" size="icon" className="hover:text-primary" onClick={() => handleEditDirectoryClick(dir)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}
        <TabsContent value="retention">
          <Card>
            <CardHeader>
              <CardTitle>Políticas de Retenção de Documentos</CardTitle>
              <CardDescription>
                Defina por quanto tempo os documentos serão mantidos no sistema
                antes de serem arquivados ou excluídos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4 rounded-md border p-4">
                <h3 className="font-medium">Documentos Concluídos</h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="completed-days">Tempo de retenção</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="completed-days"
                        type="number"
                        defaultValue="180"
                        className="w-24"
                      />
                      <span>dias</span>
                    </div>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="completed-action">Ação automática</Label>
                    <Select defaultValue="archive">
                      <SelectTrigger id="completed-action">
                        <SelectValue placeholder="Selecione uma ação" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="archive">
                          Arquivar automaticamente
                        </SelectItem>
                        <SelectItem value="delete">
                          Excluir permanentemente
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <div className="space-y-4 rounded-md border p-4">
                <h3 className="font-medium">Documentos Arquivados</h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="archived-days">Tempo de retenção</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="archived-days"
                        type="number"
                        defaultValue="365"
                        className="w-24"
                      />
                      <span>dias</span>
                    </div>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="archived-action">Ação automática</Label>
                    <Select defaultValue="delete">
                      <SelectTrigger id="archived-action">
                        <SelectValue placeholder="Selecione uma ação" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="delete">
                          Excluir permanentemente
                        </SelectItem>
                        <SelectItem value="none">Nenhuma ação</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="border-t px-6 py-4">
              <Button>Guardar Alterações</Button>
            </CardFooter>
          </Card>
        </TabsContent>
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notificações</CardTitle>
              <CardDescription>
                Configure como você recebe as notificações.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4 rounded-md border p-4">
                <h3 className="font-medium">Notificações por Email</h3>
                <div className="space-y-4">
                  <div className="flex flex-row items-center justify-between">
                    <Label
                      htmlFor="email-new-doc"
                      className="flex flex-col space-y-1"
                    >
                      <span>Novos documentos atribuídos</span>
                      <span className="font-normal leading-snug text-muted-foreground">
                        Receba um email quando um novo documento for atribuído a
                        si.
                      </span>
                    </Label>
                    <Switch id="email-new-doc" defaultChecked />
                  </div>
                  <div className="flex flex-row items-center justify-between">
                    <Label
                      htmlFor="email-deadline"
                      className="flex flex-col space-y-1"
                    >
                      <span>Prazos a expirar</span>
                      <span className="font-normal leading-snug text-muted-foreground">
                        Receba um email sobre documentos com prazo a expirar em
                        breve.
                      </span>
                    </Label>
                    <Switch id="email-deadline" defaultChecked />
                  </div>
                  <div className="flex flex-row items-center justify-between">
                    <Label
                      htmlFor="email-summary"
                      className="flex flex-col space-y-1"
                    >
                      <span>Resumo Semanal</span>
                      <span className="font-normal leading-snug text-muted-foreground">
                        Receba um resumo semanal da sua atividade e documentos
                        pendentes.
                      </span>
                    </Label>
                    <Switch id="email-summary" />
                  </div>
                </div>
              </div>
              <div className="space-y-4 rounded-md border p-4">
                <h3 className="font-medium">Notificações na Aplicação</h3>
                <div className="space-y-4">
                  <div className="flex flex-row items-center justify-between">
                    <Label
                      htmlFor="inapp-mentions"
                      className="flex flex-col space-y-1"
                    >
                      <span>Menções</span>
                      <span className="font-normal leading-snug text-muted-foreground">
                        Seja notificado quando alguém o mencionar num comentário.
                      </span>
                    </Label>
                    <Switch id="inapp-mentions" defaultChecked />
                  </div>
                  <div className="flex flex-row items-center justify-between">
                    <Label
                      htmlFor="inapp-status"
                      className="flex flex-col space-y-1"
                    >
                      <span>Alterações de Estado</span>
                      <span className="font-normal leading-snug text-muted-foreground">
                        Seja notificado quando o estado de um documento seu for
                        alterado.
                      </span>
                    </Label>
                    <Switch id="inapp-status" defaultChecked />
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="border-t px-6 py-4">
              <Button>Guardar Alterações</Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
      
      {/* Edit Area Dialog */}
      <Dialog open={isEditAreaDialogOpen} onOpenChange={setIsEditAreaDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Área Responsável</DialogTitle>
            <DialogDescription>
              Altere o nome da área selecionada.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="edit-area-name">Nome da Área</Label>
            <Input
              id="edit-area-name"
              value={editedAreaName}
              onChange={(e) => setEditedAreaName(e.target.value)}
              placeholder="Ex: Contabilidade"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsEditAreaDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button onClick={handleUpdateArea} disabled={isSubmittingEdit}>
              {isSubmittingEdit ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Guardar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Directory Dialog */}
      <Dialog open={isEditDirectoryDialogOpen} onOpenChange={setIsEditDirectoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Diretório</DialogTitle>
            <DialogDescription>
              Altere o nome ou a pasta pai do diretório.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-dir-name" className="text-right">Nome</Label>
              <Input
                id="edit-dir-name"
                value={editedDirectoryName}
                onChange={(e) => setEditedDirectoryName(e.target.value)}
                placeholder="Ex: Contratos 2024"
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-dir-parent" className="text-right">Pasta Pai</Label>
              <Select
                value={editedDirectoryParentId ?? "null"}
                onValueChange={(value) => setEditedDirectoryParentId(value === "null" ? null : value)}
              >
                <SelectTrigger id="edit-dir-parent" className="col-span-3">
                  <SelectValue placeholder="Opcional: Selecione uma pasta pai" />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="null">Nenhuma (Diretório de Topo)</SelectItem>
                   {directories.filter(d => d.id !== directoryToEdit?.id).map((dir) => (
                     <SelectItem key={dir.id} value={dir.id}>
                       {dir.name}
                     </SelectItem>
                   ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsEditDirectoryDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleUpdateDirectory}
              disabled={isSubmittingDirEdit}
            >
              {isSubmittingDirEdit ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Guardar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

    