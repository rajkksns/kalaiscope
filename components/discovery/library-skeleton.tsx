'use client';

import { useI18n } from '@/lib/hooks/use-i18n';

import { ThumbnailSkeleton } from './thumbnail-skeleton';

/** Tiles in the skeleton: two rows of the widest grid. */
const SKELETON_FOLDERS = 1;
const SKELETON_COURSES = 3;

/** The pulse the course cards use while their thumbnail loads. */
const PULSE = 'animate-pulse bg-muted';

/**
 * Placeholder for the home library while its course and folder lists load.
 *
 * It mirrors the loaded layout exactly: the same grid, and tiles built from
 * the ClassroomCard / FolderCard boxes (a 16:9 thumbnail and a title row whose
 * height comes from the same text styles), so the real cards replace it
 * without moving anything.
 */
export function LibrarySkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t('common.loading')} data-library-skeleton>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3.5">
        {Array.from({ length: SKELETON_FOLDERS }, (_, i) => (
          <SkeletonTile key={`folder-${i}`} folder />
        ))}
        {Array.from({ length: SKELETON_COURSES }, (_, i) => (
          <SkeletonTile key={`course-${i}`} />
        ))}
      </div>
    </div>
  );
}

function SkeletonTile({ folder = false }: { folder?: boolean }) {
  return (
    <div aria-hidden data-skeleton-tile={folder ? 'folder' : 'course'}>
      <div className="relative w-full aspect-[16/9] rounded-md border border-border/60 bg-muted overflow-hidden">
        {folder ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={`size-12 rounded-md ${PULSE}`} />
          </div>
        ) : (
          <ThumbnailSkeleton />
        )}
      </div>
      <div className="mt-2.5 px-1 flex items-center gap-2">
        <span
          className={`inline-flex w-20 items-center rounded-sm px-2 py-0.5 font-mono text-[10px] font-medium text-transparent select-none ${PULSE}`}
        >
          00 · 00
        </span>
        <p className="font-medium text-[15px] min-w-0 flex-1 text-transparent select-none">
          <span className={`inline-block w-3/4 rounded-sm ${PULSE}`}>&nbsp;</span>
        </p>
      </div>
    </div>
  );
}
