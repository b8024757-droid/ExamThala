# ExamThala Route Map

All routes are defined in `src/routes/routeRegistry.ts` and mounted via React Router DOM in `src/App.tsx`.

## 1. Public Website Routes (23 Primary Templates)

| # | Route | Page Template | Layout | Search Indexing |
| :- | :--- | :--- | :--- | :--- |
| 1 | `/` | Homepage | `PublicLayout` | `index, follow` |
| 2 | `/exams` | Exam Directory | `PublicLayout` | `index, follow` |
| 3 | `/exams/:slug` | Exam Details | `PublicLayout` | `index, follow` |
| 4 | `/notifications` | Latest Notifications | `PublicLayout` | `index, follow` |
| 5 | `/notifications/:slug` | Notification Details | `PublicLayout` | `index, follow` |
| 6 | `/search` | Search Results | `PublicLayout` | `noindex, nofollow` |
| 7 | `/exam-calendar` | Exam Calendar | `PublicLayout` | `index, follow` |
| 8 | `/syllabus` | Syllabus & Exam Pattern | `PublicLayout` | `index, follow` |
| 9 | `/study-resources` | Study Resource Library | `PublicLayout` | `index, follow` |
| 10 | `/study-resources/:slug` | Study Resource Details | `PublicLayout` | `index, follow` |
| 11 | `/preparation-roadmaps` | Preparation Roadmaps | `PublicLayout` | `index, follow` |
| 12 | `/preparation-strategies` | Preparation Strategies & Cutoffs | `PublicLayout` | `index, follow` |
| 13 | `/mock-tests` | Mock Test Directory | `PublicLayout` | `index, follow` |
| 14 | `/mock-tests/:slug` | Mock Test Instructions | `PublicLayout` | `index, follow` |
| 15 | `/mock-tests/:slug/attempt` | Mock Test Examination Interface | Dedicated CBT (No nav/ads) | `noindex, nofollow` |
| 16 | `/mock-tests/:slug/results` | Mock Test Results & Answer Review | `PublicLayout` | `noindex, nofollow` |
| 17 | `/current-affairs` | Current Affairs | `PublicLayout` | `index, follow` |
| 18 | `/current-affairs/:slug` | Current Affairs Article Details | `PublicLayout` | `index, follow` |
| 19 | `/about` | About Us | `PublicLayout` | `index, follow` |
| 20 | `/contact` | Contact Us | `PublicLayout` | `index, follow` |
| 21 | `/faq` | FAQ | `PublicLayout` | `index, follow` |
| 22 | `/privacy-policy` | Privacy Policy (Draft) | `PublicLayout` | `index, follow` |
| 23 | `/terms-and-disclaimer` | Terms & Disclaimer (Draft) | `PublicLayout` | `index, follow` |

## 2. Admin Console Routes (20 Primary Templates + 4 Supporting Mock Test Workflows)

| # | Route | Page Template | Supporting Workflows Integrated | Indexing |
| :- | :--- | :--- | :--- | :--- |
| 1 | `/admin/login` | Admin Login (Demo) | Standalone Split Auth View | `noindex` |
| 2 | `/admin` | Dashboard Overview | Live KPIs, Approvals, Audit Feed | `noindex` |
| 3 | `/admin/exams` | Exam Management | — | `noindex` |
| 4 | `/admin/notifications` | Notification Management | — | `noindex` |
| 5 | `/admin/categories` | Category Management | — | `noindex` |
| 6 | `/admin/recruiting-bodies` | Recruiting Body Management | — | `noindex` |
| 7 | `/admin/syllabus` | Syllabus & Exam Pattern Management | — | `noindex` |
| 8 | `/admin/study-resources` | Study Resource Management | — | `noindex` |
| 9 | `/admin/roadmaps` | Preparation Roadmap Management | — | `noindex` |
| 10 | `/admin/strategies` | Preparation Strategy & Cutoff Management | — | `noindex` |
| 11 | `/admin/current-affairs` | Current Affairs Management | — | `noindex` |
| 12 | `/admin/mock-tests` | Mock Test Management | **5-Step Creation Wizard**, **Validation & Publication** | `noindex` |
| 13 | `/admin/question-bank` | Question Bank & PDF Import | **Manual Question Entry Editor**, **PDF Upload & Extraction Progress** | `noindex` |
| 14 | `/admin/mock-test-analytics` | Mock Test Results & Analytics | — | `noindex` |
| 15 | `/admin/approvals` | Content Review & Approval | — | `noindex` |
| 16 | `/admin/users` | User & Role Management | — | `noindex` |
| 17 | `/admin/audit-logs` | Audit Logs | — | `noindex` |
| 18 | `/admin/seo` | SEO Management | — | `noindex` |
| 19 | `/admin/advertisements` | Advertisement Management | 11 Policy-Compliant Slots | `noindex` |
| 20 | `/admin/settings` | Website Settings | — | `noindex` |
