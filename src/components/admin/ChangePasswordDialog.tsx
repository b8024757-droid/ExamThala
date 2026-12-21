import React, { useState } from 'react';
import { AlertCircle, KeyRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ApiError } from '@/services/apiClient';
import { validateStrongPassword } from '@/utils/rbac';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input } from '@/components/ui/Input';

interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ChangePasswordDialog({
  open,
  onClose,
  onSuccess,
}: ChangePasswordDialogProps) {
  const { changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [correlationId, setCorrelationId] = useState<string | null>(null);

  const resetForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setErrorMessage(null);
    setCorrelationId(null);
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setCorrelationId(null);

    if (!currentPassword) {
      setErrorMessage('Current password is required.');
      return;
    }

    const strengthError = validateStrongPassword(newPassword);
    if (strengthError) {
      setErrorMessage(strengthError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await changePassword({ currentPassword, newPassword });
      resetForm();
      onClose();
      onSuccess?.();
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldDetail =
          err.fieldErrors.length > 0
            ? ` ${err.fieldErrors.map((f) => `${f.field}: ${f.message}`).join(' ')}`
            : '';
        setErrorMessage(`${err.message}${fieldDetail}`);
        setCorrelationId(err.correlationId);
      } else {
        setErrorMessage('Unable to change password. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} title="Change Account Password">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs leading-relaxed text-on-surface-variant">
          Updating your password invalidates all active sessions and signs you out across all browser tabs. Use 12–128 characters including uppercase, lowercase, number, and symbol.
        </p>

        {errorMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-error bg-error-container p-3 text-xs text-on-error-container">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <span>{errorMessage}</span>
              {correlationId && (
                <div className="font-mono text-[11px] opacity-80">
                  Reference ID: {correlationId}
                </div>
              )}
            </div>
          </div>
        )}

        <div>
          <FieldLabel htmlFor="cp-current">Current Password</FieldLabel>
          <Input
            id="cp-current"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>

        <div>
          <FieldLabel htmlFor="cp-new">New Password</FieldLabel>
          <Input
            id="cp-new"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </div>

        <div>
          <FieldLabel htmlFor="cp-confirm">Confirm New Password</FieldLabel>
          <Input
            id="cp-confirm"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            <KeyRound className="h-4 w-4" />
            <span>{submitting ? 'Updating...' : 'Update Password'}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
