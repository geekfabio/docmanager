import { Badge } from "@/components/ui/badge";
import type { DocumentStatus } from "@/lib/types";

const statusColorMap: Record<DocumentStatus, string> = {
    "Recebido": "bg-chart-2/80 hover:bg-chart-2 text-primary-foreground",
    "Em Tratamento": "bg-chart-4/80 hover:bg-chart-4 text-primary-foreground",
    "Concluído": "bg-chart-5/80 hover:bg-chart-5 text-primary-foreground",
    "Arquivado": "bg-muted text-muted-foreground hover:bg-muted hover:text-muted-foreground",
};

export default function StatusLabel({ status }: { status: DocumentStatus }) {
  return (
    <Badge variant="outline" className={`${statusColorMap[status]} border-none`}>
      {status}
    </Badge>
  );
}
