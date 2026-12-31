import { shallowRef } from 'vue'

type AlertType = 'success' | 'ok' | 'all'

type AlertState = {
  title?: string
  message: string
  detail?: string
  readonly?: boolean
  confirmLabel?: string
  icon?: string
  iconClass?: string
  resolve: () => void
}

export type { AlertState }

export const state = shallowRef<AlertState | null>(null)

export const useAlert = () => {
  const alert = async (message: string, options?: Partial<AlertState> | string): Promise<void> => {
    console.warn(new Error(message))

    return new Promise(resolve => {
      if (typeof options === 'string') {
        options = { title: options }
      }

      const next: AlertState = {
        message,
        title: options?.title,
        detail: options?.detail,
        readonly: options?.readonly,
        confirmLabel: options?.confirmLabel,
        icon: options?.icon,
        iconClass: options?.iconClass,
        resolve
      }

      state.value?.resolve()
      state.value = next
    })
  }

  return {
    alert,
    async alertOf(type: AlertType | string, message: string, options?: Partial<AlertState> | string) {
      if (typeof options === 'string') {
        options = { title: options }
      }

      switch (type) {
        case 'success':
          return alert(message, { icon: 'check_circle', iconClass: 'alert-success', ...options })
        case 'ok':
          return alert(message, { icon: 'check', iconClass: 'alert-ok', ...options })
        case 'all':
          return alert(message, { icon: 'data_check', iconClass: 'alert-all', ...options })
        default:
          return alert(message, { icon: type, iconClass: 'alert-all', ...options })
      }
    },
    validate: async (form: HTMLFormElement): Promise<{ element?: HTMLElement; label?: string; isSelect?: boolean }> => {
      if (!form) return {}

      for (const field of form.querySelectorAll<HTMLElement>('.required, [required]:not([required=false])')) {
        const isSelect = field.hasAttribute('data-selected')
        const control = field.querySelector<HTMLInputElement>('input:not([type=hidden]), textarea, select')

        if (control?.type === 'file' && Number(control?.dataset.length) > 0) continue

        const value = isSelect ? field.getAttribute('data-selected') : control?.value
        const isCheckRequired =
          field.getAttribute('data-check-required') === 'false' ? false : !!field.getAttribute('data-check-required')
        if (value || isCheckRequired) continue

        const label =
          field.getAttribute('data-name') ||
          field.querySelector('i')?.textContent?.trim() ||
          field.closest('[data-name]')?.getAttribute('data-name') ||
          field.closest('[data-name]')?.parentElement?.closest('[data-name]')?.getAttribute('data-name') ||
          ''

        return {
          element: control ?? field,
          label,
          isSelect
        }
      }

      return {}
    }
  }
}
