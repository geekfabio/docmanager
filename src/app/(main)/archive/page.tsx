
'use client'

import { useState, useEffect, useMemo } from 'react'
import DirectoryTree from '@/components/directory-tree'
import { useSupabase } from '@/lib/supabase/provider'
import type { Directory, Document } from '@/lib/types'
import { Loader2 } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

const buildTree = (directories: Directory[], documents: Document[]): Directory[] => {
  const tree: Directory[] = []
  const map: { [key: string]: Directory } = {}

  // Initialize directories with children and documents arrays
  directories.forEach((dir) => {
    map[dir.id] = { ...dir, children: [], documents: [] }
  })
  
  // Place documents in their respective directories
  documents.forEach((doc) => {
    if (doc.directoryId && map[doc.directoryId]) {
      map[doc.directoryId].documents?.push(doc)
    }
  })

  // Build the directory hierarchy
  directories.forEach((dir) => {
    const mappedDir = map[dir.id]
    if (dir.parentId && map[dir.parentId]) {
      map[dir.parentId].children?.push(mappedDir)
    } else {
      tree.push(mappedDir)
    }
  })

  return tree
}


export default function ArchivePage() {
  const { supabase, session } = useSupabase()
  const [flatDirectories, setFlatDirectories] = useState<Directory[]>([]);
  const [archivedDocuments, setArchivedDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchArchiveData = async () => {
      if (!supabase || !session) return
      setIsLoading(true)

       // Fetch directories owned by the user
       const dirPromise = supabase
          .from('directories')
          .select('*')
          .eq('ownerId', session.user.id)
          .order('name');
      
       // Fetch archived documents owned by the user
       const docPromise = supabase
          .from('documents')
          .select('*')
          .eq('ownerId', session.user.id)
          .eq('currentStatus', 'Arquivado');
      
      const [{ data: dirData, error: dirError }, { data: docData, error: docError }] = await Promise.all([dirPromise, docPromise]);
      
      if (dirError) {
        console.error("Error fetching directories", dirError);
      } else {
        setFlatDirectories(dirData || []);
      }

      if (docError) {
        console.error("Error fetching archived documents", docError);
      } else {
        setArchivedDocuments(docData || []);
      }

      setIsLoading(false)
    }

    fetchArchiveData()
  }, [supabase, session])

  const directoryTree = useMemo(() => {
    if (!flatDirectories || !archivedDocuments) return []
    return buildTree(flatDirectories, archivedDocuments)
  }, [flatDirectories, archivedDocuments])


  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex justify-center items-center p-8">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )
    }
    if (!directoryTree || directoryTree.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <p className="text-muted-foreground">
            Não existem diretórios criados. Comece por adicionar um.
          </p>
        </div>
      )
    }
    return <DirectoryTree directories={directoryTree} showDocuments={true} />
  }

  return (
    <div className="flex flex-col gap-6">
       <div>
        <h1 className="text-3xl font-bold tracking-tight">Arquivo Central</h1>
        <p className="text-muted-foreground">
          Navegue e organize a estrutura de diretórios e ficheiros.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Explorador de Diretórios</CardTitle>
          <CardDescription>
            Visão geral de toda a estrutura de pastas e documentos arquivados.
          </CardDescription>
        </CardHeader>
        <CardContent>{renderContent()}</CardContent>
      </Card>
    </div>
  )
}
