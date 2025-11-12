'use client'

import Link from 'next/link'
import { PlusCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function NewDocumentButton() {
  return (
    <Button asChild>
      <Link href="/documents/new">
        <PlusCircle className="mr-2 h-4 w-4" />
        Registar Documento
      </Link>
    </Button>
  )
}
