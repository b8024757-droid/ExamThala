import { Link } from 'react-router-dom';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export default function NotFoundPage() {
  usePageSeo({
    title: 'Page Not Found | ExamThala',
    noIndex: true,
  });
  return (
    <div className="mx-auto max-w-2xl px-4 py-20">
      <EmptyState
        title="Page not found"
        description="The page you requested could not be found on ExamThala. Use the directory or homepage to continue preparing."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/">
              <Button>Go to Homepage</Button>
            </Link>
            <Link to="/exams">
              <Button variant="outline">Exam Directory</Button>
            </Link>
          </div>
        }
      />
    </div>
  );
}
