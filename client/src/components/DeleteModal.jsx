import { useEffect, useRef, useState } from 'react';

export default function DeleteModal({ open, title, onClose, onConfirm }) {
  const dialogRef = useRef(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="delete-modal-title"
      className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-xl p-0"
    >
      <header className="px-gutter-lg pt-gutter-lg pb-gutter-sm flex items-center gap-gutter-sm">
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-error-container text-light-error">
          <span className="material-symbols-outlined text-lg" aria-hidden="true">warning</span>
        </span>
        <h2 id="delete-modal-title" className="font-title text-title-lg text-light-on-surface">
          Delete transaction?
        </h2>
      </header>
      <div className="px-gutter-lg pb-gutter-lg">
        <p className="font-body text-body-md text-light-on-surface-variant">
          {title ? `"${title}"` : 'This expense'} will be permanently removed from your monthly totals and reports.
        </p>
      </div>
      <footer className="flex items-center justify-end gap-gutter-sm px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant rounded-b-lg">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={handleConfirm}
          className="px-4 py-2 rounded-md bg-light-error text-light-on-error font-label text-label-lg hover:opacity-90 disabled:opacity-60"
        >
          {deleting ? 'Deleting...' : 'Delete transaction'}
        </button>
      </footer>
    </dialog>
  );
}
