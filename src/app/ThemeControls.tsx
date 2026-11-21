import { Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from './theme';
export function ThemeToggle() {
  const theme = useTheme();
  return (
    <button
      className="icon-button"
      aria-label={
        theme.resolved === 'dark'
          ? 'Switch to light mode'
          : 'Switch to dark mode'
      }
      title={theme.resolved === 'dark' ? 'Light mode' : 'Dark mode'}
      onClick={() =>
        theme.setPreference(theme.resolved === 'dark' ? 'light' : 'dark')
      }
    >
      {theme.resolved === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
export function ThemeSettings() {
  const theme = useTheme();
  return (
    <section className="simple-card">
      <h2>Appearance</h2>
      <label className="theme-setting">
        <span>Theme</span>
        <select
          value={theme.preference}
          onChange={(event) =>
            theme.setPreference(event.target.value as ThemePreference)
          }
        >
          <option value="system">Use device setting</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
    </section>
  );
}
