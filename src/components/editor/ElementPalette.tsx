import { useEditorStore } from '../../stores/editorStore';
import { BUILTIN_STICKERS } from '../../lib/stickers';

const BACKGROUNDS = [
  { label: 'Hot Pink', value: 'linear-gradient(135deg, #ff6ec7, #ff1493)' },
  { label: 'Ocean Blue', value: 'linear-gradient(135deg, #00d4ff, #4a90d9)' },
  { label: 'Lime Flash', value: 'linear-gradient(135deg, #adff2f, #32cd32)' },
  { label: 'Sunset', value: 'linear-gradient(135deg, #ff8c00, #ff4500)' },
  { label: 'Purple Haze', value: 'linear-gradient(135deg, #9b59b6, #6a0dad)' },
  { label: 'Classic Blue', value: 'linear-gradient(135deg, #00adef, #0077b3)' },
  { label: 'Gold', value: 'linear-gradient(135deg, #ffe566, #ffcc00)' },
  { label: 'White', value: '#ffffff' },
];

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4MB — keeps CMS JSON payloads sane

function pickImageFile(onPicked: (dataUrl: string, file: File) => void) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*,.gif,.png,.jpg,.jpeg,.webp';
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      alert('Image is too large — please use a file under 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onPicked(reader.result, file);
    };
    reader.readAsDataURL(file);
  };
  input.click();
}

interface ElementPaletteProps {
  /** Tighter spacing for the mobile bottom sheet. */
  compact?: boolean;
}

export default function ElementPalette({ compact = false }: ElementPaletteProps) {
  const { addLayer, setCanvasBackground } = useEditorStore();

  const uploadImage = () => {
    pickImageFile((dataUrl, file) => {
      const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
      addLayer(isGif ? 'gif' : 'image', {
        width: 160,
        height: 160,
        props: { src: dataUrl, objectFit: 'contain' },
      });
    });
  };

  return (
    <div className={`editor-sidebar-inner${compact ? ' editor-sidebar-inner--compact' : ''}`}>
      <div className="retro-panel" style={{ margin: compact ? '0.5rem' : '0.65rem' }}>
        <div className="retro-panel-header">Add</div>
        <div style={{ padding: '0.65rem' }}>
          <button
            className="retro-btn retro-btn-orange retro-btn-sm"
            style={{ width: '100%', marginBottom: '0.45rem' }}
            onClick={uploadImage}
          >
            Upload image / GIF
          </button>
          <button
            className="retro-btn retro-btn-sm"
            style={{ width: '100%' }}
            onClick={() => addLayer('text')}
          >
            Text
          </button>
          <p
            style={{
              margin: '0.55rem 0 0',
              fontSize: '0.72rem',
              color: '#888',
              textAlign: 'center',
              lineHeight: 1.35,
            }}
          >
            Upload your own images or GIFs (max 4MB)
          </p>
        </div>
      </div>

      <div className="retro-panel" style={{ margin: compact ? '0.5rem' : '0.65rem' }}>
        <div className="retro-panel-header">Backgrounds</div>
        <div style={{ padding: '0.65rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {BACKGROUNDS.map((bg) => (
            <button
              key={bg.label}
              className="palette-swatch"
              title={bg.label}
              onClick={() => setCanvasBackground(bg.value)}
              style={{ background: bg.value }}
            />
          ))}
        </div>
      </div>

      <div className="retro-panel" style={{ margin: compact ? '0.5rem' : '0.65rem' }}>
        <div className="retro-panel-header">GIFs</div>
        <div style={{ padding: '0.65rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
            {BUILTIN_STICKERS.map((asset) => (
              <button
                key={asset._id}
                className="palette-item"
                title={asset.name}
                onClick={() =>
                  addLayer('gif', {
                    width: 120,
                    height: 120,
                    props: { src: asset.mediaUrl || '', objectFit: 'contain' },
                  })
                }
              >
                <img src={asset.mediaUrl} alt={asset.name} loading="lazy" />
                <span>{asset.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
