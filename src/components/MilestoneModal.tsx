'use client';

import { X } from 'lucide-react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';

import { useFocusTrap } from '../hooks/useFocusTrap';
import type { Milestone } from '../types';
import {
  DEFAULT_MILESTONE_COLOR,
  MILESTONE_COLORS,
  MILESTONE_TITLE_MAX_LENGTH,
  type MilestoneDraft,
  normalizeMilestoneColor,
  toMilestoneDateInputValue,
  validateMilestoneDraft,
} from '../utils/milestones';

interface MilestoneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (draft: MilestoneDraft) => void;
  initialMilestone?: Milestone | null;
}

const MilestoneModal: React.FC<MilestoneModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialMilestone = null,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(DEFAULT_MILESTONE_COLOR);
  const [errors, setErrors] = useState<{ title?: string; date?: string }>({});
  const dialogRef = useRef<HTMLDivElement>(null);

  const isEditing = Boolean(initialMilestone);

  useFocusTrap(dialogRef, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    if (initialMilestone) {
      setTitle(initialMilestone.title);
      setDate(toMilestoneDateInputValue(initialMilestone.date));
      setDescription(initialMilestone.description ?? '');
      setColor(normalizeMilestoneColor(initialMilestone.color));
    } else {
      setTitle('');
      setDate('');
      setDescription('');
      setColor(DEFAULT_MILESTONE_COLOR);
    }
    setErrors({});
  }, [isOpen, initialMilestone]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateMilestoneDraft({ title, date });
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.date) {
      return;
    }

    const trimmedDescription = description.trim();
    const draft: MilestoneDraft = {
      title: title.trim(),
      date: date.trim(),
      color: normalizeMilestoneColor(color),
    };
    if (trimmedDescription) {
      draft.description = trimmedDescription;
    }
    onSave(draft);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="milestone-modal-title"
        className="bg-card rounded-lg shadow-lg max-w-md w-full max-h-[calc(100vh-2rem)] overflow-y-auto text-card-foreground"
      >
        <div className="flex justify-between items-center p-4 border-b border-border">
          <h2 id="milestone-modal-title" className="text-lg font-bold">
            {isEditing ? 'Edit Milestone' : 'Add Milestone'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close milestone dialog"
            className="text-muted-foreground hover:text-foreground"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label
              htmlFor="milestone-title"
              className="block text-sm font-medium mb-1"
            >
              Title
            </label>
            <input
              type="text"
              id="milestone-title"
              name="title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              maxLength={MILESTONE_TITLE_MAX_LENGTH}
              className="w-full px-4 py-2 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="e.g., Graduation"
              autoFocus
            />
            {errors.title && (
              <p role="alert" className="text-red-500 text-sm mt-1">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="milestone-date"
              className="block text-sm font-medium mb-1"
            >
              Date
            </label>
            <input
              type="date"
              id="milestone-date"
              name="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className="w-full px-4 py-2 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {errors.date && (
              <p role="alert" className="text-red-500 text-sm mt-1">
                {errors.date}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="milestone-description"
              className="block text-sm font-medium mb-1"
            >
              Description (optional)
            </label>
            <textarea
              id="milestone-description"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-4 py-2 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-y"
              placeholder="Add a note about this milestone"
            />
          </div>

          <div>
            <span
              id="milestone-color-label"
              className="block text-sm font-medium mb-1"
            >
              Color
            </span>
            <div
              role="radiogroup"
              aria-labelledby="milestone-color-label"
              className="flex flex-wrap items-center gap-2"
            >
              {MILESTONE_COLORS.map((preset) => {
                const selected = color.toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={`Select color ${preset}`}
                    title={preset}
                    onClick={() => setColor(preset)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      selected
                        ? 'border-foreground scale-110'
                        : 'border-border hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset }}
                  />
                );
              })}
              <label htmlFor="milestone-color" className="sr-only">
                Custom color
              </label>
              <input
                type="color"
                id="milestone-color"
                name="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Custom color"
                className="h-7 w-9 rounded border border-border bg-background cursor-pointer"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-muted hover:bg-muted/80 transition-colors text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-primary hover:bg-primary/90 transition-colors text-primary-foreground"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MilestoneModal;
