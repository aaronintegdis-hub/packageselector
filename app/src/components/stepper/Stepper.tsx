import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface Step {
  id: string;
  label: string;
}

interface StepperProps {
  steps: Step[];
  activeIndex: number;
  onStepClick?: (index: number) => void;
  className?: string;
}

export function Stepper({ steps, activeIndex, onStepClick, className }: StepperProps) {
  return (
    <div className={cn('w-full', className)}>
      <div className="relative">
        <div className="flex items-center justify-between">
          {steps.map((s, i) => {
            const active = i <= activeIndex;
            return (
              <button
                key={s.id}
                className={cn('group flex min-w-0 flex-1 flex-col items-center text-xs', i === 0 ? 'items-start' : i === steps.length - 1 ? 'items-end' : 'items-center')}
                onClick={() => onStepClick?.(i)}
                aria-current={i === activeIndex ? 'step' : undefined}
                aria-label={`Step ${i + 1}: ${s.label}`}
              >
                <div className="flex items-center gap-2">
                  <div className={cn('h-6 w-6 rounded-full border text-[10px] grid place-content-center', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background')}>{i + 1}</div>
                  <div className={cn('truncate', active ? 'text-foreground' : 'text-muted-foreground')}>{s.label}</div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="relative mt-3 h-1 w-full rounded bg-secondary">
          <motion.div
            className="absolute inset-y-0 left-0 rounded bg-primary"
            initial={false}
            animate={{ width: `${(activeIndex / (steps.length - 1)) * 100}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </div>
      </div>
    </div>
  );
}
