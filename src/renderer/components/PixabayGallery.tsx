import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MAX_MULTI_FLOW_CLIPS } from '../../shared/constants/presets';
import type { PixabayKeyStatus, PixabayVideoHit } from '../../shared/types/models';
import { translate } from '../i18n';
import { useProjectStore } from '../store/projectStore';

const QUICK_TAGS = [
  'night drive',
  'rain window',
  'forest drone',
  'ocean waves',
  'fireplace',
  'calm clouds'
];

interface PixabayGalleryProps {
  embedded?: boolean;
  onKeyStatusChange?: (configured: boolean) => void;
}

export function PixabayGallery({ embedded = false, onKeyStatusChange }: PixabayGalleryProps) {
  const locale = useProjectStore((s) => s.locale);
  const ir = useProjectStore((s) => s.ir);
  const isExporting = useProjectStore((s) => s.isExporting);
  const addLocalVisual = useProjectStore((s) => s.addLocalVisual);
  const removeClipFromSequence = useProjectStore((s) => s.removeClipFromSequence);
  const setErrorKey = useProjectStore((s) => s.setErrorKey);

  const [keyStatus, setKeyStatus] = useState<PixabayKeyStatus>({
    configured: false,
    encryptionAvailable: true
  });
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [hits, setHits] = useState<PixabayVideoHit[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [page, setPage] = useState(1);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [previewingId, setPreviewingId] = useState<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);

  const startHoverPreview = (hitId: number): void => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = window.setTimeout(() => {
      setPreviewingId(hitId);
    }, 250);
  };

  const stopHoverPreview = (hitId: number): void => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setPreviewingId((curr) => (curr === hitId ? null : curr));
  };

  const autoLoadedRef = useRef(false);

  const pickRandomAsmrQuery = (): string => {
    const pool = [...QUICK_TAGS, 'calm nature', 'asmr relaxing'];
    return pool[Math.floor(Math.random() * pool.length)];
  };

  useEffect(() => {
    void (async () => {
      const res = await window.creatorApi.getPixabayKeyStatus();
      if (res.ok) {
        setKeyStatus(res.data);
        if (!res.data.configured) {
          setShowKeyForm(true);
        } else if (!autoLoadedRef.current) {
          autoLoadedRef.current = true;
          const randomTag = pickRandomAsmrQuery();
          setQuery(randomTag);
          void runSearch(randomTag, 1, false);
        }
      }
    })();
    // Run once on mount to check key status and preload sample ASMR clips
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedIds = new Set(ir?.visual.clips.map((c) => c.assetId) ?? []);
  const selectedCount = ir?.visual.clips.length ?? 0;

  const handleSaveKey = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setErrorKey(null);
    const res = await window.creatorApi.savePixabayKey({ apiKey: apiKeyInput.trim() });
    if (!res.ok) {
      setErrorKey(res.error.i18nKey);
      return;
    }
    setKeyStatus(res.data);
    onKeyStatusChange?.(res.data.configured);
    setApiKeyInput('');
    setShowKeyForm(false);
    if (res.data.configured) {
      const randomTag = pickRandomAsmrQuery();
      setQuery(randomTag);
      void runSearch(randomTag, 1, false);
    }
  };

  const handleClearKey = async (): Promise<void> => {
    setErrorKey(null);
    const res = await window.creatorApi.clearPixabayKey();
    if (res.ok) {
      setKeyStatus(res.data);
      onKeyStatusChange?.(res.data.configured);
      setHits([]);
      setTotalHits(0);
      setPage(1);
      setHasSearched(false);
      setShowKeyForm(true);
    }
  };

  const runSearch = async (searchTerm: string, nextPage = 1, append = false): Promise<void> => {
    if (searching) return;
    const cleaned = searchTerm.trim() || 'calm nature';
    setErrorKey(null);
    setSearching(true);
    setHasSearched(true);
    setActiveQuery(cleaned);

    const res = await window.creatorApi.searchPixabay({
      query: cleaned,
      page: nextPage,
      perPage: 20
    });
    setSearching(false);
    if (!res.ok) {
      setErrorKey(res.error.i18nKey);
      return;
    }
    setTotalHits(res.data.totalHits);
    setPage(nextPage);
    setHits((prev) => {
      if (!append) return res.data.hits;
      const seen = new Set(prev.map((h) => h.id));
      return [...prev, ...res.data.hits.filter((h) => !seen.has(h.id))];
    });
  };

  const handleSelectHit = async (hit: PixabayVideoHit): Promise<void> => {
    if (isExporting || downloadingId !== null) return;
    const assetId = `pixabay-${hit.id}`;
    if (selectedIds.has(assetId)) {
      removeClipFromSequence(assetId);
      return;
    }
    setErrorKey(null);
    setDownloadingId(hit.id);
    const res = await window.creatorApi.downloadPixabayVideo({ hit });
    setDownloadingId(null);
    if (!res.ok) {
      setErrorKey(res.error.i18nKey);
      return;
    }
    addLocalVisual(res.data);
  };

  const canLoadMore = hits.length > 0 && hits.length < totalHits;

  return (
    <div className={embedded ? 'embedded-gallery' : 'panel'}>
      <div className="gallery-header">
        <div>
          {!embedded && <h3 style={{ margin: 0 }}>{translate(locale, 'pixabay.title')}</h3>}
          <p style={{ margin: embedded ? 0 : '4px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
            {translate(locale, 'pixabay.credit')}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {!embedded && ir && (
            <span className="badge">
              Selected: {selectedCount} / {MAX_MULTI_FLOW_CLIPS}
            </span>
          )}
          {keyStatus.configured && (
            <span className="badge" style={{ color: '#4ade80' }}>
              {translate(locale, 'pixabay.apiKeyConfigured')}
            </span>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '6px 10px', fontSize: '0.82rem' }}
            onClick={() => setShowKeyForm((prev) => !prev)}
          >
            {translate(locale, 'pixabay.apiKeyToggle')}
          </button>
        </div>
      </div>

      {showKeyForm && (
        <form onSubmit={(e) => void handleSaveKey(e)} className="key-form">
          <input
            type="password"
            className="text-input"
            value={apiKeyInput}
            placeholder={translate(locale, 'pixabay.apiKeyPlaceholder')}
            onChange={(e) => setApiKeyInput(e.target.value)}
          />
          <button type="submit" className="btn" disabled={!apiKeyInput.trim()}>
            {translate(locale, 'pixabay.saveKey')}
          </button>
          {keyStatus.configured && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void handleClearKey()}
            >
              {translate(locale, 'pixabay.clearKey')}
            </button>
          )}
        </form>
      )}

      {keyStatus.configured && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query, 1, false);
            }}
            className="search-row"
          >
            <input
              type="text"
              className="text-input"
              value={query}
              placeholder={translate(locale, 'pixabay.searchPlaceholder')}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="btn" disabled={searching}>
              {searching ? '...' : translate(locale, 'pixabay.searchButton')}
            </button>
          </form>

          <div className="quick-tags">
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className="chip"
                disabled={searching}
                onClick={() => {
                  setQuery(tag);
                  void runSearch(tag, 1, false);
                }}
              >
                {tag}
              </button>
            ))}
          </div>

          {hits.length > 0 && (
            <>
              <div className="pixabay-grid scroll-panel">
                {hits.map((hit) => {
                  const isBusy = downloadingId === hit.id;
                  const isAdded = selectedIds.has(`pixabay-${hit.id}`);
                  const atLimit = !isAdded && selectedCount >= MAX_MULTI_FLOW_CLIPS;
                  return (
                    <div
                      key={hit.id}
                      className={`pixabay-card ${isAdded ? 'pixabay-card-selected' : ''}`}
                    >
                      <div
                        className="pixabay-thumb-wrap"
                        onMouseEnter={() => startHoverPreview(hit.id)}
                        onMouseLeave={() => stopHoverPreview(hit.id)}
                        onClick={() =>
                          setPreviewingId((curr) => (curr === hit.id ? null : hit.id))
                        }
                        title="Hover or click to preview"
                      >
                        {previewingId === hit.id ? (
                          <video
                            src={hit.previewUrl}
                            poster={hit.thumbnailUrl}
                            className="pixabay-thumb"
                            autoPlay
                            muted
                            loop
                            playsInline
                          />
                        ) : (
                          <>
                            <img src={hit.thumbnailUrl} alt={hit.tags} className="pixabay-thumb" />
                            <span className="pixabay-play-badge">▶</span>
                          </>
                        )}
                        <span className="pixabay-duration">{hit.duration}s</span>
                      </div>
                      <div className="pixabay-meta">
                        <div className="pixabay-tags">{hit.tags || `Pixabay #${hit.id}`}</div>
                        <div className="pixabay-sub">
                          {hit.width}×{hit.height} · {hit.user}
                        </div>
                        <button
                          type="button"
                          className={`btn ${isAdded ? '' : 'btn-secondary'}`}
                          style={{ width: '100%', marginTop: 6 }}
                          disabled={isExporting || downloadingId !== null || atLimit}
                          onClick={() => void handleSelectHit(hit)}
                        >
                          {isBusy
                            ? translate(locale, 'pixabay.downloading')
                            : isAdded
                              ? 'Added ✓ (Click to remove)'
                              : atLimit
                                ? `Max ${MAX_MULTI_FLOW_CLIPS} clips`
                                : translate(locale, 'pixabay.addClip')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {canLoadMore && (
                <div style={{ marginTop: 12, textAlign: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={searching}
                    onClick={() => void runSearch(activeQuery, page + 1, true)}
                  >
                    {searching ? '...' : `Load More (${hits.length} / ${totalHits})`}
                  </button>
                </div>
              )}
            </>
          )}

          {hasSearched && !searching && hits.length === 0 && (
            <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginTop: 12 }}>
              {translate(locale, 'pixabay.noResults')}
            </p>
          )}
        </>
      )}
    </div>
  );
}
