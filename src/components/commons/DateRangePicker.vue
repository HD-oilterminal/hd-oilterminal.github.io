<script setup lang="ts">
import { CalendarDate, type DateValue, endOfMonth, getLocalTimeZone, startOfMonth, today } from '@internationalized/date'
import {
  type DateRange,
  PopoverAnchor,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  RangeCalendarCell,
  RangeCalendarCellTrigger,
  RangeCalendarGrid,
  RangeCalendarGridBody,
  RangeCalendarGridHead,
  RangeCalendarGridRow,
  RangeCalendarHeadCell,
  RangeCalendarRoot
} from 'reka-ui'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Radio from '../../components/commons/Radio.vue'
import { useDragNav } from '../../composables/useDragNav'
import { dateString, toDate } from '../../composables/useFormat'
import { type Option } from '../../types/core'

const props = withDefaults(
  defineProps<{
    start?: string
    end?: string
    label?: string
    labelSize?: string
    disabled?: boolean
    readonly?: boolean
    required?: boolean
    noButton?: boolean
    noOption?: boolean
  }>(),
  { start: '', end: '', label: '', labelSize: '' }
)

const JUMP_OPTIONS: Option[] = [
  { label: '일별', value: 'daily' },
  { label: '월별', value: 'monthly' }
]

const emit = defineEmits<{ 'update:start': [value: string]; 'update:end': [value: string] }>()

const { locale } = useI18n()

const emitValue = (key: 'start' | 'end', value: string) =>
  key === 'start' ? emit('update:start', value) : emit('update:end', value)

function parseDate(val: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return { y: val.slice(0, 4), m: val.slice(5, 7), d: val.slice(8, 10) }
  return { y: '', m: '', d: '' }
}

const internalValue = shallowRef<DateRange>({ start: toDate(props.start), end: toDate(props.end) })
// 왼쪽 달력은 start, 오른쪽 달력은 end 기준으로 독립 이동
const SIDES = ['start', 'end'] as const
const startView = shallowRef<DateValue | undefined>(toDate(props.start))
const endView = shallowRef<DateValue | undefined>(toDate(props.end))
const views = { start: startView, end: endView }
const isOpen = ref(false)
// 달력은 body 로 portal 되므로 wrapper 와 별도로 추적
const wrapperEl = ref<HTMLElement>()
const contentEl = ref<HTMLElement>()
const jump = ref('monthly')

function useSegments(key: 'start' | 'end', initial: string) {
  const yearStr = ref('')
  const monthStr = ref('')
  const dayStr = ref('')
  const yearInput = ref<HTMLInputElement>()
  const monthInput = ref<HTMLInputElement>()
  const dayInput = ref<HTMLInputElement>()

  const { y, m, d } = parseDate(initial)
  yearStr.value = y
  monthStr.value = m
  dayStr.value = d

  // 현재 입력된 연·월 기준 마지막 일(日). 연/월 미완성이면 31
  const maxDay = () => {
    const yNum = parseInt(yearStr.value)
    const mNum = parseInt(monthStr.value)
    if (yearStr.value.length === 4 && mNum >= 1 && mNum <= 12) return new Date(yNum, mNum, 0).getDate()
    return 31
  }

  const set = (yy: string, mm: string, dd: string) => {
    yearStr.value = yy
    monthStr.value = mm
    dayStr.value = dd
    if (yearInput.value) yearInput.value.value = yy
    if (monthInput.value) monthInput.value.value = mm
    if (dayInput.value) dayInput.value.value = dd
  }

  const setDate = (value?: DateValue) => {
    if (!value) return set('', '', '')
    const cv = value as CalendarDate
    set(String(cv.year).padStart(4, '0'), String(cv.month).padStart(2, '0'), String(cv.day).padStart(2, '0'))
  }

  const complete = () => yearStr.value.length === 4 && !!monthStr.value && !!dayStr.value

  const value = () =>
    complete() ? toDate(`${yearStr.value}-${monthStr.value.padStart(2, '0')}-${dayStr.value.padStart(2, '0')}`) : undefined

  const tryEmit = () => {
    // 연도 4자리가 입력되면 완성 전이라도 해당 연·월로 달력을 이동
    if (yearStr.value.length === 4) {
      const yNum = parseInt(yearStr.value)
      const mNum = Math.min(Math.max(parseInt(monthStr.value) || 1, 1), 12)
      views[key].value = new CalendarDate(yNum, mNum, 1)
    }
    const dateVal = value()
    internalValue.value = { ...internalValue.value, [key]: dateVal }
    emitValue(key, dateVal ? dateString(dateVal) : '')
  }

  // 포커스 이탈 시: 한 자리 월/일 패딩, 유효하지 않으면 비움
  const settle = () => {
    if (monthStr.value.length === 1) set(yearStr.value, monthStr.value.padStart(2, '0'), dayStr.value)
    if (dayStr.value.length === 1) set(yearStr.value, monthStr.value, dayStr.value.padStart(2, '0'))
    if (complete() && value()) {
      tryEmit()
      return true
    }
    set('', '', '')
    internalValue.value = { ...internalValue.value, [key]: undefined }
    emitValue(key, '')
    return false
  }

  const bind = () => {
    const year = yearInput.value!
    const month = monthInput.value!
    const day = dayInput.value!

    year.value = yearStr.value
    month.value = monthStr.value
    day.value = dayStr.value

    year.addEventListener('focus', () => year.select())
    month.addEventListener('focus', () => month.select())
    day.addEventListener('focus', () => day.select())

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
      // 첫 자리 > 1이면 유효한 두 자리 월이 불가 → '0' 패딩 후 자동이동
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
      // 첫 자리 > 3이면 유효한 두 자리 일이 불가 → '0' 패딩
      if (clean.length === 1 && parseInt(clean) > 3) clean = '0' + clean
      if (clean.length === 2) {
        const n = parseInt(clean)
        if (n < 1) clean = '01'
        else if (n > max) clean = String(max)
      }
      day.value = clean
      dayStr.value = clean
      tryEmit()
    })

    // Backspace/Delete: 세그먼트 전체 삭제 후 이전 세그먼트로 이동
    year.addEventListener('keydown', e => {
      if (e.key === 'Delete') clear(e)
      else if (e.key === 'Backspace') {
        if (yearStr.value) {
          e.preventDefault()
          yearStr.value = ''
          year.value = ''
          tryEmit()
        }
      }
    })

    month.addEventListener('keydown', e => {
      if (e.key === 'Delete') clear(e)
      else if (e.key === 'Backspace') {
        e.preventDefault()
        monthStr.value = ''
        month.value = ''
        tryEmit()
        year.focus()
      }
    })

    day.addEventListener('keydown', e => {
      if (e.key === 'Delete') clear(e)
      else if (e.key === 'Backspace') {
        e.preventDefault()
        dayStr.value = ''
        day.value = ''
        tryEmit()
        month.focus()
      }
    })
  }

  const clear = (e: KeyboardEvent) => {
    e.preventDefault()
    set('', '', '')
    yearInput.value?.focus()
  }

  return { yearInput, monthInput, dayInput, set, setDate, value, settle, bind }
}

const startSeg = useSegments('start', props.start)
const endSeg = useSegments('end', props.end)

// 달력에서 고른 값. '지정' 버튼을 눌러야 실제 값으로 반영
const draft = shallowRef<DateRange>(internalValue.value)
watch(internalValue, v => (draft.value = v))

const isRange = computed(() => !!draft.value.start && !!draft.value.end && draft.value.start.compare(draft.value.end) <= 0)
const calendarValue = computed<DateRange>(() => (isRange.value ? draft.value : { start: undefined, end: undefined }))
const isPicked = (day: DateValue) => !isRange.value && [draft.value.start, draft.value.end].some(d => d && d.compare(day) === 0)

// 왼쪽 달력은 start, 오른쪽 달력은 end 만 변경
const pick = (key: 'start' | 'end', day: DateValue) => {
  draft.value = { ...draft.value, [key]: day }
}

const apply = () => {
  const { start: s, end: e } = draft.value
  startSeg.setDate(s)
  endSeg.setDate(e)
  internalValue.value = { start: s, end: e }
  emit('update:start', s ? dateString(s) : '')
  emit('update:end', e ? dateString(e) : '')
  isOpen.value = false
}

const onFocusOut = () => {
  setTimeout(() => {
    const active = document.activeElement
    if (wrapperEl.value?.contains(active) || contentEl.value?.contains(active)) return
    const sOk = startSeg.settle()
    const eOk = endSeg.settle()
    // 둘 다 비어 있으면 달력은 오늘 기준으로 복귀
    if (!sOk && !eOk) startView.value = endView.value = undefined
    isOpen.value = false
  }, 0)
}

onMounted(() => {
  startSeg.bind()
  endSeg.bind()
})

const syncFromProps = (key: 'start' | 'end', seg: ReturnType<typeof useSegments>) => (val: string) => {
  const dateVal = toDate(val)
  // 우리가 방금 emit 한 값이 v-model 로 되돌아온 경우엔 입력 중인 세그먼트를 덮어쓰지 않음
  if (dateVal?.toString() === internalValue.value[key]?.toString()) return
  const { y, m, d } = parseDate(val)
  seg.set(y, m, d)
  internalValue.value = { ...internalValue.value, [key]: dateVal }
  if (dateVal) views[key].value = dateVal
}

watch(() => props.start, syncFromProps('start', startSeg))
watch(() => props.end, syncFromProps('end', endSeg))
watch(
  isOpen,
  (() => {
    let openedWith = ''
    return (open, was) => {
      const current = `${props.start}|${props.end}`
      if (open) {
        openedWith = current
        draft.value = internalValue.value
      } else if (was && current !== openedWith) {
        startSeg.yearInput.value?.closest<HTMLFormElement>('form.search')?.requestSubmit()
      }
    }
  })()
)

// 헤더 연/월 select: 각 달력의 표시 월. 미입력 시 오늘
const startHead = computed(() => startView.value ?? today(getLocalTimeZone()))
const endHead = computed(() => endView.value ?? today(getLocalTimeZone()))
const heads = computed(() => ({ start: startHead.value, end: endHead.value }))
const years = (year: number) => Array.from({ length: 31 }, (_, i) => year - 15 + i)
const selectValue = (e: Event) => Number((e.target as HTMLSelectElement).value)
const onYearChange = (key: 'start' | 'end', e: Event) => {
  views[key].value = new CalendarDate(selectValue(e), heads.value[key].month, 1)
}
const onMonthChange = (key: 'start' | 'end', e: Event) => {
  views[key].value = new CalendarDate(heads.value[key].year, selectValue(e), 1)
}
const shiftView = (key: 'start' | 'end', delta: -1 | 1) => {
  const { year, month } = heads.value[key]
  views[key].value = new CalendarDate(year, month, 1).add({ months: delta })
}
const goToday = (key: 'start' | 'end') => {
  views[key].value = today(getLocalTimeZone())
}

const shiftValue = (delta: -1 | 1) => {
  const base = (delta < 0 ? internalValue.value.start : internalValue.value.end) ?? today(getLocalTimeZone())
  const daily = jump.value === 'daily'
  const target = base.add(daily ? { days: delta } : { months: delta })
  const s = daily ? target : startOfMonth(target)
  const e = daily ? target : endOfMonth(target)
  startSeg.setDate(s)
  endSeg.setDate(e)
  internalValue.value = { start: s, end: e }
  startView.value = s
  endView.value = e
  emit('update:start', dateString(s))
  emit('update:end', dateString(e))
}

const navs = {
  start: useDragNav(
    () => shiftView('start', -1),
    () => shiftView('start', 1)
  ),
  end: useDragNav(
    () => shiftView('end', -1),
    () => shiftView('end', 1)
  )
}

// <label>(Field) 안에 놓이면 셀(div) 클릭이 label 활성화로 이어져 첫 labelable 요소(before 버튼)가 클릭됨 → 차단
// 입력 영역 조작은 달력의 바깥 클릭/포커스로 취급하지 않음 (닫힘은 onFocusOut·toggleOpen 이 담당)
const onInteractOutside = (e: Event) => {
  const target = (e as CustomEvent).detail?.originalEvent?.target as Node | null
  if (wrapperEl.value?.contains(target)) e.preventDefault()
}

const onClick = (e: MouseEvent) => {
  if (!(e.target as HTMLElement).closest('input,button,select')) e.preventDefault()
}

const toggleOpen = () => {
  startSeg.yearInput.value?.focus()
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
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const segments = [
      startSeg.yearInput.value,
      startSeg.monthInput.value,
      startSeg.dayInput.value,
      endSeg.yearInput.value,
      endSeg.monthInput.value,
      endSeg.dayInput.value
    ]
    const idx = segments.indexOf(e.target as HTMLInputElement)
    if (idx === -1) return
    e.preventDefault()
    const next = e.key === 'ArrowLeft' ? idx - 1 : idx + 1
    segments[next]?.focus()
  }
}
</script>

<template>
  <div class="field-wrapper flex w-fit">
    <label
      class="field field-daterange relative flex w-full items-center gap-1.5"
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
      <span ref="wrapperEl" class="relative inline-block" @click="onClick" @focusout="onFocusOut" @keydown="onKeydown">
        <PopoverRoot v-model:open="isOpen">
          <PopoverAnchor as-child>
            <div class="inline-flex items-center gap-1">
              <button
                v-if="!noButton"
                type="button"
                tabindex="-1"
                :disabled="disabled || readonly"
                class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 disabled:cursor-default disabled:opacity-75"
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
                class="h-control-md inline-flex items-center rounded-md border border-gray-300 bg-white px-2 focus-within:ring-2 focus-within:ring-blue-500"
                :class="[disabled || readonly ? 'cursor-default bg-gray-200! opacity-75' : '', required ? 'bg-[#fff9f0]!' : '']"
              >
                <input
                  :ref="startSeg.yearInput"
                  type="text"
                  inputmode="numeric"
                  data-type="date"
                  :disabled="disabled && readonly"
                  class="mr-1 w-9 rounded text-center tabular-nums outline-none disabled:cursor-default disabled:opacity-75"
                />
                <span class="-mx-1.5 text-gray-500 select-none">-</span>
                <input
                  :ref="startSeg.monthInput"
                  type="text"
                  inputmode="numeric"
                  data-type="date"
                  :disabled="disabled || readonly"
                  class="w-7 text-center tabular-nums outline-none disabled:cursor-default disabled:opacity-75"
                />
                <span class="-mx-1.5 text-gray-500 select-none">-</span>
                <input
                  :ref="startSeg.dayInput"
                  type="text"
                  inputmode="numeric"
                  data-type="date"
                  :disabled="disabled || readonly"
                  class="w-7 text-center tabular-nums outline-none disabled:cursor-default disabled:opacity-75"
                />
                <span class="px-1 text-gray-500 select-none">~</span>
                <input
                  :ref="endSeg.yearInput"
                  type="text"
                  inputmode="numeric"
                  data-type="date"
                  :disabled="disabled || readonly"
                  class="w-10 rounded pr-1 text-center tabular-nums outline-none disabled:cursor-default disabled:opacity-75"
                />
                <span class="-mx-1.5 text-gray-500 select-none">-</span>
                <input
                  :ref="endSeg.monthInput"
                  type="text"
                  inputmode="numeric"
                  data-type="date"
                  :disabled="disabled || readonly"
                  class="w-7 text-center tabular-nums outline-none disabled:cursor-default disabled:opacity-75"
                />
                <span class="-mx-1.5 text-gray-500 select-none">-</span>
                <input
                  :ref="endSeg.dayInput"
                  type="text"
                  inputmode="numeric"
                  data-type="date"
                  :disabled="disabled || readonly"
                  class="w-7 text-center tabular-nums outline-none disabled:cursor-default disabled:opacity-75"
                />
                <svg
                  v-if="!disabled"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  color="#ccc"
                  :class="disabled || readonly ? 'cursor-default' : 'cursor-pointer'"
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
                class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-gray-600 hover:bg-gray-100 disabled:cursor-default disabled:opacity-75"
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

              <Radio v-if="!noButton && !noOption" v-model="jump" :disabled="disabled || readonly" :items="JUMP_OPTIONS" />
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
                class="rounded-md border border-gray-200 bg-white p-1 shadow-lg select-none"
                @focusout="onFocusOut"
                @keydown="onKeydown"
              >
                <div class="flex gap-3">
                  <RangeCalendarRoot
                    v-for="side in SIDES"
                    :key="side"
                    v-slot="{ grid, weekDays }"
                    :model-value="calendarValue"
                    :placeholder="heads[side]"
                    :disabled="disabled || readonly"
                    :locale="locale"
                    readonly
                    @pointerdown="navs[side].onPointerDown"
                    @pointerup="navs[side].onPointerUp"
                    @pointercancel="navs[side].onPointerCancel"
                    @click.capture="navs[side].onClickCapture"
                    @wheel.prevent="navs[side].onWheel"
                  >
                    <div class="mb-1 flex items-center" :class="side === 'start' ? 'justify-start' : 'justify-end'">
                      <button
                        v-if="side === 'start'"
                        type="button"
                        tabindex="-1"
                        class="inline-flex h-6 w-6 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                        @click="shiftView('start', -1)"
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
                      <div class="mx-4 flex items-center gap-1 font-semibold text-gray-900" @wheel.stop>
                        <select
                          :value="heads[side].year"
                          tabindex="-1"
                          class="head-select cursor-pointer rounded-md bg-transparent px-1 py-0.5 hover:bg-gray-100 focus:outline-none"
                          @change="onYearChange(side, $event)"
                        >
                          <option v-for="y in years(heads[side].year)" :key="y" :value="y">{{ y }}</option>
                        </select>
                        <select
                          :value="heads[side].month"
                          tabindex="-1"
                          class="head-select cursor-pointer rounded-md bg-transparent px-1 py-0.5 hover:bg-gray-100 focus:outline-none"
                          @change="onMonthChange(side, $event)"
                        >
                          <option v-for="m in 12" :key="m" :value="m">{{ String(m).padStart(2, '0') }}</option>
                        </select>
                      </div>
                      <button
                        v-if="side === 'end'"
                        type="button"
                        tabindex="-1"
                        class="inline-flex h-6 w-6 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100"
                        @click="shiftView('end', 1)"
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

                    <RangeCalendarGrid v-for="month in grid" :key="month.value.toString()" class="text-sm">
                      <RangeCalendarGridHead>
                        <RangeCalendarGridRow class="flex">
                          <RangeCalendarHeadCell
                            v-for="day in weekDays"
                            :key="day"
                            class="w-6 text-center font-medium text-gray-400"
                          >
                            {{ day }}
                          </RangeCalendarHeadCell>
                        </RangeCalendarGridRow>
                      </RangeCalendarGridHead>
                      <RangeCalendarGridBody class="space-y-px">
                        <RangeCalendarGridRow v-for="(week, i) in month.rows" :key="i" class="flex">
                          <RangeCalendarCell v-for="day in week" :key="day.toString()" :date="day" class="p-0">
                            <RangeCalendarCellTrigger
                              :day="day"
                              :month="month.value"
                              tabindex="-1"
                              class="inline-flex h-6 w-6 items-center justify-center rounded transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none data-disabled:pointer-events-none data-disabled:opacity-75 data-highlighted:rounded-none data-highlighted:bg-blue-100 data-outside-view:bg-transparent! data-outside-view:text-gray-300! data-selected:rounded-none data-selected:bg-blue-100 data-selection-end:rounded-r-md data-selection-end:bg-blue-600 data-selection-end:text-white data-selection-start:rounded-l-md data-selection-start:bg-blue-600 data-selection-start:text-white data-today:font-semibold data-today:text-blue-600 data-selection-end:data-today:text-white data-selection-start:data-today:text-white"
                              :class="{ 'rounded-md bg-blue-600 text-white!': isPicked(day) }"
                              @click="pick(side, day)"
                            />
                          </RangeCalendarCell>
                        </RangeCalendarGridRow>
                      </RangeCalendarGridBody>
                    </RangeCalendarGrid>
                  </RangeCalendarRoot>
                </div>

                <div class="flex items-center justify-around border-t border-gray-100">
                  <button
                    type="button"
                    tabindex="-1"
                    class="rounded-md px-3 py-1 font-medium text-blue-600 hover:bg-blue-50"
                    @click="goToday('start')"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    tabindex="-1"
                    class="rounded-md px-3 py-1 font-medium text-blue-600 hover:bg-blue-50"
                    @click="apply"
                  >
                    확인
                  </button>
                  <button
                    type="button"
                    tabindex="-1"
                    class="rounded-md px-3 py-1 font-medium text-blue-600 hover:bg-blue-50"
                    @click="goToday('end')"
                  >
                    Today
                  </button>
                </div>
              </div>
            </PopoverContent>
          </PopoverPortal>
        </PopoverRoot>
      </span>
    </label>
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
