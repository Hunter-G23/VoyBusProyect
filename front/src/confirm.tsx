// shortcut: stub con la API del contrato (.orquestar/tareas/confirmaciones-contrato.md); confirm-user lo reemplaza por la implementación real.
import React from 'react';

export type ConfirmDetail = { label: string; before?: string; after: string };
type BaseOptions = {
  title: string; message: string; details?: ConfirmDetail[]; confirmLabel: string; cancelLabel?: string;
  tone?: 'default' | 'danger'; typeToConfirm?: string;
};
export type ConfirmOptions = BaseOptions & { requirePassword?: false };
export type ConfirmPasswordOptions = BaseOptions & { requirePassword: true };
export type ConfirmPasswordResult = { ok: true; password: string } | { ok: false };

type Confirm = {
  (options: ConfirmPasswordOptions): Promise<ConfirmPasswordResult>;
  (options: ConfirmOptions): Promise<boolean>;
};
export type UndoOptions = { message: string; onUndo: () => void | Promise<void>; durationMs?: number };

export function ConfirmProvider({ children }: { children: React.ReactNode }) { return <>{children}</>; }
export function useConfirm(): Confirm {
  return (async (options: ConfirmOptions | ConfirmPasswordOptions) => (options.requirePassword ? { ok: false } : false)) as Confirm;
}
export function useUndoToast() { return { showUndo: (_options: UndoOptions) => {} }; }
