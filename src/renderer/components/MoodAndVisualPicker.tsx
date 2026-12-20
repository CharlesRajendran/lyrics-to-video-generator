import { useEffect, useState } from 'react';
import { MAX_MULTI_FLOW_CLIPS, MOOD_CONFIGS } from '../../shared/constants/presets';
import type { MoodId } from '../../shared/types/models';
import { translate } from '../i18n';
import { useProjectStore } from '../store/projectStore';
import { PixabayGallery } from './PixabayGallery';

export function MoodAndVisualPicker() {
  const locale = useProjectStore((s) => s.locale);
  const ir = useProjectStore((s) => s.ir);
  const starterLoops = useProjectStore((s) => s.starterLoops);
  const localVisuals = useProjectStore((s) => s.localVisuals);
  const isExporting = useProjectStore((s) => s.isExporting);
  const setMood = useProjectStore((s) => s.setMood);
  const setVisualMode = useProjectStore((s) => s.setVisualMode);
  const toggleClipSelection = useProjectStore((s) => s.toggleClipSelection);
  const removeClipFromSequence = useProjectStore((s) => s.removeClipFromSequence);
  const addLocalVisual = useProjectStore((s) => s.addLocalVisual);
  const setErrorKey = useProjectStore((s) => s.setErrorKey);

  const [hasPixabayKey, setHasPixabayKey] = useState(false);
  const [activeTab, setActiveTab] = useState<'defaults' | 'pixabay'>('defaults');

  useEffect(() => {
    void (async () => {
      const res = await window.creatorApi.getPixabayKeyStatus();
      if (res.ok && res.data.configured) {
        setHasPixabayKey(true);
        setActiveTab('pixabay');
      }
    })();
  }, []);

  if (!ir) return null;

  const selectedIds = new Set(ir.visual.clips.map((c) => c.assetId));

  const handleImportLocal = async (): Promise<void> => {
    if (isExporting) return;
    const dialogRes = await window.creatorApi.openFileDialog({ kind: 'visual' });
    if (!dialogRes.ok || !dialogRes.data.filePath) return;
    const res = await window.creatorApi.importLocalVisual({ filePath: dialogRes.data.filePath });
    if (!res.ok) {
      setErrorKey(res.error.i18nKey);
      return;
    }
    addLocalVisual(res.data);
  };

  const allAssets = [...starterLoops, ...localVisuals];

  return (
    <div className="panel">
      <div className="visual-header">
        <h3 style={{ margin: 0 }}>{translate(locale, 'mood.sectionTitle')}</h3>
        <span className="badge">
          Selected: {ir.visual.clips.length} / {MAX_MULTI_FLOW_CLIPS}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 8, margin: '10px 0 12px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn ${ir.visual.mode === 'single-loop' ? '' : 'btn-secondary'}`}
          disabled={isExporting}
          onClick={() => setVisualMode('single-loop')}
        >
          {translate(locale, 'visual.modeSingle')}
        </button>
        <button
          type="button"
          className={`btn ${ir.visual.mode === 'multi-flow' ? '' : 'btn-secondary'}`}
          disabled={isExporting}
          onClick={() => setVisualMode('multi-flow')}
        >
          {translate(locale, 'visual.modeMulti')}
        </button>
      </div>

      {ir.visual.clips.length > 0 && (
        <div className="selected-queue scroll-panel">
          {ir.visual.clips.map((c, idx) => {
            const asset = allAssets.find((a) => a.id === c.assetId);
            const label = asset
              ? asset.source === 'bundled'
                ? translate(locale, asset.titleKey)
                : asset.titleKey
              : c.assetId;
            return (
              <span key={`${c.assetId}-${idx}`} className="queue-pill">
                <span>
                  {idx + 1}. {label}
                </span>
                {ir.visual.clips.length > 1 && (
                  <button
                    type="button"
                    className="queue-remove"
                    disabled={isExporting}
                    onClick={() => removeClipFromSequence(c.assetId)}
                  >
                    ×
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      <div className="visual-tabs">
        {hasPixabayKey ? (
          <>
            <button
              type="button"
              className={`visual-tab ${activeTab === 'pixabay' ? 'active' : ''}`}
              onClick={() => setActiveTab('pixabay')}
            >
              Stock Gallery (Pixabay)
            </button>
            <button
              type="button"
              className={`visual-tab ${activeTab === 'defaults' ? 'active' : ''}`}
              onClick={() => setActiveTab('defaults')}
            >
              Built-in &amp; Local
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`visual-tab ${activeTab === 'defaults' ? 'active' : ''}`}
              onClick={() => setActiveTab('defaults')}
            >
              Built-in &amp; Local
            </button>
            <button
              type="button"
              className={`visual-tab ${activeTab === 'pixabay' ? 'active' : ''}`}
              onClick={() => setActiveTab('pixabay')}
            >
              Stock Gallery (Pixabay)
            </button>
          </>
        )}
      </div>

      {activeTab === 'defaults' ? (
        <div>
          <div className="mood-grid">
            {(Object.keys(MOOD_CONFIGS) as MoodId[]).map((moodId) => {
              const starter = starterLoops.find((l) => l.moods.includes(moodId));
              const isSelected = starter ? selectedIds.has(starter.id) : ir.visual.moodId === moodId;
              return (
                <button
                  key={moodId}
                  type="button"
                  className={`mood-card ${isSelected ? 'selected' : ''}`}
                  disabled={isExporting}
                  onClick={() => {
                    setMood(moodId);
                    if (starter && ir.visual.mode === 'multi-flow') {
                      toggleClipSelection(starter.id);
                    }
                  }}
                >
                  <div style={{ fontWeight: 600 }}>
                    {translate(locale, MOOD_CONFIGS[moodId].labelKey)}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <span className="badge">{translate(locale, 'visual.badgeVideo')}</span>
                    <span className="badge">CC0</span>
                  </div>
                </button>
              );
            })}
          </div>

          {localVisuals.length > 0 && (
            <div className="mood-grid local-clips-scroll scroll-panel">
              {localVisuals.map((asset) => {
                const isSelected = selectedIds.has(asset.id);
                return (
                  <button
                    key={asset.id}
                    type="button"
                    className={`mood-card ${isSelected ? 'selected' : ''}`}
                    disabled={isExporting}
                    onClick={() => toggleClipSelection(asset.id)}
                  >
                    <div style={{ fontWeight: 600, wordBreak: 'break-word' }}>{asset.titleKey}</div>
                    <div style={{ marginTop: 4 }}>
                      <span className="badge">
                        {translate(
                          locale,
                          asset.mediaType === 'image' ? 'visual.badgePhoto' : 'visual.badgeVideo'
                        )}
                      </span>
                      {asset.source === 'pixabay' && <span className="badge">Pixabay</span>}
                      {asset.isLowRes && (
                        <span className="badge badge-warn">
                          {translate(locale, 'visual.warnLowRes')}
                        </span>
                      )}
                      {asset.isPortrait && (
                        <span className="badge badge-warn">
                          {translate(locale, 'visual.warnPortrait')}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            disabled={isExporting}
            onClick={() => void handleImportLocal()}
          >
            {translate(locale, 'visual.importLocal')}
          </button>

          {allAssets.length === 0 && (
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginTop: 10 }}>
              No bundled starter loops detected yet; import any local video or photo to preview and
              export.
            </p>
          )}
        </div>
      ) : (
        <PixabayGallery embedded onKeyStatusChange={(configured) => setHasPixabayKey(configured)} />
      )}
    </div>
  );
}
