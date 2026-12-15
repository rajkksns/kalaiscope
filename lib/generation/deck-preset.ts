/**
 * Canonical deck depth presets and prompt builder for outline generation.
 *
 * Centralizes scene-count floors, interactive vs. slide ratios, and AI image
 * budgets so outline generation never drifts toward tiny 2-3 slide decks.
 */

export type DeckDepthId = 'brief' | 'standard' | 'deep';

export interface DeckDepthSpec {
  readonly id: DeckDepthId;
  readonly label: string;
  readonly shortRange: string;
  readonly minScenes: number;
  readonly maxScenes: number;
  readonly minSlidesStandard: number;
  readonly minSlidesInteractive: number;
  readonly imageTargetRange: string;
}

export const DECK_DEPTH_PRESETS: Record<DeckDepthId, DeckDepthSpec> = {
  brief: {
    id: 'brief',
    label: 'Brief',
    shortRange: '6–8',
    minScenes: 6,
    maxScenes: 8,
    minSlidesStandard: 5,
    minSlidesInteractive: 4,
    imageTargetRange: '2-3',
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    shortRange: '12–15',
    minScenes: 12,
    maxScenes: 15,
    minSlidesStandard: 10,
    minSlidesInteractive: 8,
    imageTargetRange: '4-6',
  },
  deep: {
    id: 'deep',
    label: 'Deep',
    shortRange: '18–22',
    minScenes: 18,
    maxScenes: 22,
    minSlidesStandard: 15,
    minSlidesInteractive: 12,
    imageTargetRange: '6-8',
  },
};

export function isDeckDepthId(value: unknown): value is DeckDepthId {
  return value === 'brief' || value === 'standard' || value === 'deep';
}

export function resolveDeckDepthSpec(depth?: DeckDepthId): DeckDepthSpec {
  return depth && isDeckDepthId(depth) ? DECK_DEPTH_PRESETS[depth] : DECK_DEPTH_PRESETS.standard;
}

/**
 * Compile deterministic scene-count, slide-richness, and media-budget bounds
 * injected into the outline prompt alongside user requirements.
 */
export function buildDeckDepthPromptBlock(opts: {
  depth?: DeckDepthId;
  interactiveMode: boolean;
  imageGenerationEnabled: boolean;
}): string {
  const spec = resolveDeckDepthSpec(opts.depth);
  const compositionRule = opts.interactiveMode
    ? `- Interactive balance: include at least ${spec.minSlidesInteractive} \`type: "slide"\` scenes alongside 2-3 interactive (\`type: "interactive"\`) widgets/simulations and 1-2 \`type: "quiz"\` checkpoints, splitting core foundations, visual intuition, worked examples, and key takeaways onto dedicated slides so the slide deck stays complete.`
    : `- Slide depth balance: include at least ${spec.minSlidesStandard} \`type: "slide"\` scenes covering learning goals, core principles (one focused concept per slide), visual architectures/comparisons, worked examples, and key takeaways, plus 1-2 \`type: "interactive"\` labs where helpful and 1-2 \`type: "quiz"\` checkpoints.`;

  const lines = [
    '## Mandatory Course Depth & Slide Count Budget (KalaiScope)',
    `- Total scenes in \`outlines\`: generate between ${spec.minScenes} and ${spec.maxScenes} scenes unless the user explicitly demands an exact different count.`,
    '- Any short 2-3 item JSON snippet above is strictly an illustrative schema sample; never imitate its small scene count.',
    compositionRule,
  ];

  if (opts.imageGenerationEnabled) {
    lines.push(
      `- Visual illustrations: include ${spec.imageTargetRange} distinct \`mediaGenerations\` image requests (\`"elementId": "gen_img_1"\`, \`"gen_img_2"\`, ...) placed on key \`slide\` scenes that teach processes, architectures, waveforms, or comparisons.`,
    );
  }

  return lines.join('\n');
}
