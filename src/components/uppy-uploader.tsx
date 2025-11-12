
'use client'

import React, { useState, useEffect } from 'react'
import Uppy from '@uppy/core'
import { Dashboard } from '@uppy/react'
import Tus from '@uppy/tus'
import type { UppyFile } from '@uppy/core'
import { format } from 'date-fns'
import { useSupabase } from '@/lib/supabase/provider'
import toast from 'react-hot-toast'

import '@uppy/core/css/style.min.css'
import '@uppy/dashboard/css/style.min.css'

interface UppyUploaderProps {
  onUploadComplete: (files: UppyFile[]) => void
  onError?: (error: Error) => void
}

const UppyUploader: React.FC<UppyUploaderProps> = ({
  onUploadComplete,
  onError,
}) => {
  const { supabase } = useSupabase()
  const [uppy, setUppy] = useState<Uppy | null>(null)

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const BUCKET_NAME = 'docs'

  useEffect(() => {
    if (typeof window === 'undefined' || !supabaseUrl || !supabaseAnonKey || !supabase) {
      return
    }

    const uppyInstance = new Uppy({
      autoProceed: false,
      restrictions: {
        maxFileSize: 10 * 1024 * 1024, // 10 MB
        allowedFileTypes: ['.pdf', '.docx', '.jpg', '.jpeg', '.png'],
        maxNumberOfFiles: 5,
      },
    })

    const setupTus = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || supabaseAnonKey;

      uppyInstance.use(Tus, {
        endpoint: `${supabaseUrl}/storage/v1/upload/resumable`,
        headers: {
          authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey,
        },
        chunkSize: 6 * 1024 * 1024,
        allowedMetaFields: [
          'bucketName',
          'objectName',
          'contentType',
          'cacheControl',
        ],
      })
    }
    
    setupTus();

    uppyInstance.on('file-added', (file: UppyFile) => {
      const protocolDate = format(new Date(), 'yyyyMMdd')
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`
      const objectName = `${protocolDate}-${uniqueSuffix}-${file.name}`

      uppyInstance.setFileMeta(file.id, {
        bucketName: BUCKET_NAME,
        objectName: objectName,
        contentType: file.type || 'application/octet-stream',
        cacheControl: '3600',
      })
    })

    uppyInstance.on('complete', (result: { successful: UppyFile[], failed: UppyFile[] }) => {
      if (result.successful.length > 0) {
        const successfulFiles = result.successful.map((file) => {
          const { data } = supabase.storage
            .from(file.meta.bucketName as string)
            .getPublicUrl(file.meta.objectName as string)

          return {
            ...file,
            uploadURL: data.publicUrl,
          }
        })
        onUploadComplete(successfulFiles)
        setTimeout(() => uppyInstance.cancelAll(), 1500)
      }

      if (result.failed.length > 0) {
        console.error('Upload failed for files:', result.failed)
        result.failed.forEach((file) => {
          if (file.error) {
            onError?.(
              new Error(`Upload failed for ${file.name}: ${file.error}`)
            )
          }
        })
      }
    })

    uppyInstance.on('upload-error', (file: UppyFile | undefined, error: Error) => {
      const fileName = file ? file.name : 'unknown file'
      console.error(`Upload error for ${fileName}:`, error)
      onError?.(new Error(`Upload failed for ${fileName}: ${error.message}`))
    })

    uppyInstance.on('restriction-failed', (file: UppyFile, error: Error) => {
      const errorMsg = `File ${file.name} cannot be added: ${error.message}`
      console.warn(errorMsg)
      toast.error(errorMsg);
    })

    setUppy(uppyInstance)

    return () => {
      if (uppyInstance) {
        uppyInstance.destroy()
      }
    }
  }, [supabase, supabaseUrl, supabaseAnonKey, onUploadComplete, onError]);

  if (!supabaseUrl || !supabaseAnonKey) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
        <strong>Configuration Error:</strong> Supabase environment variables not
        found.
      </div>
    )
  }

  if (!uppy) {
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-800">
        Loading uploader...
      </div>
    )
  }

  return (
    <div className="uppy-container">
      <Dashboard
        uppy={uppy}
        proudlyDisplayPoweredByUppy={false}
        theme="light"
        note="Supported files: PDF, DOCX, JPG, PNG. Max size: 10MB. Max 5 files."
        height={400}
        width="100%"
        showRemoveButtonAfterComplete={true}
        showProgressDetails={true}
        hideUploadButton={false}
        hideCancelButton={false}
        locale={{
          strings: {
            dropPasteFiles: 'Drag and drop files here or %{browse}',
            youCanOnlyUploadFileTypes: 'You can only upload: %{types}',
            exceedsSize: 'This file exceeds maximum allowed size of %{size}',
            youCanOnlyUploadX: 'You can only upload %{smart_count} file',
            youCanOnlyUploadXPlural:
              'You can only upload %{smart_count} files',
          },
        }}
      />
    </div>
  )
}

export default UppyUploader
