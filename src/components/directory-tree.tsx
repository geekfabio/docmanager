
'use client'

import type { Directory } from '@/lib/types'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Folder, ChevronRight, FolderOpen, FileText } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import Link from 'next/link'

type DirectoryTreeProps = {
  directories: Directory[]
  showDocuments?: boolean
}

function DirectoryNode({ directory, showDocuments }: { directory: Directory, showDocuments?: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const hasChildren = (directory.children && directory.children.length > 0) || (showDocuments && directory.documents && directory.documents.length > 0)

  if (!hasChildren) {
    return (
      <div className="flex w-full items-center gap-2 rounded-md p-1.5 text-sm text-left hover:bg-sidebar-accent">
        <span className="w-4"></span>
        <Folder className="h-4 w-4 shrink-0" />
        <span className="truncate">{directory.name}</span>
      </div>
    )
  }

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md p-1.5 text-sm text-left hover:bg-sidebar-accent group">
        <ChevronRight
          className={cn(
            'h-4 w-4 shrink-0 transition-transform duration-200',
            isOpen && 'rotate-90'
          )}
        />
        {isOpen ? (
          <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
        ) : (
          <Folder className="h-4 w-4 shrink-0" />
        )}
        <span className="truncate">{directory.name}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="pl-4 pt-1">
        {directory.children && <DirectoryTree directories={directory.children} showDocuments={showDocuments} />}
        {showDocuments && directory.documents && directory.documents.map(doc => (
            <Link href={`/documents/${doc.id}`} key={doc.id} className="flex w-full items-center gap-2 rounded-md p-1.5 text-sm text-left hover:bg-sidebar-accent">
                <span className="w-4"></span>
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{doc.title}</span>
            </Link>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

export default function DirectoryTree({ directories, showDocuments = false }: DirectoryTreeProps) {
  return (
    <div className="space-y-1">
      {directories.map((dir) => (
        <DirectoryNode key={dir.id} directory={dir} showDocuments={showDocuments}/>
      ))}
    </div>
  )
}

    