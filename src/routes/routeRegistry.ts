export interface RouteMeta {
  id: string;
  path: string;
  area: 'public' | 'admin';
  label: string;
  indexable: boolean;
}

export const PUBLIC_ROUTES: RouteMeta[] = [
  { id: 'home', path: '/', area: 'public', label: 'Homepage', indexable: true },
  { id: 'exams', path: '/exams', area: 'public', label: 'Exam Directory', indexable: true },
  { id: 'exam-details', path: '/exams/:slug', area: 'public', label: 'Exam Details', indexable: true },
  { id: 'notifications', path: '/notifications', area: 'public', label: 'Latest Notifications', indexable: true },
  { id: 'notification-details', path: '/notifications/:slug', area: 'public', label: 'Notification Details', indexable: true },
  { id: 'search', path: '/search', area: 'public', label: 'Search Results', indexable: false },
  { id: 'exam-calendar', path: '/exam-calendar', area: 'public', label: 'Exam Calendar', indexable: true },
  { id: 'syllabus', path: '/syllabus', area: 'public', label: 'Syllabus & Exam Pattern', indexable: true },
  { id: 'study-resources', path: '/study-resources', area: 'public', label: 'Study Resource Library', indexable: true },
  { id: 'study-resource-details', path: '/study-resources/:slug', area: 'public', label: 'Study Resource Details', indexable: true },
  { id: 'preparation-roadmaps', path: '/preparation-roadmaps', area: 'public', label: 'Preparation Roadmaps', indexable: true },
  { id: 'preparation-strategies', path: '/preparation-strategies', area: 'public', label: 'Preparation Strategies & Cutoffs', indexable: true },
  { id: 'mock-tests', path: '/mock-tests', area: 'public', label: 'Mock Test Directory', indexable: true },
  { id: 'mock-test-instructions', path: '/mock-tests/:slug', area: 'public', label: 'Mock Test Instructions', indexable: true },
  { id: 'mock-test-attempt', path: '/mock-tests/:slug/attempt', area: 'public', label: 'Mock Test Examination Interface', indexable: false },
  { id: 'mock-test-results', path: '/mock-tests/:slug/results', area: 'public', label: 'Mock Test Results & Answer Review', indexable: false },
  { id: 'current-affairs', path: '/current-affairs', area: 'public', label: 'Current Affairs', indexable: true },
  { id: 'current-affairs-details', path: '/current-affairs/:slug', area: 'public', label: 'Current Affairs Article Details', indexable: true },
  { id: 'about', path: '/about', area: 'public', label: 'About Us', indexable: true },
  { id: 'contact', path: '/contact', area: 'public', label: 'Contact Us', indexable: true },
  { id: 'faq', path: '/faq', area: 'public', label: 'FAQ', indexable: true },
  { id: 'privacy-policy', path: '/privacy-policy', area: 'public', label: 'Privacy Policy', indexable: true },
  { id: 'terms-and-disclaimer', path: '/terms-and-disclaimer', area: 'public', label: 'Terms & Disclaimer', indexable: true },
];

export const ADMIN_ROUTES: RouteMeta[] = [
  { id: 'admin-login', path: '/admin/login', area: 'admin', label: 'Admin Login', indexable: false },
  { id: 'admin-dashboard', path: '/admin', area: 'admin', label: 'Dashboard Overview', indexable: false },
  { id: 'admin-exams', path: '/admin/exams', area: 'admin', label: 'Exam Management', indexable: false },
  { id: 'admin-notifications', path: '/admin/notifications', area: 'admin', label: 'Notification Management', indexable: false },
  { id: 'admin-categories', path: '/admin/categories', area: 'admin', label: 'Category Management', indexable: false },
  { id: 'admin-recruiting-bodies', path: '/admin/recruiting-bodies', area: 'admin', label: 'Recruiting Body Management', indexable: false },
  { id: 'admin-syllabus', path: '/admin/syllabus', area: 'admin', label: 'Syllabus & Exam Pattern Management', indexable: false },
  { id: 'admin-study-resources', path: '/admin/study-resources', area: 'admin', label: 'Study Resource Management', indexable: false },
  { id: 'admin-roadmaps', path: '/admin/roadmaps', area: 'admin', label: 'Preparation Roadmap Management', indexable: false },
  { id: 'admin-strategies', path: '/admin/strategies', area: 'admin', label: 'Preparation Strategy & Cutoff Management', indexable: false },
  { id: 'admin-current-affairs', path: '/admin/current-affairs', area: 'admin', label: 'Current Affairs Management', indexable: false },
  { id: 'admin-mock-tests', path: '/admin/mock-tests', area: 'admin', label: 'Mock Test Management (+ Wizard & Validation)', indexable: false },
  { id: 'admin-question-bank', path: '/admin/question-bank', area: 'admin', label: 'Question Bank & PDF Import (+ Manual Editor)', indexable: false },
  { id: 'admin-mock-test-analytics', path: '/admin/mock-test-analytics', area: 'admin', label: 'Mock Test Results & Analytics', indexable: false },
  { id: 'admin-approvals', path: '/admin/approvals', area: 'admin', label: 'Content Review & Approval', indexable: false },
  { id: 'admin-users', path: '/admin/users', area: 'admin', label: 'User & Role Management', indexable: false },
  { id: 'admin-audit-logs', path: '/admin/audit-logs', area: 'admin', label: 'Audit Logs', indexable: false },
  { id: 'admin-seo', path: '/admin/seo', area: 'admin', label: 'SEO Management', indexable: false },
  { id: 'admin-advertisements', path: '/admin/advertisements', area: 'admin', label: 'Advertisement Management', indexable: false },
  { id: 'admin-settings', path: '/admin/settings', area: 'admin', label: 'Website Settings', indexable: false },
];
