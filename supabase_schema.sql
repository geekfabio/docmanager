-- Apagar tabelas existentes para garantir um estado limpo
DROP TABLE IF EXISTS public.action_history CASCADE;
DROP TABLE IF EXISTS public.documents CASCADE;
DROP TABLE IF EXISTS public.directories CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;
DROP TABLE IF EXISTS public.responsible_areas CASCADE;

-- Apagar tipos ENUM existentes para garantir um estado limpo
DROP TYPE IF EXISTS public.document_status;
DROP TYPE IF EXISTS public.document_priority;
DROP TYPE IF EXISTS public.user_role;


-- Criar tipos ENUM para status e prioridade
CREATE TYPE public.document_status AS ENUM ('Recebido', 'Em Tratamento', 'Concluído', 'Arquivado');
CREATE TYPE public.document_priority AS ENUM ('Baixa', 'Média', 'Alta', 'Urgente');
CREATE TYPE public.user_role AS ENUM ('Administrador', 'Gestor documental', 'Editor', 'Leitor');


-- Tabela para Áreas Responsáveis
CREATE TABLE public.responsible_areas (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL,
    createdAt timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT responsible_areas_pkey PRIMARY KEY (id)
);
-- Ativar RLS para areas
ALTER TABLE public.responsible_areas ENABLE ROW LEVEL SECURITY;
-- Políticas para Áreas
CREATE POLICY "Allow all read access" ON public.responsible_areas FOR SELECT USING (true);
CREATE POLICY "Allow admin to manage" ON public.responsible_areas FOR ALL USING (
  (SELECT role FROM public.users WHERE id = auth.uid()) = 'Administrador'
);

-- Tabela para Utilizadores (Perfis)
CREATE TABLE public.users (
    id uuid NOT NULL,
    name text,
    email text,
    role user_role NOT NULL DEFAULT 'Leitor',
    avatarUrl text,
    responsibleAreaId uuid,
    CONSTRAINT users_pkey PRIMARY KEY (id),
    CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE,
    CONSTRAINT users_responsibleareaid_fkey FOREIGN KEY (responsibleAreaId) REFERENCES public.responsible_areas(id) ON DELETE SET NULL
);
-- Ativar RLS para utilizadores
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
-- Políticas para Utilizadores
CREATE POLICY "Allow users to read their own profile" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Allow authenticated users to read profiles" ON public.users FOR SELECT USING ( auth.role() = 'authenticated' );
CREATE POLICY "Allow users to update their own profile" ON public.users FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Allow admin to manage users" ON public.users FOR ALL USING (
  (SELECT role FROM public.users WHERE id = auth.uid()) = 'Administrador'
);

-- Função para criar um perfil de utilizador automaticamente
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, name, email, avatarUrl, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url',
    'Leitor' -- Default role
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- Trigger para a função
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- Tabela para Diretórios
CREATE TABLE public.directories (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    createdAt timestamp with time zone NOT NULL DEFAULT now(),
    name text NOT NULL,
    parentId uuid,
    ownerId uuid NOT NULL,
    CONSTRAINT directories_pkey PRIMARY KEY (id),
    CONSTRAINT directories_parentId_fkey FOREIGN KEY (parentId) REFERENCES public.directories(id) ON DELETE CASCADE,
    CONSTRAINT directories_ownerId_fkey FOREIGN KEY (ownerId) REFERENCES auth.users(id) ON DELETE CASCADE
);
-- Ativar RLS para Diretórios
ALTER TABLE public.directories ENABLE ROW LEVEL SECURITY;
-- Políticas para Diretórios
CREATE POLICY "Allow owner to manage directories" ON public.directories FOR ALL
    USING (auth.uid() = ownerId)
    WITH CHECK (auth.uid() = ownerId);
CREATE POLICY "Allow authenticated users to read all directories" ON public.directories FOR SELECT
    USING (auth.role() = 'authenticated');


-- Tabela de Documentos
CREATE TABLE public.documents (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    createdAt timestamp with time zone NOT NULL DEFAULT now(),
    updatedAt timestamp with time zone,
    title text NOT NULL,
    details text,
    sender text NOT NULL,
    entryDate timestamp with time zone NOT NULL,
    currentStatus document_status NOT NULL,
    priority document_priority NOT NULL,
    responsibleAreaId uuid NOT NULL,
    protocolNumber text NOT NULL,
    fileUrl text,
    fileName text,
    fileSize numeric,
    documentType text,
    ownerId uuid NOT NULL,
    directoryId uuid,
    CONSTRAINT documents_pkey PRIMARY KEY (id),
    CONSTRAINT documents_ownerid_fkey FOREIGN KEY (ownerId) REFERENCES auth.users(id) ON DELETE CASCADE,
    CONSTRAINT documents_responsibleareaid_fkey FOREIGN KEY (responsibleAreaId) REFERENCES public.responsible_areas(id) ON DELETE RESTRICT,
    CONSTRAINT documents_directoryid_fkey FOREIGN KEY (directoryId) REFERENCES public.directories(id) ON DELETE SET NULL
);
-- Ativar RLS para Documentos
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
-- Políticas para Documentos
CREATE POLICY "Allow full access to document owner" ON public.documents FOR ALL
    USING (auth.uid() = ownerId)
    WITH CHECK (auth.uid() = ownerId);
CREATE POLICY "Allow members of the same responsible area to view" ON public.documents FOR SELECT
    USING (
        responsibleAreaId IN (
            SELECT responsibleAreaId FROM public.users WHERE id = auth.uid()
        )
    );


-- Tabela de Histórico de Ações
CREATE TABLE public.action_history (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    createdAt timestamp with time zone NOT NULL DEFAULT now(),
    documentId uuid NOT NULL,
    userId uuid NOT NULL,
    actionType text NOT NULL,
    timestamp timestamp with time zone NOT NULL,
    comment text,
    CONSTRAINT action_history_pkey PRIMARY KEY (id),
    CONSTRAINT action_history_documentid_fkey FOREIGN KEY (documentId) REFERENCES public.documents(id) ON DELETE CASCADE
);
-- Ativar RLS para Histórico
ALTER TABLE public.action_history ENABLE ROW LEVEL SECURITY;
-- Políticas para Histórico
CREATE POLICY "Allow document viewers to see history" ON public.action_history FOR SELECT
    USING (
        documentId IN (SELECT id FROM public.documents) -- If user can see document, they can see history
    );
CREATE POLICY "Allow authenticated users to insert history" ON public.action_history FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');
    
-- Adicionar a relação correta entre action_history e auth.users
ALTER TABLE public.action_history DROP CONSTRAINT IF EXISTS "action_history_userId_fkey";
ALTER TABLE public.action_history ADD CONSTRAINT "action_history_userId_fkey" FOREIGN KEY (userId) REFERENCES auth.users(id) ON DELETE SET NULL;

-- Configurar o bucket de armazenamento de ficheiros
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('docs', 'docs', true, 10485760, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;
-- Políticas para o bucket
CREATE POLICY "Allow authenticated users to upload" ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'docs');
CREATE POLICY "Allow anyone to view public files" ON storage.objects FOR SELECT
  USING (bucket_id = 'docs' AND (storage.foldername(name))[1] <> 'private');
CREATE POLICY "Allow authenticated users to manage their own files" ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'docs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Inserir dados iniciais para áreas responsáveis
INSERT INTO public.responsible_areas (name) VALUES
    ('Financeiro'),
    ('Recursos Humanos'),
    ('Jurídico'),
    ('Comercial')
ON CONFLICT DO NOTHING;

-- Função para obter detalhes completos do documento
CREATE OR REPLACE FUNCTION public.get_document_details(doc_id uuid)
RETURNS json
LANGUAGE plpgsql
AS $$
DECLARE
    result json;
BEGIN
    SELECT
        json_build_object(
            'document', row_to_json(d),
            'history', COALESCE(h.history_agg, '[]'::json)
        )
    INTO result
    FROM (
        SELECT
            doc.*,
            ra.name as "responsibleAreaName"
        FROM documents doc
        LEFT JOIN responsible_areas ra ON doc.responsibleAreaId = ra.id
        WHERE doc.id = doc_id
    ) d
    LEFT JOIN (
        SELECT
            ah.documentId,
            json_agg(
                json_build_object(
                    'id', ah.id,
                    'actionType', ah.actionType,
                    'timestamp', ah.timestamp,
                    'comment', ah.comment,
                    'userName', u.name
                ) ORDER BY ah.timestamp DESC
            ) as history_agg
        FROM action_history ah
        LEFT JOIN users u ON ah.userId = u.id
        WHERE ah.documentId = doc_id
        GROUP BY ah.documentId
    ) h ON d.id = h.documentId;

    RETURN result;
END;
$$;
