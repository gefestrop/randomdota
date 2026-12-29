import { create } from 'zustand';

export type ToastTone = 'default' | 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastState {
  toasts: ToastItem[];
  push: (message: string, tone?: ToastTone) => void;
  dismiss: (id: string) => void;
}

let counter = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (message, tone = 'default') => {
    counter += 1;
    const id = `toast-${Date.now()}-${counter}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, message, tone }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().dismiss(id);
      }, 3400);
    }
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

export function toast(message: string, tone: ToastTone = 'default'): void {
  useToastStore.getState().push(message, tone);
}
