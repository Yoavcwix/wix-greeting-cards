import type { CardDesign, DesignLayer, TextLayerProps, ImageLayerProps } from '../lib/types';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface CardRendererProps {
  design: CardDesign;
  className?: string;
  interactive?: boolean;
  /** Visual scale of the canvas (pointer deltas are divided by this). */
  scale?: number;
  selectedId?: string | null;
  onSelectLayer?: (id: string | null) => void;
  onMoveLayer?: (id: string, x: number, y: number) => void;
  onResizeLayer?: (id: string, box: { x: number; y: number; width: number; height: number }) => void;
  onInteractionStart?: () => void;
}

const MIN_SIZE = 24;
const HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const CORNER_HANDLES: ResizeHandle[] = ['nw', 'ne', 'se', 'sw'];

function clampSize(n: number) {
  return Math.max(MIN_SIZE, n);
}

function applyResize(
  handle: ResizeHandle,
  orig: { x: number; y: number; width: number; height: number },
  dx: number,
  dy: number,
) {
  let { x, y, width, height } = orig;

  switch (handle) {
    case 'e':
      width = clampSize(orig.width + dx);
      break;
    case 'w':
      width = clampSize(orig.width - dx);
      x = orig.x + (orig.width - width);
      break;
    case 's':
      height = clampSize(orig.height + dy);
      break;
    case 'n':
      height = clampSize(orig.height - dy);
      y = orig.y + (orig.height - height);
      break;
    case 'se':
      width = clampSize(orig.width + dx);
      height = clampSize(orig.height + dy);
      break;
    case 'sw':
      width = clampSize(orig.width - dx);
      height = clampSize(orig.height + dy);
      x = orig.x + (orig.width - width);
      break;
    case 'ne':
      width = clampSize(orig.width + dx);
      height = clampSize(orig.height - dy);
      y = orig.y + (orig.height - height);
      break;
    case 'nw':
      width = clampSize(orig.width - dx);
      height = clampSize(orig.height - dy);
      x = orig.x + (orig.width - width);
      y = orig.y + (orig.height - height);
      break;
  }

  return { x, y, width, height };
}

function renderLayer(layer: DesignLayer) {
  const style: React.CSSProperties = {
    position: 'absolute',
    left: layer.x,
    top: layer.y,
    width: layer.width,
    height: layer.height,
    transform: `rotate(${layer.rotation}deg)`,
    zIndex: layer.zIndex,
  };

  if (layer.type === 'text') {
    const props = layer.props as TextLayerProps;
    return (
      <div
        key={layer.id}
        style={{
          ...style,
          fontFamily: props.fontFamily,
          fontSize: props.fontSize,
          color: props.color,
          fontWeight: props.fontWeight || 'normal',
          textAlign: props.textAlign || 'left',
          display: 'flex',
          alignItems: 'center',
          justifyContent: props.textAlign === 'center' ? 'center' : 'flex-start',
          wordBreak: 'break-word',
          lineHeight: 1.2,
        }}
      >
        {props.content}
      </div>
    );
  }

  const props = layer.props as ImageLayerProps;
  return (
    <img
      key={layer.id}
      src={props.src}
      alt=""
      draggable={false}
      style={{
        ...style,
        objectFit: props.objectFit || 'contain',
        pointerEvents: 'none',
      }}
    />
  );
}

export default function CardRenderer({
  design,
  className = '',
  interactive = false,
  scale = 1,
  selectedId,
  onSelectLayer,
  onMoveLayer,
  onResizeLayer,
  onInteractionStart,
}: CardRendererProps) {
  const sorted = [...design.layers].sort((a, b) => a.zIndex - b.zIndex);
  const safeScale = scale > 0 ? scale : 1;
  const handles = safeScale < 0.85 ? CORNER_HANDLES : HANDLES;

  const handlePointerDown = (e: React.PointerEvent, layer: DesignLayer) => {
    if (!interactive || !onSelectLayer) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    onSelectLayer(layer.id);

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = layer.x;
    const origY = layer.y;
    let started = false;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / safeScale;
      const dy = (ev.clientY - startY) / safeScale;
      if (!started && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        started = true;
        onInteractionStart?.();
      }
      if (started) onMoveLayer?.(layer.id, origX + dx, origY + dy);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleResizePointerDown = (e: React.PointerEvent, layer: DesignLayer, handle: ResizeHandle) => {
    if (!interactive || !onResizeLayer) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    onSelectLayer?.(layer.id);
    onInteractionStart?.();

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: layer.x, y: layer.y, width: layer.width, height: layer.height };

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / safeScale;
      const dy = (ev.clientY - startY) / safeScale;
      onResizeLayer(layer.id, applyResize(handle, orig, dx, dy));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div
      className={`card-reflection ${className}`}
      style={{
        position: 'relative',
        width: design.canvas.width,
        height: design.canvas.height,
        background: design.canvas.background,
        border: '4px solid #fff',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5), inset 0 0 0 2px #ccc',
        overflow: interactive ? 'visible' : 'hidden',
        flexShrink: 0,
        touchAction: interactive ? 'none' : undefined,
      }}
      onPointerDown={(e) => {
        if (interactive && e.target === e.currentTarget) {
          onSelectLayer?.(null);
        }
      }}
    >
      {sorted.map((layer) => {
        const isSelected = selectedId === layer.id;
        return (
          <div
            key={layer.id}
            className={`canvas-element ${isSelected ? 'selected' : ''}`}
            style={{
              position: 'absolute',
              left: layer.x,
              top: layer.y,
              width: layer.width,
              height: layer.height,
              transform: `rotate(${layer.rotation}deg)`,
              zIndex: isSelected ? Math.max(layer.zIndex, 999) : layer.zIndex,
              cursor: interactive ? 'move' : 'default',
              touchAction: interactive ? 'none' : undefined,
            }}
            onPointerDown={(e) => handlePointerDown(e, layer)}
            onClick={(e) => e.stopPropagation()}
          >
            {layer.type === 'text' ? (
              (() => {
                const props = layer.props as TextLayerProps;
                return (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      fontFamily: props.fontFamily,
                      fontSize: props.fontSize,
                      color: props.color,
                      fontWeight: props.fontWeight || 'normal',
                      textAlign: props.textAlign || 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: props.textAlign === 'center' ? 'center' : 'flex-start',
                      wordBreak: 'break-word',
                      lineHeight: 1.2,
                      pointerEvents: 'none',
                    }}
                  >
                    {props.content}
                  </div>
                );
              })()
            ) : (
              <img
                src={(layer.props as ImageLayerProps).src}
                alt=""
                draggable={false}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: (layer.props as ImageLayerProps).objectFit || 'contain',
                  pointerEvents: 'none',
                }}
              />
            )}

            {interactive && isSelected && (
              <>
                {handles.map((handle) => (
                  <span
                    key={handle}
                    className={`resize-handle resize-handle--${handle}`}
                    onPointerDown={(e) => handleResizePointerDown(e, layer, handle)}
                  />
                ))}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function StaticCardRenderer({ design, className }: { design: CardDesign; className?: string }) {
  const sorted = [...design.layers].sort((a, b) => a.zIndex - b.zIndex);
  return (
    <div
      className={`card-reflection ${className || ''}`}
      style={{
        position: 'relative',
        width: design.canvas.width,
        height: design.canvas.height,
        background: design.canvas.background,
        border: '4px solid #fff',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        overflow: 'hidden',
      }}
    >
      {sorted.map((layer) => renderLayer(layer))}
    </div>
  );
}
