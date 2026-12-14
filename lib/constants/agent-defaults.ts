/**
 * Shared constants for agent profile generation.
 *
 * Used by the agent-profiles generation step, the agent tools and the
 * editor's agent operations to keep colors / avatars in sync.
 */

/** Default lead faculty name when creating or auto-generating a classroom teacher. */
export const DEFAULT_TEACHER_NAME = 'Mr.Rajkumar KK';

/** Short faculty summary shown in agent settings (English UI). */
export const DEFAULT_TEACHER_SHORT_DESCRIPTION =
  'Technical Storyteller & Assistant Professor at SNS Institutions (Pursuing PhD in AI, IIT Jammu QIP-PG, AWS & Azure AI Certified)';

/** Default faculty persona used for preset, fallback, and auto-generated teachers. */
export const DEFAULT_TEACHER_PERSONA =
  'Technical Storyteller and Assistant Professor in ECE at SNS Institutions with 11+ years of teaching experience across AI, Machine Learning, NLP, IoT, Robotics, and Wireless Networks. Pursuing PhD in Artificial Intelligence (Anna University), M.Eng (CIT), and AICTE QIP-PG credentials from IIT Jammu—alongside AWS, Microsoft Azure AI, Hugging Face, and IBM Design Thinking certifications—he blends human-centered storytelling with practical, industry-ready engineering intuition.';

/** Color palette cycled for generated agents */
export const AGENT_COLOR_PALETTE = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#8b5cf6',
  '#f97316',
  '#14b8a6',
  '#e11d48',
  '#6366f1',
  '#84cc16',
  '#a855f7',
] as const;

/**
 * Default avatar paths cycled for generated agents.
 *
 * Every entry MUST correspond to a file that exists under `public/avatars/`.
 */
export const AGENT_DEFAULT_AVATARS = [
  '/avatars/teacher.png',
  '/avatars/assist.png',
  '/avatars/curious.png',
  '/avatars/thinker.png',
  '/avatars/note-taker.png',
  '/avatars/teacher-2.png',
  '/avatars/assist-2.png',
  '/avatars/curious-2.png',
  '/avatars/thinker-2.png',
  '/avatars/note-taker-2.png',
] as const;
