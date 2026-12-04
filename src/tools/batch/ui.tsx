import type { ReactNode } from "react";
export const fmtSize = (b: number) => (b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(2)} MB`);
export const Privacy = ({ children }: { children: ReactNode }) => <p className="text-sm text-muted-foreground">🔒 {children}</p>;
export function Drop({ label, accept, multiple, onFiles, disabled, icon }: { label: string; accept: string; multiple?: boolean; onFiles: (f: File[]) => void; disabled?: boolean; icon: string }) {
  return (
    <label className="block border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-primary"
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!disabled) onFiles(Array.from(e.dataTransfer.files)); }}>
      <input type="file" accept={accept} multiple={multiple} className="sr-only" aria-label={label} disabled={disabled}
        onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      <div className="text-4xl mb-2">{icon}</div>
      <div className="font-semibold">{label}</div>
      <div className="text-xs text-muted-foreground mt-1">أو اسحب الملفات وأفلتها هنا</div>
    </label>
  );
}
/** Explains why the action button next to it is not usable yet, so no control looks dead. */
export const Need = ({ show, children }: { show: boolean; children: ReactNode }) => (show ? <p className="text-xs text-muted-foreground">{children}</p> : null);
export const Status = ({ msg }: { msg: string }) => (msg ? <p className="text-sm font-medium" role="status">{msg}</p> : null);
export const area = "w-full min-h-48 bg-input border border-border rounded-xl p-3 font-mono text-sm";
export const field = "bg-input border border-border rounded-xl p-2 min-w-0";
