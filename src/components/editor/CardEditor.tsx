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
  const [showSend, setShowSend] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [toast, setToast] = useState('');
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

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
    setShowSend(true);
  };

  return (
    <div className="editor-shell">
      <header className="editor-header">
        <div className="editor-header__brand">
          <img src="/design/wix.png" alt="Wix" />
          <span>Greeting Cards</span>
        </div>
        <input
          type="text"
          className="editor-header__title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Card title"
        />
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
        <div className="retro-toolbar" style={{ marginLeft: 'auto' }}>
          <button className="retro-btn retro-btn-sm" onClick={() => undo()} title="Undo">
            Undo
          </button>
          <button className="retro-btn retro-btn-sm" onClick={() => redo()} title="Redo">
            Redo
          </button>
          <button className="retro-btn retro-btn-sm retro-btn-blue" onClick={() => save()} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button className="retro-btn retro-btn-sm" onClick={() => setShowPreview(true)}>
            Preview
          </button>
          <button className="retro-btn retro-btn-sm retro-btn-orange" onClick={handleSend}>
            Send
          </button>
        </div>
        <a href="/my-cards" className="retro-btn retro-btn-sm">
          My Cards
        </a>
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
      </header>

      <div className="editor-main">
        <ElementPalette />
        <div className="editor-canvas-area">
          <div ref={canvasRef}>
            <CardRenderer
              design={design}
              interactive
              selectedId={selectedId}
              onSelectLayer={selectLayer}
              onMoveLayer={moveLayer}
              onResizeLayer={resizeLayer}
              onInteractionStart={pushHistory}
            />
          </div>
        </div>
        <PropertiesPanel />
      </div>

      {showPreview && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            gap: '1rem',
          }}
          onClick={() => setShowPreview(false)}
        >
          <CardRenderer design={design} />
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
