import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadModelConfigFile } from '@/lib/server/model-config/openmaic-yml';

describe('KalaiScope sharded openmaic.yml configuration', () => {
  test('parses sharded Google Gemini slots, pre-authorized google-tts, and keyless ovh-free fallback cleanly', () => {
    const repoRoot = path.resolve(__dirname, '../..');
    const config = loadModelConfigFile({ GOOGLE_API_KEY: 'test-placeholder-key' }, repoRoot);

    expect(config).not.toBeNull();
    expect(config?.allowUserKeys).toBe(false);
    expect(Object.keys(config?.providers ?? {})).toEqual([
      'google',
      'google-image',
      'google-tts',
      'ovh-free',
    ]);

    expect(config?.providers?.google?.models).toContain('gemini-3.8-flash');
    expect(config?.providers?.google?.models).toContain('gemini-4-hydrogen');
    expect(config?.providers?.['ovh-free']?.preset).toBe('openai-compatible');
    expect(config?.providers?.['google-tts']?.preset).toBe('google-tts');

    expect(config?.slots?.['course.outline']).toEqual({
      model: 'google:gemini-3.8-flash',
      fallback: 'google:gemini-3.7-flash',
    });
    expect(config?.slots?.['course.agents']).toEqual({
      model: 'google:gemini-3.7-flash',
      fallback: 'ovh-free:Meta-Llama-3_3-70B-Instruct',
    });
    expect(config?.slots?.image).toEqual({ model: 'google-image:gemini-2.5-flash-image' });
    expect(config?.slots?.tts).toBeNull();
  });
});
