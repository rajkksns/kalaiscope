'use client';

import { useState, useEffect, useMemo, useRef, useDeferredValue, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUp,
  Menu,
  Plus,
  MoreHorizontal,
  Paperclip,
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Copy,
  Folder,
  FolderPlus,
  ImagePlus,
  Pencil,
  Trash2,
  Search,
  Settings,
  Sun,
  Moon,
  Monitor,
  ChevronUp,
  Upload,
  Sparkles,
  Atom,
  X,
  Presentation,
  Loader2,
} from 'lucide-react';
import './home-mobile.css';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HomeLibrary } from '@/components/home/home-library';
import { useMobileLayout } from '@/lib/adaptive/adaptive-provider';
import { installPageScrollBoundary } from '@/lib/adaptive/page-scroll-boundary';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/lib/hooks/use-i18n';
import { KalaiScopeLockup } from '@/components/brand/kalaiscope-lockup';
import { useAccessCodeGateOpen } from '@/components/access-code-guard';
import { LanguageSwitcher } from '@/components/language-switcher';
import { createLogger } from '@/lib/logger';
import { Button } from '@/components/ui/button';
import { Textarea as UITextarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { SettingsDialog } from '@/components/settings';
import { GenerationToolbar } from '@/components/generation/generation-toolbar';
import { AgentBar } from '@/components/agent/agent-bar';
import { useTheme } from '@/lib/hooks/use-theme';
import { useRestorePresetAgentChoice } from '@/lib/hooks/use-restore-preset-agent-choice';
import {
  courseGenerationUsable,
  requireModelCapabilities,
} from '@/lib/model-settings/capabilities';
import {
  RunApiError,
  discardGenerationRun,
  runApiErrorText,
} from '@/lib/generation-run-client/api';
import {
  RunStartRefusedError,
  startClassicRun,
  startDefinitelyRefused,
} from '@/lib/generation-run-client/start';
import {
  useCourseMaterials,
  type CourseMaterialMessage,
} from '@/lib/generation-run-client/use-course-materials';
import { useCourseMaterialCapabilities } from '@/lib/generation-run-client/use-course-material-capabilities';
import { useOwnerRuns } from '@/lib/generation-run-client/use-owner-runs';
import {
  courseRunHref,
  courseRunStatus,
  pendingCourseName,
  pendingCourseRuns,
  runsByCourse,
  type CourseRunStatus,
} from '@/lib/generation-run-client/course-card';
import type { RunSnapshot } from '@/lib/generation-run-client/types';
import { CourseRunStatusLabel } from '@/components/generation/course-run-status-label';
import { useModelCapabilities } from '@/lib/model-settings/use-model-settings';
import { useUserProfileStore, AVATAR_OPTIONS } from '@/lib/store/user-profile';
import {
  StageListItem,
  listStages,
  deleteStageData,
  renameStage,
  listFolders,
  createFolder,
  renameFolder,
  deleteFolder,
  setStageFolder,
  FolderNameError,
  LIBRARY_CHANGED_EVENT,
  type DeleteFolderMode,
} from '@/lib/utils/stage-storage';
import type { FolderRecord } from '@/lib/types/folder';
import { displayNameWidth, FOLDER_NAME_MAX_WIDTH } from '@/lib/utils/folder-name-validation';
import { FolderCard } from '@/components/discovery/folder-card';
import { NewFolderDialog } from '@/components/discovery/folder-dialogs';
import { MoveToFolderMenu } from '@/components/discovery/move-to-folder-menu';
import { LibrarySkeleton } from '@/components/discovery/library-skeleton';
import { LiveInteractiveCover } from '@/components/discovery/live-interactive-cover';
import { SlideThumbnail } from '@/components/slide-renderer/SlideThumbnail';
import type { CourseThumbnail } from '@/lib/utils/course-cover';
import { useMediaGenerationStore } from '@/lib/store/media-generation';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCourseThumbnails } from '@/lib/hooks/use-course-thumbnails';
import { ThumbnailSkeleton } from '@/components/discovery/thumbnail-skeleton';
import { useNearViewport } from '@/lib/hooks/use-near-viewport';
import { SpeechButton } from '@/components/audio/speech-button';
import { useImportClassroom } from '@/lib/import/use-import-classroom';
import { isPptxImportEnabled, shouldShowVocationalTestUi } from '@/lib/config/feature-flags';
import { useImportPptx } from '@/lib/import/use-import-pptx';
import { InteractiveModeButton } from '@/components/generation/interactive-mode-button';
import { DECK_DEPTH_PRESETS, type DeckDepthId } from '@/lib/generation/deck-preset';

const STARTER_TOPIC_CHIPS = [
  {
    label: 'Fourier Transform & Live Whiteboard',
    prompt:
      'Teach Fourier Transform and frequency-domain intuition with step-by-step live whiteboard derivations and interactive wave visualizations.',
  },
  {
    label: 'Transformer Self-Attention',
    prompt:
      'Create an intuitive ECE lecture on Transformer Self-Attention (Queries, Keys, Values, and multi-head diagrams) with conceptual checkpoints.',
  },
  {
    label: 'IoT Edge Sensor Architecture',
    prompt:
      'Design a practical engineering lecture on IoT Edge Sensor Nodes, MQTT telemetry, ADC quantization, and power-budget tradeoffs with block diagrams.',
  },
  {
    label: 'PID Control Loop Tuning',
    prompt:
      'Explain PID feedback controllers with time-response curves, Ziegler-Nichols intuition, and worked numerical whiteboard examples.',
  },
] as const;

const DECK_DEPTH_OPTIONS = [
  DECK_DEPTH_PRESETS.brief,
  DECK_DEPTH_PRESETS.standard,
  DECK_DEPTH_PRESETS.deep,
] as const;

const DEPTH_SUBLABELS: Record<DeckDepthId, string> = {
  brief: 'Summary',
  standard: 'Lecture',
  deep: 'Full course',
};

const log = createLogger('Home');

const INTERACTIVE_MODE_STORAGE_KEY = 'interactiveModeEnabled';

// PPTX import is still scaffolding: `useImportPptx` has no `onImported` consumer
// yet, so the flow only logs the parsed slides. Hide the entry point behind a
// flag until it's wired end-to-end, so the UI doesn't expose a no-op button.
const PPTX_IMPORT_ENABLED = isPptxImportEnabled();

interface FormState {
  requirement: string;
  deckDepth: DeckDepthId;
  interactiveMode: boolean;
  vocationalTestMode: boolean;
}

const initialFormState: FormState = {
  requirement: '',
  deckDepth: 'standard',
  interactiveMode: false,
  vocationalTestMode: false,
};

/** The Classic home rendered at `/` when the workbench entry is off. */
export function ClassicHomePage({ maxDocumentBytes }: { maxDocumentBytes: number }) {
  const { t, locale } = useI18n();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const mobile = useMobileLayout();
  useRestorePresetAgentChoice();
  useEffect(() => {
    if (!mobile) return;
    return installPageScrollBoundary(document);
  }, [mobile]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const [mobileMaterialsOpen, setMobileMaterialsOpen] = useState(false);
  const [materialNotice, setMaterialNotice] = useState<string | null>(null);
  const materialNoticeVersion = useRef(0);
  const clearMaterialNotice = useCallback(() => {
    materialNoticeVersion.current += 1;
    setMaterialNotice(null);
  }, []);
  const [mobileViewMotion, setMobileViewMotion] = useState<'forward' | 'back' | null>(null);
  const mobileOptionsContentRef = useRef<HTMLDivElement>(null);
  const mobileOptionsTitleRef = useRef<HTMLHeadingElement>(null);
  const openMobileOptions = () => {
    setMobileViewMotion(null);
    setMobileMaterialsOpen(false);
    setMobileOptionsOpen(true);
  };
  const openMobileMaterials = () => {
    setMobileViewMotion(mobileOptionsOpen ? 'forward' : null);
    setMobileMaterialsOpen(true);
    setMobileOptionsOpen(true);
    requestAnimationFrame(() => mobileOptionsTitleRef.current?.focus());
  };
  const returnToMobileOptions = () => {
    clearMaterialNotice();
    setMobileViewMotion('back');
    setMobileMaterialsOpen(false);
    requestAnimationFrame(() => {
      mobileOptionsContentRef.current
        ?.querySelector<HTMLButtonElement>(
          '[data-testid="course-material-pill"], [data-testid="course-material-button"]',
        )
        ?.focus();
    });
  };
  // The entrance is CSS, not a JS-driven animation, so the server-rendered
  // hero is painted (and fades in) before the page's scripts have loaded
  // instead of staying invisible.
  const heroEnter = (classes: string) =>
    `animate-in fill-mode-both ease-out motion-reduce:animate-none ${classes}`;
  const showVocationalTestUi = shouldShowVocationalTestUi();
  const [form, setForm] = useState<FormState>(initialFormState);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<
    import('@/lib/types/settings').SettingsSection | undefined
  >(undefined);

  // Generation needs the course slots it resolves (outline, content, actions)
  // to name a model, whether or not the llm root does (the server's view;
  // while it cannot be read the server has the last word).
  const hasUsableProvider = courseGenerationUsable(useModelCapabilities());

  // Hydrate client-only state after mount (avoids SSR mismatch)
  useEffect(() => {
    try {
      const savedInteractiveMode = localStorage.getItem(INTERACTIVE_MODE_STORAGE_KEY);
      if (savedInteractiveMode === 'true') {
        setForm((prev) => ({ ...prev, interactiveMode: true }));
      }
    } catch {
      /* localStorage unavailable */
    }
  }, []);

  const [themeOpen, setThemeOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // True while the Generate click starts the run. Doubles as the guard flag
  // that freezes the course material set for the duration of the start and as
  // the switch that disables the toolbar's add/remove/Retry affordances, so
  // the run is always started from a set that cannot change under it.
  const [preparingGenerate, setPreparingGenerate] = useState(false);
  const [classrooms, setClassrooms] = useState<StageListItem[]>([]);
  // First-slide thumbnails load lazily, per card near the viewport: the list
  // renders as soon as /api/stages answers, never behind every course's
  // document and media.
  const { thumbnails, requestThumbnail, retainThumbnails } = useCourseThumbnails();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Course folders — device-local grouping. `currentFolderId === undefined`
  // is the root view (folders + unfiled courses); a folder id navigates into
  // that folder's course list. Searching flattens every course regardless of
  // folder and annotates each with its folder name.
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  // True once the initial classroom + folder loads resolve. Guards layout
  // selection so the hero does not flip between full-screen and compact as the
  // two async reads land (avoids a visible layout shift on first paint).
  const [hydrated, setHydrated] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<string | undefined>(undefined);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const newFolderButtonRef = useRef<HTMLButtonElement>(null);
  // When set, the new-folder dialog is creating a folder AND moving this course
  // into it (entered via the move-menu's "new folder" entry).
  const [createAndMoveTarget, setCreateAndMoveTarget] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Close dropdowns when clicking outside or pressing Escape
  useEffect(() => {
    if (!themeOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThemeOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [themeOpen]);

  const loadClassrooms = async () => {
    try {
      const list = await listStages();
      setClassrooms(list);
      retainThumbnails(new Set(list.map((c) => c.id)));
    } catch (err) {
      log.error('Failed to load classrooms:', err);
      toast.error('Persistence is unavailable. Saved classrooms could not be loaded.');
    }
  };

  // Courses being generated on the server: a card from the moment the run
  // starts, live through the owner's run stream.
  const { runs, forget: forgetRun } = useOwnerRuns({
    onCourseChanged: () => void loadClassrooms(),
  });

  const loadFolders = async () => {
    try {
      setFolders(await listFolders());
    } catch (err) {
      log.error('Failed to load folders:', err);
    }
  };

  // Capture the active folder when an import starts so the imported course
  // lands in that folder, not whichever folder is active when the async import
  // resolves (the user may have navigated away in the meantime).
  const importFolderRef = useRef<string | undefined>(undefined);
  const handleImportSuccess = async (importedStageId: string) => {
    const folderId = importFolderRef.current;
    importFolderRef.current = undefined;
    // File the imported course into the folder that was active when the
    // import began, before refreshing the list so the card appears in place.
    if (folderId) {
      try {
        await setStageFolder(importedStageId, folderId);
      } catch (err) {
        log.error('Failed to assign imported course to folder:', err);
        toast.error(t('classroom.moveFailed'));
      }
    }
    await loadClassrooms();
  };
  const { importing, fileInputRef, triggerFileSelect, handleFileChange } =
    useImportClassroom(handleImportSuccess);
  const triggerImport = () => {
    importFolderRef.current = currentFolderId;
    triggerFileSelect();
  };

  const {
    importing: pptxImporting,
    fileInputRef: pptxFileInputRef,
    triggerFileSelect: triggerPptxFileSelect,
    handleFileChange: handlePptxFileChange,
  } = useImportPptx();

  // Behind an access-code gate these reads are refused (401) until the code
  // is accepted, and a refused load would surface as a persistence error.
  // Wait for the gate; the guard remounts this page once it opens.
  const gateOpen = useAccessCodeGateOpen();

  useEffect(() => {
    if (!gateOpen) return;
    // Clear stale media store to prevent cross-course thumbnail contamination.
    // The store may hold tasks from a previously visited classroom whose elementIds
    // (gen_img_1, etc.) collide with other courses' placeholders.
    useMediaGenerationStore.getState().revokeObjectUrls();
    useMediaGenerationStore.setState({ tasks: {} });

    // Read sessionStorage on the client only (avoids SSR hydration mismatch).
    // Both reads resolve before flipping `hydrated`, so the hero layout does
    // not thrash as each lands independently.
    void Promise.all([loadClassrooms(), loadFolders()]).finally(() => setHydrated(true));

    // Courses can arrive in the background (the one-way import of what this
    // browser stored before persistence moved to the server).
    const onLibraryChanged = () => {
      void Promise.all([loadClassrooms(), loadFolders()]);
    };
    window.addEventListener(LIBRARY_CHANGED_EVENT, onLibraryChanged);

    return () => {
      window.removeEventListener(LIBRARY_CHANGED_EVENT, onLibraryChanged);
    };
  }, [gateOpen]);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingDeleteId(id);
  };

  const confirmDelete = async (id: string) => {
    setPendingDeleteId(null);
    try {
      // A card whose course does not exist yet is its run: discarding the run
      // deletes it. Deleting a course ends its run.
      const pendingRun = runs.find((run) => run.id === id);
      if (pendingRun) {
        await discardGenerationRun(id);
        forgetRun(id);
        return;
      }
      await deleteStageData(id);
      await loadClassrooms();
    } catch (err) {
      log.error('Failed to delete classroom:', err);
      toast.error('Failed to delete classroom');
    }
  };

  const handleRename = async (id: string, newName: string) => {
    try {
      await renameStage(id, newName);
      setClassrooms((prev) => prev.map((c) => (c.id === id ? { ...c, name: newName } : c)));
    } catch (err) {
      log.error('Failed to rename classroom:', err);
      toast.error(t('classroom.renameFailed'));
    }
  };

  // ─── Folder handlers ────────────────────────────────────────────────
  const handleCreateFolder = async (name: string) => {
    const folder = await createFolder(name);
    setFolders((prev) => [...prev, folder]);
    // If this create came from the move-menu's "new folder" entry, move the
    // requesting course into the freshly created folder.
    if (createAndMoveTarget) {
      await handleMoveCourse(createAndMoveTarget, folder.id);
      setCreateAndMoveTarget(null);
    }
  };

  const handleRenameFolder =
    (folder: FolderRecord) =>
    async (newName: string): Promise<string | null> => {
      // Empty or unchanged input just exits editing without an error.
      const trimmed = newName.trim();
      if (!trimmed || trimmed === folder.name) return null;
      try {
        await renameFolder(folder.id, newName);
        setFolders((prev) => prev.map((f) => (f.id === folder.id ? { ...f, name: trimmed } : f)));
        return null;
      } catch (err) {
        if (err instanceof FolderNameError) {
          if (err.kind === 'duplicate') return t('classroom.folderNameExists');
          if (err.kind === 'tooLong')
            return t('classroom.folderWidth', {
              width: displayNameWidth(trimmed),
              max: FOLDER_NAME_MAX_WIDTH,
            });
          return t('classroom.folderNameHint');
        }
        log.error('Failed to rename folder:', err);
        return t('classroom.folderRenameFailed');
      }
    };

  const confirmDeleteFolder = async (folder: FolderRecord, mode: DeleteFolderMode) => {
    try {
      await deleteFolder(folder.id, mode);
      if (currentFolderId === folder.id) setCurrentFolderId(undefined);
    } catch (err) {
      log.error('Failed to delete folder:', err);
      toast.error(t('classroom.folderDeleteFailed'));
    } finally {
      // Always refresh authoritative state: in 'remove' mode a partial failure
      // may have durably deleted some courses before throwing, and the UI must
      // reflect that rather than leaving stale cards/counts behind.
      await Promise.all([loadFolders(), loadClassrooms()]);
    }
  };

  const handleMoveCourse = async (stageId: string, folderId: string | undefined) => {
    // Optimistic update for snappy UI; the persistence call follows.
    setClassrooms((prev) => prev.map((c) => (c.id === stageId ? { ...c, folderId } : c)));
    try {
      await setStageFolder(stageId, folderId);
    } catch (err) {
      log.error('Failed to move course:', err);
      toast.error(t('classroom.moveFailed'));
      // Revert on failure.
      await loadClassrooms();
    }
  };

  // From the move-menu's "new folder" entry: remember the course, then open the
  // folder dialog. The actual create+move happens in handleCreateFolder once the
  // name is confirmed. (A Radix DropdownMenu is modal, so the name input cannot
  // live inside it; the dialog is the focus surface.)
  const handleCreateAndMove = (stageId: string) => () => {
    setCreateAndMoveTarget(stageId);
    setNewFolderOpen(true);
  };

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const filteredClassrooms = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    if (!q) return classrooms;
    return classrooms.filter((c) => {
      const name = c.name?.toLowerCase() ?? '';
      const desc = c.description?.toLowerCase() ?? '';
      return name.includes(q) || desc.includes(q);
    });
  }, [classrooms, deferredSearchQuery]);

  // Folder-aware view model. Searching collapses the hierarchy: every matching
  // course is shown flat, annotated with its folder name. Otherwise the root
  // view shows folder tiles + unfiled courses, and a folder view shows only
  // that folder's members.
  const folderNameById = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const isSearching = deferredSearchQuery.trim().length > 0;
  // The course tiles rendered in the active view: search flattens everything;
  // a folder shows only its members; the root shows unfiled courses (folder
  // tiles are rendered separately above them).
  const visibleClassrooms = useMemo(() => {
    if (isSearching) return filteredClassrooms;
    if (currentFolderId) return filteredClassrooms.filter((c) => c.folderId === currentFolderId);
    return filteredClassrooms.filter(
      (c) => c.folderId === undefined || !folderNameById.has(c.folderId),
    );
  }, [filteredClassrooms, isSearching, currentFolderId, folderNameById]);
  const currentFolderClassrooms = useMemo(
    () => (currentFolderId ? classrooms.filter((c) => c.folderId === currentFolderId) : []),
    [classrooms, currentFolderId],
  );
  const courseCountByFolder = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of classrooms) {
      if (c.folderId) counts.set(c.folderId, (counts.get(c.folderId) ?? 0) + 1);
    }
    return counts;
  }, [classrooms]);
  // Up to 3 member course covers per folder, for the folder tile's cover
  // stack. Members are ordered by updatedAt desc so the frontmost cover is
  // the most recently touched course. The members that fill (or, not loaded
  // yet, may fill) those 3 slots are the tile's cover candidates: it loads
  // their thumbnails while it is near the viewport, and a member without a
  // cover gives its slot to the next one.
  const folderCovers = useMemo(() => {
    const byFolder = new Map<string, { covers: CourseThumbnail[]; candidates: StageListItem[] }>();
    for (const c of [...classrooms].sort((a, b) => b.updatedAt - a.updatedAt)) {
      if (!c.folderId) continue;
      const entry = byFolder.get(c.folderId) ?? { covers: [], candidates: [] };
      byFolder.set(c.folderId, entry);
      if (entry.candidates.length >= 3) continue;
      const cover = thumbnails[c.id];
      if (cover === null) continue;
      entry.candidates.push(c);
      if (cover) entry.covers.push(cover);
    }
    return byFolder;
  }, [classrooms, thumbnails]);
  const currentFolder = folders.find((f) => f.id === currentFolderId);

  const listedStageIds = useMemo(() => new Set(classrooms.map((c) => c.id)), [classrooms]);
  const runByStageId = useMemo(() => runsByCourse(runs), [runs]);
  // Runs whose course is not in the library yet are cards of their own.
  const pendingRuns = useMemo(
    () => pendingCourseRuns(runs, listedStageIds),
    [runs, listedStageIds],
  );
  const showPendingRuns = !isSearching && currentFolderId === undefined;

  const updateForm = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    try {
      if (field === 'interactiveMode')
        localStorage.setItem(INTERACTIVE_MODE_STORAGE_KEY, String(value));
    } catch {
      /* ignore */
    }
  };

  // Attached materials upload and extract at once; Generate waits for them.
  const courseMaterials = useCourseMaterials(locale);
  const reportRemovedMaterials = useCallback(
    (message: string) => {
      setMaterialNotice(message);
      // Settings can change the parser while the material panel is unmounted.
      if (!(mobile && mobileOptionsOpen && mobileMaterialsOpen)) toast.error(message);
    },
    [mobile, mobileOptionsOpen, mobileMaterialsOpen],
  );
  useCourseMaterialCapabilities(
    courseMaterials.materials,
    courseMaterials.remove,
    reportRemovedMaterials,
    preparingGenerate,
  );
  const materialMessage = (message: CourseMaterialMessage) =>
    message.text ?? (message.key ? t(message.key, message.values) : '');

  const addCourseMaterials = async (files: File[]) => {
    // The set is frozen while a run is being started.
    if (preparingGenerate) return;
    const version = materialNoticeVersion.current;
    const refusal = await courseMaterials.add(files);
    if (version === materialNoticeVersion.current) {
      setMaterialNotice(refusal ? materialMessage(refusal) : null);
    }
  };

  const removeCourseMaterial = (id: string) => {
    if (preparingGenerate) return;
    courseMaterials.remove(id);
  };

  const handleGenerate = async () => {
    // No model/provider guard here: generation is gated by `canGenerate`
    // (requires a usable provider), and under the #580 invariant a usable
    // provider always has a concrete model. State A (no usable provider)
    // surfaces through the toolbar's single Configure-Provider affordance.
    if (preparingGenerate) return;
    if (!form.requirement.trim()) {
      setError(t('upload.requirementRequired'));
      return;
    }

    setError(null);

    // The set is frozen while the run starts (`preparingGenerate` makes add,
    // remove and Retry inert), from the ready materials in their order.
    setPreparingGenerate(true);
    // The run releases the materials it is started from once it is over.
    // Handed off before anything is awaited: a navigation in between must not
    // delete them under the run.
    const materialIds = courseMaterials.handOff();
    try {
      // Nothing is started from settings that could not be read.
      const capabilities = await requireModelCapabilities();
      if (!capabilities) throw new Error(t('generation.modelSettingsUnavailable'));
      // Nor from a material that went meanwhile: its chip shows it removed.
      if (materialIds.length > 0 && !(await courseMaterials.verify())) {
        throw new Error(t('toolbar.materialUnavailable'));
      }
      const run = await startClassicRun({
        requirement: form.requirement,
        materialIds,
        interactive: form.vocationalTestMode ? true : form.interactiveMode,
        taskEngine: form.vocationalTestMode,
        deckDepth: form.deckDepth,
        capabilities,
      });
      router.push(`/generation-preview?run=${encodeURIComponent(run.id)}`);
    } catch (err) {
      log.error('Error starting generation:', err);
      // Only a definitive refusal says no run holds them: they stay attached.
      // A lost answer may hide a run that releases them when it is over.
      if (!(err instanceof RunApiError) || startDefinitelyRefused(err)) {
        courseMaterials.takeBack(materialIds);
      }
      if (err instanceof RunStartRefusedError) {
        setError(t(err.reason, err.values));
      } else if (err instanceof RunApiError) {
        setError(runApiErrorText(err, t));
      } else {
        setError(err instanceof Error ? err.message : t('upload.generateFailed'));
      }
    } finally {
      // Unfreeze the set once prep settles (navigation unmounts this page, so
      // this is normally a no-op on the way out).
      setPreparingGenerate(false);
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return t('classroom.today');
    if (diffDays === 1) return t('classroom.yesterday');
    if (diffDays < 7) return `${diffDays} ${t('classroom.daysAgo')}`;
    return date.toLocaleDateString();
  };

  // Generate waits for every attached material to be uploaded and extracted.
  const canGenerate = !!form.requirement.trim() && hasUsableProvider && courseMaterials.allReady;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (canGenerate && !preparingGenerate) handleGenerate();
    }
  };

  useEffect(() => {
    if (!mobile) {
      setHistoryOpen(false);
      setMobileOptionsOpen(false);
      setMobileMaterialsOpen(false);
    }
  }, [mobile]);
  useEffect(() => {
    if (!mobileOptionsOpen) clearMaterialNotice();
  }, [mobileOptionsOpen, clearMaterialNotice]);
  useEffect(() => {
    const input = textareaRef.current;
    if (!input) return;
    if (!mobile) {
      input.style.height = '';
      return;
    }
    input.style.height = '48px';
    input.style.height = `${Math.min(144, Math.max(48, input.scrollHeight))}px`;
  }, [mobile, form.requirement]);

  const generationToolbar = (
    <GenerationToolbar
      maxDocumentBytes={maxDocumentBytes}
      materialView={mobile ? (mobileMaterialsOpen ? 'panel' : 'entry') : 'popover'}
      onMaterialOpen={mobile ? openMobileMaterials : undefined}
      courseMaterials={courseMaterials.materials}
      onCourseMaterialsAdd={(files) => void addCourseMaterials(files)}
      onCourseMaterialRemove={removeCourseMaterial}
      onCourseMaterialRetry={(id) => {
        if (!preparingGenerate) courseMaterials.retry(id);
      }}
      onPdfError={setMaterialNotice}
      materialNotice={materialNotice}
      onMaterialClose={clearMaterialNotice}
      materialsLocked={preparingGenerate}
      onSettingsOpen={(section) => {
        setSettingsSection(section);
        setSettingsOpen(true);
      }}
    />
  );

  const registerCount = currentFolder ? currentFolderClassrooms.length : classrooms.length;

  const utilityToolbar = (
    <div
      ref={toolbarRef}
      className={cn(
        'flex items-center gap-1 border border-border',
        mobile
          ? 'home-top-tools fixed top-4 right-4 z-50 bg-card/85 backdrop-blur-md px-2 py-1.5 rounded-full shadow-xs'
          : 'rounded-sm bg-background/80 px-1.5 py-1',
      )}
    >
      {/* Language Selector */}
      <LanguageSwitcher onOpen={() => setThemeOpen(false)} />

      <div className="w-[1px] h-4 bg-border" />

      {/* Theme Selector */}
      <div className="relative">
        <button
          type="button"
          aria-label={t('settings.theme')}
          aria-expanded={themeOpen}
          aria-haspopup="true"
          onClick={() => {
            setThemeOpen(!themeOpen);
          }}
          className="p-2 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-all cursor-pointer"
        >
          {theme === 'light' && <Sun className="w-4 h-4" />}
          {theme === 'dark' && <Moon className="w-4 h-4" />}
          {theme === 'system' && <Monitor className="w-4 h-4" />}
        </button>
        {themeOpen && (
          <div
            role="menu"
            aria-label={t('settings.theme')}
            className="absolute top-full mt-2 right-0 bg-popover text-popover-foreground border border-border rounded-md shadow-lg overflow-hidden z-50 min-w-[140px]"
          >
            <button
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => {
                setTheme('light');
                setThemeOpen(false);
              }}
              className={cn(
                'w-full px-4 py-2 text-left text-sm hover:bg-muted transition-colors flex items-center gap-2 cursor-pointer',
                theme === 'light' &&
                  'bg-[#123e33]/12 text-[#123e33] dark:bg-[#eab308]/18 dark:text-[#facc15] font-medium',
              )}
            >
              <Sun className="w-4 h-4" />
              {t('settings.themeOptions.light')}
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => {
                setTheme('dark');
                setThemeOpen(false);
              }}
              className={cn(
                'w-full px-4 py-2 text-left text-sm hover:bg-muted transition-colors flex items-center gap-2 cursor-pointer',
                theme === 'dark' &&
                  'bg-[#123e33]/12 text-[#123e33] dark:bg-[#eab308]/18 dark:text-[#facc15] font-medium',
              )}
            >
              <Moon className="w-4 h-4" />
              {t('settings.themeOptions.dark')}
            </button>
            <button
              type="button"
              aria-pressed={theme === 'system'}
              onClick={() => {
                setTheme('system');
                setThemeOpen(false);
              }}
              className={cn(
                'w-full px-4 py-2 text-left text-sm hover:bg-muted transition-colors flex items-center gap-2 cursor-pointer',
                theme === 'system' &&
                  'bg-[#123e33]/12 text-[#123e33] dark:bg-[#eab308]/18 dark:text-[#facc15] font-medium',
              )}
            >
              <Monitor className="w-4 h-4" />
              {t('settings.themeOptions.system')}
            </button>
          </div>
        )}
      </div>

      <div className="w-[1px] h-4 bg-border" />

      {/* Settings Button */}
      <div className="home-desktop-settings relative">
        <button
          type="button"
          aria-label={t('settings.title')}
          onClick={() => setSettingsOpen(true)}
          className="p-2 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-all group cursor-pointer"
        >
          <Settings className="w-4 h-4 group-hover:rotate-90 transition-transform duration-500" />
        </button>
      </div>
    </div>
  );

  const registerLibrary = (
    <HomeLibrary
      mobile={mobile}
      open={historyOpen}
      onOpenChange={setHistoryOpen}
      title={t('classroom.recentClassrooms')}
      headerAction={
        !currentFolderId && !isSearching ? (
          <button
            type="button"
            ref={newFolderButtonRef}
            data-testid="home-new-folder"
            aria-label={t('classroom.newFolderTitle')}
            title={t('classroom.newFolderTitle')}
            onClick={() => setNewFolderOpen(true)}
          >
            <FolderPlus size={20} />
          </button>
        ) : undefined
      }
    >
      {mobile ? (
        <>
          <div className="home-mobile-library-search">
            {currentFolderId && (
              <button
                type="button"
                className="home-folder-back"
                onClick={() => setCurrentFolderId(undefined)}
              >
                <ChevronRight className="rotate-180 size-4" />
                {t('classroom.recentClassrooms')}
              </button>
            )}
            {currentFolder && <p className="mb-3 text-sm font-medium">{currentFolder.name}</p>}
            <div className="relative">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <input
                data-testid="home-mobile-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t('classroom.searchPlaceholder')}
                aria-label={t('classroom.searchAriaLabel')}
                className="w-full h-10 rounded-xl border border-border bg-background pl-9 pr-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              />
            </div>
          </div>

          <div className="home-library-actions flex items-center justify-end gap-2 pb-2">
            <button
              data-testid="home-course-import"
              onClick={triggerImport}
              disabled={importing}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground"
            >
              <Upload className="size-3.5" />
              <span>{t('import.classroom')}</span>
            </button>
            {PPTX_IMPORT_ENABLED && (
              <button
                onClick={triggerPptxFileSelect}
                disabled={pptxImporting}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground"
              >
                <Presentation className="size-3.5" />
                <span>{t('import.pptx')}</span>
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-col rounded-md border border-border bg-card shadow-xs">
          {/* Desktop Ruled Register header */}
          <div className="px-4 py-3.5 border-b border-border flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                COURSE REGISTER
              </p>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                {currentFolder ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(undefined)}
                      className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
                    >
                      {t('classroom.recentClassrooms')}
                    </button>
                    <ChevronRight className="size-3.5 text-muted-foreground shrink-0" />
                    <h2 className="text-base font-bold text-foreground truncate">
                      {currentFolder.name}
                    </h2>
                  </>
                ) : (
                  <h2
                    style={{
                      fontFamily: "var(--font-display, 'Source Serif 4', Georgia, serif)",
                    }}
                    className="text-lg font-bold text-foreground truncate"
                  >
                    {t('classroom.recentClassrooms')}
                  </h2>
                )}
              </div>
            </div>

            {hydrated ? (
              <span
                className="font-mono text-2xl font-bold tabular-nums leading-none text-foreground shrink-0"
                aria-label={`${registerCount} classrooms`}
              >
                {String(registerCount).padStart(2, '0')}
              </span>
            ) : (
              <span aria-hidden className="h-7 w-9 rounded-sm bg-muted animate-pulse shrink-0" />
            )}
          </div>

          {/* Search & register action bar — always open and labeled */}
          <div className="home-library-actions px-4 py-2.5 border-b border-border/80 bg-muted/25 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <input
                ref={searchInputRef}
                data-testid="home-register-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchQuery) {
                    e.preventDefault();
                    setSearchQuery('');
                  }
                }}
                placeholder={t('classroom.searchPlaceholder')}
                aria-label={t('classroom.searchAriaLabel')}
                className="h-8 w-full rounded-sm border border-border bg-background pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground/75 outline-none focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={t('classroom.clearSearch')}
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="home-course-import"
              onClick={triggerImport}
              disabled={importing}
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
            >
              <Upload className="size-3.5" />
              <span>{t('import.classroom')}</span>
            </button>

            {PPTX_IMPORT_ENABLED && (
              <button
                type="button"
                onClick={triggerPptxFileSelect}
                disabled={pptxImporting}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
              >
                <Presentation className="size-3.5" />
                <span>{t('import.pptx')}</span>
              </button>
            )}

            {!currentFolderId && !isSearching && (
              <button
                type="button"
                onClick={() => setNewFolderOpen(true)}
                aria-label={t('classroom.newFolderTitle')}
                title={t('classroom.newFolderTitle')}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
              >
                <FolderPlus className="size-3.5" />
                <span>{t('classroom.newFolderTitle')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className={cn('w-full', !mobile && 'rounded-b-md border-x border-b border-border bg-card p-4 shadow-xs')}>
        {!hydrated ? (
          <LibrarySkeleton />
        ) : folders.length === 0 && classrooms.length === 0 && pendingRuns.length === 0 ? (
          <div className="pt-8 pb-4 text-center text-[13px] text-muted-foreground/80">
            {mobile ? (
              <div className="home-empty-library">
                <Presentation size={36} strokeWidth={1.4} />
                <p>{t('home.emptyLibraryTitle')}</p>
                <span>{t('home.emptyLibraryBody')}</span>
              </div>
            ) : (
              t('classroom.emptyLibraryHint')
            )}
          </div>
        ) : !isSearching && currentFolderId && currentFolderClassrooms.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-[14px] text-muted-foreground">{t('classroom.emptyFolderHint')}</p>
          </div>
        ) : isSearching && filteredClassrooms.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-muted-foreground">
            {t('classroom.searchEmpty')}
          </div>
        ) : (
          <div>
            {isSearching && (
              <div className="mb-4 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFolderId(undefined);
                    setSearchQuery('');
                  }}
                  className="hover:text-foreground transition-colors cursor-pointer"
                >
                  {t('classroom.recentClassrooms')}
                </button>
                <ChevronRight className="size-3.5" />
                <span className="text-foreground font-medium">{t('classroom.searchResults')}</span>
                <span className="ml-1.5 text-[12px] text-muted-foreground tabular-nums">
                  ({filteredClassrooms.length})
                </span>
              </div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={
                  isSearching
                    ? 'search'
                    : currentFolderId
                      ? `folder-${currentFolderId}`
                      : 'root'
                }
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="home-library-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3.5"
              >
                {!isSearching &&
                  currentFolderId === undefined &&
                  folders.map((folder, i) => (
                    <motion.div
                      key={folder.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03, duration: 0.28, ease: 'easeOut' }}
                    >
                      <FolderCard
                        mobile={mobile}
                        folder={folder}
                        courseCount={courseCountByFolder.get(folder.id) ?? 0}
                        covers={folderCovers.get(folder.id)?.covers ?? []}
                        coverCandidates={folderCovers.get(folder.id)?.candidates ?? []}
                        requestThumbnail={requestThumbnail}
                        onOpen={() => setCurrentFolderId(folder.id)}
                        onRename={handleRenameFolder(folder)}
                        onDelete={(mode) => confirmDeleteFolder(folder, mode)}
                        onDropCourse={(stageId) => handleMoveCourse(stageId, folder.id)}
                      />
                    </motion.div>
                  ))}

                {showPendingRuns &&
                  pendingRuns.map((run) => (
                    <motion.div
                      key={run.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28, ease: 'easeOut' }}
                    >
                      <ClassroomCard
                        mobile={mobile}
                        classroom={pendingRunListItem(run)}
                        formatDate={formatDate}
                        runStatus={courseRunStatus(run)}
                        pendingCourse
                        onDelete={handleDelete}
                        onRename={handleRename}
                        confirmingDelete={pendingDeleteId === run.id}
                        onConfirmDelete={() => confirmDelete(run.id)}
                        onCancelDelete={() => setPendingDeleteId(null)}
                        onClick={() => {
                          setHistoryOpen(false);
                          router.push(courseRunHref(run));
                        }}
                      />
                    </motion.div>
                  ))}

                {visibleClassrooms.map((classroom, i) => (
                  <motion.div
                    key={classroom.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03, duration: 0.28, ease: 'easeOut' }}
                  >
                    <ClassroomCard
                      mobile={mobile}
                      entryIndex={i + 1}
                      classroom={classroom}
                      cover={thumbnails[classroom.id]}
                      requestThumbnail={requestThumbnail}
                      formatDate={formatDate}
                      runStatus={(() => {
                        const run = runByStageId.get(classroom.id);
                        return run ? courseRunStatus(run) : null;
                      })()}
                      onDelete={handleDelete}
                      onRename={handleRename}
                      confirmingDelete={pendingDeleteId === classroom.id}
                      onConfirmDelete={() => confirmDelete(classroom.id)}
                      onCancelDelete={() => setPendingDeleteId(null)}
                      onClick={() => {
                        setHistoryOpen(false);
                        const run = runByStageId.get(classroom.id);
                        router.push(run ? courseRunHref(run) : `/classroom/${classroom.id}`);
                      }}
                      overlay={
                        <>
                          <MoveToFolderMenu
                            variant={mobile ? 'items' : 'icon'}
                            folders={folders}
                            currentFolderId={classroom.folderId}
                            onMove={(folderId) => handleMoveCourse(classroom.id, folderId)}
                            onCreateAndMove={handleCreateAndMove(classroom.id)}
                          />
                          {!mobile && isSearching && classroom.folderId && (
                            <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#10211b]/90 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#2dd4bf] backdrop-blur-sm pointer-events-none">
                              <Folder className="size-2.5" />
                              {folderNameById.get(classroom.folderId) ?? ''}
                            </span>
                          )}
                        </>
                      }
                    />
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </div>
      {/* Keep the portalled folder dialog inside the library's React tree.
          Touch dismissal must not also reach the drawer underneath it. */}
      <NewFolderDialog
        open={newFolderOpen}
        onOpenChange={(open) => {
          setNewFolderOpen(open);
          if (!open) setCreateAndMoveTarget(null);
        }}
        folders={folders}
        onCreate={handleCreateFolder}
        onCloseAutoFocus={(event) => {
          if (!mobile || !historyOpen) return;
          event.preventDefault();
          requestAnimationFrame(() => {
            const target =
              newFolderButtonRef.current ??
              document.querySelector<HTMLInputElement>('[data-testid="home-mobile-search"]');
            target?.focus();
          });
        }}
      />
    </HomeLibrary>
  );

  return (
    <div
      data-testid="home-page"
      data-mobile={mobile}
      className={cn(
        'home-page relative min-h-[100dvh] w-full bg-background text-foreground flex flex-col overflow-x-hidden',
        mobile ? 'items-center p-4 pt-16' : 'items-stretch',
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".zip"
        onChange={handleFileChange}
        className="hidden"
      />
      {PPTX_IMPORT_ENABLED && (
        <input
          ref={pptxFileInputRef}
          type="file"
          accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          onChange={handlePptxFileChange}
          className="hidden"
        />
      )}
      {mobile && (
        <button
          type="button"
          data-testid="home-history-open"
          className="home-history-open"
          aria-label={t('classroom.recentClassrooms')}
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen(true)}
        >
          <Menu size={22} />
        </button>
      )}
      {mobile && utilityToolbar}
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={(open) => {
          setSettingsOpen(open);
          if (!open) setSettingsSection(undefined);
        }}
        initialSection={settingsSection}
      />

      {/* ═══ Background Decor: faint chalk/architectural coordinate grid ═══ */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
      </div>

      {/* ═══ Desktop Lecture Desk Header Bar ═══ */}
      {!mobile && (
        <header className="relative z-30 w-full border-b border-border/80 bg-card/85 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div data-testid="home-brand-lockup" className="home-brand relative shrink-0">
              <KalaiScopeLockup size="md" showTamilBadge heading />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                data-testid="home-faculty-badge"
                className="inline-flex items-center gap-2 rounded-sm border border-border bg-background/85 px-3 py-1 text-xs font-medium text-foreground"
              >
                <img
                  src="/avatars/teacher.png"
                  alt=""
                  aria-hidden="true"
                  className="size-6 rounded-sm object-cover ring-1 ring-border shrink-0"
                />
                <span>Mr.Rajkumar KK · ECE · SNS Institutions</span>
              </div>
              {utilityToolbar}
            </div>
          </div>
        </header>
      )}

      {mobile ? (
        <>
          <div
            className={cn(
              'home-hero relative z-20 w-full max-w-[880px] flex flex-col items-center mt-[6vh]',
              heroEnter('fade-in slide-in-from-bottom-5 duration-600'),
            )}
          >
            <div
              data-testid="home-brand-lockup"
              className={cn(
                'home-brand relative mb-3',
                heroEnter('fade-in zoom-in-95 duration-500 delay-100'),
              )}
            >
              <KalaiScopeLockup size="md" showTamilBadge />
            </div>
            <h1 className="home-mobile-heading">{t('home.mobileTitle')}</h1>
            <p
              className={cn(
                'home-slogan text-center text-sm font-medium text-muted-foreground mb-7',
                heroEnter('fade-in duration-300 delay-250'),
              )}
            >
              {t('home.mobileSubtitle')}
            </p>

            <div
              className={cn(
                'home-input-wrap w-full',
                heroEnter('fade-in zoom-in-97 duration-300 delay-350'),
              )}
            >
              <div className="home-composer w-full rounded-2xl border border-border bg-card shadow-md transition-all">
                <div>
                  <textarea
                    ref={textareaRef}
                    data-testid="home-requirement"
                    aria-label={t('home.mobilePlaceholder')}
                    placeholder={t('home.mobilePlaceholder')}
                    className="w-full resize-none border-0 bg-transparent px-4 pt-3 pb-2 text-[14px] leading-relaxed text-foreground placeholder:text-muted-foreground/85 focus:outline-none min-h-[48px] max-h-[144px]"
                    value={form.requirement}
                    onChange={(e) => updateForm('requirement', e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={2}
                  />
                </div>

                <div className="home-composer-controls px-4 pb-4 pt-2.5 border-t border-border/60 flex flex-wrap items-center justify-between gap-2">
                  {courseMaterials.materials.length > 0 && (
                    <button
                      type="button"
                      className="home-material-status"
                      onClick={openMobileMaterials}
                      aria-label={t('toolbar.courseMaterialsSelected', {
                        n: courseMaterials.materials.length,
                      })}
                    >
                      {courseMaterials.materials.some((item) => item.status === 'failed') ? (
                        <AlertCircle size={14} className="text-destructive" />
                      ) : courseMaterials.allReady ? (
                        <Paperclip size={14} />
                      ) : (
                        <Loader2 size={14} className="animate-spin" />
                      )}
                      <span>
                        {t('toolbar.courseMaterialsSelected', {
                          n: courseMaterials.materials.length,
                        })}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="home-options-open"
                    data-testid="home-options-open"
                    aria-label={t('home.courseOptions')}
                    onClick={openMobileOptions}
                  >
                    <Plus size={22} />
                  </button>
                  <div className="flex items-center gap-2 ml-auto shrink-0">
                    <SpeechButton
                      className="home-speech"
                      size="md"
                      hiddenWhenIdle={!!form.requirement.trim() || preparingGenerate}
                      onTranscription={(text) => {
                        setForm((prev) => {
                          const next = prev.requirement + (prev.requirement ? ' ' : '') + text;
                          return { ...prev, requirement: next };
                        });
                      }}
                    />

                    <button
                      data-testid="home-generate"
                      aria-label={t('toolbar.enterClassroom')}
                      hidden={!form.requirement.trim() && !preparingGenerate}
                      onClick={handleGenerate}
                      disabled={!canGenerate || preparingGenerate}
                      className={cn(
                        'home-send shrink-0 h-9 rounded-xl flex items-center justify-center gap-1.5 transition-all px-4',
                        canGenerate && !preparingGenerate
                          ? 'bg-primary text-primary-foreground hover:opacity-90 shadow-sm cursor-pointer'
                          : 'bg-muted text-muted-foreground/40 cursor-not-allowed',
                      )}
                    >
                      <span className="text-xs font-semibold">
                        {preparingGenerate ? t('stage.generating') : t('toolbar.enterClassroom')}
                      </span>
                      {preparingGenerate ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <ArrowUp className="size-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {showVocationalTestUi && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="mt-2 flex w-full justify-start px-1"
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.vocationalTestMode}
                      onClick={() => updateForm('vocationalTestMode', !form.vocationalTestMode)}
                      className={cn(
                        'inline-flex h-7 items-center gap-2 rounded-full border px-2.5 text-[11px] font-medium transition-colors',
                        form.vocationalTestMode
                          ? 'border-cyan-400/70 bg-cyan-50 text-cyan-700 shadow-[0_0_10px_rgba(6,182,212,0.16)] dark:bg-cyan-950/40 dark:text-cyan-300'
                          : 'border-border/70 bg-background/70 text-muted-foreground hover:border-cyan-300/60 hover:text-cyan-700 dark:hover:text-cyan-300',
                      )}
                    >
                      <span className="rounded-full bg-cyan-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-normal text-cyan-700 dark:bg-cyan-900/45 dark:text-cyan-300">
                        测试功能
                      </span>
                      <Sparkles className="size-3.5" />
                      <span>职教任务</span>
                      <span
                        className={cn(
                          'relative h-3.5 w-6 rounded-full transition-colors',
                          form.vocationalTestMode ? 'bg-cyan-500' : 'bg-muted-foreground/25',
                        )}
                      >
                        <span
                          className={cn(
                            'absolute left-0.5 top-0.5 size-2.5 rounded-full bg-white transition-transform',
                            form.vocationalTestMode ? 'translate-x-2.5' : 'translate-x-0',
                          )}
                        />
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    从当前输入框提交职教实操训练测试
                  </TooltipContent>
                </Tooltip>
              </motion.div>
            )}

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="home-error mt-3 w-full p-3 bg-destructive/10 border border-destructive/20 rounded-lg"
                >
                  <p className="text-sm text-destructive">{error}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {registerLibrary}
        </>
      ) : (
        <main
          className={cn(
            'relative z-20 mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 items-start gap-6 px-4 pt-6 pb-8 sm:px-6 lg:grid-cols-12 lg:px-8',
            heroEnter('fade-in duration-500'),
          )}
        >
          {/* Left Wall: Matte ceramic green-oxide lecture chalkboard */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
            <section
              data-testid="home-chalkboard-wall"
              aria-label="Lecture Chalkboard"
              className="ks-chalkboard relative w-full rounded-md border shadow-[0_18px_40px_-20px_rgba(16,30,25,0.55)]"
            >
              {/* Top board rail */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-3 border-b border-white/12">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#eab308]">
                  ECE · Signal Lab &amp; Lecture Wall
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#2dd4bf]/45 bg-[#0c261f] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#2dd4bf]">
                  <span className="size-1.5 rounded-full bg-[#2dd4bf]" aria-hidden="true" />
                  CRO · Live Whiteboard
                </span>
              </div>

              {/* Statement */}
              <div className="relative z-10 px-5 pt-4 pb-3">
                <h2
                  style={{
                    fontFamily: "var(--font-display, 'Source Serif 4', Georgia, serif)",
                  }}
                  className="text-2xl md:text-[30px] font-bold tracking-tight text-foreground leading-[1.14]"
                >
                  One prompt. Live classroom &amp; chalkboard.
                </h2>
                <p className="text-xs md:text-[13px] text-muted-foreground mt-1">
                  {t('home.slogan')}
                </p>
              </div>

              {/* Greeting + Active teaching roster */}
              <div className="home-profile relative z-20 flex flex-wrap items-center justify-between gap-2 px-2 sm:px-3 py-2 border-y border-white/12 bg-black/15">
                <GreetingBar />
                <div className="px-2 sm:pr-2 shrink-0 ml-auto">
                  <AgentBar />
                </div>
              </div>

              {/* Chalkboard prompt area */}
              <div className="relative z-10 px-5 pt-4">
                <div className="rounded-sm border border-white/15 border-b-2 border-b-[#eab308]/45 bg-[#0c1a15]/70 focus-within:border-[#eab308] focus-within:border-b-[#eab308] transition-colors">
                  <textarea
                    ref={textareaRef}
                    data-testid="home-requirement"
                    aria-label={t('home.mobilePlaceholder')}
                    placeholder={t('upload.requirementPlaceholder')}
                    className="w-full resize-none border-0 bg-transparent px-4 pt-3 pb-3 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/80 focus:outline-none min-h-[128px] max-h-[300px]"
                    value={form.requirement}
                    onChange={(e) => updateForm('requirement', e.target.value)}
                    onKeyDown={handleKeyDown}
                    rows={4}
                  />
                </div>
              </div>

              {/* Numbered starter problems on the slate */}
              {!form.requirement.trim() && (
                <div className="relative z-10 px-5 pt-3 pb-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STARTER_TOPIC_CHIPS.map((chip, idx) => (
                    <button
                      key={chip.label}
                      type="button"
                      data-testid={`home-starter-0${idx + 1}`}
                      onClick={() => {
                        updateForm('requirement', chip.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="flex items-baseline gap-2.5 rounded-sm border border-white/14 bg-[#0c1b16]/80 px-3 py-2 text-left text-[12px] font-medium text-foreground/90 hover:border-[#eab308]/65 hover:bg-[#132b23] transition-colors cursor-pointer"
                    >
                      <span className="font-mono text-[11px] font-bold tabular-nums text-[#eab308] shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="leading-snug">{chip.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Ruled deck depth selector */}
              {!form.vocationalTestMode && (
                <div className="relative z-10 mt-3">
                  <div className="px-5 pb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-foreground/90">
                      Slide deck depth
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Slides, diagrams &amp; speaker notes
                    </span>
                  </div>
                  <div
                    data-testid="deck-depth-selector"
                    role="group"
                    aria-label="Slide deck depth"
                    className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-white/14 divide-y md:divide-y-0 md:divide-x divide-white/14"
                  >
                    {DECK_DEPTH_OPTIONS.map((preset) => {
                      const active = form.deckDepth === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={active}
                          data-depth={preset.id}
                          onClick={() => updateForm('deckDepth', preset.id)}
                          className={cn(
                            'flex items-center justify-between gap-2 min-w-0 px-4 py-2.5 text-left transition-colors cursor-pointer',
                            active
                              ? 'bg-[#eab308]/14 text-[#facc15] shadow-[inset_0_2px_0_0_#eab308]'
                              : 'bg-transparent text-foreground/85 hover:bg-white/[0.04]',
                          )}
                        >
                          <span className="text-[13px] font-bold truncate">
                            {preset.label} · {preset.shortRange}
                          </span>
                          <span
                            className={cn(
                              'font-mono text-[11px] font-medium shrink-0',
                              active ? 'text-[#eab308]' : 'text-muted-foreground',
                            )}
                          >
                            {DEPTH_SUBLABELS[preset.id]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Chalk ledge controls */}
              <div className="ks-chalk-ledge home-composer-controls relative z-10 px-5 py-3.5 rounded-b-md flex flex-wrap items-center justify-between gap-2">
                <div className="home-desktop-generation flex items-center gap-1 min-w-0">
                  {generationToolbar}
                </div>

                <div className="flex items-center gap-2 ml-auto shrink-0">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <InteractiveModeButton
                        pressed={form.interactiveMode}
                        label={t('toolbar.interactiveModeLabel')}
                        onPressedChange={(pressed) => updateForm('interactiveMode', pressed)}
                      />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      {t('toolbar.interactiveModeHint')}
                    </TooltipContent>
                  </Tooltip>

                  <SpeechButton
                    className="home-speech"
                    size="md"
                    onTranscription={(text) => {
                      setForm((prev) => {
                        const next = prev.requirement + (prev.requirement ? ' ' : '') + text;
                        return { ...prev, requirement: next };
                      });
                    }}
                  />

                  <button
                    data-testid="home-generate"
                    aria-label={t('toolbar.enterClassroom')}
                    onClick={handleGenerate}
                    disabled={!canGenerate || preparingGenerate}
                    className={cn(
                      'home-send shrink-0 h-9 rounded-sm flex items-center justify-center gap-1.5 transition-all px-4 font-semibold',
                      canGenerate && !preparingGenerate
                        ? 'bg-[#eab308] text-[#101915] hover:bg-[#facc15] shadow-sm cursor-pointer'
                        : 'bg-white/10 text-muted-foreground/45 cursor-not-allowed',
                    )}
                  >
                    <span className="text-xs md:text-[13px]">
                      {preparingGenerate ? t('stage.generating') : t('toolbar.enterClassroom')}
                    </span>
                    {preparingGenerate ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <ArrowUp className="size-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </section>

            {showVocationalTestUi && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex w-full justify-start px-1"
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.vocationalTestMode}
                      onClick={() => updateForm('vocationalTestMode', !form.vocationalTestMode)}
                      className={cn(
                        'inline-flex h-7 items-center gap-2 rounded-full border px-2.5 text-[11px] font-medium transition-colors',
                        form.vocationalTestMode
                          ? 'border-cyan-400/70 bg-cyan-50 text-cyan-700 shadow-[0_0_10px_rgba(6,182,212,0.16)] dark:bg-cyan-950/40 dark:text-cyan-300'
                          : 'border-border/70 bg-background/70 text-muted-foreground hover:border-cyan-300/60 hover:text-cyan-700 dark:hover:text-cyan-300',
                      )}
                    >
                      <span className="rounded-full bg-cyan-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-normal text-cyan-700 dark:bg-cyan-900/45 dark:text-cyan-300">
                        测试功能
                      </span>
                      <Sparkles className="size-3.5" />
                      <span>职教任务</span>
                      <span
                        className={cn(
                          'relative h-3.5 w-6 rounded-full transition-colors',
                          form.vocationalTestMode ? 'bg-cyan-500' : 'bg-muted-foreground/25',
                        )}
                      >
                        <span
                          className={cn(
                            'absolute left-0.5 top-0.5 size-2.5 rounded-full bg-white transition-transform',
                            form.vocationalTestMode ? 'translate-x-2.5' : 'translate-x-0',
                          )}
                        />
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    从当前输入框提交职教实操训练测试
                  </TooltipContent>
                </Tooltip>
              </motion.div>
            )}

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="home-error w-full p-3 bg-destructive/10 border border-destructive/20 rounded-md"
                >
                  <p className="text-sm text-destructive">{error}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Wall: Ruled Lecture Register */}
          {registerLibrary}
        </main>
      )}

      {mobile && (
        <Dialog
          open={mobileOptionsOpen}
          onOpenChange={(open) => {
            setMobileOptionsOpen(open);
            if (open) {
              setMobileViewMotion(null);
              setMobileMaterialsOpen(false);
            }
          }}
        >
          <DialogContent
            ref={mobileOptionsContentRef}
            data-testid="home-mobile-options"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              requestAnimationFrame(() => mobileOptionsTitleRef.current?.focus());
            }}
            className={cn('home-mobile-options', mobileMaterialsOpen && 'home-materials-view')}
            aria-describedby={undefined}
          >
            <div
              key={mobileMaterialsOpen ? 'materials' : 'options'}
              className="home-options-page"
              data-view={mobileMaterialsOpen ? 'materials' : 'options'}
              data-motion={mobileViewMotion ?? undefined}
            >
              <div
                className={mobileMaterialsOpen ? 'home-materials-header' : 'home-options-header'}
              >
                {mobileMaterialsOpen && (
                  <button
                    type="button"
                    className="flex h-11 min-w-0 items-center gap-1 text-xs"
                    aria-label={t('home.backToCourseOptions')}
                    onClick={returnToMobileOptions}
                  >
                    <ChevronLeft size={18} className="shrink-0 rtl:rotate-180" />
                    <span className="truncate">{t('home.courseOptions')}</span>
                  </button>
                )}
                <DialogTitle ref={mobileOptionsTitleRef} tabIndex={-1}>
                  {t(mobileMaterialsOpen ? 'home.courseMaterials' : 'home.courseOptions')}
                </DialogTitle>
                {mobileMaterialsOpen && <span aria-hidden="true" />}
              </div>
              <div
                className={
                  mobileMaterialsOpen ? 'home-materials-body' : 'home-options-body space-y-4'
                }
                data-testid={mobileMaterialsOpen ? 'home-materials-body' : 'home-options-body'}
              >
                {!mobileMaterialsOpen && (
                  <div className="home-mobile-teaching-options flex flex-wrap items-start gap-3">
                    <GreetingBar reserveSpace />
                    <AgentBar />
                  </div>
                )}
                <div>{generationToolbar}</div>
                {!mobileMaterialsOpen && (
                  <>
                    <InteractiveModeButton
                      pressed={form.interactiveMode}
                      label={t('toolbar.interactiveModeLabel')}
                      onPressedChange={(pressed) => updateForm('interactiveMode', pressed)}
                    />
                    {!form.vocationalTestMode && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          Slide deck depth
                        </p>
                        <div
                          data-testid="mobile-deck-depth-selector"
                          role="group"
                          aria-label="Slide deck depth"
                          className="grid grid-cols-3 gap-2"
                        >
                          {DECK_DEPTH_OPTIONS.map((preset) => {
                            const active = form.deckDepth === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                aria-pressed={active}
                                data-depth={preset.id}
                                onClick={() => updateForm('deckDepth', preset.id)}
                                className={cn(
                                  'rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition-colors',
                                  active
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-border bg-background text-foreground',
                                )}
                              >
                                <div>{preset.label}</div>
                                <div
                                  className={cn(
                                    'text-[10px] font-mono',
                                    active ? 'text-primary-foreground/90' : 'text-muted-foreground',
                                  )}
                                >
                                  {preset.shortRange}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      className="flex h-11 items-center gap-2 text-sm"
                      onClick={() => {
                        setMobileOptionsOpen(false);
                        setSettingsOpen(true);
                      }}
                    >
                      <Settings size={18} />
                      {t('home.allSettings')}
                    </button>
                    <p className="text-xs text-muted-foreground">{t('home.examplesLabel')}</p>
                    <div className="flex flex-wrap gap-2">
                      {['home.examplePython', 'home.exampleFourier'].map((key) => (
                        <button
                          key={key}
                          type="button"
                          className="rounded-full border border-border px-3 py-2 text-sm"
                          onClick={() => {
                            updateForm('requirement', t(key));
                            setMobileOptionsOpen(false);
                            requestAnimationFrame(() => textareaRef.current?.focus());
                          }}
                        >
                          {t(key)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              {mobileMaterialsOpen && (
                <div className="home-materials-footer">
                  <Button type="button" className="h-11 w-full" onClick={returnToMobileOptions}>
                    {t('home.materialsDone')}
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Footer — flows with content, at the very end */}
      <div className="home-footer mt-auto pt-12 pb-4 text-center text-xs text-muted-foreground">
        {t('home.footerAttribution')}
      </div>
    </div>
  );
}

// ─── Greeting Bar — avatar + "Hi, Name", click to edit in-place ────
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

function isCustomAvatar(src: string) {
  return src.startsWith('data:');
}

function GreetingBar({ reserveSpace = false }: { reserveSpace?: boolean }) {
  const { t } = useI18n();
  const avatar = useUserProfileStore((s) => s.avatar);
  const nickname = useUserProfileStore((s) => s.nickname);
  const bio = useUserProfileStore((s) => s.bio);
  const setAvatar = useUserProfileStore((s) => s.setAvatar);
  const setNickname = useUserProfileStore((s) => s.setNickname);
  const setBio = useUserProfileStore((s) => s.setBio);

  const [open, setOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayName = nickname || t('profile.defaultNickname');

  // Click-outside to collapse
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingName(false);
        setAvatarPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const startEditName = () => {
    setNameDraft(nickname);
    setEditingName(true);
    setTimeout(() => nameInputRef.current?.focus(), 50);
  };

  const commitName = () => {
    setNickname(nameDraft.trim());
    setEditingName(false);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_AVATAR_SIZE) {
      toast.error(t('profile.fileTooLarge'));
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error(t('profile.invalidFileType'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d')!;
        const scale = Math.max(128 / img.width, 128 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h);
        setAvatar(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      ref={containerRef}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.stopPropagation();
          setOpen(false);
          setEditingName(false);
          setAvatarPickerOpen(false);
        }
      }}
      className="relative pl-4 pr-2 pt-3.5 pb-1 w-auto"
    >
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarUpload}
      />

      {/* ── Collapsed pill (always in flow) ── */}
      {(!open || reserveSpace) && (
        <div
          role="button"
          tabIndex={open ? -1 : 0}
          aria-expanded={open}
          aria-hidden={open || undefined}
          style={open ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
          className="flex items-center gap-2.5 cursor-pointer transition-all duration-200 group rounded-full px-2.5 py-1.5 border border-border/50 text-muted-foreground/70 hover:text-foreground hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.97]"
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen(true);
            }
          }}
        >
          <div className="shrink-0 relative">
            <div className="size-8 rounded-full overflow-hidden ring-[1.5px] ring-border/40 group-hover:ring-[#eab308]/75 transition-all duration-300">
              <img src={avatar} alt="" className="size-full object-cover" />
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full bg-card border border-border/60 flex items-center justify-center opacity-70 group-hover:opacity-100 transition-opacity">
              <Pencil className="size-[7px] text-muted-foreground" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="leading-none select-none flex items-center gap-1">
                  <span className="text-[13px] font-semibold text-foreground/90 group-hover:text-foreground transition-colors">
                    {t('home.greetingWithName', { name: displayName })}
                  </span>
                  <ChevronDown className="size-3 text-muted-foreground/50 group-hover:text-muted-foreground transition-colors shrink-0" />
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={4}>
                {t('profile.editTooltip')}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      )}

      {/* ── Expanded panel (absolute, floating) ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
            className="absolute left-4 top-3.5 z-50 w-64"
          >
            <div className="rounded-md bg-card text-card-foreground border border-border shadow-xl px-2.5 py-2">
              {/* ── Row: avatar + name ── */}
              <div
                className="flex items-center gap-2.5 cursor-pointer transition-all duration-200"
                onClick={() => {
                  setOpen(false);
                  setEditingName(false);
                  setAvatarPickerOpen(false);
                }}
              >
                {/* Avatar */}
                <div
                  className="shrink-0 relative cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAvatarPickerOpen(!avatarPickerOpen);
                  }}
                >
                  <div className="size-8 rounded-full overflow-hidden ring-[1.5px] ring-[#eab308]/75 transition-all duration-300">
                    <img src={avatar} alt="" className="size-full object-cover" />
                  </div>
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full bg-card border border-border flex items-center justify-center"
                  >
                    <ChevronDown
                      className={cn(
                        'size-2 text-muted-foreground transition-transform duration-200',
                        avatarPickerOpen && 'rotate-180',
                      )}
                    />
                  </motion.div>
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  {editingName ? (
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        ref={nameInputRef}
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitName();
                          if (e.key === 'Escape') {
                            setEditingName(false);
                          }
                        }}
                        onBlur={commitName}
                        maxLength={20}
                        placeholder={t('profile.defaultNickname')}
                        className="flex-1 min-w-0 h-6 bg-transparent border-b border-border text-[13px] font-semibold text-foreground outline-none placeholder:text-muted-foreground/50"
                      />
                      <button
                        type="button"
                        aria-label={t('common.confirm')}
                        onClick={commitName}
                        className="shrink-0 size-5 rounded flex items-center justify-center text-[#eab308] hover:bg-[#eab308]/15"
                      >
                        <Check className="size-3" />
                      </button>
                    </div>
                  ) : (
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        startEditName();
                      }}
                      className="group/name inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span className="text-[13px] font-semibold text-foreground/85 group-hover/name:text-foreground transition-colors">
                        {displayName}
                      </span>
                      <Pencil className="size-2.5 text-muted-foreground/30 opacity-0 group-hover/name:opacity-100 transition-opacity" />
                    </span>
                  )}
                </div>

                {/* Collapse arrow */}
                <motion.div
                  initial={{ opacity: 0, y: -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="shrink-0 size-6 rounded-full flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
                >
                  <ChevronUp className="size-3.5 text-muted-foreground/50" />
                </motion.div>
              </div>

              {/* ── Expandable content ── */}
              <div className="pt-2" onClick={(e) => e.stopPropagation()}>
                {/* Avatar picker */}
                <AnimatePresence>
                  {avatarPickerOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.15, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="p-1 pb-2.5 flex items-center gap-1.5 flex-wrap">
                        {AVATAR_OPTIONS.map((url) => (
                          <button
                            key={url}
                            onClick={() => setAvatar(url)}
                            className={cn(
                              'size-7 rounded-full overflow-hidden bg-gray-50 dark:bg-gray-800 cursor-pointer transition-all duration-150',
                              'hover:scale-110 active:scale-95',
                              avatar === url
                                ? 'ring-2 ring-[#eab308] ring-offset-0'
                                : 'hover:ring-1 hover:ring-muted-foreground/30',
                            )}
                          >
                            <img src={url} alt="" className="size-full" />
                          </button>
                        ))}
                        <label
                          className={cn(
                            'size-7 rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 border border-dashed',
                            'hover:scale-110 active:scale-95',
                            isCustomAvatar(avatar)
                              ? 'ring-2 ring-[#eab308] ring-offset-0 border-[#eab308]/60 bg-[#eab308]/10 text-[#eab308]'
                              : 'border-muted-foreground/30 text-muted-foreground/50 hover:border-muted-foreground/50',
                          )}
                          onClick={() => avatarInputRef.current?.click()}
                          title={t('profile.uploadAvatar')}
                        >
                          <ImagePlus className="size-3" />
                        </label>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Bio */}
                <UITextarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={t('profile.bioPlaceholder')}
                  maxLength={200}
                  rows={2}
                  className={cn(
                    'resize-none border-border/40 bg-transparent min-h-[72px] !leading-relaxed placeholder:!leading-relaxed focus-visible:ring-1 focus-visible:ring-border/60',
                    reserveSpace
                      ? '!text-base placeholder:!text-sm'
                      : '!text-[13px] placeholder:!text-[11px]',
                  )}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Classroom Card — clean, minimal style ──────────────────────
/** A card for a run whose course does not exist yet. */
function pendingRunListItem(run: RunSnapshot): StageListItem {
  return {
    id: run.id,
    name: pendingCourseName(run),
    sceneCount: run.progress.scenesCompleted,
    createdAt: Date.parse(run.createdAt),
    updatedAt: Date.parse(run.updatedAt),
    interactiveMode: run.input.interactive,
    taskEngineMode: run.input.taskEngine,
  };
}

function ClassroomCard({
  mobile = false,
  entryIndex,
  classroom,
  cover,
  requestThumbnail,
  formatDate,
  runStatus = null,
  pendingCourse = false,
  overlay,
  onDelete,
  onRename,
  confirmingDelete,
  onConfirmDelete,
  onCancelDelete,
  onClick,
}: {
  mobile?: boolean;
  entryIndex?: number;
  classroom: StageListItem;
  /** The course's cover; null when it has none, undefined until loaded. */
  cover?: CourseThumbnail | null;
  /** Loads the thumbnail while the card is near the viewport (absent: nothing to load). */
  requestThumbnail?: (stageId: string, version: number) => () => void;
  formatDate: (ts: number) => string;
  /** The state of the run generating this course, while it runs. */
  runStatus?: CourseRunStatus | null;
  /** The card is a run whose course does not exist yet: it can only be opened or deleted. */
  pendingCourse?: boolean;
  /** Extra absolutely-positioned layers over the thumbnail (move menu, badges). */
  overlay?: React.ReactNode;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onRename: (id: string, newName: string) => void;
  confirmingDelete: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onClick: () => void;
}) {
  const { t } = useI18n();
  const thumbRef = useRef<HTMLDivElement>(null);
  const [thumbWidth, setThumbWidth] = useState(0);
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);
  const renameAfterMenuRef = useRef(false);
  const [moving, setMoving] = useState(false);
  const nearViewport = useNearViewport(thumbRef);

  useEffect(() => {
    if (!nearViewport || !requestThumbnail) return;
    return requestThumbnail(classroom.id, classroom.updatedAt);
  }, [nearViewport, requestThumbnail, classroom.id, classroom.updatedAt]);

  useEffect(() => {
    const el = thumbRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setThumbWidth(Math.round(entry.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    // On phones, wait until the menu releases its focus trap before editing.
    if (editing && !mobile) nameInputRef.current?.focus();
  }, [editing, mobile]);

  const isTaskEngineMode = classroom.taskEngineMode === true;
  const showModeBadge = classroom.interactiveMode || isTaskEngineMode;
  const ModeBadgeIcon = isTaskEngineMode ? Sparkles : Atom;
  const modeBadgeLabel = isTaskEngineMode ? 'Vocational Mode' : t('toolbar.interactiveModeLabel');

  const startRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setNameDraft(classroom.name);
    setEditing(true);
  };

  const commitRename = () => {
    if (!editing) return;
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== classroom.name) {
      onRename(classroom.id, trimmed);
    }
    setEditing(false);
  };

  return (
    <div
      className={cn(
        'home-course-card group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-md',
        mobile && 'home-course-card-mobile',
      )}
      role={editing || confirmingDelete ? undefined : 'link'}
      tabIndex={editing || confirmingDelete ? undefined : 0}
      aria-label={classroom.name}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          event.key === 'Enter' &&
          !confirmingDelete &&
          !editing
        ) {
          onClick();
        }
      }}
      onClick={confirmingDelete ? undefined : onClick}
      draggable={!mobile && !confirmingDelete && !editing && !pendingCourse}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/stage-id', classroom.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragEnd={() => {
        // Notify folder cards to clear any lingering drop highlight (Escape-
        // cancelled drags may not fire dragleave on every target).
        window.dispatchEvent(new CustomEvent('course-drag-end'));
      }}
    >
      {/* Thumbnail — architectural ledger tile */}
      <div
        ref={thumbRef}
        className="home-course-thumbnail relative w-full aspect-[16/9] rounded-md border border-border/80 bg-muted overflow-hidden transition-transform duration-200 group-hover:scale-[1.015]"
      >
        {!mobile && entryIndex !== undefined && (
          <span
            aria-hidden="true"
            className="absolute top-2 left-2 z-10 rounded-sm border border-white/15 bg-[#10211b]/88 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#facc15] pointer-events-none"
          >
            {String(entryIndex).padStart(2, '0')}
          </span>
        )}
        {cover && (cover.kind === 'interactive' || thumbWidth > 0) ? (
          cover.kind === 'slide' ? (
            <SlideThumbnail
              slide={cover.slide}
              size={thumbWidth}
              viewportSize={cover.slide.viewportSize ?? 1000}
              viewportRatio={cover.slide.viewportRatio ?? 0.5625}
            />
          ) : (
            <LiveInteractiveCover
              scene={cover.scene}
              size={thumbWidth}
              visible={nearViewport && thumbWidth > 0}
            />
          )
        ) : cover || (cover === undefined && requestThumbnail) ? (
          // Still loading, or loaded and waiting for the card's width.
          <ThumbnailSkeleton />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="size-11 rounded-md border border-border bg-card flex items-center justify-center text-muted-foreground">
              <Presentation className="size-5" strokeWidth={1.6} />
            </div>
          </div>
        )}

        {showModeBadge && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                aria-label={modeBadgeLabel}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  'absolute bottom-2 left-2 inline-flex items-center justify-center size-5 rounded-full bg-white/70 dark:bg-slate-900/60 backdrop-blur-sm shadow-sm z-10',
                  isTaskEngineMode
                    ? 'text-amber-600 dark:text-amber-300 ring-1 ring-amber-500/35'
                    : 'text-cyan-600 dark:text-cyan-300 ring-1 ring-cyan-500/30',
                )}
              >
                <ModeBadgeIcon className="size-3" />
              </span>
            </TooltipTrigger>
            {/* Negative sideOffset compensates for the global Tooltip Arrow's
                rotate-45 bounding box, which Radix reserves as spacing. */}
            <TooltipContent
              side="top"
              align="start"
              sideOffset={-4}
              collisionPadding={0}
              className="text-xs"
            >
              {modeBadgeLabel}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Delete — top-right, only on hover */}
        <AnimatePresence>
          {!mobile && !confirmingDelete && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={t('classroom.delete')}
                title={t('classroom.delete')}
                className="absolute top-2 right-2 size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity bg-black/30 hover:bg-destructive/80 text-white hover:text-white backdrop-blur-sm rounded-full"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(classroom.id, e);
                }}
              >
                <Trash2 className="size-3.5" />
              </Button>
              {!pendingCourse && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={t('classroom.rename')}
                  title={t('classroom.rename')}
                  className="absolute top-2 right-11 size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity bg-black/30 hover:bg-black/50 text-white hover:text-white backdrop-blur-sm rounded-full"
                  onClick={startRename}
                >
                  <Pencil className="size-3.5" />
                </Button>
              )}
              {overlay}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inline delete confirmation overlay */}
        <AnimatePresence>
          {confirmingDelete && !mobile && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/50 backdrop-blur-[6px]"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-[13px] font-medium text-white/90">
                {t('classroom.deleteConfirmTitle')}?
              </span>
              <div className="flex gap-2">
                <button
                  className="px-3.5 py-1 rounded-lg text-[12px] font-medium bg-white/15 text-white/80 hover:bg-white/25 backdrop-blur-sm transition-colors"
                  onClick={onCancelDelete}
                >
                  {t('common.cancel')}
                </button>
                <button
                  className="px-3.5 py-1 rounded-lg text-[12px] font-medium bg-red-500/90 text-white hover:bg-red-500 transition-colors"
                  onClick={onConfirmDelete}
                >
                  {t('classroom.delete')}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Info — outside the thumbnail */}
      <div className="home-course-meta mt-2.5 px-1 flex items-center gap-2">
        {mobile && runStatus?.kind === 'paused' && (
          <span className="home-course-resume">
            <span>{t('home.resumeGeneration')}</span>
            <ChevronRight size={12} className="shrink-0" />
          </span>
        )}
        {runStatus ? (
          <CourseRunStatusLabel status={runStatus} />
        ) : (
          <span className="shrink-0 inline-flex items-center rounded-sm border border-border bg-muted px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-muted-foreground">
            {classroom.sceneCount} {t('classroom.slides')} · {formatDate(classroom.updatedAt)}
          </span>
        )}
        {editing ? (
          <div className="flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
            <input
              ref={nameInputRef}
              data-home-course-rename
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                }
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') setEditing(false);
              }}
              onBlur={commitRename}
              maxLength={100}
              placeholder={t('classroom.renamePlaceholder')}
              className="w-full bg-transparent border-b border-primary text-[15px] font-medium text-foreground/90 outline-none placeholder:text-muted-foreground/40"
            />
          </div>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <p
                className="font-medium text-[15px] truncate text-foreground/90 min-w-0 cursor-text"
                onDoubleClick={pendingCourse ? undefined : startRename}
              >
                {classroom.name}
              </p>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              sideOffset={4}
              className="!max-w-[min(90vw,32rem)] break-words whitespace-normal"
            >
              <div className="flex items-center gap-1.5">
                <span className="break-all">{classroom.name}</span>
                <button
                  className="shrink-0 p-0.5 rounded hover:bg-foreground/10 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(classroom.name);
                    toast.success(t('classroom.nameCopied'));
                  }}
                >
                  <Copy className="size-3 opacity-60" />
                </button>
              </div>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      {mobile && confirmingDelete && (
        <div
          className="home-mobile-delete-confirm"
          role="alert"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="home-delete-copy">
            <p className="home-delete-title">{classroom.name}</p>
            <p>{t('classroom.deleteConfirmTitle')}?</p>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onCancelDelete}>
              {t('common.cancel')}
            </button>
            <button type="button" className="text-destructive" onClick={onConfirmDelete}>
              {t('classroom.delete')}
            </button>
          </div>
        </div>
      )}
      {mobile && !confirmingDelete && (
        <div className="home-mobile-card-actions" onClick={(event) => event.stopPropagation()}>
          <DropdownMenu
            onOpenChange={(open) => {
              if (!open) setMoving(false);
            }}
          >
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="home-course-more"
                aria-label={`${t('home.courseOptions')}: ${classroom.name}`}
              >
                <MoreHorizontal size={20} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="home-course-menu min-w-44 [&_[data-slot=dropdown-menu-item]]:min-h-11"
              align="end"
              onClick={(event) => event.stopPropagation()}
              onCloseAutoFocus={(event) => {
                if (renameAfterMenuRef.current) {
                  event.preventDefault();
                  renameAfterMenuRef.current = false;
                  requestAnimationFrame(() => nameInputRef.current?.focus());
                }
              }}
            >
              {moving ? (
                <>
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      setMoving(false);
                    }}
                  >
                    <ChevronRight size={16} className="rotate-180" />
                    {t('common.back')}
                  </DropdownMenuItem>
                  {overlay}
                </>
              ) : (
                <>
                  {!pendingCourse && (
                    <>
                      <DropdownMenuItem
                        onClick={(event) => {
                          renameAfterMenuRef.current = true;
                          startRename(event);
                        }}
                      >
                        <Pencil size={16} />
                        {t('classroom.rename')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={(event) => {
                          event.preventDefault();
                          setMoving(true);
                        }}
                      >
                        <Folder size={16} />
                        {t('classroom.moveToFolder')}
                        <ChevronRight size={16} className="ml-auto" />
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={(event) => onDelete(classroom.id, event)}
                  >
                    <Trash2 size={16} />
                    {t('classroom.delete')}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}
