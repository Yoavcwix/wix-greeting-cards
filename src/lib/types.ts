export type LayerType = 'text' | 'image' | 'gif' | 'sticker' | 'background';

export interface CanvasConfig {
  width: number;
  height: number;
  background: string;
}

export type CanvasAspect = 'portrait' | 'landscape' | 'square';

/** Shared long/short edge so switching aspect keeps a similar footprint. */
export const CANVAS_SIZES: Record<CanvasAspect, { width: number; height: number; label: string }> = {
  portrait: { width: 500, height: 700, label: 'Portrait' },
  landscape: { width: 700, height: 500, label: 'Landscape' },
  square: { width: 600, height: 600, label: '1:1' },
};

export function resolveCanvasAspect(width: number, height: number): CanvasAspect {
  if (width === height) return 'square';
  if (width > height) return 'landscape';
  return 'portrait';
}

export interface LayerBase {
  id: string;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
}

export interface TextLayerProps {
  content: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  fontWeight?: string;
  textAlign?: 'left' | 'center' | 'right';
}

export interface ImageLayerProps {
  src: string;
  objectFit?: 'cover' | 'contain';
}

export type LayerProps = TextLayerProps | ImageLayerProps;

export interface DesignLayer extends LayerBase {
  props: LayerProps;
}

export interface CardDesign {
  version: number;
  canvas: CanvasConfig;
  layers: DesignLayer[];
}

export interface GreetingCard {
  _id?: string;
  title: string;
  designJson: string;
  background?: string;
  thumbnail?: string;
  creatorMemberId?: string;
  creatorEmail?: string;
  recipientEmail?: string;
  personalMessage?: string;
  status: 'draft' | 'sent';
  viewSlug: string;
  sentAt?: string;
  sent?: boolean;
  previewUrl?: string;
}

export interface CardAsset {
  _id: string;
  name: string;
  category: 'sticker' | 'gif' | 'background' | 'frame';
  media?: string;
  mediaUrl?: string;
  sortOrder?: number;
}

export const DEFAULT_DESIGN: CardDesign = {
  version: 1,
  canvas: { width: 500, height: 700, background: 'linear-gradient(135deg, #ff6ec7 0%, #7b68ee 50%, #00d4ff 100%)' },
  layers: [
    {
      id: 'welcome-text',
      type: 'text',
      x: 60,
      y: 280,
      width: 380,
      height: 80,
      rotation: -3,
      zIndex: 2,
      props: {
        content: 'You Got Mail! ★',
        fontFamily: 'Comic Neue',
        fontSize: 42,
        color: '#FFFF00',
        fontWeight: 'bold',
        textAlign: 'center',
      },
    },
  ],
};
