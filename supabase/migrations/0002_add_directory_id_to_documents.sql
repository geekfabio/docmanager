-- Adiciona a coluna 'directoryId' à tabela de documentos, se ela não existir.
ALTER TABLE public.documents
ADD COLUMN IF NOT EXISTS "directoryId" uuid;

-- Remove a restrição de chave estrangeira antiga, se ela existir, para evitar conflitos.
ALTER TABLE public.documents
DROP CONSTRAINT IF EXISTS "documents_directoryid_fkey";

-- Adiciona a restrição de chave estrangeira para ligar 'directoryId' à tabela 'directories'.
-- ON DELETE SET NULL significa que se um diretório for apagado, o documento ficará sem diretório (órfão),
-- em vez de ser apagado em cascata.
ALTER TABLE public.documents
ADD CONSTRAINT "documents_directoryid_fkey" FOREIGN KEY ("directoryId") REFERENCES public.directories (id) ON DELETE
SET NULL;
