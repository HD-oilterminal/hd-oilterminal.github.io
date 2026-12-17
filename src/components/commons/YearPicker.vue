<script setup lang="ts">
import { CalendarDate, type DateValue } from '@internationalized/date'
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot } from 'reka-ui'
import { computed, onMounted, ref, watch } from 'vue'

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
  }>(),
  { modelValue: '', label: '', labelSize: '' }
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

function parseYear(val: string) {
  return /^\d{4}$/.test(val) ? val : ''
}

const yearStr = ref('')
const internalValue = ref<DateValue | undefined>(toDate(props.modelValue, 'YYYY'))
const currentYear = new Date().getFullYear()
const viewPageStart = ref(Math.floor((internalValue.value?.year ?? currentYear) / 12) * 12)
const isOpen = ref(false)
// 달력은 body 로 portal 되므로 wrapper 와 별도로 추적
const wrapperEl = ref<HTMLElement>()
const contentEl = ref<HTMLElement>()
const yearInput = ref<HTMLInputElement>()

yearStr.value = parseYear(props.modelValue)

const tryEmit = () => {
  if (yearStr.value.length === 4) {
    const yNum = parseInt(yearStr.value)
    viewPageStart.value = Math.floor(yNum / 12) * 12
    const val = new CalendarDate(yNum, 1, 1)
    internalValue.value = val
    emit('update:modelValue', dateString(val, 'YYYY'))
  } else {
    internalValue.value = undefined
    emit('update:modelValue', '')
  }
}

const selectYear = (year: number) => {
  yearStr.value = String(year).padStart(4, '0')
  if (yearInput.value) yearInput.value.value = yearStr.value
  const val = new CalendarDate(year, 1, 1)
  internalValue.value = val
  emit('update:modelValue', dateString(val, 'YYYY'))
  isOpen.value = false
}

const onFocusOut = () => {
  setTimeout(() => {
    const active = document.activeElement
    if (wrapperEl.value?.contains(active) || contentEl.value?.contains(active)) return
    if (yearStr.value.length === 4) {
      tryEmit()
    } else {
      yearStr.value = ''
      if (yearInput.value) yearInput.value.value = ''
      internalValue.value = undefined
      emit('update:modelValue', '')
    }
    isOpen.value = false
  }, 0)
}

onMounted(() => {
  const year = yearInput.value!
  year.value = yearStr.value

  year.addEventListener('focus', () => year.select())

  // oninput: 숫자 이외 문자(한글 포함) 즉시 제거
  year.addEventListener('input', () => {
    const clean = year.value.replace(/[^0-9]/g, '').slice(0, 4)
    year.value = clean
    yearStr.value = clean
    tryEmit()
  })

  // Backspace/Delete: 세그먼트 전체 삭제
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
})

watch(
  () => props.modelValue,
  val => {
    const dateVal = toDate(val, 'YYYY')
    // 우리가 방금 emit 한 값이 v-model 로 되돌아온 경우엔 입력 중인 세그먼트를 덮어쓰지 않음
    if (dateVal?.toString() === internalValue.value?.toString()) return
    yearStr.value = parseYear(val)
    if (yearInput.value) yearInput.value.value = yearStr.value
    internalValue.value = dateVal
    if (dateVal) viewPageStart.value = Math.floor(dateVal.year / 12) * 12
  }
)

const { onPointerDown, onPointerUp, onPointerCancel, onClickCapture, onWheel } = useDragNav(
  () => (viewPageStart.value -= 12),
  () => (viewPageStart.value += 12)
)

const years = computed(() => Array.from({ length: 12 }, (_, i) => viewPageStart.value + i))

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
  } else if (e.key === 'Escape' || e.key === 'Enter') isOpen.value = false
}
</script>

<template>
  <div ref="wrapperEl" class="field-wrapper relative inline-block" @focusout="onFocusOut" @keydown="onKeydown">
    <PopoverRoot v-model:open="isOpen">
      <PopoverAnchor as-child>
        <div
          class="field field-input relative flex w-full items-center gap-1.5"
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
          <div
            class="flex h-[24px] shrink grow items-center rounded-md border border-gray-300 bg-white px-2 ring-blue-500 focus-within:ring-2 in-[.layer-popup]:max-w-full"
            :class="[disabled || readonly ? 'cursor-not-allowed bg-gray-200! opacity-75' : '', required ? 'bg-[#fff9f0]!' : '']"
          >
            <input
              ref="yearInput"
              type="text"
              inputmode="numeric"
              :disabled="disabled || readonly"
              class="w-9 rounded pr-1 text-center tabular-nums outline-none disabled:cursor-not-allowed"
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
              @click="toggleOpen"
            >
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
          </div>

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
                class="mt-1 w-52 rounded-md border border-gray-200 bg-white p-3 shadow-lg select-none"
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
                    @click="viewPageStart -= 12"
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
                  <span class="font-semibold text-gray-900">{{ viewPageStart }} – {{ viewPageStart + 11 }}</span>
                  <button
                    type="button"
                    tabindex="-1"
                    class="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                    @mousedown.prevent
                    @click="viewPageStart += 12"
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
                    v-for="year in years"
                    :key="year"
                    type="button"
                    tabindex="-1"
                    :class="[
                      'rounded px-1 py-1.5 transition-colors',
                      internalValue?.year === year ? 'bg-blue-600 text-white hover:bg-blue-700' : 'hover:bg-gray-100'
                    ]"
                    @mousedown.prevent
                    @click="selectYear(year)"
                  >
                    {{ year }}
                  </button>
                </div>
              </div>
            </PopoverContent>
          </PopoverPortal>
        </div>
      </PopoverAnchor>
    </PopoverRoot>
  </div>
</template>
