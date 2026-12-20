import { useEffect } from 'react';
import type { LocaleCode } from '../shared/types/models';
import { AudioDropzone } from './components/AudioDropzone';
import { ExportDrawer } from './components/ExportDrawer';
import { MoodAndVisualPicker } from './components/MoodAndVisualPicker';
import { PixabayGallery } from './components/PixabayGallery';
import { TimelineBar } from './components/TimelineBar';
import { VideoPreview } from './components/VideoPreview';
import { translate } from './i18n';
import { useProjectStore } from './store/projectStore';

export function App() {
  const locale = useProjectStore((s) => s.locale);
  const ir = useProjectStore((s) => s.ir);
  const errorKey = useProjectStore((s) => s.errorKey);
  const setLocale = useProjectStore((s) => s.setLocale);
  const setStarterLoops = useProjectStore((s) => s.setStarterLoops);
  const setErrorKey = useProjectStore((s) => s.setErrorKey);

  useEffect(() => {
    void (async () => {
      const settingsRes = await window.creatorApi.loadSettings();
      if (settingsRes.ok) {
        setLocale(settingsRes.data.locale);
      }
      const loopsRes = await window.creatorApi.listStarterLoops();
      if (loopsRes.ok) {
        setStarterLoops(loopsRes.data);
      }
    })();
  }, [setLocale, setStarterLoops]);

  const handleLocaleChange = async (nextLocale: LocaleCode): Promise<void> => {
    setLocale(nextLocale);
    const settingsRes = await window.creatorApi.loadSettings();
    if (settingsRes.ok) {
      await window.creatorApi.saveSettings({ ...settingsRes.data, locale: nextLocale });
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>{translate(locale, 'app.title')}</h1>
          <p>{translate(locale, 'app.subtitle')}</p>
        </div>
        <div className="header-actions">
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.88rem' }}>
            <span>{translate(locale, 'app.language')}:</span>
            <select
              value={locale}
              onChange={(e) => void handleLocaleChange(e.target.value as LocaleCode)}
            >
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
              <option value="sv">Svenska (Swedish)</option>
            </select>
          </label>
        </div>
      </header>

      {errorKey && (
        <div className="banner banner-error">
          <span>{translate(locale, errorKey)}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void window.creatorApi.openLogsFolder()}
            >
              {translate(locale, 'app.openLogs')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setErrorKey(null)}
            >
              ×
            </button>
          </div>
        </div>
      )}

      <AudioDropzone />

      {ir && (
        <>
          <div className="workspace-grid">
            <VideoPreview />
            <MoodAndVisualPicker />
          </div>
          <TimelineBar />
          <ExportDrawer />
        </>
      )}

      <PixabayGallery />

      <footer className="app-footer">
        <button
          type="button"
          className="link-subtle"
          onClick={() => void window.creatorApi.openLogsFolder()}
        >
          {translate(locale, 'app.openLogs')}
        </button>
      </footer>
    </div>
  );
}
