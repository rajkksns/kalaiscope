import { describe, expect, it } from 'vitest';
import { DEFAULT_BRAND } from '@/lib/brand/brand-config';

describe('DEFAULT_BRAND (single-brand build)', () => {
  it('uses the KalaiScope product identity for full chrome', () => {
    expect(DEFAULT_BRAND.productName).toBe('KalaiScope');
    expect(DEFAULT_BRAND.shortName).toBe('KalaiScope');
    expect(DEFAULT_BRAND.markSrc).toBe('/kalaiscope-mark.svg');
    expect(DEFAULT_BRAND.themeColor).toBe('#722ed1');
  });

  it('marks its horizontal logo as already containing the wordmark', () => {
    expect(DEFAULT_BRAND.logoHasWordmark).toBe(true);
    expect(DEFAULT_BRAND.logoSrc).toBe('/kalaiscope-logo-horizontal.svg');
  });
});
