import { type RefObject, useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((element) => {
    if (element.hasAttribute('disabled')) return false;
    if (element.getAttribute('aria-hidden') === 'true') return false;
    if (element.getAttribute('tabindex') === '-1') return false;
    if (element.getClientRects().length === 0) return false;
    const style = window.getComputedStyle(element);
    return style.visibility !== 'hidden' && style.display !== 'none';
  });
}

interface UseFocusTrapOptions {
  /**
   * Optional element to focus when the trap activates. Defaults to an element
   * with `[autofocus]` or the first focusable element in the container.
   */
  initialFocusRef?: RefObject<HTMLElement>;
  /** Restore focus to the previously focused element on close. Defaults to true. */
  restoreFocus?: boolean;
}

/**
 * Traps Tab/Shift+Tab focus inside `containerRef` while `isActive` is true.
 * Focuses the initial element on open and restores focus to the element that
 * was focused before opening when the trap closes.
 */
export function useFocusTrap<T extends HTMLElement>(
  containerRef: RefObject<T>,
  isActive: boolean,
  options: UseFocusTrapOptions = {},
): void {
  const { initialFocusRef, restoreFocus = true } = options;
  const previousFocusedRef = useRef<HTMLElement | null>(null);
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;

  // Track the last focused element outside the trap while it is inactive so
  // opening the modal can reliably restore focus even if autoFocus fires first.
  useEffect(() => {
    const handleFocusIn = (event: FocusEvent) => {
      if (isActiveRef.current) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (target === document.body) return;
      const container = containerRef.current;
      if (container?.contains(target)) return;
      previousFocusedRef.current = target;
    };

    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, [containerRef]);

  useEffect(() => {
    if (!isActive) return;
    const container = containerRef.current;
    if (!container) return;

    const activeElement = document.activeElement;
    if (
      previousFocusedRef.current == null &&
      activeElement instanceof HTMLElement &&
      activeElement !== document.body &&
      !container.contains(activeElement)
    ) {
      previousFocusedRef.current = activeElement;
    }

    const focusables = getFocusableElements(container);
    const autoFocusElement =
      initialFocusRef?.current ??
      container.querySelector<HTMLElement>('[autofocus]');
    const initialElement =
      autoFocusElement && !autoFocusElement.hasAttribute('disabled')
        ? autoFocusElement
        : focusables[0];

    if (!container.contains(document.activeElement)) {
      (initialElement ?? container).focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const focusable = getFocusableElements(container);
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      const currentIndex =
        current instanceof HTMLElement ? focusable.indexOf(current) : -1;

      if (event.shiftKey) {
        event.preventDefault();
        if (currentIndex <= 0) {
          last.focus();
        } else {
          focusable[currentIndex - 1].focus();
        }
      } else {
        event.preventDefault();
        if (currentIndex === -1 || currentIndex === focusable.length - 1) {
          first.focus();
        } else {
          focusable[currentIndex + 1].focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (restoreFocus) {
        const previous = previousFocusedRef.current;
        if (previous?.isConnected) {
          previous.focus();
        }
      }
    };
  }, [containerRef, initialFocusRef, isActive, restoreFocus]);
}
