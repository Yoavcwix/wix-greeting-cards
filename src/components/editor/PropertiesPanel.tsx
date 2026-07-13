import { useEditorStore } from '../../stores/editorStore';
import type { TextLayerProps } from '../../lib/types';

const FONTS = ['Comic Neue', 'Press Start 2P', 'Bungee', 'Arial'];

export default function PropertiesPanel() {
  const { design, selectedId, updateLayer, deleteLayer, bringForward, sendBackward } = useEditorStore();
  const layer = design.layers.find((l) => l.id === selectedId);

  if (!layer) {
    return (
      <div className="editor-properties-inner">
        <div className="retro-panel" style={{ margin: '0.65rem' }}>
          <div className="retro-panel-header">Properties</div>
          <p style={{ padding: '1rem', fontSize: '0.85rem', color: '#888', textAlign: 'center' }}>
            Select an element on the canvas to edit its properties
          </p>
        </div>
      </div>
    );
  }

  const isText = layer.type === 'text';
  const textProps = isText ? (layer.props as TextLayerProps) : null;

  return (
    <div className="editor-properties-inner">
      <div className="retro-panel" style={{ margin: '0.65rem' }}>
        <div className="retro-panel-header">Properties</div>
        <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.85rem' }}>
          <p style={{ margin: 0, color: 'var(--flash-blue)', fontWeight: 700, fontSize: '0.8rem', textTransform: 'capitalize' }}>
            {layer.type}
          </p>
          {isText && textProps && (
            <>
              <label>
                Text
                <input
                  type="text"
                  value={textProps.content}
                  onChange={(e) => updateLayer(layer.id, { props: { ...textProps, content: e.target.value } })}
                  style={{ width: '100%', marginTop: '0.25rem', padding: '0.4rem 0.55rem', borderRadius: 999, border: '1px solid #ccc' }}
                />
              </label>
              <label>
                Font
                <select
                  value={textProps.fontFamily}
                  onChange={(e) => updateLayer(layer.id, { props: { ...textProps, fontFamily: e.target.value } })}
                  style={{ width: '100%', marginTop: '0.25rem', padding: '0.35rem', borderRadius: 8, border: '1px solid #ccc' }}
                >
                  {FONTS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Size: {textProps.fontSize}px
                <input
                  type="range"
                  min={12}
                  max={72}
                  value={textProps.fontSize}
                  onChange={(e) => updateLayer(layer.id, { props: { ...textProps, fontSize: Number(e.target.value) } })}
                  style={{ width: '100%' }}
                />
              </label>
              <label>
                Color
                <input
                  type="color"
                  value={textProps.color}
                  onChange={(e) => updateLayer(layer.id, { props: { ...textProps, color: e.target.value } })}
                  style={{ width: '100%', marginTop: '0.25rem', height: 32, border: '1px solid #ccc', borderRadius: 8 }}
                />
              </label>
            </>
          )}

          <label>
            Rotation: {layer.rotation}°
            <input
              type="range"
              min={-45}
              max={45}
              value={layer.rotation}
              onChange={(e) => updateLayer(layer.id, { rotation: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </label>

          <label>
            Width
            <input
              type="number"
              value={layer.width}
              onChange={(e) => updateLayer(layer.id, { width: Number(e.target.value) })}
              style={{ width: '100%', marginTop: '0.25rem', padding: '0.35rem 0.5rem', borderRadius: 8, border: '1px solid #ccc' }}
            />
          </label>

          <label>
            Height
            <input
              type="number"
              value={layer.height}
              onChange={(e) => updateLayer(layer.id, { height: Number(e.target.value) })}
              style={{ width: '100%', marginTop: '0.25rem', padding: '0.35rem 0.5rem', borderRadius: 8, border: '1px solid #ccc' }}
            />
          </label>

          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            <button className="retro-btn retro-btn-sm" onClick={() => bringForward(layer.id)}>
              Front
            </button>
            <button className="retro-btn retro-btn-sm" onClick={() => sendBackward(layer.id)}>
              Back
            </button>
            <button className="retro-btn retro-btn-sm retro-btn-pink" onClick={() => deleteLayer(layer.id)}>
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
