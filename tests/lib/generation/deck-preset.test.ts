import { describe, expect, test } from 'vitest';
import {
  DECK_DEPTH_PRESETS,
  buildDeckDepthPromptBlock,
  isDeckDepthId,
  resolveDeckDepthSpec,
} from '@/lib/generation/deck-preset';

describe('CourseDeckPreset', () => {
  test('validates known deck depth identifiers', () => {
    expect(isDeckDepthId('brief')).toBe(true);
    expect(isDeckDepthId('standard')).toBe(true);
    expect(isDeckDepthId('deep')).toBe(true);
    expect(isDeckDepthId('invalid')).toBe(false);
    expect(isDeckDepthId(123)).toBe(false);
  });

  test('defaults to standard depth (12-15 total scenes, min 10 slide scenes)', () => {
    const spec = resolveDeckDepthSpec(undefined);
    expect(spec.id).toBe('standard');
    expect(spec.minScenes).toBe(12);
    expect(spec.maxScenes).toBe(15);
    expect(spec.minSlidesStandard).toBeGreaterThanOrEqual(10);
    expect(spec.minSlidesInteractive).toBeGreaterThanOrEqual(8);
  });

  test('provides distinct brief, standard, and deep deck budgets', () => {
    const brief = resolveDeckDepthSpec('brief');
    const standard = resolveDeckDepthSpec('standard');
    const deep = resolveDeckDepthSpec('deep');

    expect(brief.minScenes).toBe(6);
    expect(brief.maxScenes).toBe(8);
    expect(standard.minScenes).toBeGreaterThan(brief.maxScenes);
    expect(deep.minScenes).toBe(18);
    expect(deep.maxScenes).toBe(22);
    expect(Object.keys(DECK_DEPTH_PRESETS)).toEqual(['brief', 'standard', 'deep']);
  });

  test('builds explicit numeric scene bounds and overrides 2-3 scene example anchoring', () => {
    const block = buildDeckDepthPromptBlock({
      depth: 'standard',
      interactiveMode: false,
      imageGenerationEnabled: true,
    });

    expect(block).toContain('12');
    expect(block).toContain('15');
    expect(block).toMatch(/at least 10/i);
    expect(block).toMatch(/4[-–]6.*mediaGenerations/i);
    expect(block).toMatch(/gen_img_1/);
    expect(block).toMatch(/schema sample|illustrative/i);
  });

  test('preserves slide richness even when interactiveMode is true', () => {
    const block = buildDeckDepthPromptBlock({
      depth: 'standard',
      interactiveMode: true,
      imageGenerationEnabled: false,
    });

    expect(block).toMatch(/at least 8.*slide/i);
    expect(block).toMatch(/2[-–]3 interactive/i);
    expect(block).not.toContain('gen_img_1');
  });
});
