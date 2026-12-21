import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Mail, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { platformApi } from '@/services/platformApi';
import {
  isPlaceholderContactEmail,
  isUnconfirmedDefaultLocation,
} from '@/services/platformPolicy';
import { ApiError, formatApiErrorMessage } from '@/services/apiClient';
import { usePageSeo } from '@/hooks/usePageSeo';
import { contactFormSchema } from '@/schemas/validation';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import type { ContactEnquirySubmittedResponse } from '@/types/platformApi';
import type { z } from 'zod';

type ContactValues = z.infer<typeof contactFormSchema>;

export default function ContactPage() {
  usePageSeo({ pageId: 'contact' });
  const { settings } = usePublicBootstrap();
  const supportEmail = isPlaceholderContactEmail(settings?.supportEmail)
    ? ''
    : (settings?.supportEmail || '').trim();
  const editorialDeskEmail = isPlaceholderContactEmail(settings?.editorialDeskEmail)
    ? ''
    : (settings?.editorialDeskEmail || '').trim();
  const cityLocation = isUnconfirmedDefaultLocation(settings?.cityLocation)
    ? ''
    : (settings?.cityLocation || '').trim();
  const hasDirectContactDetails = Boolean(
    supportEmail || editorialDeskEmail || cityLocation
  );
  const [receipt, setReceipt] = useState<ContactEnquirySubmittedResponse | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      topic: 'General Enquiry',
      message: '',
    },
  });

  const onSubmit = async (values: ContactValues) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitError(null);
    setReceipt(null);
    try {
      const result = await platformApi.submitContactEnquiry({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        topic: values.topic,
        message: values.message.trim(),
        website: honeypot,
      });
      setReceipt(result);
      toast.success('Enquiry recorded for editorial review.');
      reset();
      setHoneypot('');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors.length > 0) {
          for (const fe of err.fieldErrors) {
            if (
              fe.field === 'fullName' ||
              fe.field === 'email' ||
              fe.field === 'topic' ||
              fe.field === 'message'
            ) {
              setError(fe.field, { type: 'server', message: fe.message });
            }
          }
        }
        if (err.isRateLimited) {
          setSubmitError(
            'Too many enquiries have been submitted recently. Please wait a few minutes and try again.'
          );
        } else {
          setSubmitError(
            formatApiErrorMessage(err, 'Unable to submit your enquiry. Please try again.')
          );
        }
      } else {
        setSubmitError(
          formatApiErrorMessage(err, 'Unable to submit your enquiry. Please try again.')
        );
      }
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Contact Us' }]} />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Contact Editorial &amp; Support Desk
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Report an examination update, suggest a study resource, or reach our editorial team.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Send a Message</CardTitle>
            </CardHeader>
            <CardContent>
              {receipt && (
                <div
                  role="status"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-success bg-success-container p-4 text-xs text-on-success-container"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Enquiry received — Reference ID: <span className="font-mono">{receipt.id}</span>
                    </p>
                    <p>{receipt.message}</p>
                    {receipt.emailDeliveryStatus === 'not_configured' && (
                      <p className="font-medium">
                        Note: Outbound email notifications are not configured in this environment, so no confirmation email has been sent.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-error/40 bg-error-container/30 p-4 text-xs text-error"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {/* Honeypot anti-spam trap (hidden from real users and assistive tech) */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="website">Website</label>
                  <input
                    id="website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div>
                  <FieldLabel htmlFor="fullName">Full Name</FieldLabel>
                  <Input
                    id="fullName"
                    placeholder="e.g., Karthik Subramanian"
                    disabled={isSubmitting}
                    {...register('fullName')}
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-error">{errors.fullName.message}</p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="email">Email Address</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    disabled={isSubmitting}
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-error">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="topic">Enquiry Topic</FieldLabel>
                  <Select id="topic" disabled={isSubmitting} {...register('topic')}>
                    <option value="Exam Information Correction">
                      Exam Information Correction
                    </option>
                    <option value="Mock Test Feedback">Mock Test Feedback</option>
                    <option value="Syllabus or Resource Request">
                      Syllabus or Resource Request
                    </option>
                    <option value="General Enquiry">General Enquiry</option>
                  </Select>
                  {errors.topic && (
                    <p className="mt-1 text-xs text-error">{errors.topic.message}</p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="message">Message</FieldLabel>
                  <Textarea
                    id="message"
                    disabled={isSubmitting}
                    placeholder="Share the examination name, page reference, or feedback details..."
                    {...register('message')}
                  />
                  {errors.message && (
                    <p className="mt-1 text-xs text-error">{errors.message.message}</p>
                  )}
                </div>

                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Submitting...' : 'Submit Enquiry'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Direct Contact Channels</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-on-surface-variant">
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div>
                  <div className="font-semibold text-on-surface">Support Desk</div>
                  {supportEmail ? (
                    <a
                      href={`mailto:${supportEmail}`}
                      className="break-all text-primary hover:underline"
                    >
                      {supportEmail}
                    </a>
                  ) : (
                    <div>Not configured</div>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div>
                  <div className="font-semibold text-on-surface">Editorial Review</div>
                  {editorialDeskEmail ? (
                    <a
                      href={`mailto:${editorialDeskEmail}`}
                      className="break-all text-primary hover:underline"
                    >
                      {editorialDeskEmail}
                    </a>
                  ) : (
                    <div>Not configured</div>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div>
                  <div className="font-semibold text-on-surface">Location</div>
                  <div>{cityLocation || 'Not configured'}</div>
                </div>
              </div>
              {!hasDirectContactDetails && (
                <p className="rounded-lg border border-outline-variant/70 bg-surface-container-low p-3 text-[11px] leading-relaxed text-on-surface-variant">
                  Direct email and location details have not been configured yet. Use the enquiry form on this page to reach the team.
                </p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
