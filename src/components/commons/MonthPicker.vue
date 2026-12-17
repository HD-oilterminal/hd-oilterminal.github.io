<script setup lang="ts">
import { CalendarDate, type DateValue, getLocalTimeZone, startOfMonth, today } from '@internationalized/date'
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot } from 'reka-ui'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useDragNav } from '../../composables/useDragNav'
import { dateString, toDate } from '../../composables/useFormat'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    disabled?: boolean
    readonly?: boolean
    required?: boolean
    label?: string
    labelSize?: string
    noButton?: boolean
  }>(),
  { modelValue: '', label: '', labelSize: '' }
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { locale } = useI18n()

function parseMonth(val: string) {
  if (/^\d{4}-\d{2}$/.test(val)) return { y: val.slice(0, 4), m: val.slice(5, 7) }
  return { y: '', m: '' }
}

const yearStr = ref('')
const monthStr = ref('')
const internalValue = ref<DateValue | undefined>(toDate(props.modelValue, 'YYYY-MM'))
const viewYear = ref(internalValue.value?.year ?? new Date().getFullYear())
const isOpen = ref(false)
// 달력은 body 로 portal 되므로 wrapper 와 별도로 추적
const wrapperEl = ref<HTMLElement>()
const contentEl = ref<HTMLElement>()
const yearInput = ref<HTMLInputElement>()
const monthInput = ref<HTMLInputElement>()

const { y: iy, m: im } = parseMonth(props.modelValue)
yearStr.value = iy
monthStr.value = im

const tryEmit = () => {
  // 연도 4자리가 입력되면 해당 연도로 달력을 이동
  if (yearStr.value.length === 4) viewYear.value = parseInt(yearStr.value)
  if (yearStr.value.length === 4 && monthStr.value) {
    const m = monthStr.value.padStart(2, '0')
    const val = toDate(`${yearStr.value}-${m}-01`)
    internalValue.value = val
    emit('update:modelValue', val ? dateString(val, 'YYYY-MM') : '')
  } else {
    internalValue.value = undefined
    emit('update:modelValue', '')
  }
}

const selectMonth = (month: number) => {
  yearStr.value = String(viewYear.value).padStart(4, '0')
  monthStr.value = String(month).padStart(2, '0')
  if (yearInput.value) yearInput.value.value = yearStr.value
  if (monthInput.value) monthInput.value.value = monthStr.value
  const val = new CalendarDate(viewYear.value, month, 1)
  internalValue.value = val
  emit('update:modelValue', dateString(val, 'YYYY-MM'))
  isOpen.value = false
}

const monthNames = computed(() =>
  Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale.value, { month: 'short' }).format(new Date(2000, i, 1)))
)

const onFocusOut = () => {
  setTimeout(() => {
    const active = document.activeElement
    if (wrapperEl.value?.contains(active) || contentEl.value?.contains(active)) return
    if (monthStr.value.length === 1) {
      monthStr.value = monthStr.value.padStart(2, '0')
      if (monthInput.value) monthInput.value.value = monthStr.value
    }
    const m = monthStr.value.padStart(2, '0')
    const valid = yearStr.value.length === 4 && monthStr.value && !!toDate(`${yearStr.value}-${m}-01`)
    if (valid) {
      tryEmit()
    } else {
      // 빈값이거나 형식/값이 유효하지 않으면 모두 비우기
      yearStr.value = ''
      monthStr.value = ''
      if (yearInput.value) yearInput.value.value = ''
      if (monthInput.value) monthInput.value.value = ''
      internalValue.value = undefined
      emit('update:modelValue', '')
    }
    isOpen.value = false
  }, 0)
}

onMounted(() => {
  const year = yearInput.value!
  const month = monthInput.value!

  year.value = yearStr.value
  month.value = monthStr.value

  year.addEventListener('focus', () => year.select())
  month.addEventListener('focus', () => month.select())

  // oninput: 숫자 이외 문자(한글 포함) 즉시 제거
  year.addEventListener('input', () => {
    const clean = year.value.replace(/[^0-9]/g, '').slice(0, 4)
    year.value = clean
    yearStr.value = clean
    if (clean.length === 4) month.focus()
    tryEmit()
  })

  month.addEventListener('input', () => {
    let clean = month.value.replace(/[^0-9]/g, '').slice(0, 2)
    // 첫 자리 > 1이면 유효한 두 자리 월이 불가 → '0' 패딩
    if (clean.length === 1 && parseInt(clean) > 1) clean = '0' + clean
    if (clean.length === 2) {
      const n = parseInt(clean)
      if (n < 1) clean = '01'
      else if (n > 12) clean = '12'
    }
    month.value = clean
    monthStr.value = clean
    tryEmit()
  })

  // Backspace/Delete: 세그먼트 전체 삭제 후 이전 세그먼트로 이동
  year.addEventListener('keydown', e => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      if (yearStr.value) {
        e.preventDefault()
        yearStr.value = ''
        year.value = ''
        tryEmit()
      }
    }
  })

  month.addEventListener('keydown', e => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      monthStr.value = ''
      month.value = ''
      tryEmit()
      year.focus()
    }
  })
})

watch(
  () => props.modelValue,
  val => {
    const dateVal = toDate(val, 'YYYY-MM')
    // 우리가 방금 emit 한 값이 v-model 로 되돌아온 경우엔 입력 중인 세그먼트를 덮어쓰지 않음
    if (dateVal?.toString() === internalValue.value?.toString()) return
    const { y, m } = parseMonth(val)
    yearStr.value = y
    monthStr.value = m
    if (yearInput.value) yearInput.value.value = y
    if (monthInput.value) monthInput.value.value = m
    internalValue.value = dateVal
    if (dateVal) viewYear.value = dateVal.year
  }
)

const { onPointerDown, onPointerUp, onPointerCancel, onClickCapture, onWheel } = useDragNav(
  () => viewYear.value--,
  () => viewYear.value++
)

const shiftValue = (delta: -1 | 1) => {
  const base = internalValue.value ?? startOfMonth(today(getLocalTimeZone()))
  const val = base.add({ months: delta })
  yearStr.value = String(val.year).padStart(4, '0')
  monthStr.value = String(val.month).padStart(2, '0')
  if (yearInput.value) yearInput.value.value = yearStr.value
  if (monthInput.value) monthInput.value.value = monthStr.value
  internalValue.value = val
  viewYear.value = val.year
  emit('update:modelValue', dateString(val, 'YYYY-MM'))
}

// <label>(Field) 안에 놓이면 svg/div 클릭이 label 활성화로 이어져 첫 labelable 요소(형제 버튼 등)가 클릭됨 → 차단
const onClick = (e: MouseEvent) => {
  if (!(e.target as HTMLElement).closest('input,button,select')) e.preventDefault()
}

// 입력 영역 조작은 달력의 바깥 클릭/포커스로 취급하지 않음 (닫힘은 onFocusOut·toggleOpen 이 담당)
const onInteractOutside = (e: Event) => {
  const target = (e as CustomEvent).detail?.originalEvent?.target as Node | null
  if (wrapperEl.value?.contains(target)) e.preventDefault()
}

const toggleOpen = () => {
  yearInput.value?.focus()
  isOpen.value = !isOpen.value
}
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault()
    isOpen.value = true
    return
  }
  if (e.key === 'Escape' || e.key === 'Enter') {
    isOpen.value = false
    return
  }
  // 방향키로 연/월 입력 세그먼트 간 이동
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const segments = [yearInput.value, monthInput.value]
    const idx = segments.indexOf(e.target as HTMLInputElement)
    if (idx === -1) return
    e.preventDefault()
    const next = e.key === 'ArrowLeft' ? idx - 1 : idx + 1
    segments[next]?.focus()
  }
}
</script>

<template>
  <div ref="wrapperEl" class="field-wrapper relative inline-block" @click="onClick" @focusout="onFocusOut" @keydown="onKeydown">
    <PopoverRoot v-model:open="isOpen">
      <PopoverAnchor as-child>
        <div
          class="field field-month-picker relative flex w-full items-center gap-1.5"
          :class="{ 'cursor-not-allowed': disabled || readonly, required }"
          :data-name="label"
        >
          <i
            v-if="label"
            :style="labelSize && { width: labelSize }"
            class="w-(--label-w) shrink-0 text-right text-sm leading-3 font-bold not-italic in-[.required]:before:mr-0.5 in-[.required]:before:text-red-500 in-[.required]:before:content-['*']"
          >
            {{ label }}
          </i>
          <div class="inline-flex items-center gap-1">
            <button
              v-if="!noButton"
              type="button"
              tabindex="-1"
              :disabled="disabled || readonly"
              class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-75"
              @mousedown.prevent
              @click="shiftValue(-1)"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <div
              class="flex h-[24px] shrink grow items-center rounded-md border border-gray-300 bg-white px-2 ring-blue-500 focus-within:ring-2 in-[.layer-popup]:max-w-full"
              :class="[
                disabled || readonly ? 'cursor-not-allowed bg-gray-200! opacity-75' : '',
                required ? 'bg-[#fff9f0]!' : ''
              ]"
            >
              <input
                ref="yearInput"
                type="text"
                inputmode="numeric"
                data-type="date"
                :disabled="disabled || readonly"
                class="w-9 rounded pr-1 text-center tabular-nums outline-none disabled:cursor-not-allowed"
              />
              <span class="-mx-0.5 text-gray-500 select-none">-</span>
              <input
                ref="monthInput"
                type="text"
                inputmode="numeric"
                data-type="date"
                :disabled="disabled || readonly"
                class="w-6 rounded px-1 text-center tabular-nums outline-none disabled:cursor-not-allowed"
              />
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                color="#ccc"
                class="cursor-pointer"
                @mousedown.prevent
                @click="!disabled && !readonly && toggleOpen()"
              >
                <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                <line x1="16" x2="16" y1="2" y2="6" />
                <line x1="8" x2="8" y1="2" y2="6" />
                <line x1="3" x2="21" y1="10" y2="10" />
              </svg>
            </div>
            <button
              v-if="!noButton"
              type="button"
              tabindex="-1"
              :disabled="disabled || readonly"
              class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-75"
              @mousedown.prevent
              @click="shiftValue(1)"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>
      </PopoverAnchor>

      <PopoverPortal>
        <PopoverContent
          side="bottom"
          align="start"
          class="z-50 outline-none"
          @open-auto-focus.prevent
          @close-auto-focus.prevent
          @interact-outside="onInteractOutside"
        >
          <div
            ref="contentEl"
            class="mt-1 w-56 rounded-md border border-gray-200 bg-white p-3 shadow-lg select-none"
            @mousedown.prevent
            @pointerdown="onPointerDown"
            @pointerup="onPointerUp"
            @pointercancel="onPointerCancel"
            @click.capture="onClickCapture"
            @wheel.prevent="onWheel"
          >
            <div class="mb-3 flex items-center justify-between">
              <button
                type="button"
                tabindex="-1"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                @mousedown.prevent
                @click="viewYear--"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <span class="font-semibold text-gray-900">{{ viewYear }}</span>
              <button
                type="button"
                tabindex="-1"
                class="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                @mousedown.prevent
                @click="viewYear++"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>
            <div class="grid grid-cols-3 gap-1">
              <button
                v-for="(name, i) in monthNames"
                :key="i"
                type="button"
                tabindex="-1"
                :class="[
                  'rounded px-1 py-1.5 transition-colors',
                  internalValue?.year === viewYear && internalValue?.month === i + 1
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'hover:bg-gray-100'
                ]"
                @mousedown.prevent
                @click="selectMonth(i + 1)"
              >
                {{ name }}
              </button>
            </div>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>
