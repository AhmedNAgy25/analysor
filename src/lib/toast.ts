import { create } from 'zustand'

export type ToastVariant = 'success' | 'error' | 'info' | 'warning'

export interface Toast {
  id: string
  message: string
  variant: ToastVariant
  duration: number // ms
}

interface ToastState {
  toasts: Toast[]
  add: (toast: Omit<Toast, 'id'>) => void
  remove: (id: string) => void
}

let uid = 0

export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],
  add(toast) {
    const id = `toast-${++uid}`
    set({ toasts: [...get().toasts.slice(-2), { ...toast, id }] }) // max 3
    setTimeout(() => get().remove(id), toast.duration)
  },
  remove(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) })
  },
}))

// Imperative API
export function showToast(message: string, variant: ToastVariant = 'success', duration = 3500) {
  useToastStore.getState().add({ message, variant, duration })
}
