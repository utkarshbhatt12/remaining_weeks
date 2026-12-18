'use client';

import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Plus,
  Search,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import AddSiteModal from './AddSiteModal';
import { Site } from '../types';
import { MAX_PINNED_SITES } from '../utils/sites';

interface PinnedSitesProps {
  sites: Site[];
  onRemoveSite?: (index: number) => void;
  onAddSite?: (site: Site) => void;
  onReorderSite?: (fromIndex: number, toIndex: number) => void;
  editable?: boolean;
}

const getFaviconUrl = (pageUrl: string): string | null => {
  try {
    return chrome.runtime.getURL(
      `/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=32`,
    );
  } catch {
    return null;
  }
};

function SiteIcon({ site }: { site: Site }) {
  const [failed, setFailed] = useState(false);
  const faviconUrl = getFaviconUrl(site.url);

  if (failed || !faviconUrl) {
    return (
      <div className="w-10 h-10 flex items-center justify-center bg-muted rounded-full mb-2">
        <span className="text-lg font-bold">
          {site.title.charAt(0).toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <div className="w-10 h-10 flex items-center justify-center bg-muted rounded-full mb-2">
      <img
        src={faviconUrl}
        alt=""
        className="w-6 h-6"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

export default function PinnedSites({
  sites,
  onRemoveSite,
  onAddSite,
  onReorderSite,
  editable = false,
}: PinnedSitesProps) {
  const [isAddSiteModalOpen, setIsAddSiteModalOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const trimmedQuery = filterQuery.trim().toLowerCase();
  const visibleSites = useMemo(
    () =>
      sites
        .map((site, index) => ({ site, index }))
        .filter(({ site }) => {
          if (!trimmedQuery) return true;
          return (
            site.title.toLowerCase().includes(trimmedQuery) ||
            site.url.toLowerCase().includes(trimmedQuery)
          );
        }),
    [sites, trimmedQuery],
  );

  const atCapacity = sites.length >= MAX_PINNED_SITES;
  const canReorder = editable && Boolean(onReorderSite);

  if (sites.length === 0 && !editable) {
    return (
      <div className="text-center py-4 text-muted-foreground">
        No pinned sites available
      </div>
    );
  }

  const handleDragStart = (
    event: React.DragEvent<HTMLDivElement>,
    index: number,
  ) => {
    if (!canReorder) {
      event.preventDefault();
      return;
    }
    setDraggedIndex(index);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (
    event: React.DragEvent<HTMLDivElement>,
    index: number,
  ) => {
    if (!canReorder) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (
    event: React.DragEvent<HTMLDivElement>,
    targetIndex: number,
  ) => {
    if (!canReorder || !onReorderSite) return;
    event.preventDefault();

    const rawData = event.dataTransfer.getData('text/plain');
    const parsed = rawData === '' ? null : Number(rawData);
    const sourceIndex =
      draggedIndex ??
      (parsed !== null && Number.isInteger(parsed) ? parsed : null);

    setDraggedIndex(null);
    setDragOverIndex(null);

    if (sourceIndex === null || sourceIndex === targetIndex) return;
    onReorderSite(sourceIndex, targetIndex);
  };

  const clearDragState = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className="px-4">
      {(sites.length > 0 || editable) && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {sites.length > 0 && (
            <div className="relative w-full max-w-xs">
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter sites"
                aria-label="Filter sites"
                className="w-full rounded-md border border-border bg-card py-1.5 pl-8 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          )}
          {editable && (
            <span className="text-xs text-muted-foreground">
              {sites.length} / {MAX_PINNED_SITES} sites
            </span>
          )}
        </div>
      )}

      {trimmedQuery && visibleSites.length === 0 && (
        <p
          role="status"
          aria-live="polite"
          className="py-4 text-center text-sm text-muted-foreground"
        >
          No sites match your filter.
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
        {visibleSites.map(({ site, index }) => {
          const isDropTarget =
            canReorder && dragOverIndex === index && draggedIndex !== index;
          const isDragging = draggedIndex === index;

          return (
            <div
              key={site.url}
              data-site-url={site.url}
              draggable={canReorder}
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragLeave={(event) => {
                if (
                  !event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                ) {
                  setDragOverIndex((current) =>
                    current === index ? null : current,
                  );
                }
              }}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={clearDragState}
              data-drop-target={isDropTarget ? 'true' : undefined}
              className={`relative group ${
                canReorder ? 'cursor-grab active:cursor-grabbing' : ''
              } ${isDragging ? 'opacity-50' : ''} ${
                isDropTarget
                  ? 'ring-2 ring-primary ring-offset-2 ring-offset-background rounded-lg'
                  : ''
              }`}
            >
              <a
                href={site.url}
                className="flex flex-col items-center bg-card p-2 rounded-lg shadow-md hover:bg-muted transition-colors h-full"
              >
                <SiteIcon site={site} />
                <span className="text-xs font-medium text-center line-clamp-1 w-full">
                  {site.title}
                </span>
              </a>

              {canReorder && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1 top-1 text-muted-foreground"
                >
                  <GripVertical size={12} />
                </span>
              )}

              {editable && onRemoveSite && (
                <button
                  onClick={() => onRemoveSite(index)}
                  aria-label={`Remove ${site.title}`}
                  className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                  title="Remove site"
                >
                  <X size={12} className="text-white" />
                </button>
              )}

              {canReorder && onReorderSite && (
                <div className="absolute bottom-1 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-card/95 px-1 py-0.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => onReorderSite(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`Move ${site.title} left`}
                    title="Move left"
                    className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReorderSite(index, index + 1)}
                    disabled={index === sites.length - 1}
                    aria-label={`Move ${site.title} right`}
                    title="Move right"
                    className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {editable && onAddSite && (
          <button
            type="button"
            onClick={() => {
              if (!atCapacity) setIsAddSiteModalOpen(true);
            }}
            disabled={atCapacity}
            title={
              atCapacity
                ? `Maximum of ${MAX_PINNED_SITES} pinned sites reached`
                : 'Add Site'
            }
            className="flex flex-col items-center justify-center bg-card p-2 rounded-lg shadow-md hover:bg-muted transition-colors border-2 border-dashed border-border h-full min-h-[80px] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-card"
          >
            <Plus size={24} className="text-muted-foreground mb-1" />
            <span className="text-xs text-muted-foreground">Add Site</span>
          </button>
        )}
      </div>

      {editable && atCapacity && (
        <p
          role="status"
          className="mt-2 text-center text-xs text-muted-foreground"
        >
          Site limit reached ({MAX_PINNED_SITES} sites). Remove a site to add
          another.
        </p>
      )}

      {/* Add Site Modal */}
      {onAddSite && (
        <AddSiteModal
          isOpen={isAddSiteModalOpen}
          onClose={() => setIsAddSiteModalOpen(false)}
          onAddSite={onAddSite}
          existingSites={sites}
        />
      )}
    </div>
  );
}
