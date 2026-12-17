import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Locale } from 'vue-i18n'

import type { Code, Codes, Option, OptionArray } from '../types/core'

export const SELECT_REQUIRED_LABEL = '<선택>'
export const SELECT_REQUIRED = { value: '', label: SELECT_REQUIRED_LABEL }

let codes = ref<Codes>({})

export const select4Code = (code: string, condition?: (code: Code) => boolean): Option[] => {
  let list = codes.value[code] ?? []
  if (condition) list = list.filter(condition)

  return list.map((i: any) => ({ value: i.key, label: i.name }))
}

export const select4Text = (...options: OptionArray[]): Option[] => {
  return options.map(i => ({ label: i[0], value: i[1] }))
}

export const OPTS_USE = select4Text(['사용', 'Y'], ['미사용', 'N'])
export const OPTS_Y_N = select4Text(['Y', 'Y'], ['N', 'N'])

export const codeSystem = defineStore(
  'code-system',
  () => {
    const locale = ref<Locale>('ko')

    codes = ref<Codes>({})

    const load = async (_codes?: Codes) => (codes.value = _codes ?? {})

    const clear = () => (codes.value = {}) && console.info('clear codes 🍀')

    const list = (code: string): Code[] => codes.value[code]

    const name = (code: string, detailCode: any, _locale: Locale = locale.value): any => {
      const found = list(code)?.find((c: Code) => c.key === detailCode)
      if (!found) return detailCode

      return _locale !== 'ko' ? (found.english ?? found.name) : found.name
    }

    const keys = (code: string): string[] => list(code).map(c => c.key)

    return {
      all: codes,
      load,
      list,
      clear,
      getName: name,
      name,
      keys,
      locale,
      toOptions: select4Code
    }
  },
  {
    persist: { storage: sessionStorage }
  }
)
