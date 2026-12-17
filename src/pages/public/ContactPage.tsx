import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { contactFormSchema } from '@/schemas/validation';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import type { z } from 'zod';

type ContactValues = z.infer<typeof contactFormSchema>;

export default function ContactPage() {
  usePageSeo({ pageId: 'contact' });
  const { state } = useExamThalaStore();
  const [submittedData, setSubmittedData] = useState<ContactValues | null>(null);

  const {
    register,
    handleSubmit,
    reset,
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

  const onSubmit = (values: ContactValues) => {
    setSubmittedData(values);
    toast.success('Enquiry validated and recorded for this demonstration session.');
    reset();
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
              {submittedData && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-success bg-success-container p-4 text-xs text-on-success-container">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Thank you, {submittedData.fullName}.
                    </p>
                    <p className="mt-0.5">
                      Your message regarding "{submittedData.topic}" was validated locally in this frontend demo. Connect a backend email or ticket endpoint before production launch.
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <FieldLabel htmlFor="fullName">Full Name</FieldLabel>
                  <Input
                    id="fullName"
                    placeholder="e.g., Karthik Subramanian"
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
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-error">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <FieldLabel htmlFor="topic">Enquiry Topic</FieldLabel>
                  <Select id="topic" {...register('topic')}>
                    <option value="Exam Information Correction">
                      Exam Information Correction
                    </option>
                    <option value="Mock Test Feedback">Mock Test Feedback</option>
                    <option value="Syllabus or Resource Request">
                      Syllabus or Resource Request
                    </option>
                    <option value="General Enquiry">General Enquiry</option>
                  </Select>
                </div>

                <div>
                  <FieldLabel htmlFor="message">Message</FieldLabel>
                  <Textarea
                    id="message"
                    placeholder="Share the examination name, page reference, or feedback details..."
                    {...register('message')}
                  />
                  {errors.message && (
                    <p className="mt-1 text-xs text-error">{errors.message.message}</p>
                  )}
                </div>

                <Button type="submit" disabled={isSubmitting}>
                  Submit Enquiry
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
                  <div>{state.websiteSettings.supportEmail}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div>
                  <div className="font-semibold text-on-surface">Editorial Review</div>
                  <div>{state.websiteSettings.editorialDeskEmail}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div>
                  <div className="font-semibold text-on-surface">Location</div>
                  <div>{state.websiteSettings.cityLocation}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
