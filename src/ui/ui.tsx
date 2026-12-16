import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { t } from '../i18n';

// ---------------------------------------------------------------------------
// Modal / hoja inferior
// ---------------------------------------------------------------------------

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  // Referencia estable: si el oyente se re-suscribiera en cada render, un render
  // provocado por otro oyente de la misma pulsación lo perdería.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' modal-wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('Cerrar')}>
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Diálogos de confirmación / elección y avisos con "Deshacer"
// ---------------------------------------------------------------------------

interface ChoiceOption<T> {
  value: T;
  label: string;
  hint?: string;
  danger?: boolean;
}

interface DialogState {
  title: string;
  message?: string;
  options: ChoiceOption<unknown>[];
  resolve: (v: unknown) => void;
}

interface ToastState {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

interface UIApi {
  confirm: (o: { title: string; message?: string; confirmLabel?: string; danger?: boolean }) => Promise<boolean>;
  choose: <T>(o: { title: string; message?: string; options: ChoiceOption<T>[] }) => Promise<T | null>;
  toast: (text: string, action?: { label: string; run: () => void }) => void;
}

const UICtx = createContext<UIApi | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const choose = useCallback(<T,>(o: { title: string; message?: string; options: ChoiceOption<T>[] }) => {
    return new Promise<T | null>((resolve) => {
      setDialog({ ...o, options: o.options as ChoiceOption<unknown>[], resolve: resolve as (v: unknown) => void });
    });
  }, []);

  const confirm = useCallback(
    async (o: { title: string; message?: string; confirmLabel?: string; danger?: boolean }) => {
      const r = await choose<boolean>({
        title: o.title,
        message: o.message,
        options: [{ value: true, label: o.confirmLabel ?? t('Aceptar'), danger: o.danger }],
      });
      return r === true;
    },
    [choose],
  );

  const showToast = useCallback((text: string, action?: { label: string; run: () => void }) => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), text, action });
    timer.current = window.setTimeout(() => setToast(null), action ? 7000 : 3200);
  }, []);

  const close = (v: unknown) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  return (
    <UICtx.Provider value={{ confirm, choose, toast: showToast }}>
      {children}
      {dialog && (
        <Modal open title={dialog.title} onClose={() => close(null)}>
          {dialog.message && <p className="muted pre">{dialog.message}</p>}
          <div className="choice-list">
            {dialog.options.map((op, i) => (
              <button key={i} className={'choice' + (op.danger ? ' danger' : '')} onClick={() => close(op.value)} autoFocus={i === 0}>
                <strong>{op.label}</strong>
                {op.hint && <span>{op.hint}</span>}
              </button>
            ))}
            <button className="choice ghost" onClick={() => close(null)}>
              <strong>{t('Cancelar')}</strong>
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span>{toast.text}</span>
          {toast.action && (
            <button
              onClick={() => {
                toast.action!.run();
                setToast(null);
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </UICtx.Provider>
  );
}

export function useUI(): UIApi {
  const c = useContext(UICtx);
  if (!c) throw new Error('UIProvider ausente');
  return c;
}

// ---------------------------------------------------------------------------
// Pequeños componentes
// ---------------------------------------------------------------------------

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size,
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  size?: 'sm';
  ariaLabel?: string;
}) {
  return (
    <div className={'segmented' + (size === 'sm' ? ' sm' : '')} role="radiogroup" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={o.value === value}
          title={o.title}
          className={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
          type="button"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string }) {
  return (
    <label className={'field ' + (className ?? '')}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: string }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden />
      <span className="toggle-text">
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

export function Empty({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size={32} />
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: () => void }) {
  return (
    <header className="page-head">
      {back && (
        <button className="icon-btn back" onClick={back} aria-label={t('Volver')}>
          <Icon name="left" />
        </button>
      )}
      <div className="page-head-text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}

export function Tabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: { value: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <nav className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={t.value === value} className={t.value === value ? 'on' : ''} onClick={() => onChange(t.value)}>
          {t.label}
          {t.count !== undefined && <span className="badge">{t.count}</span>}
        </button>
      ))}
    </nav>
  );
}

/** Lee una imagen de un <input type=file> y la reduce a un dataURL ligero. */
export async function readImageFile(file: File, max = 512): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() || 'archivo';
}
