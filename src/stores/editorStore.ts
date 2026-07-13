import { create } from 'zustand';
import type { CardDesign, DesignLayer, LayerType, CanvasAspect } from '../lib/types';
import { CANVAS_SIZES, DEFAULT_DESIGN } from '../lib/types';

interface EditorState {
  design: CardDesign;
  selectedId: string | null;
  title: string;
  cardId: string | null;
  isDirty: boolean;
  isSaving: boolean;
  undoStack: CardDesign[];
  redoStack: CardDesign[];

  setTitle: (title: string) => void;
  setCardId: (id: string | null) => void;
  loadDesign: (design: CardDesign, title?: string, cardId?: string) => void;
  selectLayer: (id: string | null) => void;
  addLayer: (type: LayerType, props?: Partial<DesignLayer>) => void;
  updateLayer: (id: string, updates: Partial<DesignLayer>) => void;
  deleteLayer: (id: string) => void;
  moveLayer: (id: string, x: number, y: number) => void;
  resizeLayer: (id: string, box: { x: number; y: number; width: number; height: number }) => void;
  setCanvasBackground: (background: string) => void;
  setCanvasAspect: (aspect: CanvasAspect) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  undo: () => void;
  redo: () => void;
  markSaved: () => void;
  setSaving: (saving: boolean) => void;
  pushHistory: () => void;
}

function newLayerId() {
  return `layer-${crypto.randomUUID().slice(0, 8)}`;
}

function snapshot(design: CardDesign): CardDesign {
  return JSON.parse(JSON.stringify(design));
}

export const useEditorStore = create<EditorState>((set, get) => ({
  design: snapshot(DEFAULT_DESIGN),
  selectedId: null,
  title: 'My Greeting Card',
  cardId: null,
  isDirty: false,
  isSaving: false,
  undoStack: [],
  redoStack: [],

  setTitle: (title) => set({ title, isDirty: true }),

  setCardId: (cardId) => set({ cardId }),

  loadDesign: (design, title, cardId) =>
    set({
      design: snapshot(design),
      title: title || 'My Greeting Card',
      cardId: cardId || null,
      isDirty: false,
      undoStack: [],
      redoStack: [],
      selectedId: null,
    }),

  selectLayer: (id) => set({ selectedId: id }),

  pushHistory: () => {
    const { design, undoStack } = get();
    set({ undoStack: [...undoStack.slice(-19), snapshot(design)], redoStack: [], isDirty: true });
  },

  addLayer: (type, partial) => {
    get().pushHistory();
    const maxZ = Math.max(0, ...get().design.layers.map((l) => l.zIndex));
    const base: DesignLayer = {
      id: newLayerId(),
      type,
      x: 80,
      y: 100,
      width: type === 'text' ? 200 : 120,
      height: type === 'text' ? 60 : 120,
      rotation: 0,
      zIndex: maxZ + 1,
      props:
        type === 'text'
          ? { content: 'New Text!', fontFamily: 'Comic Neue', fontSize: 28, color: '#FFFFFF', textAlign: 'center' }
          : { src: partial?.props && 'src' in partial.props ? partial.props.src : '/design/wix.png', objectFit: 'contain' },
      ...partial,
    };
    set((s) => ({ design: { ...s.design, layers: [...s.design.layers, base] }, selectedId: base.id }));
  },

  updateLayer: (id, updates) => {
    get().pushHistory();
    set((s) => ({
      design: {
        ...s.design,
        layers: s.design.layers.map((l) => (l.id === id ? { ...l, ...updates, props: { ...l.props, ...(updates.props || {}) } } : l)),
      },
    }));
  },

  deleteLayer: (id) => {
    get().pushHistory();
    set((s) => ({
      design: { ...s.design, layers: s.design.layers.filter((l) => l.id !== id) },
      selectedId: s.selectedId === id ? null : s.selectedId,
    }));
  },

  moveLayer: (id, x, y) => {
    set((s) => ({
      design: {
        ...s.design,
        layers: s.design.layers.map((l) => (l.id === id ? { ...l, x, y } : l)),
      },
      isDirty: true,
    }));
  },

  resizeLayer: (id, box) => {
    set((s) => ({
      design: {
        ...s.design,
        layers: s.design.layers.map((l) =>
          l.id === id
            ? {
                ...l,
                x: box.x,
                y: box.y,
                width: Math.max(24, box.width),
                height: Math.max(24, box.height),
              }
            : l,
        ),
      },
      isDirty: true,
    }));
  },

  setCanvasBackground: (background) => {
    get().pushHistory();
    set((s) => ({ design: { ...s.design, canvas: { ...s.design.canvas, background } } }));
  },

  setCanvasAspect: (aspect: CanvasAspect) => {
    const size = CANVAS_SIZES[aspect];
    const { design } = get();
    if (design.canvas.width === size.width && design.canvas.height === size.height) return;
    get().pushHistory();
    set((s) => ({
      design: {
        ...s.design,
        canvas: {
          ...s.design.canvas,
          width: size.width,
          height: size.height,
        },
      },
    }));
  },

  bringForward: (id) => {
    get().pushHistory();
    set((s) => {
      const layers = [...s.design.layers];
      const idx = layers.findIndex((l) => l.id === id);
      if (idx < 0 || idx === layers.length - 1) return s;
      const maxZ = Math.max(...layers.map((l) => l.zIndex));
      layers[idx] = { ...layers[idx], zIndex: maxZ + 1 };
      return { design: { ...s.design, layers } };
    });
  },

  sendBackward: (id) => {
    get().pushHistory();
    set((s) => {
      const layers = [...s.design.layers];
      const idx = layers.findIndex((l) => l.id === id);
      if (idx <= 0) return s;
      const minZ = Math.min(...layers.map((l) => l.zIndex));
      layers[idx] = { ...layers[idx], zIndex: minZ - 1 };
      return { design: { ...s.design, layers } };
    });
  },

  undo: () => {
    const { design, undoStack, redoStack } = get();
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    set({
      design: prev,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, snapshot(design)],
      isDirty: true,
    });
  },

  redo: () => {
    const { design, undoStack, redoStack } = get();
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    set({
      design: next,
      redoStack: redoStack.slice(0, -1),
      undoStack: [...undoStack, snapshot(design)],
      isDirty: true,
    });
  },

  markSaved: () => set({ isDirty: false }),
  setSaving: (isSaving) => set({ isSaving }),
}));
