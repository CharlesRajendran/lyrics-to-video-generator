import { useEffect } from 'react';
import { estimateExportBytes, EXPORT_PRESETS } from '../../shared/constants/presets';
import type { ExportPresetId } from '../../shared/types/models';
import { translate } from '../i18n';
import { useProjectStore } from '../store/projectStore';

export function ExportDrawer() {
  const locale = useProjectStore((s) => s.locale);
  const ir = useProjectStore((s) => s.ir);
  const isExporting = useProjectStore((s) => s.isExporting);
  const exportProgress = useProjectStore((s) => s.exportProgress);
  const lastExportPath = useProjectStore((s) => s.lastExportPath);
  const lastEncoderUsed = useProjectStore((s) => s.lastEncoderUsed);
  const setExportPreset = useProjectStore((s) => s.setExportPreset);
  const setExporting = useProjectStore((s) => s.setExporting);
  const setExportProgress = useProjectStore((s) => s.setExportProgress);
  const setExportResult = useProjectStore((s) => s.setExportResult);
  const setErrorKey = useProjectStore((s) => s.setErrorKey);

  useEffect(() => {
    return window.creatorApi.onExportProgress((evt) => {
      setExportProgress(evt);
    });
  }, [setExportProgress]);

  if (!ir) return null;

  const estimatedMb = (estimateExportBytes(ir) / 1_000_000).toFixed(1);

  const handleExport = async (): Promise<void> => {
    if (isExporting || ir.visual.clips.length === 0) return;
    setErrorKey(null);
    setExportResult(null, null);

    const saveRes = await window.creatorApi.saveFileDialog({
      defaultFileName: 'youtube-video.mp4'
    });
    if (!saveRes.ok || !saveRes.data.filePath) return;

    const outputPath = saveRes.data.filePath;
    setExporting(true);
    setExportProgress({
      jobId: 'pending',
      stage: 'normalize',
      percent: 0,
      outTimeSec: 0,
      etaSec: null
    });

    const res = await window.creatorApi.startExport({ ir, outputPath });
    setExporting(false);

    if (!res.ok) {
      setErrorKey(res.error.i18nKey);
      return;
    }
    setExportResult(res.data.outputPath, res.data.encoderUsed);
  };

  const handleCancel = async (): Promise<void> => {
    if (!exportProgress?.jobId) return;
    await window.creatorApi.cancelExport({ jobId: exportProgress.jobId });
  };

  return (
    <div className="panel">
      <h3 style={{ marginTop: 0 }}>{translate(locale, 'export.title')}</h3>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        {(Object.keys(EXPORT_PRESETS) as ExportPresetId[]).map((presetId) => (
          <button
            key={presetId}
            type="button"
            className={`btn ${ir.exportPresetId === presetId ? '' : 'btn-secondary'}`}
            disabled={isExporting}
            onClick={() => setExportPreset(presetId)}
          >
            {translate(locale, EXPORT_PRESETS[presetId].labelKey)}
          </button>
        ))}
      </div>

      <p style={{ color: 'var(--muted)', fontSize: '0.9rem', margin: '6px 0' }}>
        {translate(locale, 'export.estimatedSize')}: ~{estimatedMb} MB
      </p>
      <p style={{ color: 'var(--muted)', fontSize: '0.82rem', margin: '6px 0 14px' }}>
        {translate(locale, 'export.rightsNotice')}
      </p>

      {isExporting && exportProgress && (
        <div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${exportProgress.percent}%` }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
              {exportProgress.stage} ({exportProgress.percent}%)
            </span>
            <button type="button" className="btn btn-danger" onClick={() => void handleCancel()}>
              {translate(locale, 'export.cancel')}
            </button>
          </div>
        </div>
      )}

      {!isExporting && (
        <button
          type="button"
          className="btn"
          disabled={ir.visual.clips.length === 0}
          onClick={() => void handleExport()}
        >
          {translate(locale, 'export.button')}
        </button>
      )}

      {lastExportPath && (
        <div className="banner banner-success" style={{ marginTop: 12 }}>
          <span>{lastExportPath}</span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void window.creatorApi.revealInFolder({ filePath: lastExportPath })}
          >
            {translate(locale, 'export.reveal')}
          </button>
        </div>
      )}

      {lastEncoderUsed?.requiresQuickTimeNotice && (
        <div className="banner banner-warn" style={{ marginTop: 10 }}>
          <span>{translate(locale, 'export.quickTimeNotice')}</span>
        </div>
      )}
    </div>
  );
}
