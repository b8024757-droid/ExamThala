import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Inbox,
  Mail,
  RefreshCw,
  Save,
  Settings,
} from 'lucide-react';
import { toast } from 'sonner';
import { platformApi } from '@/services/platformApi';
import {
  isPlaceholderContactEmail,
  isUnconfirmedDefaultLocation,
} from '@/services/platformPolicy';
import { formatApiErrorMessage } from '@/services/apiClient';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/utils/rbac';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { PaginationBar } from '@/components/shared/PaginationBar';
import {
  EmptyState,
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import {
  CONTACT_ENQUIRY_STATUSES,
  CONTACT_ENQUIRY_TOPICS,
  type ContactEnquiryResponse,
  type ContactEnquiryStatus,
} from '@/types/platformApi';
import type { ThemePreference } from '@/types/models';

const ENQUIRY_PAGE_SIZE = 15;

export default function WebsiteSettingsPage() {
  const { hasPermission } = useAuth();
  const canManageSettings = hasPermission(PERMISSIONS.SETTINGS_WRITE);
  const { refreshBootstrap } = usePublicBootstrap();

  const [activeTab, setActiveTab] = useState<'settings' | 'enquiries'>('settings');

  // ---------- Website Settings State ----------
  const {
    data: serverSettings,
    isLoading: settingsLoading,
    error: settingsError,
    reload: reloadSettings,
  } = useAsyncResource(
    (_signal, bypassCache) => platformApi.getAdminSettings({ bypassCache }),
    []
  );

  const [siteName, setSiteName] = useState('');
  const [tagline, setTagline] = useState('');
  const [tamilTagline, setTamilTagline] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [editorialDeskEmail, setEditorialDeskEmail] = useState('');
  const [cityLocation, setCityLocation] = useState('');
  const [defaultTheme, setDefaultTheme] = useState<ThemePreference>('light');
  const [showLatestNotificationStrip, setShowLatestNotificationStrip] = useState(true);
  const [showDailyPracticeWidget, setShowDailyPracticeWidget] = useState(true);
  const [showRoadmapSection, setShowRoadmapSection] = useState(true);
  const [maintenanceNoticeEnabled, setMaintenanceNoticeEnabled] = useState(false);
  const [maintenanceNoticeText, setMaintenanceNoticeText] = useState('');

  const [savingSettings, setSavingSettings] = useState(false);
  const [formError, setFormError] = useState<Error | null>(null);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const supportEmailUnconfigured = Boolean(
    serverSettings && isPlaceholderContactEmail(serverSettings.supportEmail)
  );
  const editorialEmailUnconfigured = Boolean(
    serverSettings && isPlaceholderContactEmail(serverSettings.editorialDeskEmail)
  );
  const locationUnconfigured = Boolean(
    serverSettings && isUnconfirmedDefaultLocation(serverSettings.cityLocation)
  );
  const hasUnconfiguredContactDetails =
    supportEmailUnconfigured || editorialEmailUnconfigured || locationUnconfigured;

  useEffect(() => {
    if (!serverSettings) return;
    setSiteName(serverSettings.siteName || 'ExamThala');
    setTagline(serverSettings.tagline || '');
    setTamilTagline(serverSettings.tamilTagline || '');
    setSupportEmail(
      isPlaceholderContactEmail(serverSettings.supportEmail)
        ? ''
        : serverSettings.supportEmail || ''
    );
    setEditorialDeskEmail(
      isPlaceholderContactEmail(serverSettings.editorialDeskEmail)
        ? ''
        : serverSettings.editorialDeskEmail || ''
    );
    setCityLocation(
      isUnconfirmedDefaultLocation(serverSettings.cityLocation)
        ? ''
        : serverSettings.cityLocation || ''
    );
    const t = serverSettings.defaultTheme;
    setDefaultTheme(t === 'dark' || t === 'system' ? t : 'light');
    setShowLatestNotificationStrip(Boolean(serverSettings.showLatestNotificationStrip));
    setShowDailyPracticeWidget(Boolean(serverSettings.showDailyPracticeWidget));
    setShowRoadmapSection(Boolean(serverSettings.showRoadmapSection));
    setMaintenanceNoticeEnabled(Boolean(serverSettings.maintenanceNoticeEnabled));
    setMaintenanceNoticeText(serverSettings.maintenanceNoticeText || '');
  }, [serverSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings || !canManageSettings) return;

    const trimmedSupport = supportEmail.trim();
    const trimmedEditorial = editorialDeskEmail.trim();
    const trimmedLocation = cityLocation.trim();

    setFormError(null);
    setSettingsFeedback(null);

    if (trimmedSupport && isPlaceholderContactEmail(trimmedSupport)) {
      setSettingsFeedback({
        kind: 'error',
        text: 'Please enter a genuine support email address (placeholder domains such as .example are not displayed publicly).',
      });
      return;
    }
    if (trimmedEditorial && isPlaceholderContactEmail(trimmedEditorial)) {
      setSettingsFeedback({
        kind: 'error',
        text: 'Please enter a genuine editorial desk email address (placeholder domains such as .example are not displayed publicly).',
      });
      return;
    }
    if (!trimmedSupport && !supportEmailUnconfigured) {
      setSettingsFeedback({
        kind: 'error',
        text: 'Support email cannot be left blank once configured. Enter a valid email address.',
      });
      return;
    }
    if (!trimmedEditorial && !editorialEmailUnconfigured) {
      setSettingsFeedback({
        kind: 'error',
        text: 'Editorial desk email cannot be left blank once configured. Enter a valid email address.',
      });
      return;
    }
    if (!trimmedLocation && !locationUnconfigured) {
      setSettingsFeedback({
        kind: 'error',
        text: 'Editorial location cannot be left blank once configured. Enter a location.',
      });
      return;
    }

    // Preserve existing DB-required sentinel values only when the admin leaves an
    // unconfigured field blank while updating unrelated website settings.
    const payloadSupportEmail = trimmedSupport || serverSettings?.supportEmail || '';
    const payloadEditorialEmail =
      trimmedEditorial || serverSettings?.editorialDeskEmail || '';
    const payloadLocation = trimmedLocation || serverSettings?.cityLocation || '';

    const stillUnconfigured =
      isPlaceholderContactEmail(payloadSupportEmail) ||
      isPlaceholderContactEmail(payloadEditorialEmail) ||
      isUnconfirmedDefaultLocation(payloadLocation);

    setSavingSettings(true);
    try {
      await platformApi.updateAdminSettings({
        siteName: siteName.trim() || 'ExamThala',
        tagline: tagline.trim(),
        tamilTagline: tamilTagline.trim(),
        supportEmail: payloadSupportEmail,
        editorialDeskEmail: payloadEditorialEmail,
        cityLocation: payloadLocation,
        defaultTheme,
        showLatestNotificationStrip,
        showDailyPracticeWidget,
        showRoadmapSection,
        maintenanceNoticeEnabled,
        maintenanceNoticeText: maintenanceNoticeText.trim(),
      });
      setSettingsFeedback({
        kind: 'success',
        text: stillUnconfigured
          ? 'Website settings saved. Unconfigured contact or location fields remain hidden from the public website until replaced with genuine details.'
          : 'Website settings saved and refreshed across public configuration. Existing visitors keep their personal theme choice.',
      });
      toast.success('Website settings saved to backend.');
      reloadSettings();
      void refreshBootstrap();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save website settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  // ---------- Contact Enquiries State (Inside existing Settings route) ----------
  const [enquiryQuery, setEnquiryQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [enquiryPage, setEnquiryPage] = useState(0);

  const [selectedEnquiry, setSelectedEnquiry] = useState<ContactEnquiryResponse | null>(null);
  const [loadingEnquiryDetail, setLoadingEnquiryDetail] = useState(false);
  const [nextStatus, setNextStatus] = useState<ContactEnquiryStatus>('in_review');
  const [adminNote, setAdminNote] = useState('');
  const [updatingEnquiry, setUpdatingEnquiry] = useState(false);
  const [enquiryFormError, setEnquiryFormError] = useState<Error | null>(null);
  const [enquiryFeedback, setEnquiryFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const {
    data: enquiriesPage,
    isLoading: enquiriesLoading,
    error: enquiriesError,
    reload: reloadEnquiries,
  } = useAsyncResource(
    (signal) =>
      platformApi.listAdminContactEnquiries(
        {
          q: enquiryQuery.trim() || undefined,
          status: statusFilter || undefined,
          topic: topicFilter || undefined,
          page: enquiryPage,
          size: ENQUIRY_PAGE_SIZE,
        },
        { signal }
      ),
    [enquiryQuery, statusFilter, topicFilter, enquiryPage],
    { enabled: activeTab === 'enquiries' && canManageSettings }
  );

  const enquiries = enquiriesPage?.content ?? [];

  const openEnquiry = async (item: ContactEnquiryResponse) => {
    setEnquiryFormError(null);
    setEnquiryFeedback(null);
    setLoadingEnquiryDetail(true);
    try {
      const fresh = await platformApi.getAdminContactEnquiry(item.id);
      setSelectedEnquiry(fresh);
      const validStatus = CONTACT_ENQUIRY_STATUSES.includes(fresh.status as ContactEnquiryStatus)
        ? (fresh.status as ContactEnquiryStatus)
        : 'new';
      setNextStatus(validStatus);
      setAdminNote(fresh.adminNote || '');
    } catch (err) {
      setEnquiryFeedback({
        kind: 'error',
        text: formatApiErrorMessage(err, 'Unable to load contact enquiry details.'),
      });
    } finally {
      setLoadingEnquiryDetail(false);
    }
  };

  const handleUpdateEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEnquiry || updatingEnquiry || !canManageSettings) return;
    setUpdatingEnquiry(true);
    setEnquiryFormError(null);
    try {
      const updated = await platformApi.updateAdminContactEnquiryStatus(selectedEnquiry.id, {
        status: nextStatus,
        adminNote: adminNote.trim(),
      });
      setSelectedEnquiry(updated);
      setEnquiryFeedback({
        kind: 'success',
        text: `Updated enquiry from ${updated.fullName} to "${updated.status.replace('_', ' ')}".`,
      });
      toast.success('Enquiry status updated.');
      reloadEnquiries();
    } catch (err) {
      setEnquiryFormError(
        err instanceof Error ? err : new Error('Failed to update enquiry status.')
      );
    } finally {
      setUpdatingEnquiry(false);
    }
  };

  const enquiryColumns: DataTableColumn<ContactEnquiryResponse>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Submitted',
      cell: ({ row }) => (
        <span className="text-xs tabular-nums text-on-surface-variant whitespace-nowrap">
          {new Date(row.original.createdAt).toLocaleString('en-GB')}
        </span>
      ),
    },
    {
      accessorKey: 'fullName',
      header: 'Sender',
      cell: ({ row }) => (
        <div>
          <div className="text-xs font-semibold text-on-surface">
            {row.original.fullName}
          </div>
          <div className="text-[11px] text-on-surface-variant">{row.original.email}</div>
        </div>
      ),
    },
    {
      accessorKey: 'topic',
      header: 'Topic & Status',
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-on-surface">{row.original.topic}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded bg-surface-container px-1.5 py-0.5 font-semibold uppercase text-primary">
              {row.original.status.replace('_', ' ')}
            </span>
            <span className="text-outline">
              email: {row.original.emailDeliveryStatus}
            </span>
          </div>
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          variant="outline"
          size="sm"
          disabled={loadingEnquiryDetail}
          onClick={() => void openEnquiry(row.original)}
        >
          <Eye className="h-3.5 w-3.5" />
          Review
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant pb-4">
        <div className="flex items-center gap-2">
          {activeTab === 'settings' ? (
            <Settings className="h-5 w-5 text-primary" />
          ) : (
            <Inbox className="h-5 w-5 text-primary" />
          )}
          <h2 className="font-headline text-xl font-bold text-on-surface">
            {activeTab === 'settings'
              ? 'Global Website Settings'
              : 'Contact Enquiries Triage'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={activeTab === 'settings' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('settings')}
          >
            <Settings className="h-3.5 w-3.5" />
            Portal Settings
          </Button>
          {canManageSettings && (
            <Button
              type="button"
              variant={activeTab === 'enquiries' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('enquiries')}
            >
              <Mail className="h-3.5 w-3.5" />
              Contact Enquiries
            </Button>
          )}
        </div>
      </div>

      {activeTab === 'settings' ? (
        <div className="max-w-4xl space-y-6">
          {settingsFeedback && (
            <div
              role={settingsFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-xl border px-4 py-3 text-xs ${
                settingsFeedback.kind === 'success'
                  ? 'border-success/40 bg-success-container/30 text-on-surface'
                  : 'border-error/40 bg-error-container/30 text-error'
              }`}
            >
              {settingsFeedback.text}
            </div>
          )}

          {settingsError && (
            <ErrorState
              error={settingsError}
              title="Unable to load website settings"
              onRetry={reloadSettings}
            />
          )}

          {settingsLoading && !serverSettings ? (
            <LoadingState message="Loading website settings..." />
          ) : !settingsError ? (
            <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-6">
              <FieldValidationBanner error={formError} />

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Portal Identity &amp; Support</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {hasUnconfiguredContactDetails && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-container/40 p-3 text-xs text-on-surface"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <span>
                        One or more contact or location fields still hold unconfigured default values and are hidden from the public website. Enter your genuine details below to publish them. You may leave them blank while updating other settings.
                      </span>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="ws-name">Site Name</FieldLabel>
                      <Input
                        id="ws-name"
                        required
                        maxLength={120}
                        value={siteName}
                        onChange={(e) => setSiteName(e.target.value)}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="ws-city">Editorial Location</FieldLabel>
                      <Input
                        id="ws-city"
                        required={!locationUnconfigured}
                        maxLength={160}
                        placeholder="Not configured — enter city, state or region"
                        value={cityLocation}
                        onChange={(e) => setCityLocation(e.target.value)}
                      />
                      {locationUnconfigured && (
                        <p className="mt-1 text-[11px] text-on-surface-variant">
                          Unconfigured default is hidden publicly until you enter a confirmed location (e.g., district/area, city, or country).
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <FieldLabel htmlFor="ws-tag">English Tagline</FieldLabel>
                    <Input
                      id="ws-tag"
                      required
                      maxLength={280}
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                    />
                  </div>

                  <div>
                    <FieldLabel htmlFor="ws-tatag">Tamil Tagline</FieldLabel>
                    <Input
                      id="ws-tatag"
                      required
                      maxLength={360}
                      className="font-tamil"
                      value={tamilTagline}
                      onChange={(e) => setTamilTagline(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <FieldLabel htmlFor="ws-sup">Support Email</FieldLabel>
                      <Input
                        id="ws-sup"
                        type="email"
                        required={!supportEmailUnconfigured}
                        maxLength={190}
                        placeholder="Not configured — enter support email"
                        value={supportEmail}
                        onChange={(e) => setSupportEmail(e.target.value)}
                      />
                      {supportEmailUnconfigured && (
                        <p className="mt-1 text-[11px] text-on-surface-variant">
                          Hidden publicly until replaced with a genuine email.
                        </p>
                      )}
                    </div>
                    <div>
                      <FieldLabel htmlFor="ws-ed">Editorial Desk Email</FieldLabel>
                      <Input
                        id="ws-ed"
                        type="email"
                        required={!editorialEmailUnconfigured}
                        maxLength={190}
                        placeholder="Not configured — enter editorial email"
                        value={editorialDeskEmail}
                        onChange={(e) => setEditorialDeskEmail(e.target.value)}
                      />
                      {editorialEmailUnconfigured && (
                        <p className="mt-1 text-[11px] text-on-surface-variant">
                          Hidden publicly until replaced with a genuine email.
                        </p>
                      )}
                    </div>
                    <div>
                      <FieldLabel htmlFor="ws-theme">Default Theme (New Visitors)</FieldLabel>
                      <Select
                        id="ws-theme"
                        value={defaultTheme}
                        onChange={(e) =>
                          setDefaultTheme(e.target.value as ThemePreference)
                        }
                      >
                        <option value="light">Light (Cream &amp; Forest Green)</option>
                        <option value="dark">Dark (Charcoal &amp; Sage Green)</option>
                        <option value="system">System Preference</option>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Homepage &amp; Global Visibility Toggles
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showLatestNotificationStrip}
                      onChange={(e) => setShowLatestNotificationStrip(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Show Top Latest Notification Alert Strip on Public Website</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showDailyPracticeWidget}
                      onChange={(e) => setShowDailyPracticeWidget(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Show Interactive Daily Practice Challenge Widget on Homepage</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showRoadmapSection}
                      onChange={(e) => setShowRoadmapSection(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Show Structured Preparation Roadmap Section on Homepage</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer pt-2">
                    <input
                      type="checkbox"
                      checked={maintenanceNoticeEnabled}
                      onChange={(e) => setMaintenanceNoticeEnabled(e.target.checked)}
                      className="h-4 w-4 accent-warning"
                    />
                    <span className="font-semibold text-warning">
                      Enable Non-Blocking Public Maintenance Notice Banner
                    </span>
                  </label>
                  {maintenanceNoticeEnabled && (
                    <div>
                      <FieldLabel htmlFor="ws-maint">Maintenance Banner Text (max 400 chars)</FieldLabel>
                      <Input
                        id="ws-maint"
                        maxLength={400}
                        value={maintenanceNoticeText}
                        onChange={(e) => setMaintenanceNoticeText(e.target.value)}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="flex items-center justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={reloadSettings}
                  disabled={savingSettings}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reload
                </Button>
                <Button type="submit" size="lg" disabled={savingSettings || !canManageSettings}>
                  <Save className="h-4 w-4" />
                  {savingSettings ? 'Saving...' : 'Save & Apply Settings'}
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-on-surface-variant">
              Authorized triage queue for enquiries submitted through <code>/contact</code> ({enquiriesPage?.totalElements ?? 0} total).
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={reloadEnquiries}
              disabled={enquiriesLoading}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Queue
            </Button>
          </div>

          {enquiryFeedback && (
            <div
              role={enquiryFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-xl border px-4 py-3 text-xs ${
                enquiryFeedback.kind === 'success'
                  ? 'border-success/40 bg-success-container/30 text-on-surface'
                  : 'border-error/40 bg-error-container/30 text-error'
              }`}
            >
              {enquiryFeedback.text}
            </div>
          )}

          <SearchFilterBar
            searchQuery={enquiryQuery}
            onSearchChange={(v) => {
              setEnquiryQuery(v);
              setEnquiryPage(0);
            }}
            searchPlaceholder="Search name, email, topic, or message..."
            onReset={() => {
              setEnquiryQuery('');
              setStatusFilter('');
              setTopicFilter('');
              setEnquiryPage(0);
            }}
            filters={[
              {
                id: 'enquiry-status',
                label: 'Status',
                value: statusFilter,
                onChange: (v) => {
                  setStatusFilter(v);
                  setEnquiryPage(0);
                },
                options: [
                  { label: 'All Statuses', value: '' },
                  { label: 'New', value: 'new' },
                  { label: 'In Review', value: 'in_review' },
                  { label: 'Resolved', value: 'resolved' },
                  { label: 'Spam', value: 'spam' },
                  { label: 'Archived', value: 'archived' },
                ],
              },
              {
                id: 'enquiry-topic',
                label: 'Topic',
                value: topicFilter,
                onChange: (v) => {
                  setTopicFilter(v);
                  setEnquiryPage(0);
                },
                options: [
                  { label: 'All Topics', value: '' },
                  ...CONTACT_ENQUIRY_TOPICS.map((t) => ({ label: t, value: t })),
                ],
              },
            ]}
          />

          {enquiriesError && (
            <ErrorState
              error={enquiriesError}
              title="Unable to load contact enquiries"
              onRetry={reloadEnquiries}
            />
          )}

          {enquiriesLoading ? (
            <LoadingState message="Loading contact enquiries..." />
          ) : !enquiriesError && enquiries.length === 0 ? (
            <EmptyState
              title="No contact enquiries found"
              description="Submitted enquiries matching your filters will appear here."
            />
          ) : (
            <DataTable
              data={enquiries}
              columns={enquiryColumns}
              pageSize={ENQUIRY_PAGE_SIZE}
            />
          )}

          {enquiriesPage && (
            <PaginationBar
              page={enquiriesPage.page}
              size={enquiriesPage.size}
              totalElements={enquiriesPage.totalElements}
              totalPages={enquiriesPage.totalPages}
              onPageChange={setEnquiryPage}
              disabled={enquiriesLoading}
            />
          )}

          <Drawer
            open={Boolean(selectedEnquiry)}
            onClose={() => !updatingEnquiry && setSelectedEnquiry(null)}
            title={
              selectedEnquiry
                ? `Enquiry from ${selectedEnquiry.fullName}`
                : 'Contact Enquiry'
            }
          >
            {selectedEnquiry && (
              <div className="space-y-5">
                <div className="space-y-2 rounded-xl border border-outline-variant bg-surface-container-low p-4 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold text-on-surface">
                      {selectedEnquiry.fullName}
                    </span>
                    <span className="text-on-surface-variant">
                      {selectedEnquiry.email}
                    </span>
                  </div>
                  <div className="text-primary font-medium">
                    Topic: {selectedEnquiry.topic}
                  </div>
                  <div className="text-outline">
                    Submitted: {new Date(selectedEnquiry.createdAt).toLocaleString('en-GB')} •
                    Email delivery: <code>{selectedEnquiry.emailDeliveryStatus}</code>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap rounded-lg bg-surface p-3 text-sm text-on-surface border border-outline-variant/60">
                    {selectedEnquiry.message}
                  </p>
                </div>

                <form onSubmit={(e) => void handleUpdateEnquiry(e)} className="space-y-4">
                  <FieldValidationBanner error={enquiryFormError} />
                  <div>
                    <FieldLabel htmlFor="enq-status">Triage Status</FieldLabel>
                    <Select
                      id="enq-status"
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as ContactEnquiryStatus)
                      }
                    >
                      <option value="new">New</option>
                      <option value="in_review">In Review</option>
                      <option value="resolved">Resolved</option>
                      <option value="spam">Spam</option>
                      <option value="archived">Archived</option>
                    </Select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="enq-note">Internal Admin Note (max 500 chars)</FieldLabel>
                    <Textarea
                      id="enq-note"
                      maxLength={500}
                      rows={3}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="Record review outcome or follow-up action..."
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={updatingEnquiry}
                      onClick={() => setSelectedEnquiry(null)}
                    >
                      Close
                    </Button>
                    <Button type="submit" disabled={updatingEnquiry}>
                      {updatingEnquiry ? 'Updating...' : 'Save Status'}
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </Drawer>
        </div>
      )}
    </div>
  );
}
