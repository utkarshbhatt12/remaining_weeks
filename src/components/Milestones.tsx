'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo, useState } from 'react';

import MilestoneModal from './MilestoneModal';
import { useToday } from '../hooks/useToday';
import type { Milestone } from '../types';
import {
  type MilestoneDraft,
  compareMilestonesByDate,
  createMilestoneId,
  formatMilestoneDate,
  getRelativeMilestoneLabel,
  getRelativeMilestoneTag,
  isPastMilestone,
  normalizeMilestoneColor,
} from '../utils/milestones';

interface MilestonesProps {
  milestones: Milestone[];
  onAdd: (milestone: Milestone) => void;
  onUpdate: (milestone: Milestone) => void;
  onDelete: (id: string) => void;
}

const Milestones: React.FC<MilestonesProps> = ({
  milestones,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(
    null,
  );
  const now = useToday();

  const sortedMilestones = useMemo(
    () => [...milestones].sort(compareMilestonesByDate),
    [milestones],
  );

  const openAddModal = () => {
    setEditingMilestone(null);
    setIsModalOpen(true);
  };

  const openEditModal = (milestone: Milestone) => {
    setEditingMilestone(milestone);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingMilestone(null);
  };

  const handleSave = (draft: MilestoneDraft) => {
    if (editingMilestone) {
      onUpdate({
        ...editingMilestone,
        title: draft.title,
        date: draft.date,
        description: draft.description,
        color: draft.color,
      });
    } else {
      const milestone: Milestone = {
        id: createMilestoneId(),
        title: draft.title,
        date: draft.date,
      };
      if (draft.description) milestone.description = draft.description;
      if (draft.color) milestone.color = draft.color;
      onAdd(milestone);
    }
    closeModal();
  };

  return (
    <section aria-labelledby="milestones-heading">
      <div className="flex justify-between items-center mb-3">
        <h2 id="milestones-heading" className="text-lg font-semibold">
          Milestones
        </h2>
        <button
          type="button"
          onClick={openAddModal}
          className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium transition-colors"
        >
          <Plus size={16} aria-hidden="true" />
          Add Milestone
        </button>
      </div>

      {sortedMilestones.length === 0 ? (
        <div className="bg-card text-card-foreground border border-border rounded-lg p-6 text-center text-sm text-muted-foreground">
          No milestones yet. Add a birthday, trip, or future goal to mark it on
          your life grid.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedMilestones.map((milestone) => {
            const color = normalizeMilestoneColor(milestone.color);
            const past = isPastMilestone(milestone.date, now);
            const relativeLabel = getRelativeMilestoneLabel(
              milestone.date,
              now,
            );
            const relativeTag = getRelativeMilestoneTag(milestone.date, now);

            return (
              <article
                key={milestone.id}
                data-milestone-card={milestone.id}
                aria-label={`Milestone: ${milestone.title}`}
                className={`bg-card text-card-foreground border border-border border-l-4 rounded-lg shadow-md p-4 flex flex-col gap-2 ${
                  past ? 'border-dashed' : ''
                }`}
                style={{ borderLeftColor: color, borderLeftStyle: 'solid' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <h3 className="font-semibold break-words">
                      {milestone.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(milestone)}
                      aria-label={`Edit milestone ${milestone.title}`}
                      title="Edit milestone"
                      className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(milestone.id)}
                      aria-label={`Delete ${milestone.title}`}
                      title="Delete milestone"
                      className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="text-sm text-muted-foreground">
                  {formatMilestoneDate(milestone.date)}
                </div>

                {milestone.description && (
                  <p className="text-sm text-muted-foreground break-words">
                    {milestone.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      past
                        ? 'bg-muted text-foreground'
                        : 'bg-primary text-primary-foreground'
                    }`}
                  >
                    {relativeLabel}
                  </span>
                  {relativeTag && (
                    <span className="text-xs px-2 py-0.5 rounded-full border border-border text-muted-foreground">
                      {relativeTag}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {past ? 'Past' : 'Upcoming'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MilestoneModal
        isOpen={isModalOpen}
        onClose={closeModal}
        onSave={handleSave}
        initialMilestone={editingMilestone}
      />
    </section>
  );
};

export default Milestones;
