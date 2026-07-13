import { useCallback, useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import * as items from '@wix/wix-data-items-sdk';
import CardRenderer from '../CardRenderer';
import ElementPalette from './ElementPalette';
import PropertiesPanel from './PropertiesPanel';
import SendCardModal from './SendCardModal';
import { useEditorStore } from '../../stores/editorStore';
import type { CardDesign } from '../../lib/types';
import { CANVAS_SIZES, DEFAULT_DESIGN, resolveCanvasAspect, type CanvasAspect } from '../../lib/types';

interface CardEditorProps {
  memberId: string;
  memberEmail: string;
  memberDisplayName: string;
  initialCardId?: string;
  initialDesign?: CardDesign;
  initialTitle?: string;
}

type MobileSheet = 'add' | 'edit' | 'more' | null;

const MOBILE_MQ = '(max-width: 900px)';

function IconUndo() {
  return (
    <svg className="editor-header__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"
      />
    </svg>
  );
}

function IconRedo() {
  return (
    <svg className="editor-header__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z"
      />
    </svg>
  );
}

function IconEye() {
  return (
    <svg className="editor-header__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 5c-7 0-10 7-10 7s3 7 10 7 10-7 10-7-3-7-10-7zm0 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
      />
    </svg>
  );
}

function IconDisk() {
  return (
    <svg className="editor-header__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10v4z"
      />
    </svg>
  );
}

function IconEnvelope() {
  return (
    <svg className="editor-header__icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5L4 8V6l8 5 8-5v2z"
      />
    </svg>
  );
}

async function saveToCms(
  design: CardDesign,
  title: string,
  cardId: string | null,
  memberId: string,
  memberEmail: string,
  thumbnailDataUrl?: string,
): Promise<string> {
  const designJson = JSON.stringify(design);

  if (cardId) {
    // Wix Data update replaces the whole record — merge so we keep viewSlug / send fields.
    const existing = (await items.get('GreetingCards', cardId)) as Record<string, unknown>;
    const systemKeys = new Set([
      '_id',
      '_owner',
      '_createdDate',
      '_updatedDate',
      '_createdDate$date',
      '_updatedDate$date',
    ]);
    const merged: Record<string, unknown> = { _id: cardId };
    for (const [key, value] of Object.entries(existing)) {
      if (systemKeys.has(key)) continue;
      merged[key] = value;
    }
    Object.assign(merged, {
      title,
      designJson,
      background: design.canvas.background,
      creatorMemberId: memberId,
      creatorEmail: memberEmail,
      ...(thumbnailDataUrl ? { thumbnail: thumbnailDataUrl } : {}),
    });
    // Don't accidentally reset a sent card back to draft on save.
    if (merged.status !== 'sent') {
      merged.status = 'draft';
      merged.sent = false;
    }
    await items.update('GreetingCards', merged);
    return cardId;
  }

  const result = await items.insert('GreetingCards', {
    title,
    designJson,
    background: design.canvas.background,
    creatorMemberId: memberId,
    creatorEmail: memberEmail,
    status: 'draft',
    sent: false,
    viewSlug: crypto.randomUUID(),
    ...(thumbnailDataUrl ? { thumbnail: thumbnailDataUrl } : {}),
  });
  return result._id as string;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_MQ).matches : false,
  );

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

function PreviewFit({ design }: { design: CardDesign }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(1);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const maxW = el.clientWidth;
      const maxH = el.clientHeight;
      const next = Math.min(1, maxW / design.canvas.width, maxH / design.canvas.height);
      setPreviewScale(Number.isFinite(next) && next > 0 ? next : 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [design.canvas.width, design.canvas.height]);

  return (
    <div ref={wrapRef} className="editor-preview-overlay__fit" onClick={(e) => e.stopPropagation()}>
      <div
        style={{
          width: design.canvas.width * previewScale,
          height: design.canvas.height * previewScale,
          position: 'relative',
        }}
      >
        <div
          style={{
            width: design.canvas.width,
            height: design.canvas.height,
            transform: `scale(${previewScale})`,
            transformOrigin: 'top left',
          }}
        >
          <CardRenderer design={design} />
        </div>
      </div>
    </div>
  );
}

export default function CardEditor({
  memberId,
  memberEmail,
  memberDisplayName,
  initialCardId,
  initialDesign,
  initialTitle,
}: CardEditorProps) {
  const initial = (memberDisplayName?.[0] || memberEmail?.[0] || '?').toUpperCase();
  const canvasRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [showSend, setShowSend] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [toast, setToast] = useState('');
  const [scale, setScale] = useState(1);
  const [sheet, setSheet] = useState<MobileSheet>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const isMobile = useIsMobile();

  const {
    design,
    selectedId,
    title,
    cardId,
    isDirty,
    isSaving,
    loadDesign,
    selectLayer,
    moveLayer,
    resizeLayer,
    setTitle,
    setCardId,
    markSaved,
    setSaving,
    undo,
    redo,
    pushHistory,
    setCanvasAspect,
  } = useEditorStore();

  const canvasAspect = resolveCanvasAspect(design.canvas.width, design.canvas.height);

  useEffect(() => {
    if (initialDesign) {
      loadDesign(initialDesign, initialTitle, initialCardId);
    } else if (!cardId) {
      loadDesign(DEFAULT_DESIGN, 'My Greeting Card', initialCardId);
    }
  }, []);

  // Fit canvas into the available stage.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const updateScale = () => {
      const pad = isMobile ? 16 : 48;
      const availW = Math.max(120, stage.clientWidth - pad);
      const availH = Math.max(120, stage.clientHeight - pad);
      const next = Math.min(1, availW / design.canvas.width, availH / design.canvas.height);
      setScale(Number.isFinite(next) && next > 0 ? next : 1);
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [design.canvas.width, design.canvas.height, isMobile]);

  // On mobile, open the Edit sheet when a layer is selected.
  useEffect(() => {
    if (!isMobile) return;
    if (selectedId) setSheet('edit');
  }, [selectedId, isMobile]);

  useEffect(() => {
    if (!isMobile) setSheet(null);
  }, [isMobile]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const captureThumbnail = useCallback(async (): Promise<string | undefined> => {
    if (!canvasRef.current) return undefined;
    try {
      const canvas = await html2canvas(canvasRef.current, { scale: 0.5, useCORS: true });
      return canvas.toDataURL('image/png');
    } catch {
      return undefined;
    }
  }, []);

  const save = useCallback(
    async (silent = false) => {
      setSaving(true);
      try {
        const thumb = await captureThumbnail();
        const id = await saveToCms(design, title, cardId, memberId, memberEmail, thumb);
        if (!cardId) setCardId(id);
        markSaved();
        if (!silent) showToast('★ Card saved!');
        if (!cardId && id) {
          window.history.replaceState({}, '', `/create/${id}`);
        }
      } catch (err) {
        if (!silent) showToast('Save failed — try again');
        console.error(err);
      } finally {
        setSaving(false);
      }
    },
    [design, title, cardId, memberId, memberEmail, captureThumbnail],
  );

  // Auto-save debounced
  useEffect(() => {
    if (!isDirty || !cardId) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(true), 2000);
    return () => clearTimeout(saveTimer.current);
  }, [design, title, isDirty, cardId]);

  const handleSend = async () => {
    if (!cardId) await save(true);
    setSheet(null);
    setShowSend(true);
  };

  const handleSelectLayer = (id: string | null) => {
    selectLayer(id);
    if (isMobile && !id && sheet === 'edit') {
      // Keep edit sheet open with empty state, or close — close feels cleaner.
      setSheet(null);
    }
  };

  const aspectControls = (
    <div className="canvas-aspect" role="group" aria-label="Canvas size">
      {(Object.keys(CANVAS_SIZES) as CanvasAspect[]).map((aspect) => (
        <button
          key={aspect}
          type="button"
          className={`canvas-aspect__btn${canvasAspect === aspect ? ' is-active' : ''}`}
          onClick={() => setCanvasAspect(aspect)}
          title={`${CANVAS_SIZES[aspect].label} (${CANVAS_SIZES[aspect].width}×${CANVAS_SIZES[aspect].height})`}
        >
          <span className={`canvas-aspect__icon canvas-aspect__icon--${aspect}`} aria-hidden="true" />
          {CANVAS_SIZES[aspect].label}
        </button>
      ))}
    </div>
  );

  const authBlock = (
    <div className="auth-indicator auth-indicator--in" title={memberEmail}>
      <span className="auth-indicator__dot" aria-hidden="true" />
      <span className="auth-indicator__avatar" aria-hidden="true">
        {initial}
      </span>
      <div className="auth-indicator__meta">
        <span className="auth-indicator__label">Signed in</span>
        <span className="auth-indicator__name">{memberDisplayName}</span>
      </div>
      <form method="POST" action="/api/auth/logout?returnToUrl=%2F">
        <button type="submit" className="retro-btn retro-btn-sm auth-indicator__logout">
          Log Out
        </button>
      </form>
    </div>
  );

  return (
    <div className={`editor-shell${isMobile ? ' editor-shell--mobile' : ''}`}>
      <header className="editor-header">
        <div className="editor-header__brand">
          <img src="/design/wix.png" alt="Wix" />
          <span className="editor-header__brand-text">Greeting Cards</span>
        </div>
        <input
          type="text"
          className="editor-header__title-input editor-header__desktop-only"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Card title"
        />
        <div className="editor-header__desktop-only">{aspectControls}</div>
        <div className="retro-toolbar editor-header__toolbar">
          <button
            type="button"
            className="retro-btn retro-btn-sm editor-header__tool-btn"
            onClick={() => undo()}
            title="Undo"
            aria-label="Undo"
          >
            <span className="editor-header__btn-label">Undo</span>
            <IconUndo />
          </button>
          <button
            type="button"
            className="retro-btn retro-btn-sm editor-header__tool-btn"
            onClick={() => redo()}
            title="Redo"
            aria-label="Redo"
          >
            <span className="editor-header__btn-label">Redo</span>
            <IconRedo />
          </button>
          <button
            type="button"
            className="retro-btn retro-btn-sm retro-btn-blue editor-header__tool-btn"
            onClick={() => save()}
            disabled={isSaving}
            title={isSaving ? 'Saving…' : 'Save'}
            aria-label={isSaving ? 'Saving' : 'Save'}
          >
            <span className="editor-header__btn-label">{isSaving ? 'Saving...' : 'Save'}</span>
            <IconDisk />
          </button>
          <button
            type="button"
            className="retro-btn retro-btn-sm editor-header__tool-btn"
            onClick={() => setShowPreview(true)}
            title="Preview"
            aria-label="Preview"
          >
            <span className="editor-header__btn-label">Preview</span>
            <IconEye />
          </button>
          <button
            type="button"
            className="retro-btn retro-btn-sm retro-btn-orange editor-header__tool-btn"
            onClick={handleSend}
            title="Send"
            aria-label="Send"
          >
            <span className="editor-header__btn-label">Send</span>
            <IconEnvelope />
          </button>
        </div>
        <a href="/my-cards" className="retro-btn retro-btn-sm editor-header__desktop-only">
          My Cards
        </a>
        <div className="editor-header__desktop-only">{authBlock}</div>
        <button
          type="button"
          className="retro-btn retro-btn-sm editor-header__mobile-only"
          aria-label="More options"
          onClick={() => setSheet(sheet === 'more' ? null : 'more')}
        >
          ⋯
        </button>
      </header>

      <div className="editor-main">
        <aside className="editor-sidebar editor-sidebar--desktop" aria-label="Add elements">
          <ElementPalette />
        </aside>

        <div className="editor-canvas-area" ref={stageRef}>
          <div
            className="editor-canvas-stage"
            style={{
              width: design.canvas.width * scale,
              height: design.canvas.height * scale,
            }}
          >
            <div
              ref={canvasRef}
              className="editor-canvas-scale"
              style={{
                width: design.canvas.width,
                height: design.canvas.height,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
              }}
            >
              <CardRenderer
                design={design}
                interactive
                scale={scale}
                selectedId={selectedId}
                onSelectLayer={handleSelectLayer}
                onMoveLayer={moveLayer}
                onResizeLayer={resizeLayer}
                onInteractionStart={pushHistory}
              />
            </div>
          </div>
        </div>

        <aside className="editor-properties editor-properties--desktop" aria-label="Layer properties">
          <PropertiesPanel />
        </aside>
      </div>

      <nav className="editor-mobile-nav" aria-label="Editor tools">
        <button
          type="button"
          className={`editor-mobile-nav__btn${sheet === 'add' ? ' is-active' : ''}`}
          onClick={() => setSheet(sheet === 'add' ? null : 'add')}
        >
          Add
        </button>
        <button
          type="button"
          className={`editor-mobile-nav__btn${sheet === 'edit' ? ' is-active' : ''}`}
          onClick={() => setSheet(sheet === 'edit' ? null : 'edit')}
        >
          Edit
        </button>
        <button
          type="button"
          className={`editor-mobile-nav__btn${sheet === 'more' ? ' is-active' : ''}`}
          onClick={() => setSheet(sheet === 'more' ? null : 'more')}
        >
          More
        </button>
      </nav>

      {sheet && (
        <div className="editor-sheet-backdrop" onClick={() => setSheet(null)} role="presentation">
          <div
            className="editor-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={sheet === 'add' ? 'Add elements' : sheet === 'edit' ? 'Edit element' : 'More options'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="editor-sheet__grab" aria-hidden="true" />
            <div className="editor-sheet__header">
              <strong>{sheet === 'add' ? 'Add' : sheet === 'edit' ? 'Edit' : 'More'}</strong>
              <button type="button" className="retro-btn retro-btn-sm" onClick={() => setSheet(null)}>
                Done
              </button>
            </div>
            <div className="editor-sheet__body">
              {sheet === 'add' && <ElementPalette compact />}
              {sheet === 'edit' && <PropertiesPanel />}
              {sheet === 'more' && (
                <div className="editor-more-panel">
                  <label className="editor-more-panel__field">
                    Card title
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      aria-label="Card title"
                    />
                  </label>
                  <div className="editor-more-panel__section">
                    <span className="editor-more-panel__label">Canvas size</span>
                    {aspectControls}
                  </div>
                  <div className="editor-more-panel__actions">
                    <a href="/my-cards" className="retro-btn retro-btn-sm">
                      My Cards
                    </a>
                  </div>
                  {authBlock}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showPreview && (
        <div
          className="editor-preview-overlay"
          onClick={() => setShowPreview(false)}
          role="presentation"
        >
          <div className="editor-preview-overlay__fit-wrap">
            <PreviewFit design={design} />
          </div>
          <button className="retro-btn retro-btn-blue" onClick={() => setShowPreview(false)}>
            Close Preview
          </button>
        </div>
      )}

      {showSend && cardId && (
        <SendCardModal
          cardId={cardId}
          onClose={() => setShowSend(false)}
          onSent={(result) =>
            showToast(
              result.automationTriggered
                ? 'Card sent! ★'
                : result.note || 'Card saved — share the link (automation not triggered)',
            )
          }
        />
      )}

      {toast && <div className="retro-toast">{toast}</div>}
    </div>
  );
}
