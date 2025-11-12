
'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import DocumentTable from '@/components/document-table'
import NewDocumentButton from '@/components/new-document-button'
import { ListFilter, Loader2 } from 'lucide-react'
import { useSupabase } from '@/lib/supabase/provider'
import type { Document } from '@/lib/types'

export default function DocumentsPage() {
  const { supabase, session } = useSupabase()
  const [documents, setDocuments] = useState<Document[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchDocuments = async () => {
      if (!supabase || !session) return;
      setIsLoading(true);

      const { data, error } = await supabase
        .from('documents')
        .select('*, responsible_areas ( name )')
        .eq('ownerId', session.user.id)
        .order('createdAt', { ascending: false });

      if (error) {
        console.error("Error fetching documents:", error);
      } else {
        setDocuments(data as Document[] || []);
      }
      setIsLoading(false);
    };

    fetchDocuments();

    const channel = supabase.channel('realtime documents')
    .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'documents'
    }, () => {
        fetchDocuments(); // Refetch all on any change
    })
    .subscribe();

    return () => {
        supabase.removeChannel(channel);
    }
  }, [supabase, session]);

  const received = useMemo(() => documents.filter(d => d.currentStatus === 'Recebido'), [documents]);
  const inTreatment = useMemo(() => documents.filter(d => d.currentStatus === 'Em Tratamento'), [documents]);
  const completed = useMemo(() => documents.filter(d => d.currentStatus === 'Concluído'), [documents]);
  const archived = useMemo(() => documents.filter(d => d.currentStatus === 'Arquivado'), [documents]);

  const renderContent = (docs: Document[], loading: boolean) => {
    if (loading) {
      return (
        <div className="flex justify-center items-center p-8">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )
    }
    if (!docs || docs.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <p className="text-muted-foreground">
            Não existem documentos nesta categoria.
          </p>
        </div>
      )
    }
    return <DocumentTable documents={docs} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Documentos</h1>
        <div className="ml-auto flex items-center gap-2">
          <NewDocumentButton />
        </div>
      </div>
      <Tabs defaultValue="all">
        <div className="flex items-center">
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="received">Recebidos</TabsTrigger>
            <TabsTrigger value="in_treatment">Em Tratamento</TabsTrigger>
            <TabsTrigger value="completed">Concluídos</TabsTrigger>
            <TabsTrigger value="archived">Arquivados</TabsTrigger>
          </TabsList>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <ListFilter className="h-3.5 w-3.5" />
                  <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                    Filtro
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Filtrar por</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked>
                  Prioridade
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem>
                  Data de Entrada
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>Todos os Documentos</CardTitle>
              <CardDescription>
                Visão geral de todos os seus documentos registados.
              </CardDescription>
            </CardHeader>
            <CardContent>{renderContent(documents, isLoading)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="received">
          <Card>
            <CardHeader>
              <CardTitle>Documentos Recebidos</CardTitle>
              <CardDescription>
                Documentos que acabaram de entrar no sistema.
              </CardDescription>
            </CardHeader>
            <CardContent>{renderContent(received, isLoading)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="in_treatment">
          <Card>
            <CardHeader>
              <CardTitle>Documentos Em Tratamento</CardTitle>
              <CardDescription>
                Documentos que estão a ser processados.
              </CardDescription>
            </CardHeader>
            <CardContent>{renderContent(inTreatment, isLoading)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="completed">
          <Card>
            <CardHeader>
              <CardTitle>Documentos Concluídos</CardTitle>
              <CardDescription>
                Documentos cujo tratamento foi finalizado.
              </CardDescription>
            </CardHeader>
            <CardContent>{renderContent(completed, isLoading)}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="archived">
          <Card>
            <CardHeader>
              <CardTitle>Documentos Arquivados</CardTitle>
              <CardDescription>
                Documentos que foram movidos para o arquivo definitivo.
              </CardDescription>
            </CardHeader>
            <CardContent>{renderContent(archived, isLoading)}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

    