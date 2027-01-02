import * as React from 'react';
import { Cpu, Database, Scale, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { AgentStepItem } from '@/frontend/types';
import { cn } from '@/frontend/utils';

const CATEGORY_META: Record<
  AgentStepItem['kategori'],
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  query_db: { label: 'Kueri DB', icon: Database },
  rule_engine: { label: 'Rule Engine', icon: Scale },
  deterministic: { label: 'Deterministik', icon: Cpu },
  llm: { label: 'LLM Draf', icon: Sparkles },
  gate: { label: 'Gerbang Manusia', icon: ShieldCheck },
  mock_adapter: { label: 'Adapter Mock', icon: Wrench },
};

export interface AgentStepProps {
  step: AgentStepItem;
  isLast?: boolean;
}

export function AgentStep({ step, isLast = false }: AgentStepProps) {
  const meta = CATEGORY_META[step.kategori];
  const Icon = meta.icon;

  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!isLast ? (
        <span
          className="absolute top-8 bottom-0 left-3.5 w-px bg-border"
          aria-hidden="true"
        />
      ) : null}

      <div
        className={cn(
          'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold font-data',
          step.status === 'completed'
            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
            : step.status === 'awaiting_approval'
              ? 'border-amber-300 bg-amber-50 text-amber-900'
              : step.status === 'revoked'
                ? 'border-red-300 bg-red-50 text-red-800'
                : 'border-border bg-muted text-muted-foreground',
        )}
      >
        {step.urutan}
      </div>

      <div className="flex-1 rounded-lg border border-border bg-card p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-foreground">{step.judul}</p>
              <Badge variant="outline" className="gap-1 font-normal">
                <Icon className="h-3 w-3 text-primary" aria-hidden="true" />
                <span>{meta.label}</span>
              </Badge>
            </div>
            <p className="font-data text-xs text-primary">{step.tool_name}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-data text-xs text-muted-foreground">
              {step.waktu_label}
              {step.durasi_ms > 0 ? ` · ${step.durasi_ms} ms` : ''}
            </span>
            <StatusBadge status={step.status} />
          </div>
        </div>

        <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-border/70 pt-2.5 text-xs md:grid-cols-3">
          <div>
            <dt className="font-medium text-muted-foreground">Input Ringkas</dt>
            <dd className="mt-0.5 text-foreground">{step.ringkasan_input}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted-foreground">Output Ringkas</dt>
            <dd className="mt-0.5 text-foreground">{step.ringkasan_output}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted-foreground">Sumber Data</dt>
            <dd className="mt-0.5 text-foreground">{step.sumber_data}</dd>
          </div>
        </dl>
      </div>
    </li>
  );
}
