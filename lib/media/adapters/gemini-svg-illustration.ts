import sharp from 'sharp';
import type { ImageGenerationResult, MediaProviderFetch } from '../types';

const FREE_TIER_SVG_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
] as const;

const FONT_STACK = 'DejaVu Sans, Arial, sans-serif';
const DARK_CANVAS_RGB = { r: 15, g: 23, b: 42, alpha: 1 } as const;
const MAX_RASTER_DIM = 2048;

const HTML_ENTITY_TO_NUMERIC: Record<string, string> = {
  nbsp: '&#160;',
  mdash: '&#8212;',
  ndash: '&#8211;',
  rarr: '&#8594;',
  larr: '&#8592;',
  uarr: '&#8593;',
  darr: '&#8595;',
  deg: '&#176;',
  times: '&#215;',
  divide: '&#247;',
  minus: '&#8722;',
  plusmn: '&#177;',
  le: '&#8804;',
  ge: '&#8805;',
  ne: '&#8800;',
  approx: '&#8776;',
};

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function createAbortError(signal?: AbortSignal): Error {
  if (signal?.reason instanceof Error) return signal.reason;
  return new DOMException('The operation was aborted.', 'AbortError');
}

function clampDim(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return Math.min(Math.max(Math.round(value), 64), MAX_RASTER_DIM);
}

/**
 * Sanitize LLM-produced SVG markup cleanly before handing it to librsvg/`sharp`:
 * extracts through the outer closing `</svg>`, removes active/external tags & URIs,
 * preserves common HTML entities numerically, and clamps root dimensions.
 */
export function sanitizeSvgMarkup(rawText: string, width: number, height: number): string | null {
  const withoutFences = rawText
    .replace(/```(?:svg|xml|html)?\s*/gi, '')
    .replace(/```/g, '')
    .trim();

  const startIdx = withoutFences.search(/<svg\b/i);
  const endIdx = withoutFences.toLowerCase().lastIndexOf('</svg>');
  if (startIdx < 0 || endIdx < startIdx) return null;

  const safeW = clampDim(width, 1024);
  const safeH = clampDim(height, 576);

  let svg = withoutFences
    .slice(startIdx, endIdx + '</svg>'.length)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>|<script\b[^>]*\/?>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>|<style\b[^>]*\/?>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>|<foreignObject\b[^>]*\/?>/gi, '')
    .replace(/<image\b[^>]*>[\s\S]*?<\/image>|<image\b[^>]*\/?>/gi, '')
    .replace(/<feImage\b[^>]*>[\s\S]*?<\/feImage>|<feImage\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*'|(?![#"'])[^\s>]+)/gi, '')
    .replace(/&([a-zA-Z]+);/g, (full, name: string) => {
      const lower = name.toLowerCase();
      if (['amp', 'lt', 'gt', 'quot', 'apos'].includes(lower)) return `&${lower};`;
      return HTML_ENTITY_TO_NUMERIC[lower] ?? escapeXml(full);
    })
    .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');

  // Normalize root <svg ...> attributes explicitly on the opening tag only.
  svg = svg.replace(/^<svg\b([^>]*)>/i, (_match, rawAttrs: string) => {
    let attrs = rawAttrs
      .replace(/\b(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .trim();
    if (!/\bxmlns\s*=/.test(attrs)) {
      attrs = `xmlns="http://www.w3.org/2000/svg" ${attrs}`.trim();
    }
    if (!/\bviewBox\s*=/.test(attrs)) {
      attrs = `viewBox="0 0 ${safeW} ${safeH}" ${attrs}`.trim();
    }
    return `<svg ${attrs} width="${safeW}" height="${safeH}">`;
  });

  return svg;
}

async function rasterizeSvgToPng(svg: string, width: number, height: number): Promise<Buffer> {
  return sharp(Buffer.from(svg, 'utf8'), { density: 144 })
    .resize(width, height, {
      fit: 'contain',
      background: DARK_CANVAS_RGB,
    })
    .png()
    .toBuffer();
}

function extractPromptTitleLines(prompt: string): [string, string] {
  const cleaned = prompt
    .replace(/\b(diagram|illustration|showing|create|draw|generate|visual|clean|colorful)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const source = cleaned.length >= 6 ? cleaned : prompt.trim() || 'Visual Diagram';
  const words = source.split(/\s+/).slice(0, 10);
  const line1 = words.slice(0, 5).join(' ').slice(0, 38);
  const line2 = words.slice(5, 10).join(' ').slice(0, 42);
  return [line1 || 'Concept Visual', line2];
}

function buildFallbackSchematicSvg(prompt: string, width: number, height: number): string {
  const [title, subtitle] = extractPromptTitleLines(prompt);
  const sx = width / 800;
  const sy = height / 450;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#0f172a"/>
  <g transform="scale(${sx.toFixed(4)} ${sy.toFixed(4)})">
    <g stroke="#1e293b" stroke-width="1">
      <line x1="0" y1="90" x2="800" y2="90"/><line x1="0" y1="180" x2="800" y2="180"/>
      <line x1="0" y1="270" x2="800" y2="270"/><line x1="0" y1="360" x2="800" y2="360"/>
      <line x1="160" y1="0" x2="160" y2="450"/><line x1="320" y1="0" x2="320" y2="450"/>
      <line x1="480" y1="0" x2="480" y2="450"/><line x1="640" y1="0" x2="640" y2="450"/>
    </g>
    <rect x="44" y="38" width="712" height="374" rx="20" fill="#131c31" stroke="#334155" stroke-width="2"/>
    <rect x="76" y="70" width="12" height="44" rx="6" fill="#7c3aed"/>
    <text x="104" y="96" font-family="${FONT_STACK}" font-size="24" font-weight="700" fill="#f8fafc">${escapeXml(title)}</text>
    ${subtitle ? `<text x="104" y="122" font-family="${FONT_STACK}" font-size="15" fill="#94a3b8">${escapeXml(subtitle)}</text>` : ''}
    <rect x="86" y="176" width="170" height="96" rx="14" fill="#1e293b" stroke="#6366f1" stroke-width="2"/>
    <circle cx="171" cy="212" r="18" fill="#4f46e5"/>
    <rect x="122" y="242" width="98" height="10" rx="5" fill="#94a3b8"/>
    <rect x="315" y="176" width="170" height="96" rx="14" fill="#1e293b" stroke="#2dd4bf" stroke-width="2"/>
    <path d="M 340 228 Q 370 190 400 228 T 460 228" fill="none" stroke="#2dd4bf" stroke-width="4" stroke-linecap="round"/>
    <rect x="544" y="176" width="170" height="96" rx="14" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
    <rect x="580" y="206" width="98" height="12" rx="6" fill="#38bdf8"/>
    <rect x="580" y="232" width="72" height="10" rx="5" fill="#cbd5e1"/>
    <line x1="258" y1="224" x2="310" y2="224" stroke="#a78bfa" stroke-width="3"/>
    <polygon points="310,224 300,218 300,230" fill="#a78bfa"/>
    <line x1="487" y1="224" x2="539" y2="224" stroke="#2dd4bf" stroke-width="3"/>
    <polygon points="539,224 529,218 529,230" fill="#2dd4bf"/>
    <path d="M 88 344 C 180 302 250 374 344 332 C 438 290 524 374 712 326" fill="none" stroke="#8b5cf6" stroke-width="3" stroke-opacity="0.7" stroke-linecap="round"/>
  </g>
</svg>`;
}

/**
 * Synthesize a crisp educational diagram SVG using free-tier Gemini text models
 * and rasterize to PNG with `sharp`, falling back to a deterministic vector
 * schematic when LLM synthesis or XML parsing fails.
 */
export async function generateGeminiSvgIllustrationPng(opts: {
  apiKey: string;
  baseUrl: string;
  fetchImpl: MediaProviderFetch;
  prompt: string;
  width: number;
  height: number;
  signal?: AbortSignal;
}): Promise<ImageGenerationResult> {
  if (opts.signal?.aborted) {
    throw createAbortError(opts.signal);
  }

  const width = clampDim(opts.width, 1024);
  const height = clampDim(opts.height, 576);
  const normalizedBaseUrl = opts.baseUrl.replace(/\/+$/, '');
  const svgInstruction =
    `Design a clean educational SVG diagram for a lecture slide illustrating: "${opts.prompt}".\n` +
    `Output ONLY valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">...</svg> XML markup with no markdown fence and no prose.\n` +
    `Requirements: dark slate background (#0f172a), structured diagram cards (#1e293b) with crisp contrast, labeled blocks/arrows/plots matching font-family="${FONT_STACK}", keep all labels concise inside margins (40px inset), zero <image>/<script>/<style>/<foreignObject> tags, zero external URLs.`;

  for (const modelId of FREE_TIER_SVG_MODELS) {
    if (opts.signal?.aborted) {
      throw createAbortError(opts.signal);
    }
    try {
      const response = await opts.fetchImpl(
        `${normalizedBaseUrl}/v1beta/models/${modelId}:generateContent`,
        {
          method: 'POST',
          redirect: 'manual',
          signal: opts.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': opts.apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: svgInstruction }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
          }),
        },
      );
      if (response.status === 401 || response.status === 403) {
        const text = await response.text().catch(() => '');
        throw new Error(`Gemini authentication failed (${response.status}): ${text}`);
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        continue;
      }
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text;
      if (!rawText) continue;

      const sanitized = sanitizeSvgMarkup(rawText, width, height);
      if (!sanitized) continue;

      const pngBytes = await rasterizeSvgToPng(sanitized, width, height);
      return {
        base64: pngBytes.toString('base64'),
        mimeType: 'image/png',
        width,
        height,
      };
    } catch (err) {
      if (opts.signal?.aborted) {
        throw createAbortError(opts.signal);
      }
      if (err instanceof Error && err.message.startsWith('Gemini authentication failed')) {
        throw err;
      }
      // Try next free-tier Gemini model before deterministic schematic fallback.
    }
  }

  if (opts.signal?.aborted) {
    throw createAbortError(opts.signal);
  }

  const fallbackPng = await rasterizeSvgToPng(
    buildFallbackSchematicSvg(opts.prompt, width, height),
    width,
    height,
  );
  return {
    base64: fallbackPng.toString('base64'),
    mimeType: 'image/png',
    width,
    height,
  };
}
