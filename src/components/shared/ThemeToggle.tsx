import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/utils/cn';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { preference, resolvedTheme, setPreference, toggleTheme } = useTheme();

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
        title={`Current theme: ${resolvedTheme} (${preference})`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
      >
        {resolvedTheme === 'dark' ? (
          <Sun className="h-4 w-4 text-primary" />
        ) : (
          <Moon className="h-4 w-4 text-primary" />
        )}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center rounded-lg border border-outline-variant bg-surface-container p-0.5"
    >
      {(
        [
          { id: 'light', label: 'Light', Icon: Sun },
          { id: 'dark', label: 'Dark', Icon: Moon },
          { id: 'system', label: 'System', Icon: Monitor },
        ] as const
      ).map(({ id, label, Icon }) => {
        const active = preference === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setPreference(id)}
            aria-pressed={active}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
              active
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
