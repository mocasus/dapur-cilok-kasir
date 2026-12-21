export function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            const fn = toast.action.onClick;
            onDismiss?.();
            fn?.();
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
