import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/server/generation-capabilities', () => ({
  resolveServerGenerationCapabilities: vi.fn(async () => ({
    imageGeneration: true,
    videoGeneration: false,
    tts: false,
    webSearch: false,
  })),
}));

vi.mock('@/lib/server/provider-config', () => ({
  getParallelSceneConcurrency: vi.fn(() => 2),
}));

import { GET } from '@/app/api/health/route';

describe('GET /api/health release provenance', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns the trimmed KALAISCOPE_RELEASE tag', async () => {
    vi.stubEnv('KALAISCOPE_RELEASE', ' v1.6.4 ');
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.status).toBe('ok');
    expect(body.release).toBe('v1.6.4');
    expect(body.capabilities).toEqual({
      imageGeneration: true,
      videoGeneration: false,
      tts: false,
      webSearch: false,
    });
  });

  it.each([undefined, '', '   '])('returns release: null when KALAISCOPE_RELEASE=%j', async (val) => {
    if (val === undefined) {
      delete process.env.KALAISCOPE_RELEASE;
    } else {
      vi.stubEnv('KALAISCOPE_RELEASE', val);
    }
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.release).toBeNull();
  });
});
