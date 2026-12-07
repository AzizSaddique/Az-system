import crypto from 'crypto';
import sharp from 'sharp';
import { ProjectDomain } from '../models/Project.js';
import { AnalyzedRepoContext } from './repoAnalyzer.js';
import { ProcessedVariantBuffer, ThumbnailVariantsBundle } from './projectStore.js';

const CANVAS_BG = { r: 6, g: 15, b: 23, alpha: 1 }; // #060f17

const sha256Hex = (buffer: Buffer): string => {
  return crypto.createHash('sha256').update(buffer).digest('hex');
};

const buildVariant = async (
  inputBuffer: Buffer,
  width: number,
  height: number,
  fit: 'cover' | 'contain',
  position: string
): Promise<ProcessedVariantBuffer> => {
  const resizeOptions: sharp.ResizeOptions =
    fit === 'cover'
      ? { fit: 'cover', position }
      : { fit: 'contain', background: CANVAS_BG };

  const webpBuffer = await sharp(inputBuffer, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize(width, height, resizeOptions)
    .webp({ quality: 84, effort: 4 })
    .toBuffer();

  return {
    buffer: webpBuffer,
    width,
    height,
    sha256: sha256Hex(webpBuffer),
    sizeBytes: webpBuffer.length,
  };
};

/**
 * Normalizes any valid image buffer (screenshot, hardware photo, diagram, or AI artwork)
 * into consistent 16:9 WebP variants (640x360 for cards, 1280x720 for crisp HiDPI / modal).
 */
export const processToResponsiveThumbnails = async (
  inputBuffer: Buffer
): Promise<ThumbnailVariantsBundle> => {
  const meta = await sharp(inputBuffer, { limitInputPixels: 40_000_000 }).metadata();
  const srcWidth = meta.width || 1280;
  const srcHeight = meta.height || 720;
  const ratio = srcWidth / Math.max(1, srcHeight);

  const isStandardLandscape = ratio >= 1.2 && ratio <= 2.35;
  const fit: 'cover' | 'contain' = isStandardLandscape ? 'cover' : 'contain';
  const position = ratio < 1.55 ? 'north' : 'entropy';

  const [w640, w1280] = await Promise.all([
    buildVariant(inputBuffer, 640, 360, fit, position),
    buildVariant(inputBuffer, 1280, 720, fit, position),
  ]);

  return { w640, w1280 };
};

const hashSeed = (seed: string): number => {
  const hex = crypto.createHash('sha256').update(seed).digest('hex').slice(0, 8);
  return parseInt(hex, 16);
};

const escapeXml = (str: string): string => {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

const renderDomainArtwork = (domain: ProjectDomain, seed: number): string => {
  const offset = (seed % 40) - 20;
  switch (domain) {
    case 'iot_embedded':
    case 'backend_api':
      return `
        <g transform="translate(${640 + offset * 0.5}, 360)">
          <rect x="-130" y="-95" width="260" height="190" rx="12" fill="#131d25" stroke="#45474a" stroke-width="2"/>
          <rect x="-86" y="-58" width="172" height="116" rx="8" fill="#0b141c" stroke="#aae02e" stroke-opacity="0.65" stroke-width="2"/>
          <circle cx="-54" cy="-26" r="6" fill="#aae02e"/>
          <circle cx="54" cy="-26" r="6" fill="#aae02e" fill-opacity="0.45"/>
          <path d="M-260,-40 H-130 M-260,0 H-130 M-260,40 H-130 M130,-40 H260 M130,0 H260 M130,40 H260" stroke="#aae02e" stroke-opacity="0.55" stroke-width="2.5"/>
          <path d="M-260,-40 L-320,-90 M-260,40 L-320,90 M260,-40 L320,-90 M260,40 L320,90" stroke="#45474a" stroke-width="2"/>
          <path d="M-65,12 Q-35,-24 -5,12 T55,0" fill="none" stroke="#c6ff4d" stroke-width="3" stroke-linecap="round"/>
        </g>`;
    case 'robotics':
      return `
        <g transform="translate(${640 + offset * 0.4}, 355)">
          <circle cx="0" cy="0" r="195" fill="none" stroke="#45474a" stroke-dasharray="6 8" stroke-width="1.5"/>
          <circle cx="0" cy="0" r="135" fill="none" stroke="#aae02e" stroke-opacity="0.45" stroke-width="2"/>
          <circle cx="0" cy="0" r="70" fill="#131d25" stroke="#aae02e" stroke-width="2.5"/>
          <path d="M0,0 L165,-95 M0,0 L185,45 M0,0 L-155,-70" stroke="#aae02e" stroke-opacity="0.5" stroke-width="2"/>
          <circle cx="165" cy="-95" r="7" fill="#c6ff4d"/>
          <circle cx="185" cy="45" r="5" fill="#aae02e" fill-opacity="0.7"/>
          <circle cx="-155" cy="-70" r="6" fill="#dae4ef" fill-opacity="0.7"/>
        </g>`;
    case 'database':
      return `
        <g transform="translate(${640 + offset * 0.5}, 355)">
          <ellipse cx="0" cy="-95" rx="145" ry="34" fill="#172129" stroke="#aae02e" stroke-width="2"/>
          <path d="M-145,-95 V-25 C-145,-6 145,-6 145,-25 V-95" fill="#131d25" stroke="#45474a" stroke-width="2"/>
          <ellipse cx="0" cy="-25" rx="145" ry="34" fill="none" stroke="#aae02e" stroke-opacity="0.45" stroke-width="1.5"/>
          <path d="M-145,-25 V45 C-145,64 145,64 145,45 V-25" fill="#0b141c" stroke="#45474a" stroke-width="2"/>
          <ellipse cx="0" cy="45" rx="145" ry="34" fill="none" stroke="#aae02e" stroke-opacity="0.35" stroke-width="1.5"/>
          <path d="M-145,45 V110 C-145,129 145,129 145,110 V45" fill="#131d25" stroke="#45474a" stroke-width="2"/>
          <path d="M-240,-45 H-145 M145,15 H240" stroke="#aae02e" stroke-width="2.5"/>
          <circle cx="-240" cy="-45" r="6" fill="#c6ff4d"/>
          <circle cx="240" cy="15" r="6" fill="#c6ff4d"/>
        </g>`;
    case 'ai_desktop':
    case 'data_science':
      return `
        <g transform="translate(${640 + offset * 0.4}, 355)">
          <polygon points="0,-135 120,-65 120,65 0,135 -120,65 -120,-65" fill="#131d25" stroke="#45474a" stroke-width="2"/>
          <polygon points="0,-80 72,-38 72,38 0,80 -72,38 -72,-38" fill="#0b141c" stroke="#aae02e" stroke-width="2.5"/>
          <line x1="-220" y1="-80" x2="-72" y2="-38" stroke="#aae02e" stroke-opacity="0.6" stroke-width="2"/>
          <line x1="-220" y1="80" x2="-72" y2="38" stroke="#45474a" stroke-width="2"/>
          <line x1="220" y1="-80" x2="72" y2="-38" stroke="#45474a" stroke-width="2"/>
          <line x1="220" y1="80" x2="72" y2="38" stroke="#aae02e" stroke-opacity="0.6" stroke-width="2"/>
          <circle cx="0" cy="0" r="14" fill="#c6ff4d"/>
          <circle cx="-220" cy="-80" r="7" fill="#aae02e"/>
          <circle cx="220" cy="80" r="7" fill="#aae02e"/>
        </g>`;
    default:
      return `
        <g transform="translate(${640 + offset * 0.5}, 355)">
          <rect x="-175" y="-110" width="350" height="220" rx="14" fill="#131d25" stroke="#45474a" stroke-width="2"/>
          <rect x="-135" y="-70" width="120" height="140" rx="8" fill="#0b141c" stroke="#aae02e" stroke-opacity="0.7" stroke-width="2"/>
          <rect x="15" y="-70" width="120" height="62" rx="8" fill="#172129" stroke="#45474a" stroke-width="2"/>
          <rect x="15" y="8" width="120" height="62" rx="8" fill="#172129" stroke="#aae02e" stroke-opacity="0.4" stroke-width="2"/>
          <path d="M-15,0 H15" stroke="#c6ff4d" stroke-width="3"/>
          <circle cx="-75" cy="0" r="16" fill="none" stroke="#aae02e" stroke-width="2.5"/>
          <circle cx="-75" cy="0" r="5" fill="#c6ff4d"/>
        </g>`;
  }
};

/**
 * Generates a crisp, domain-aware cyber-industrial SVG schematic matching
 * the portfolio's Technical Editorial design system (#060f17 + #aae02e).
 * Used as a deterministic fallback when Gemini image generation is unconfigured
 * or temporarily unavailable.
 */
export const renderCyberSchematicSvg = (context: Pick<AnalyzedRepoContext, 'slug' | 'title' | 'category' | 'domain' | 'tags'>): string => {
  const seed = hashSeed(`${context.slug}:${context.domain}`);
  const artwork = renderDomainArtwork(context.domain, seed);
  const safeCategory = escapeXml((context.category || 'ENGINEERING SYSTEM').slice(0, 40));
  const safeTitle = escapeXml((context.title || context.slug).slice(0, 44));
  const safeTags = escapeXml((context.tags || []).slice(0, 3).join('  •  ').slice(0, 56));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" role="img" aria-label="${safeTitle}">
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#2c363f" stroke-opacity="0.45" stroke-width="1"/>
    </pattern>
    <radialGradient id="limeGlow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#aae02e" stop-opacity="0.18"/>
      <stop offset="65%" stop-color="#0b141c" stop-opacity="0.0"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="#060f17"/>
  <rect width="1280" height="720" fill="url(#grid)"/>
  <rect width="1280" height="720" fill="url(#limeGlow)"/>

  <!-- Precision Corner Brackets -->
  <path d="M48,96 V48 H96 M1184,48 H1232 V96 M48,624 V672 H96 M1184,672 H1232 V624" fill="none" stroke="#aae02e" stroke-opacity="0.6" stroke-width="2.5"/>

  <!-- Conceptual Domain Vector Schematic (No fake UI chrome) -->
  ${artwork}

  <!-- Minimal Technical Telemetry Footer -->
  <rect x="48" y="592" width="1184" height="78" rx="10" fill="#0b141c" fill-opacity="0.92" stroke="#45474a" stroke-opacity="0.6" stroke-width="1.5"/>
  <circle cx="84" cy="631" r="6" fill="#aae02e"/>
  <text x="106" y="623" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="16" font-weight="700" fill="#aae02e" letter-spacing="2">${safeCategory}</text>
  <text x="106" y="650" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="22" font-weight="600" fill="#dae4ef">${safeTitle}</text>
  <text x="1196" y="637" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="15" fill="#8f9194">${safeTags}</text>
</svg>`;
};

export const renderCyberSchematicWebpVariants = async (
  context: Pick<AnalyzedRepoContext, 'slug' | 'title' | 'category' | 'domain' | 'tags'>
): Promise<ThumbnailVariantsBundle> => {
  const svg = renderCyberSchematicSvg(context);
  const svgBuffer = Buffer.from(svg, 'utf8');

  const [w640Buf, w1280Buf] = await Promise.all([
    sharp(svgBuffer).resize(640, 360).webp({ quality: 86 }).toBuffer(),
    sharp(svgBuffer).resize(1280, 720).webp({ quality: 88 }).toBuffer(),
  ]);

  return {
    w640: {
      buffer: w640Buf,
      width: 640,
      height: 360,
      sha256: sha256Hex(w640Buf),
      sizeBytes: w640Buf.length,
    },
    w1280: {
      buffer: w1280Buf,
      width: 1280,
      height: 720,
      sha256: sha256Hex(w1280Buf),
      sizeBytes: w1280Buf.length,
    },
  };
};
