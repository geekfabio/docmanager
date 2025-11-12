import type { DocumentPriority } from "@/lib/types";
import { ArrowDown, ArrowUp, ChevronsUp, AlertCircle } from "lucide-react";

const priorityConfig: Record<DocumentPriority, { icon: React.ElementType, color: string }> = {
    "Baixa": { icon: ArrowDown, color: "text-muted-foreground" },
    "Média": { icon: ArrowUp, color: "text-chart-2" },
    "Alta": { icon: ChevronsUp, color: "text-chart-4" },
    "Urgente": { icon: AlertCircle, color: "text-destructive" },
};

export default function PriorityLabel({ priority }: { priority: DocumentPriority }) {
    const { icon: Icon, color } = priorityConfig[priority];
    return (
        <div className="flex items-center gap-2">
            <Icon className={`h-4 w-4 ${color}`} />
            <span className="hidden md:inline">{priority}</span>
        </div>
    );
}
