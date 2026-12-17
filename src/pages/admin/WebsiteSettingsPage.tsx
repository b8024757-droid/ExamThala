import React, { useState } from 'react';
import { Settings } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { FieldLabel, Input, Select } from '@/components/ui/Input';
import type { ThemePreference } from '@/types/models';

export default function WebsiteSettingsPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const { setPreference } = useTheme();
  const s = state.websiteSettings;

  const [siteName, setSiteName] = useState(s.siteName);
  const [tagline, setTagline] = useState(s.tagline);
  const [tamilTagline, setTamilTagline] = useState(s.tamilTagline);
  const [supportEmail, setSupportEmail] = useState(s.supportEmail);
  const [editorialDeskEmail, setEditorialDeskEmail] = useState(s.editorialDeskEmail);
  const [cityLocation, setCityLocation] = useState(s.cityLocation);
  const [defaultTheme, setDefaultTheme] = useState<ThemePreference>(s.defaultTheme);
  const [showLatestNotificationStrip, setShowLatestNotificationStrip] = useState(
    s.showLatestNotificationStrip
  );
  const [showDailyPracticeWidget, setShowDailyPracticeWidget] = useState(
    s.showDailyPracticeWidget
  );
  const [showRoadmapSection, setShowRoadmapSection] = useState(
    s.showRoadmapSection
  );
  const [maintenanceNoticeEnabled, setMaintenanceNoticeEnabled] = useState(
    s.maintenanceNoticeEnabled
  );
  const [maintenanceNoticeText, setMaintenanceNoticeText] = useState(
    s.maintenanceNoticeText
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    adminAdapter.updateWebsiteSettings({
      siteName: siteName.trim() || 'ExamThala',
      tagline: tagline.trim(),
      tamilTagline: tamilTagline.trim(),
      supportEmail: supportEmail.trim(),
      editorialDeskEmail: editorialDeskEmail.trim(),
      cityLocation: cityLocation.trim(),
      defaultTheme,
      showLatestNotificationStrip,
      showDailyPracticeWidget,
      showRoadmapSection,
      maintenanceNoticeEnabled,
      maintenanceNoticeText: maintenanceNoticeText.trim(),
    });
    setPreference(defaultTheme);
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-primary" />
        <h2 className="font-headline text-xl font-bold text-on-surface">
          Global Website Settings
        </h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Portal Identity &amp; Support</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ws-name">Site Name</FieldLabel>
              <Input
                id="ws-name"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ws-city">Editorial Location</FieldLabel>
              <Input
                id="ws-city"
                value={cityLocation}
                onChange={(e) => setCityLocation(e.target.value)}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ws-tag">English Tagline</FieldLabel>
            <Input
              id="ws-tag"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>

          <div>
            <FieldLabel htmlFor="ws-tatag">Tamil Tagline</FieldLabel>
            <Input
              id="ws-tatag"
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
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ws-ed">Editorial Desk Email</FieldLabel>
              <Input
                id="ws-ed"
                type="email"
                value={editorialDeskEmail}
                onChange={(e) => setEditorialDeskEmail(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ws-theme">Default Theme Preference</FieldLabel>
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
              Enable Public Maintenance Notice Banner
            </span>
          </label>
          {maintenanceNoticeEnabled && (
            <div>
              <FieldLabel htmlFor="ws-maint">Maintenance Banner Text</FieldLabel>
              <Input
                id="ws-maint"
                value={maintenanceNoticeText}
                onChange={(e) => setMaintenanceNoticeText(e.target.value)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg">
          Save &amp; Apply Settings
        </Button>
      </div>
    </form>
  );
}
