import { useState, type DragEvent } from 'react';
import { translate } from '../i18n';
import { useProjectStore } from '../store/projectStore';

export function AudioDropzone() {
  const locale = useProjectStore((s) => s.locale);
  const isExporting = useProjectStore((s) => s.isExporting);
  const isLongAudioWarning = useProjectStore((s) => s.isLongAudioWarning);
  const setAudioDraft = useProjectStore((s) => s.setAudioDraft);
  const setErrorKey = useProjectStore((s) => s.setErrorKey);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  const ingestFile = async (filePath: string): Promise<void> => {
    setLoading(true);
    setErrorKey(null);
    const res = await window.creatorApi.importAudio({ filePath });
    setLoading(false);
    if (!res.ok) {
      setErrorKey(res.error.i18nKey);
      return;
    }
    setAudioDraft(res.data);
  };

  const handleBrowse = async (): Promise<void> => {
    if (isExporting || loading) return;
    const res = await window.creatorApi.openFileDialog({ kind: 'audio' });
    if (res.ok && res.data.filePath) {
      await ingestFile(res.data.filePath);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>): Promise<void> => {
    e.preventDefault();
    setDragging(false);
    if (isExporting || loading) return;
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const filePath = window.creatorApi.getPathForFile(file);
    if (filePath) {
      await ingestFile(filePath);
    }
  };

  return (
    <div className="panel">
      <div
        className={`dropzone ${dragging ? 'active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => void handleDrop(e)}
        onClick={() => void handleBrowse()}
      >
        <h3>{translate(locale, 'dropzone.title')}</h3>
        <p style={{ color: 'var(--muted)', marginBottom: 16 }}>
          {translate(locale, 'dropzone.hint')}
        </p>
        <button
          type="button"
          className="btn"
          disabled={isExporting || loading}
          onClick={(e) => {
            e.stopPropagation();
            void handleBrowse();
          }}
        >
          {loading ? '...' : translate(locale, 'dropzone.button')}
        </button>
      </div>

      {isLongAudioWarning && (
        <div className="banner banner-warn" style={{ marginTop: 12 }}>
          <span>{translate(locale, 'dropzone.longAudioWarning')}</span>
        </div>
      )}
    </div>
  );
}
