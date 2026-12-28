// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/use-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: 'en-US', setLocale: vi.fn() }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/adaptive/adaptive-provider', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/adaptive/adaptive-provider')>()),
  useMobileLayout: () => false,
}));

import { ClassicHomePage } from '@/app/classic-home';
import { AccessCodeModal } from '@/components/access-code-modal';
import { ThemeProvider } from '@/lib/hooks/use-theme';
import { modelSettingsClient } from '@/lib/model-settings/client';
import { useAgentRegistry } from '@/lib/orchestration/registry/store';
import {
  PERSISTENCE_POOL_CONNECTION_TIMEOUT_MS,
  defaultPersistencePool,
} from '@/lib/persistence/server-provider';
import { useSettingsStore } from '@/lib/store/settings';
import { modelSettingsViewFor } from '../helpers/model-settings-view';
import { makeView, workspaceProvider } from '../model-settings/fixtures';

let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  useAgentRegistry.setState({ customAgentsLoaded: true });
  useSettingsStore.setState({ agentMode: 'auto', presetAgentChoice: [] });
  modelSettingsClient.adopt(makeView());
});

afterEach(async () => {
  if (root) {
    await act(async () => root!.unmount());
    root = undefined;
  }
  document.body.replaceChildren();
  modelSettingsClient.adopt(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function mount(element: React.ReactElement): Promise<HTMLElement> {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(ThemeProvider, null, element));
  });
  return host;
}

describe('KalaiScope lecture-room UI and pool sizing', () => {
  it('renders the threshold gate without violet classes and toggles passkey visibility', async () => {
    const host = await mount(createElement(AccessCodeModal, { open: true, onSuccess: vi.fn() }));
    const modal = host.querySelector('[data-testid="access-code-modal"]');
    expect(modal).not.toBeNull();

    const input = modal!.querySelector<HTMLInputElement>('input');
    const toggle = modal!.querySelector<HTMLButtonElement>(
      '[data-testid="access-code-visibility-toggle"]',
    );
    expect(input).not.toBeNull();
    expect(toggle).not.toBeNull();
    expect(input!.type).toBe('password');

    await act(async () => {
      toggle!.click();
    });
    expect(input!.type).toBe('text');

    await act(async () => {
      toggle!.click();
    });
    expect(input!.type).toBe('password');
    expect(host.innerHTML).not.toMatch(/\b[a-z:-]*violet[a-z0-9-]*\b/i);
  });

  it('renders the chalkboard wall and ruled register on desktop and handles depth + starter prompts', async () => {
    const target = { registryId: 'acme', providerId: 'acme', modelId: 'acme-large' };
    modelSettingsClient.adopt({
      ...makeView({ providers: [workspaceProvider('acme')] }),
      slots: modelSettingsViewFor({
        llm: target,
        'course.outline': target,
        'course.content.slide': target,
        'course.actions': target,
      }).slots,
    });

    const host = await mount(
      createElement(ClassicHomePage, { maxDocumentBytes: 50 * 1024 * 1024 }),
    );

    const chalkboard = host.querySelector('[data-testid="home-chalkboard-wall"]');
    const register = host.querySelector('[data-testid="home-library-inline"]');
    const search = host.querySelector<HTMLInputElement>('[data-testid="home-register-search"]');
    const depthGroup = host.querySelector('[data-testid="deck-depth-selector"]');
    const textarea = host.querySelector<HTMLTextAreaElement>('[data-testid="home-requirement"]');

    expect(chalkboard).not.toBeNull();
    expect(register).not.toBeNull();
    expect(search).not.toBeNull();
    expect(depthGroup).not.toBeNull();
    expect(textarea).not.toBeNull();

    const deepButton = depthGroup!.querySelector<HTMLButtonElement>('[data-depth="deep"]')!;
    expect(deepButton).not.toBeNull();
    expect(deepButton.getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      deepButton.click();
    });
    expect(deepButton.getAttribute('aria-pressed')).toBe('true');

    const firstStarter = chalkboard!.querySelector<HTMLButtonElement>(
      '[data-testid="home-starter-01"]',
    )!;
    expect(firstStarter).not.toBeNull();
    await act(async () => {
      firstStarter.click();
    });
    expect(textarea!.value.trim().length).toBeGreaterThan(0);

    expect(document.body.innerHTML).not.toContain('bg-violet-100');

    const modelTrigger = chalkboard!.querySelector<HTMLButtonElement>('[aria-label*=" / "]');
    expect(modelTrigger).not.toBeNull();
    expect(modelTrigger!.className).toContain('text-foreground');

    const globalsCss = readFileSync(path.join(process.cwd(), 'app/globals.css'), 'utf8');
    expect(globalsCss).toMatch(/\.ks-chalkboard\s*\{[\s\S]*?color:\s*var\(--foreground\);/);
  });

  it('honors positive integer PG_POOL_MAX while preserving default pg pool size when unset', async () => {
    vi.stubEnv('PG_POOL_MAX', '4');
    const cappedPool = defaultPersistencePool('postgres://user:pass@127.0.0.1:1/db');
    try {
      expect(cappedPool.options.max).toBe(4);
      expect(cappedPool.options.connectionTimeoutMillis).toBe(
        PERSISTENCE_POOL_CONNECTION_TIMEOUT_MS,
      );
    } finally {
      await cappedPool.end();
    }

    delete process.env.PG_POOL_MAX;
    const defaultPool = defaultPersistencePool('postgres://user:pass@127.0.0.1:1/db');
    try {
      expect(defaultPool.options.max).toBe(10);
      expect(defaultPool.options.connectionTimeoutMillis).toBe(
        PERSISTENCE_POOL_CONNECTION_TIMEOUT_MS,
      );
    } finally {
      await defaultPool.end();
    }

    vi.stubEnv('PG_POOL_MAX', ' 6 ');
    const trimmedPool = defaultPersistencePool('postgres://user:pass@127.0.0.1:1/db');
    try {
      expect(trimmedPool.options.max).toBe(6);
    } finally {
      await trimmedPool.end();
    }

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const bad of ['0', '-2', 'abc']) {
      vi.stubEnv('PG_POOL_MAX', bad);
      const fallbackPool = defaultPersistencePool('postgres://user:pass@127.0.0.1:1/db');
      try {
        expect(fallbackPool.options.max).toBe(10);
      } finally {
        await fallbackPool.end();
      }
    }
    expect(warnSpy).toHaveBeenCalledTimes(3);
  });
});
