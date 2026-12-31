import { useRef, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, X, Moon, Sun } from 'lucide-react';
import { write } from '../lib';
export function Theme() {
  const [dark, set] = useState(document.documentElement.dataset.theme === 'dark');
  return (
    <button
      className="icon"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => {
        const mode = dark ? 'light' : 'dark';
        document.documentElement.dataset.theme = mode;
        write('theme', mode);
        set(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="pad">
        <div className="row split">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Waiting({ error, reload }: { error?: string; reload: () => void }) {
  return error ? (
    <div className="empty">
      <p role="alert">{error}</p>
      <button className="secondary" onClick={reload}>
        Try again
      </button>
    </div>
  ) : (
    <div className="waiting" role="status" aria-label="Loading">
      <i />
      <i />
      <i />
    </div>
  );
}
export function Pager({
  page,
  set,
  more,
}: {
  page: number;
  set: (n: number) => void;
  more: boolean;
}) {
  if (page === 1 && !more) return null;
  return (
    <div className="pager row">
      <button
        className="icon"
        disabled={page === 1}
        onClick={() => set(page - 1)}
        aria-label="Previous page"
      >
        <ArrowLeft />
      </button>
      Page {page}
      <button
        className="icon"
        disabled={!more}
        onClick={() => set(page + 1)}
        aria-label="Next page"
      >
        <ArrowRight />
      </button>
    </div>
  );
}
