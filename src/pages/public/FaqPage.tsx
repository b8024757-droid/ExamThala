import { Link } from 'react-router-dom';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Accordion } from '@/components/ui/Accordion';
import { Button } from '@/components/ui/Button';

const FAQ_ITEMS = [
  {
    id: 'faq-1',
    title: 'Is ExamThala an official government portal?',
    subtitle: 'Platform Identity',
    content:
      'No. ExamThala is an independent educational preparation platform. Always verify official application links, vacancy counts, and admit card announcements directly on the respective recruiting commission portal (such as tnpsc.gov.in, upsc.gov.in, or ssc.gov.in).',
  },
  {
    id: 'faq-2',
    title: 'How do Timed and Untimed mock test modes differ?',
    subtitle: 'Mock Tests & Scoring',
    content:
      'Timed mode enforces a fixed countdown timer aligned with the examination paper duration and automatically submits your responses when the clock reaches 00:00:00. Untimed mode lets you practise at your own pace while tracking elapsed study time.',
  },
  {
    id: 'faq-3',
    title: 'Can I switch between English and Tamil during a live mock test?',
    subtitle: 'Bilingual Support',
    content:
      'Yes. Inside the CBT examination header you can switch anytime between Bilingual (English + Tamil), English Only, or Tamil Focus without losing your recorded answers.',
  },
  {
    id: 'faq-4',
    title: 'How do I report an incorrect question or answer key?',
    subtitle: 'Editorial Quality',
    content:
      'On the Mock Test Results & Answer Review screen, click "Report Issue" beside any question. Your feedback is routed directly to the Editorial Review Queue inside the Admin Console.',
  },
  {
    id: 'faq-5',
    title: 'Are my test scores stored permanently on a server?',
    subtitle: 'Server-Side Grading & Privacy',
    content:
      'Mock tests do not require a learner account. Your responses and final score are graded and stored on the server by the ExamThala backend, while your browser keeps only the session attempt reference needed to resume or review your result.',
  },
];

export default function FaqPage() {
  usePageSeo({ pageId: 'faq' });

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]} />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-on-surface-variant">
          Answers about mock test modes, bilingual Tamil-English navigation, and editorial standards.
        </p>
      </div>

      <Accordion items={FAQ_ITEMS} defaultOpenId="faq-1" />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-low p-5">
        <div>
          <h2 className="text-sm font-bold text-on-surface">Still have a question?</h2>
          <p className="text-xs text-on-surface-variant">
            Reach out to our support and editorial team anytime.
          </p>
        </div>
        <Link to="/contact">
          <Button>Contact Us</Button>
        </Link>
      </div>
    </div>
  );
}
