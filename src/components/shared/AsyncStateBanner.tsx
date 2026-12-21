import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { ApiError } from '@/services/apiClient';
import { Button } from '@/components/ui/Button';

export function LoadingState({ message = 'Loading content...' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest px-6 py-12 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p className="text-sm font-medium text-on-surface-variant">{message}</p>
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  title = 'Unable to load content',
}: {
  error: ApiError | Error;
  onRetry?: () => void;
  title?: string;
}) {
  const correlationId = error instanceof ApiError ? error.correlationId : null;
  const status = error instanceof ApiError && error.status > 0 ? error.status : null;
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : [];

  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-2xl border border-error/40 bg-error-container/25 px-5 py-4 text-sm text-on-surface sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
        <div className="space-y-1">
          <div className="font-headline font-semibold text-on-surface">
            {title}
            {status ? ` (HTTP ${status})` : ''}
          </div>
          <p className="text-xs leading-relaxed text-on-surface-variant">{error.message}</p>
          {fieldErrors.length > 0 && (
            <ul className="list-inside list-disc text-xs text-error">
              {fieldErrors.map((fe) => (
                <li key={`${fe.field}-${fe.message}`}>
                  <strong>{fe.field}:</strong> {fe.message}
                </li>
              ))}
            </ul>
          )}
          {correlationId && (
            <p className="font-mono text-[11px] text-outline">Ref: {correlationId}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-12 text-center">
      <Inbox className="h-7 w-7 text-outline" />
      <h3 className="font-headline text-base font-semibold text-on-surface">{title}</h3>
      <p className="max-w-md text-sm text-on-surface-variant">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function FieldValidationBanner({ error }: { error: ApiError | Error | null }) {
  if (!error) return null;
  const correlationId = error instanceof ApiError ? error.correlationId : null;
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : [];

  return (
    <div
      role="alert"
      className="rounded-xl border border-error/40 bg-error-container/25 px-4 py-3 text-xs text-on-surface"
    >
      <div className="font-semibold text-error">{error.message}</div>
      {fieldErrors.length > 0 && (
        <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-error">
          {fieldErrors.map((fe) => (
            <li key={`${fe.field}-${fe.message}`}>
              <strong>{fe.field}:</strong> {fe.message}
            </li>
          ))}
        </ul>
      )}
      {correlationId && (
        <div className="mt-1 font-mono text-[11px] text-outline">Ref: {correlationId}</div>
      )}
    </div>
  );
}
