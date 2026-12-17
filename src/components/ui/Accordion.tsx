import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface AccordionEntry {
  id: string;
  title: string;
  subtitle?: string;
  content: React.ReactNode;
}

interface AccordionProps {
  items: AccordionEntry[];
  defaultOpenId?: string | null;
  className?: string;
}

export function Accordion({
  items,
  defaultOpenId = null,
  className,
}: AccordionProps) {
  const [openId, setOpenId] = React.useState<string | null>(defaultOpenId);

  return (
    <div className={cn('divide-y divide-outline-variant rounded-xl border border-outline-variant bg-surface-container-lowest', className)}>
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-surface-container/50 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-base font-semibold text-on-surface">
                  {item.title}
                </div>
                {item.subtitle && (
                  <div className="mt-0.5 text-xs text-on-surface-variant">
                    {item.subtitle}
                  </div>
                )}
              </div>
              <ChevronDown
                className={cn(
                  'h-5 w-5 shrink-0 text-on-surface-variant transition-transform duration-200',
                  isOpen && 'rotate-180'
                )}
              />
            </button>
            {isOpen && (
              <div className="border-t border-outline-variant/60 bg-surface-container-low/50 px-5 py-4 text-sm text-on-surface-variant">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
