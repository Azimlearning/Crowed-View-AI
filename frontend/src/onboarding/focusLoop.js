/** Escape closes; Tab and Shift+Tab stay inside the dialog. */
export function handleDialogKeys(event, container, onEscape) {
  if (event.key === 'Escape') {
    event.preventDefault();
    onEscape();
    return;
  }
  if (event.key !== 'Tab' || !container) return;
  const items = container.querySelectorAll('button:not([disabled]), [href]');
  const first = items[0];
  const last = items[items.length - 1];
  if (!first) return;
  if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
