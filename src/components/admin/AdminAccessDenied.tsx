import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { getFirstAccessibleAdminRoute } from '@/utils/rbac';
import { useAuth } from '@/contexts/AuthContext';

interface AdminAccessDeniedProps {
  title?: string;
  message?: string;
  requiredPermissions?: readonly string[];
  correlationId?: string | null;
}

export function AdminAccessDenied({
  title = 'Access Denied (403)',
  message = 'Your current role does not include permission to access this administrative module.',
  requiredPermissions,
  correlationId,
}: AdminAccessDeniedProps) {
  const { user } = useAuth();
  const fallbackRoute = getFirstAccessibleAdminRoute(user);

  return (
    <Card className="mx-auto max-w-xl border-error/40">
      <CardContent className="flex flex-col items-start gap-4 p-6 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-error-container text-error">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-headline text-xl font-bold text-on-surface">{title}</h2>
          <p className="text-sm leading-relaxed text-on-surface-variant">{message}</p>
          {requiredPermissions && requiredPermissions.length > 0 && (
            <p className="text-xs text-outline">
              Required permission:{' '}
              <code className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[11px] text-on-surface">
                {requiredPermissions.join(' or ')}
              </code>
            </p>
          )}
          {correlationId && (
            <p className="text-xs text-outline">
              Reference ID:{' '}
              <code className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[11px] text-on-surface">
                {correlationId}
              </code>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {fallbackRoute && (
            <Link to={fallbackRoute}>
              <Button variant="primary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Go to Permitted Module
              </Button>
            </Link>
          )}
          <Link to="/">
            <Button variant="outline" size="sm">
              Return to Public Site
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
