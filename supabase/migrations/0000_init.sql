
-- Drop tables if they exist
DROP TABLE IF EXISTS public.action_history;
DROP TABLE IF EXISTS public.documents;
DROP TABLE IF EXISTS public.directories;
DROP TABLE IF EXISTS public.responsible_areas;
DROP TABLE IF EXISTS public.users;

-- Create responsible_areas table
CREATE TABLE public.responsible_areas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
    name TEXT NOT NULL UNIQUE
);
-- RLS for responsible_areas
ALTER TABLE public.responsible_areas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow admins full access to responsible areas"
  ON public.responsible_areas
  FOR ALL
  USING ( (SELECT role FROM public.users WHERE id = auth.uid()) = 'Administrador' )
  WITH CHECK ( (SELECT role FROM public.users WHERE id = auth.uid()) = 'Administrador' );
CREATE POLICY "Allow authenticated users to read responsible areas"
  ON public.responsible_areas
  FOR SELECT
  USING ( auth.role() = 'authenticated' );


-- Create users table
CREATE TABLE public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    "avatarUrl" TEXT,
    role TEXT NOT NULL DEFAULT 'Leitor',
    "responsibleAreaId" UUID REFERENCES public.responsible_areas(id) ON DELETE SET NULL
);
-- RLS for users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow users to read their own profile"
  ON public.users
  FOR SELECT
  USING ( auth.uid() = id );
CREATE POLICY "Allow users to update their own profile"
  ON public.users
  FOR UPDATE
  USING ( auth.uid() = id )
  WITH CHECK ( auth.uid() = id );
CREATE POLICY "Allow authenticated users to read profiles"
  ON public.users
  FOR SELECT
  USING ( auth.role() = 'authenticated' );


-- Create directories table
CREATE TABLE public.directories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
    name TEXT NOT NULL,
    "parentId" UUID REFERENCES public.directories(id) ON DELETE CASCADE,
    "ownerId" UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);
-- RLS for directories
ALTER TABLE public.directories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow owners to manage their directories"
  ON public.directories
  FOR ALL
  USING ( auth.uid() = "ownerId" )
  WITH CHECK ( auth.uid() = "ownerId" );


-- Create documents table
CREATE TABLE public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updatedAt" TIMESTAMPTZ,
    title TEXT NOT NULL,
    details TEXT,
    sender TEXT NOT NULL,
    "entryDate" TIMESTAMPTZ NOT NULL,
    "currentStatus" TEXT NOT NULL,
    priority TEXT NOT NULL,
    "responsibleAreaId" UUID REFERENCES public.responsible_areas(id) ON DELETE SET NULL,
    "protocolNumber" TEXT NOT NULL UNIQUE,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "fileSize" BIGINT,
    "documentType" TEXT,
    "ownerId" UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    "directoryId" UUID REFERENCES public.directories(id) ON DELETE SET NULL
);
-- RLS for documents
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow owners to manage their documents"
  ON public.documents
  FOR ALL
  USING ( auth.uid() = ownerId )
  WITH CHECK ( auth.uid() = ownerId );
CREATE POLICY "Allow users in the same responsible area to view documents"
  ON public.documents
  FOR SELECT
  USING ( "responsibleAreaId" IN (
    SELECT "responsibleAreaId" FROM public.users WHERE id = auth.uid()
  ));

-- Create action_history table
CREATE TABLE public.action_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "documentId" UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    "userId" UUID NOT NULL,
    "actionType" TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    comment TEXT
);
-- RLS for action_history
ALTER TABLE public.action_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow users to view history of documents they can access"
  ON public.action_history
  FOR SELECT
  USING (
    "documentId" IN (
      SELECT id FROM public.documents WHERE "ownerId" = auth.uid() OR "responsibleAreaId" IN (
        SELECT "responsibleAreaId" FROM public.users WHERE id = auth.uid()
      )
    )
  );
CREATE POLICY "Allow users to insert history for documents they own"
    ON public.action_history
    FOR INSERT
    WITH CHECK ( "documentId" IN (SELECT id FROM public.documents WHERE "ownerId" = auth.uid()) );

-- Add foreign key from action_history to auth.users
-- This is done last to avoid circular dependencies
ALTER TABLE public.action_history DROP CONSTRAINT IF EXISTS "action_history_userId_fkey";
ALTER TABLE public.action_history ADD CONSTRAINT "action_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES auth.users(id) ON DELETE SET NULL;


-- Seed Data
INSERT INTO public.responsible_areas (name) VALUES
('Recursos Humanos'),
('Financeiro'),
('Jurídico'),
('Marketing'),
('Tecnologia da Informação');

INSERT INTO public.users (id, name, email, role, "avatarUrl")
VALUES 
('00000000-0000-0000-0000-000000000000', 'Admin User', 'admin@docmanager.com', 'Administrador', 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NDE5ODJ8MHwxfHNlYXJjaHw4fHxtYW4lMjBwb3J0cmFpdHxlbnwwfHx8fDE3NjA5MjE0MDR8MA&ixlib=rb-4.1.0&q=80&w=1080');

