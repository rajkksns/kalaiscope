import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  generateGeminiSvgIllustrationPng,
  sanitizeSvgMarkup,
} from '@/lib/media/adapters/gemini-svg-illustration';
import { generateWithNanoBanana } from '@/lib/media/adapters/nano-banana-adapter';

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

describe('generateWithNanoBanana resilient adapter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('preserves exact JPEG mimeType from native Gemini image response', async () => {
    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: 'image/jpeg',
                      data: fakeJpeg,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await generateWithNanoBanana(
      {
        providerId: 'nano-banana',
        apiKey: 'test-key',
        model: 'gemini-2.5-flash-image',
      },
      { prompt: 'Architecture diagram of self-attention', width: 1280, height: 720 },
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.mimeType).toBe('image/jpeg');
    expect(result.base64).toBe(fakeJpeg);
    expect(result.width).toBe(1280);
    expect(result.height).toBe(720);
  });

  test('falls back on HTTP 429 to Gemini SVG synthesis rasterized cleanly to PNG', async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450"><rect width="800" height="450" fill="#0f172a"/><circle cx="400" cy="225" r="80" fill="#7c3aed"/><text x="400" y="232" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#ffffff" text-anchor="middle">Fourier Transform</text></svg>';
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Quota exceeded', { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: `\`\`\`svg\n${svg}\n\`\`\`` }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const result = await generateWithNanoBanana(
      {
        providerId: 'nano-banana',
        apiKey: 'test-key',
        model: 'gemini-2.5-flash-image',
      },
      { prompt: 'Fourier Transform spectrum diagram', aspectRatio: '16:9', width: 960, height: 540 },
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.mimeType).toBe('image/png');
    expect(result.width).toBe(960);
    expect(result.height).toBe(540);
    const bytes = Buffer.from(result.base64 ?? '', 'base64');
    expect(Array.from(bytes.subarray(0, 4))).toEqual(PNG_MAGIC);
    expect(bytes.byteLength).toBeGreaterThan(200);
  });

  test('falls back to deterministic PNG vector schematic when SVG LLM calls return HTTP 503 or malformed XML', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Quota exceeded', { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '<svg><unclosed & broken' }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValue(new Response('Service unavailable', { status: 503 }));

    const result = await generateWithNanoBanana(
      {
        providerId: 'nano-banana',
        apiKey: 'test-key',
        model: 'gemini-2.5-flash-image',
      },
      { prompt: 'PID Control Loop & Laplace Transform Block Diagram', width: 800, height: 450 },
    );

    expect(result.mimeType).toBe('image/png');
    const bytes = Buffer.from(result.base64 ?? '', 'base64');
    expect(Array.from(bytes.subarray(0, 4))).toEqual(PNG_MAGIC);
    expect(bytes.byteLength).toBeGreaterThan(200);
  });

  test('sanitizeSvgMarkup strips active content, external hrefs, preserves nested svg and named entities', () => {
    const raw =
      '```svg\n<svg width="99999" height="88888"><script>alert(1)</script><style>@import url(https://evil.test)</style><foreignObject><div>hi</div></foreignObject><image href="https://evil.test/a.png"/><text onclick="evil()">A&nbsp;B &rarr; C</text><svg><rect width="10" height="10"/></svg></svg>\n```';
    const cleaned = sanitizeSvgMarkup(raw, 800, 450);
    expect(cleaned).not.toBeNull();
    expect(cleaned).not.toMatch(/<script|<style|<foreignObject|<image|onclick=|evil\.test/i);
    expect(cleaned).toContain('<svg><rect width="10" height="10"/></svg>');
    expect(cleaned).toContain('&#160;');
    expect(cleaned).toContain('&#8594;');
    expect(cleaned).toContain('width="800" height="450"');
  });

  test('fails fast on 403 unauthorized instead of masking with schematic and honors AbortSignal', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Forbidden', { status: 403 }),
    );
    await expect(
      generateWithNanoBanana(
        { providerId: 'nano-banana', apiKey: 'bad-key', model: 'gemini-2.5-flash-image' },
        { prompt: 'Fourier Transform' },
      ),
    ).rejects.toThrow(/403/);

    const controller = new AbortController();
    controller.abort(new Error('Cancelled by caller'));
    await expect(
      generateGeminiSvgIllustrationPng({
        apiKey: 'test-key',
        baseUrl: 'https://generativelanguage.googleapis.com/',
        fetchImpl: fetch,
        prompt: 'Fourier Transform',
        width: 800,
        height: 450,
        signal: controller.signal,
      }),
    ).rejects.toThrow(/Cancelled/);
  });
});
