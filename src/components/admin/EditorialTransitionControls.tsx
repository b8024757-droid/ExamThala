import { Button } from '@/components/ui/Button';
import type { EditorialStatus } from '@/types/models';
import { getAllowedEditorialTransitions } from '@/services/contentMappers';

const TRANSITION_LABELS: Record<EditorialStatus, string> = {
  draft: 'Move to Draft',
  pending_review: 'Submit for Review',
  changes_requested: 'Request Changes',
  approved: 'Approve',
  published: 'Publish',
  rejected: 'Reject',
  archived: 'Archive',
};

const TRANSITION_VARIANTS: Record<
  EditorialStatus,
  'primary' | 'secondary' | 'outline' | 'destructive' | 'ghost'
> = {
  draft: 'outline',
  pending_review: 'secondary',
  changes_requested: 'outline',
  approved: 'secondary',
  published: 'primary',
  rejected: 'destructive',
  archived: 'ghost',
};

interface EditorialTransitionControlsProps {
  currentStatus: EditorialStatus;
  canEdit: boolean;
  canApproveOrPublish: boolean;
  disabled?: boolean;
  onTransition: (nextStatus: EditorialStatus) => void;
}

export function EditorialTransitionControls({
  currentStatus,
  canEdit,
  canApproveOrPublish,
  disabled = false,
  onTransition,
}: EditorialTransitionControlsProps) {
  const allowed = getAllowedEditorialTransitions(currentStatus, {
    canEdit,
    canApproveOrPublish,
  });

  if (allowed.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {allowed.map((next) => (
        <Button
          key={next}
          type="button"
          size="sm"
          variant={TRANSITION_VARIANTS[next]}
          disabled={disabled}
          onClick={() => onTransition(next)}
        >
          {TRANSITION_LABELS[next]}
        </Button>
      ))}
    </div>
  );
}
