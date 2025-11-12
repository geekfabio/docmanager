
'use client'

import {
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarFooter,
  SidebarSeparator,
} from '@/components/ui/sidebar'
import { Archive, File, FileText, Home, Settings, Users, Loader2, Files } from 'lucide-react'
import Link from 'next/link'
import DirectoryTree from './directory-tree'
import { usePathname } from 'next/navigation'
import { useSupabase } from '@/lib/supabase/provider'
import type { Directory, Document, User } from '@/lib/types'
import { useMemo, useState, useEffect } from 'react'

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


export default function SidebarNav() {
  const pathname = usePathname()
  const { supabase, session } = useSupabase()
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [flatDirectories, setFlatDirectories] = useState<Directory[]>([]);
  const [archivedDocuments, setArchivedDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const canManageUsers = useMemo(() => {
    if (!currentUser) return false
    return (
      currentUser.role === 'Administrador' ||
      currentUser.role === 'Gestor documental'
    )
  }, [currentUser])

  useEffect(() => {
    const fetchData = async () => {
        if (!session || !supabase) return;
        setIsLoading(true);

        // Fetch user role
        const userPromise = supabase
            .from('users')
            .select('role')
            .eq('id', session.user.id)
            .single();

        // Fetch directories
        const dirPromise = supabase
            .from('directories')
            .select('*')
            .eq('ownerId', session.user.id);

        // Fetch archived documents
        const docPromise = supabase
            .from('documents')
            .select('id, title, directoryId')
            .eq('ownerId', session.user.id)
            .eq('currentStatus', 'Arquivado');
            
        const [
            { data: userData, error: userError },
            { data: dirData, error: dirError },
            { data: docData, error: docError }
        ] = await Promise.all([userPromise, dirPromise, docPromise]);
        
        if (userError) console.error("Error fetching user role", userError);
        else setCurrentUser(userData);

        if (dirError) console.error("Error fetching directories", dirError);
        else setFlatDirectories(dirData || []);

        if (docError) console.error("Error fetching archived documents", docError);
        else setArchivedDocuments(docData as Document[] || []);
        
        setIsLoading(false);
    }
    fetchData();
  }, [session, supabase]);


  const directoryTree = useMemo(() => {
    if (!flatDirectories || !archivedDocuments) return []
    return buildTree(flatDirectories, archivedDocuments)
  }, [flatDirectories, archivedDocuments])

  return (
    <>
      <SidebarHeader>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <FileText className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="text-lg font-semibold tracking-tight">
            <span className="text-primary">Doc</span>
            <span>Manager</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="p-0">
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={pathname === '/'}>
                <Link href="/">
                  <Home />
                  <span>Painel Principal</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/documents')}
              >
                <Link href="/documents">
                  <File />
                  <span>Documentos</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/files')}
              >
                <Link href="/files">
                  <Files />
                  <span>Ficheiros</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/archive')}
              >
                <Link href="/archive">
                  <Archive />
                  <span>Arquivo</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel>Diretórios</SidebarGroupLabel>
          <div className="px-2">
            {isLoading ? <Loader2 className="h-6 w-6 animate-spin mx-auto"/> : <DirectoryTree directories={directoryTree} showDocuments={true} />}
          </div>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          {canManageUsers && (
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/users')}
              >
                <Link href="/users">
                  <Users />
                  <span>Utilizadores</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={pathname.startsWith('/settings')}
            >
              <Link href="/settings">
                <Settings />
                <span>Definições</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  )
}
