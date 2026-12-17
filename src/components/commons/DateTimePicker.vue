<script setup lang="ts">
import { CalendarDate, CalendarDateTime, type DateValue, getLocalTimeZone, today } from '@internationalized/date'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import {
  DatePickerCalendar,
  DatePickerCell,
  DatePickerCellTrigger,
  DatePickerGrid,
  DatePickerGridBody,
  DatePickerGridHead,
  DatePickerGridRow,
  DatePickerHeadCell,
  DatePickerHeader,
  DatePickerNext,
  DatePickerPrev,
  DatePickerRoot,
  PopoverAnchor,
  PopoverContent,
  PopoverPortal,
  PopoverRoot
} from 'reka-ui'
import { computed, onMounted, type Ref, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useDragNav } from '../../composables/useDragNav'
import { dateString } from '../../composables/useFormat'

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

// strict 모드 포맷 파싱 + 실제 존재하지 않는 날짜(예: 2026-04-31) 거부에 필요
dayjs.extend(customParseFormat)

const { locale } = useI18n()

const toDateTime = (val?: string): CalendarDateTime | undefined => {
  if (!val) return undefined
  const d = dayjs(val, 'YYYY-MM-DD HH:mm')
  if (!d.isValid()) return undefined
  return new CalendarDateTime(d.year(), d.month() + 1, d.date(), d.hour(), d.minute())
}

function parseDateTime(val: string) {
  const d = dayjs(val, 'YYYY-MM-DD HH:mm')
  if (!d.isValid()) return { y: '', m: '', d: '', h: '', min: '' }
  return {
    y: String(d.year()).padStart(4, '0'),
    m: String(d.month() + 1).padStart(2, '0'),
    d: String(d.date()).padStart(2, '0'),
    h: String(d.hour()).padStart(2, '0'),
    min: String(d.minute()).padStart(2, '0')
  }
}

const yearStr = ref('')
const monthStr = ref('')
const dayStr = ref('')
const hourStr = ref('')
const minuteStr = ref('')
const internalValue = ref<DateValue | undefined>(toDateTime(props.modelValue))
const placeholder = ref<DateValue | undefined>(toDateTime(props.modelValue))
const isOpen = ref(false)
// 달력은 body 로 portal 되므로 wrapper 와 별도로 추적
const wrapperEl = ref<HTMLElement>()
const contentEl = ref<HTMLElement>()
const yearInput = ref<HTMLInputElement>()
const monthInput = ref<HTMLInputElement>()
const dayInput = ref<HTMLInputElement>()
const hourInput = ref<HTMLInputElement>()
const minuteInput = ref<HTMLInputElement>()
const prev = ref()
const next = ref()

const init = parseDateTime(props.modelValue)
yearStr.value = init.y
monthStr.value = init.m
dayStr.value = init.d
hourStr.value = init.h
minuteStr.value = init.min

const syncInputs = () => {
  if (yearInput.value) yearInput.value.value = yearStr.value
  if (monthInput.value) monthInput.value.value = monthStr.value
  if (dayInput.value) dayInput.value.value = dayStr.value
  if (hourInput.value) hourInput.value.value = hourStr.value
  if (minuteInput.value) minuteInput.value.value = minuteStr.value
}

// 현재 입력된 연·월 기준 마지막 일(日). 연/월 미완성이면 31
const maxDay = () => {
  const y = parseInt(yearStr.value)
  const m = parseInt(monthStr.value)
  if (yearStr.value.length === 4 && m >= 1 && m <= 12) return new Date(y, m, 0).getDate()
  return 31
}

const tryEmit = () => {
  // 연도 4자리가 입력되면 완성 전이라도 해당 연·월로 달력을 이동
  if (yearStr.value.length === 4) {
    const yNum = parseInt(yearStr.value)
    const mNum = Math.min(Math.max(parseInt(monthStr.value) || 1, 1), 12)
    placeholder.value = new CalendarDate(yNum, mNum, 1)
  }
  const complete =
    yearStr.value.length === 4 && !!monthStr.value && !!dayStr.value && hourStr.value !== '' && minuteStr.value !== ''
  if (complete) {
    const m = monthStr.value.padStart(2, '0')
    const d = dayStr.value.padStart(2, '0')
    const h = hourStr.value.padStart(2, '0')
    const min = minuteStr.value.padStart(2, '0')
    const dt = toDateTime(`${yearStr.value}-${m}-${d} ${h}:${min}`)
    internalValue.value = dt
    emit('update:modelValue', dt ? dateString(dt, 'YYYY-MM-DD HH:mm') : '')
  } else {
    internalValue.value = undefined
    emit('update:modelValue', '')
  }
}

const onUpdate = (value?: DateValue) => {
  if (!value) {
    isOpen.value = false
    return
  }
  const cv = value as CalendarDate
  yearStr.value = String(cv.year).padStart(4, '0')
  monthStr.value = String(cv.month).padStart(2, '0')
  dayStr.value = String(cv.day).padStart(2, '0')
  // 달력으로 날짜만 선택한 경우 시각은 00:00 으로 채움
  if (!hourStr.value) hourStr.value = '00'
  if (!minuteStr.value) minuteStr.value = '00'
  syncInputs()
  placeholder.value = value
  tryEmit()
  isOpen.value = false
}

const onFocusOut = () => {
  setTimeout(() => {
    const active = document.activeElement
    if (wrapperEl.value?.contains(active) || contentEl.value?.contains(active)) return
    for (const [str, input] of [
      [monthStr, monthInput.value],
      [dayStr, dayInput.value],
      [hourStr, hourInput.value],
      [minuteStr, minuteInput.value]
    ] as [Ref<string>, HTMLInputElement | undefined][]) {
      if (str.value.length === 1) {
        str.value = str.value.padStart(2, '0')
        if (input) input.value = str.value
      }
    }
    const m = monthStr.value.padStart(2, '0')
    const d = dayStr.value.padStart(2, '0')
    const h = hourStr.value.padStart(2, '0')
    const min = minuteStr.value.padStart(2, '0')
    const valid =
      yearStr.value.length === 4 &&
      !!monthStr.value &&
      !!dayStr.value &&
      hourStr.value !== '' &&
      minuteStr.value !== '' &&
      !!toDateTime(`${yearStr.value}-${m}-${d} ${h}:${min}`)
    if (valid) {
      tryEmit()
    } else {
      // 빈값이거나 형식/날짜가 유효하지 않으면 모두 비우고 달력은 오늘 기준으로 복귀
      yearStr.value = ''
      monthStr.value = ''
      dayStr.value = ''
      hourStr.value = ''
      minuteStr.value = ''
      syncInputs()
      internalValue.value = undefined
      placeholder.value = undefined
      emit('update:modelValue', '')
    }
    isOpen.value = false
  }, 0)
}

onMounted(() => {
  const year = yearInput.value!
  const month = monthInput.value!
  const day = dayInput.value!
  const hour = hourInput.value!
  const minute = minuteInput.value!

  syncInputs()

  for (const el of [year, month, day, hour, minute]) {
    el.addEventListener('focus', () => el.select())
  }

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
    if (clean.length === 1 && parseInt(clean) > 1) clean = '0' + clean
    if (clean.length === 2) {
      const n = parseInt(clean)
      if (n < 1) clean = '01'
      else if (n > 12) clean = '12'
    }
    month.value = clean
    monthStr.value = clean
    // 월이 바뀌어 기존 일(日)이 해당 월의 마지막 일을 넘으면 보정
    if (dayStr.value && parseInt(dayStr.value) > maxDay()) {
      dayStr.value = String(maxDay())
      day.value = dayStr.value
    }
    if (clean.length === 2) day.focus()
    tryEmit()
  })

  day.addEventListener('input', () => {
    let clean = day.value.replace(/[^0-9]/g, '').slice(0, 2)
    const max = maxDay()
    if (clean.length === 1 && parseInt(clean) > 3) clean = '0' + clean
    if (clean.length === 2) {
      const n = parseInt(clean)
      if (n < 1) clean = '01'
      else if (n > max) clean = String(max)
    }
    day.value = clean
    dayStr.value = clean
    if (clean.length === 2) hour.focus()
    tryEmit()
  })

  hour.addEventListener('input', () => {
    let clean = hour.value.replace(/[^0-9]/g, '').slice(0, 2)
    // 첫 자리 > 2이면 유효한 두 자리 시(時)가 불가 → '0' 패딩
    if (clean.length === 1 && parseInt(clean) > 2) clean = '0' + clean
    if (clean.length === 2 && parseInt(clean) > 23) clean = '23'
    hour.value = clean
    hourStr.value = clean
    if (clean.length === 2) minute.focus()
    tryEmit()
  })

  minute.addEventListener('input', () => {
    let clean = minute.value.replace(/[^0-9]/g, '').slice(0, 2)
    // 첫 자리 > 5이면 유효한 두 자리 분(分)이 불가 → '0' 패딩
    if (clean.length === 1 && parseInt(clean) > 5) clean = '0' + clean
    if (clean.length === 2 && parseInt(clean) > 59) clean = '59'
    minute.value = clean
    minuteStr.value = clean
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

  const backspace = (el: HTMLInputElement, str: Ref<string>, prevEl: HTMLInputElement) =>
    el.addEventListener('keydown', e => {
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        str.value = ''
        el.value = ''
        tryEmit()
        prevEl.focus()
      }
    })

  backspace(month, monthStr, year)
  backspace(day, dayStr, month)
  backspace(hour, hourStr, day)
  backspace(minute, minuteStr, hour)
})

watch(
  () => props.modelValue,
  val => {
    const dt = toDateTime(val)
    // 우리가 방금 emit 한 값이 v-model 로 되돌아온 경우엔 입력 중인 세그먼트를 덮어쓰지 않음
    if (dt?.toString() === internalValue.value?.toString()) return
    const p = parseDateTime(val)
    yearStr.value = p.y
    monthStr.value = p.m
    dayStr.value = p.d
    hourStr.value = p.h
    minuteStr.value = p.min
    syncInputs()
    internalValue.value = dt
    if (dt) placeholder.value = dt
  }
)

// 헤더 연/월 select: placeholder 기준(미입력 시 오늘)으로 표시, 선택 시 해당 월로 이동
const headDate = computed(() => placeholder.value ?? today(getLocalTimeZone()))
const years = computed(() => Array.from({ length: 31 }, (_, i) => headDate.value.year - 15 + i))
const onYearChange = (e: Event) => {
  placeholder.value = new CalendarDate(Number((e.target as HTMLSelectElement).value), headDate.value.month, 1)
}
const onMonthChange = (e: Event) => {
  placeholder.value = new CalendarDate(headDate.value.year, Number((e.target as HTMLSelectElement).value), 1)
}
const goToday = () => {
  placeholder.value = today(getLocalTimeZone())
}

const { onPointerDown, onPointerUp, onPointerCancel, onClickCapture, onWheel } = useDragNav(
  () => prev.value?.$el.click(),
  () => next.value?.$el.click()
)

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
  // 방향키로 연/월/일/시/분 입력 세그먼트 간 이동
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const segments = [yearInput.value, monthInput.value, dayInput.value, hourInput.value, minuteInput.value]
    const idx = segments.indexOf(e.target as HTMLInputElement)
    if (idx === -1) return
    e.preventDefault()
    const next = e.key === 'ArrowLeft' ? idx - 1 : idx + 1
    segments[next]?.focus()
  }
}
</script>

<template>
  <div class="field-wrapper flex">
    <label
      class="field field-datetime relative flex w-full items-center gap-1.5"
      :class="{ 'cursor-default': disabled || readonly, required }"
      :data-name="label"
    >
      <i
        v-if="label"
        :style="labelSize && { width: labelSize }"
        class="w-(--label-w) shrink-0 text-right text-sm leading-3 font-bold not-italic in-[.required]:before:mr-0.5 in-[.required]:before:text-red-500 in-[.required]:before:content-['*']"
      >
        {{ label }}
      </i>
      <span ref="wrapperEl" class="relative inline-block bg-white" @focusout="onFocusOut" @keydown="onKeydown">
        <DatePickerRoot
          v-model:placeholder="placeholder as DateValue"
          :model-value="internalValue as DateValue"
          :disabled="disabled || readonly"
          :locale="locale"
          granularity="minute"
          :hour-cycle="24"
          @update:model-value="onUpdate"
        >
          <PopoverRoot v-model:open="isOpen">
            <PopoverAnchor as-child>
              <div
                class="h-control-md inline-flex items-center rounded-md border border-gray-300 px-2 focus-within:ring-2 focus-within:ring-blue-500"
                :class="[disabled || readonly ? 'cursor-default bg-gray-200! opacity-75' : '', required ? 'bg-[#fff9f0]!' : '']"
              >
                <input
                  ref="yearInput"
                  type="text"
                  inputmode="numeric"
                  :disabled="disabled || readonly"
                  class="w-9 rounded pr-1 text-center tabular-nums outline-none"
                />
                <span class="-mx-1.5 text-gray-500 select-none">-</span>
                <input
                  ref="monthInput"
                  type="text"
                  inputmode="numeric"
                  :disabled="disabled || readonly"
                  class="w-7 rounded px-1 text-center tabular-nums outline-none"
                />
                <span class="-mx-1.5 text-gray-500 select-none">-</span>
                <input
                  ref="dayInput"
                  type="text"
                  inputmode="numeric"
                  :disabled="disabled || readonly"
                  class="w-7 rounded px-1 text-center tabular-nums outline-none"
                />
                <span class="h-full border-l border-gray-200/75 select-none"></span>
                <input
                  ref="hourInput"
                  type="text"
                  inputmode="numeric"
                  :disabled="disabled || readonly"
                  class="w-7 rounded px-1 text-center tabular-nums outline-none"
                />
                <span class="-mx-1.5 text-gray-500 select-none">:</span>
                <input
                  ref="minuteInput"
                  type="text"
                  inputmode="numeric"
                  :disabled="disabled || readonly"
                  class="w-7 rounded px-1 text-center tabular-nums outline-none"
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
                  class="rounded-md border border-gray-200 bg-white shadow-lg"
                  @focusout="onFocusOut"
                  @keydown="onKeydown"
                >
                  <DatePickerCalendar
                    v-slot="{ grid, weekDays }"
                    class="p-1 select-none"
                    @pointerdown="onPointerDown"
                    @pointerup="onPointerUp"
                    @pointercancel="onPointerCancel"
                    @click.capture="onClickCapture"
                    @wheel.prevent="onWheel"
                  >
                    <DatePickerHeader class="mb-1 flex items-center justify-between">
                      <DatePickerPrev
                        ref="prev"
                        tabindex="-1"
                        class="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-40"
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
                      </DatePickerPrev>
                      <div class="flex items-center gap-1 font-semibold text-gray-900" @wheel.stop>
                        <select
                          :value="headDate.year"
                          tabindex="-1"
                          class="head-select cursor-pointer rounded-md bg-transparent px-1 py-0.5 hover:bg-gray-100 focus:outline-none"
                          @change="onYearChange"
                        >
                          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
                        </select>
                        <select
                          :value="headDate.month"
                          tabindex="-1"
                          class="head-select cursor-pointer rounded-md bg-transparent px-1 py-0.5 hover:bg-gray-100 focus:outline-none"
                          @change="onMonthChange"
                        >
                          <option v-for="m in 12" :key="m" :value="m">{{ String(m).padStart(2, '0') }}</option>
                        </select>
                      </div>
                      <DatePickerNext
                        ref="next"
                        tabindex="-1"
                        class="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-40"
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
                      </DatePickerNext>
                    </DatePickerHeader>

                    <div class="relative z-1000 flex gap-1 text-sm">
                      <DatePickerGrid v-for="month in grid" :key="month.value.toString()">
                        <DatePickerGridHead>
                          <DatePickerGridRow class="flex">
                            <DatePickerHeadCell
                              v-for="day in weekDays"
                              :key="day"
                              class="w-6 text-center font-medium text-gray-400"
                            >
                              {{ day }}
                            </DatePickerHeadCell>
                          </DatePickerGridRow>
                        </DatePickerGridHead>
                        <DatePickerGridBody class="space-y-1">
                          <DatePickerGridRow v-for="(week, i) in month.rows" :key="i" class="flex">
                            <DatePickerCell v-for="day in week" :key="day.toString()" :date="day" class="p-0">
                              <DatePickerCellTrigger
                                :day="day"
                                :month="month.value"
                                tabindex="-1"
                                class="inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none data-disabled:pointer-events-none data-disabled:opacity-40 data-outside-view:text-gray-300 data-selected:bg-blue-600 data-selected:text-white data-selected:hover:bg-blue-700 data-today:font-semibold data-today:text-blue-600 data-selected:data-today:text-white"
                              />
                            </DatePickerCell>
                          </DatePickerGridRow>
                        </DatePickerGridBody>
                      </DatePickerGrid>
                    </div>

                    <div class="flex justify-center border-t border-gray-100">
                      <button
                        type="button"
                        tabindex="-1"
                        class="rounded-md px-3 py-1 text-sm font-medium text-blue-600 hover:bg-blue-50"
                        @click="goToday"
                      >
                        Today
                      </button>
                    </div>
                  </DatePickerCalendar>
                </div>
              </PopoverContent>
            </PopoverPortal>
          </PopoverRoot>
        </DatePickerRoot>
      </span>
    </label>

    <slot />
  </div>
</template>

<style scoped>
.head-select {
  appearance: none;
  padding-right: 1.25rem;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%234b5563' stroke-width='1' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>");
  background-repeat: no-repeat;
  background-position: right 2px center;
  background-size: 14px;
}
</style>
