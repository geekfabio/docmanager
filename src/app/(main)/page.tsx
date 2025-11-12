
'use client'

import { useMemo, useState, useEffect } from 'react'
import {
  Activity,
  Archive,
  CheckCircle2,
  Loader2,
  Inbox,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import NewDocumentButton from '@/components/new-document-button'
import { useSupabase } from '@/lib/supabase/provider'
import type { Document } from '@/lib/types'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { Bar, BarChart, XAxis, YAxis } from 'recharts'
import type { ChartConfig } from '@/components/ui/chart'

export default function DashboardPage() {
  const { supabase, session } = useSupabase()
  const [documents, setDocuments] = useState<Document[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchDocuments = async () => {
      if (!supabase || !session) return
      setIsLoading(true)

      const { data, error } = await supabase
        .from('documents')
        .select('currentStatus')
        .eq('ownerId', session.user.id)

      if (error) {
        console.error('Error fetching documents:', error)
      } else {
        setDocuments(data || [])
      }
      setIsLoading(false)
    }

    fetchDocuments()

    const channel = supabase
      .channel('realtime documents')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'documents',
        },
        () => {
          fetchDocuments() // Refetch all on any change
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, session])

  const receivedCount = useMemo(
    () => documents.filter((d) => d.currentStatus === 'Recebido').length,
    [documents]
  )
  const inTreatmentCount = useMemo(
    () => documents.filter((d) => d.currentStatus === 'Em Tratamento').length,
    [documents]
  )
  const completedCount = useMemo(
    () => documents.filter((d) => d.currentStatus === 'Concluído').length,
    [documents]
  )
  const archivedCount = useMemo(
    () => documents.filter((d) => d.currentStatus === 'Arquivado').length,
    [documents]
  )

  const chartData = useMemo(() => {
    return [
      {
        status: 'Recebidos',
        total: receivedCount,
        fill: 'hsl(var(--chart-2))',
      },
      {
        status: 'Em Tratamento',
        total: inTreatmentCount,
        fill: 'hsl(var(--chart-4))',
      },
      {
        status: 'Concluídos',
        total: completedCount,
        fill: 'hsl(var(--chart-5))',
      },
      {
        status: 'Arquivados',
        total: archivedCount,
        fill: 'hsl(var(--muted))',
      },
    ]
  }, [receivedCount, inTreatmentCount, completedCount, archivedCount])

  const chartConfig = {
    total: {
      label: 'Total',
    },
    received: {
      label: 'Recebidos',
      color: 'hsl(var(--chart-2))',
    },
    in_treatment: {
      label: 'Em Tratamento',
      color: 'hsl(var(--chart-4))',
    },
    completed: {
      label: 'Concluídos',
      color: 'hsl(var(--chart-5))',
    },
    archived: {
      label: 'Arquivados',
      color: 'hsl(var(--muted))',
    },
  } satisfies ChartConfig

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Painel Principal</h1>
        <div className="ml-auto flex items-center gap-2">
          <NewDocumentButton />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Documentos Recebidos
            </CardTitle>
            <Inbox className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{receivedCount}</div>
            <p className="text-xs text-muted-foreground">
              A aguardar tratamento
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Em Tratamento
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inTreatmentCount}</div>
            <p className="text-xs text-muted-foreground">
              Processamento em curso
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Concluídos</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">
              Processos finalizados
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Arquivados</CardTitle>
            <Archive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{archivedCount}</div>
            <p className="text-xs text-muted-foreground">
              Guardados para referência futura
            </p>
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Visão Geral dos Documentos</CardTitle>
            <CardDescription>
              Distribuição de documentos por estado atual.
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <ChartContainer config={chartConfig} className="h-[300px] w-full">
              <BarChart
                accessibilityLayer
                data={chartData}
                margin={{
                  top: 20,
                  right: 20,
                  bottom: 20,
                  left: 20,
                }}
              >
                <XAxis
                  dataKey="status"
                  stroke="#888888"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#888888"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `${value}`}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Bar dataKey="total" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

    