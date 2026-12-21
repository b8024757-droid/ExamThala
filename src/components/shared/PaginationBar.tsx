import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface PaginationBarProps {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
}

export function PaginationBar({
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  disabled = false,
}: PaginationBarProps) {
  if (totalElements === 0 || totalPages <= 1) {
    return null;
  }

  const start = page * size + 1;
  const end = Math.min(totalElements, (page + 1) * size);

  return (
    <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-xs text-on-surface-variant sm:flex-row">
      <span>
        Showing <strong>{start}</strong>–<strong>{end}</strong> of{' '}
        <strong>{totalElements}</strong> records (Page {page + 1} of {totalPages})
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || page + 1 >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
