<script setup lang="ts" generic="M extends boolean = false">
import {
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectTrigger,
  SelectValue,
  SelectViewport
} from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import type { Option } from '../../types/core'
import IconArrowDown from './IconArrowDown.vue'

const props = withDefaults(
  defineProps<{
    modelValue?: M extends true ? (string | number)[] : string | number
    label?: string
    labelSize?: string
    options?: Option[]
    optionAll?: boolean | string
    required?: boolean
    disabled?: boolean
    multiple?: M & boolean
    class?: string
    noCloseFocus?: boolean
    breadth?: boolean
  }>(),
  {
    modelValue: undefined,
    label: '',
    labelSize: '',
    required: false,
    options: () => [],
    optionAll: false,
    multiple: undefined,
    class: '',
    noCloseFocus: false
  }
)

defineOptions({ inheritAttrs: false })

const emit = defineEmits<{
  'update:modelValue': [value: M extends true ? string[] : string]
  change: [value: M extends true ? string[] : string]
}>()

const { t } = useI18n()

const EMPTY_VALUE = '__EMPTY__'
const toInternal = (v: string) => (v === '' ? EMPTY_VALUE : v)
const toExternal = (v: string) => (v === EMPTY_VALUE ? '' : v)

const root = ref<HTMLLabelElement>()

const items = computed<Option[]>(() =>
  props.optionAll
    ? [{ label: t(props.optionAll === true ? SELECT_REQUIRED_LABEL : props.optionAll), value: '' }, ...props.options]
    : props.options
)

const isAll = computed(() => {
  const value = props.modelValue
  return (
    Array.isArray(value) &&
    items.value.some(o => o.value === '') &&
    (value.some(v => String(v) === '') ||
      items.value.every(o => o.value === '' || value.some(v => String(v) === String(o.value))))
  )
})

const selectedLabel = computed(() =>
  Array.isArray(props.modelValue) && !isAll.value
    ? items.value
        .filter(o => (props.modelValue as (string | number)[]).some(v => String(v) === String(o.value)))
        .map(o => o.label)
        .join(', ')
    : (items.value.find(o => String(o.value) === (isAll.value ? '' : String(props.modelValue ?? '')))?.label ?? '')
)

const internalValue = computed(() =>
  isAll.value
    ? items.value.map(o => toInternal(String(o.value)))
    : Array.isArray(props.modelValue)
      ? props.modelValue.map(v => toInternal(String(v)))
      : props.modelValue !== undefined
        ? toInternal(String(props.modelValue))
        : undefined
)

watch(
  () => [props.modelValue, items.value] as const,
  ([value, options]) => {
    if (Array.isArray(value)) {
      const all = options.filter(o => o.value !== '').map(o => String(o.value))
      if (all.length && (value.some(v => String(v) === '') || (!value.length && all.length < options.length))) {
        emit('update:modelValue', all as never)
      }
      return
    }
    if (!props.multiple && (value === undefined || value === null || value === '') && options.length) {
      emit('update:modelValue', String(options[0].value) as never)
    }
  },
  { immediate: true }
)

const onUpdate = (v: string | string[]) => {
  if (Array.isArray(v)) {
    let vals = v.map(toExternal)
    if (items.value.some(o => o.value === '')) {
      vals = isAll.value === vals.includes('') ? vals.filter(o => o !== '') : []
      if (!vals.length) vals = items.value.filter(o => o.value !== '').map(o => String(o.value))
    }
    emit('update:modelValue', vals as never)
    emit('change', vals as never)
    root.value?.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  const val = toExternal(v)
  emit('update:modelValue', val as never)
  if (val !== String(props.modelValue ?? '')) {
    emit('change', val as never)
    root.value?.dispatchEvent(new Event('change', { bubbles: true }))
  }
}
</script>

<template>
  <div class="field-wrapper flex" :class="[breadth ? 'w-full' : 'w-fit']">
    <label
      ref="root"
      class="field field-select relative flex w-full items-center gap-1.5"
      :class="{ 'cursor-default': disabled, required }"
      :data-name="label"
      :data-selected="modelValue"
    >
      <i
        v-if="label"
        :style="labelSize && { width: labelSize }"
        class="w-(--label-w) shrink-0 text-right text-sm leading-3 font-bold not-italic in-[.required]:before:mr-0.5 in-[.required]:before:text-red-500 in-[.required]:before:content-['*']"
      >
        {{ label }}
      </i>
      <SelectRoot :model-value="internalValue" :multiple="multiple" :disabled="disabled" @update:model-value="onUpdate">
        <SelectTrigger
          :class="[
            'h-control-md inline-flex grow items-center justify-between gap-2 rounded-md border border-gray-300 bg-white pr-1 pl-2 focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:cursor-default disabled:bg-gray-200! disabled:text-gray-500 disabled:opacity-75',
            required ? 'bg-[#fff9f0]!' : '',
            selectedLabel ? 'text-gray-900' : 'text-gray-400',
            $props.class
          ]"
        >
          <span class="mr-2 grid min-w-0 text-left">
            <SelectValue class="overflow-hidden text-ellipsis whitespace-nowrap">{{ selectedLabel }}</SelectValue>
            <span
              v-for="option in items"
              :key="option.value"
              aria-hidden="true"
              class="invisible h-0 overflow-hidden whitespace-nowrap"
            >
              {{ option.label }}
            </span>
          </span>
          <icon-arrow-down />
        </SelectTrigger>
        <SelectPortal>
          <SelectContent
            position="popper"
            :side-offset="4"
            class="z-50 w-(--reka-select-trigger-width) min-w-max rounded-md border border-gray-200 bg-white shadow-lg"
            @close-auto-focus="(e: Event) => props.noCloseFocus && e.preventDefault()"
          >
            <SelectScrollUpButton class="flex items-center justify-center py-1 text-gray-500">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="m18 15-6-6-6 6" />
              </svg>
            </SelectScrollUpButton>
            <SelectViewport class="max-h-60 overflow-y-auto p-1">
              <SelectItem
                v-for="option in items"
                :key="option.value"
                :value="toInternal(option.value as string)"
                :disabled="option.disabled"
                class="relative flex cursor-pointer items-center rounded-sm px-2 py-1 pr-8 whitespace-nowrap outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-75 data-highlighted:bg-blue-50 data-highlighted:text-blue-700 data-[state=checked]:font-medium"
              >
                <SelectItemText>{{ option.label || '&nbsp;' }}</SelectItemText>
                <SelectItemIndicator class="absolute right-3 flex items-center">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="m20 6-11 11-5-5" />
                  </svg>
                </SelectItemIndicator>
              </SelectItem>
            </SelectViewport>
            <SelectScrollDownButton class="flex items-center justify-center py-1 text-gray-500">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </SelectScrollDownButton>
          </SelectContent>
        </SelectPortal>
      </SelectRoot>
    </label>

    <slot />
  </div>
</template>
