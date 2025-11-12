
export type DocumentStatus = "Recebido" | "Em Tratamento" | "Concluído" | "Arquivado";
export type DocumentPriority = "Baixa" | "Média" | "Alta" | "Urgente";

export interface ResponsibleArea {
  id: string;
  name: string;
  createdAt: string;
}

export interface Document {
  id: string;
  createdAt: string; // ISO string from postgres
  updatedAt?: string; // ISO string from postgres
  title: string;
  details?: string;
  sender: string;
  entryDate: string; // ISO string
  currentStatus: DocumentStatus;
  priority: DocumentPriority;
  responsibleAreaId: string;
  protocolNumber: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  documentType?: string;
  ownerId: string;
  directoryId?: string | null; // Added for archiving
  responsible_areas?: { name: string }; // For joins
};

export interface Directory {
  id: string;
  createdAt: string;
  name: string;
  parentId?: string | null;
  ownerId: string;
  children?: Directory[];
  documents?: Document[]; // To hold archived documents
  parent?: { name: string }; // For joins in settings table
};

export type UserRole = "Administrador" | "Gestor documental" | "Editor" | "Leitor";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  responsibleAreaId?: string;
  responsible_areas?: { name: string }; // For joins
};

export interface ActionHistory {
  id: string;
  createdAt?: string; // This might not be selected in all queries
  documentId: string;
  userId: string;
  actionType: string;
  timestamp: string; // ISO string
  comment?: string;
  userName?: string; // From the join in the function
  users?: { name: string | null } | null; // For old queries, can be deprecated
};

// Represents the structure returned by the get_document_details function
export interface DocumentWithDetails {
  document: Document & { responsibleAreaName?: string };
  history: ActionHistory[];
}
