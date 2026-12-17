import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Clock,
  FileEdit,
  Globe,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type {
  EditorialStatus,
  QuestionVerificationStatus,
  RecruitmentStatus,
} from '@/types/models';

const EDITORIAL_MAP: Record<
  EditorialStatus,
  {
    label: string;
    variant: 'neutral' | 'primary' | 'success' | 'warning' | 'error' | 'info';
    Icon: typeof Globe;
  }
> = {
  draft: { label: 'Draft', variant: 'neutral', Icon: FileEdit },
  pending_review: { label: 'Pending Review', variant: 'warning', Icon: Clock },
  changes_requested: { label: 'Changes Requested', variant: 'warning', Icon: AlertCircle },
  approved: { label: 'Approved', variant: 'info', Icon: CheckCircle2 },
  published: { label: 'Published', variant: 'success', Icon: Globe },
  rejected: { label: 'Rejected', variant: 'error', Icon: XCircle },
  archived: { label: 'Archived', variant: 'neutral', Icon: Archive },
};

const RECRUITMENT_MAP: Record<
  RecruitmentStatus,
  {
    label: string;
    variant: 'neutral' | 'primary' | 'success' | 'warning' | 'error' | 'info';
    Icon: typeof Globe;
  }
> = {
  upcoming: { label: 'Upcoming', variant: 'info', Icon: Clock },
  active: { label: 'Applications Open', variant: 'success', Icon: CheckCircle2 },
  closed: { label: 'Closed', variant: 'neutral', Icon: Archive },
  completed: { label: 'Completed', variant: 'primary', Icon: CheckCircle2 },
  cancelled: { label: 'Cancelled', variant: 'error', Icon: XCircle },
};

const VERIFICATION_MAP: Record<
  QuestionVerificationStatus,
  {
    label: string;
    variant: 'neutral' | 'primary' | 'success' | 'warning' | 'error' | 'info';
    Icon: typeof Globe;
  }
> = {
  verified: { label: 'Verified', variant: 'success', Icon: CheckCircle2 },
  missing_answer: { label: 'Missing Answer Key', variant: 'error', Icon: HelpCircle },
  needs_review: { label: 'Needs Review', variant: 'warning', Icon: AlertCircle },
  extraction_error: { label: 'Extraction Warning', variant: 'error', Icon: XCircle },
};

export function EditorialStatusBadge({ status }: { status: EditorialStatus }) {
  const cfg = EDITORIAL_MAP[status];
  const Icon = cfg.Icon;
  return (
    <Badge variant={cfg.variant}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </Badge>
  );
}

export function RecruitmentStatusBadge({ status }: { status: RecruitmentStatus }) {
  const cfg = RECRUITMENT_MAP[status];
  const Icon = cfg.Icon;
  return (
    <Badge variant={cfg.variant}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </Badge>
  );
}

export function VerificationStatusBadge({
  status,
}: {
  status: QuestionVerificationStatus;
}) {
  const cfg = VERIFICATION_MAP[status];
  const Icon = cfg.Icon;
  return (
    <Badge variant={cfg.variant}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </Badge>
  );
}
