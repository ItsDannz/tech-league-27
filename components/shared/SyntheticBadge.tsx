import * as React from 'react';
import { FlaskConical } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/frontend/utils';

export interface SyntheticBadgeProps {
  label?: string;
  className?: string;
}

export function SyntheticBadge({
  label = 'Data Sintetis',
  className,
}: SyntheticBadgeProps) {
  return (
    <Badge variant="warning" className={cn('gap-1 font-medium', className)}>
      <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
