<script setup lang="ts">
import type { MenuLv2Item } from '../../types/core'
import Icon from './Icon.vue'

const props = defineProps<{
  label?: string
  variant?: 'primary' | 'secondary' | 'norm' | 'liner' | 'ghost' | 'united' | 'none'
  role?: 'access' | 'create' | 'delete' | ''
  type?: 'button' | 'submit' | 'reset'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  icon?: string
  iconSize?: number
  disabled?: boolean
}>()

defineEmits<{ click: [event: MouseEvent] }>()

const menu = inject<MenuLv2Item | undefined>('provided.menu', undefined)
const permitted = computed(() => !props.role || !menu || menu[props.role])

const el = ref<HTMLButtonElement>()

defineExpose({ focus: () => el.value?.focus() })
</script>

<template>
  <button
    v-if="permitted"
    ref="el"
    :disabled="disabled"
    :class="[
      'btn inline-flex items-center justify-center rounded font-medium whitespace-nowrap transition-colors focus-within:ring-2 focus-within:ring-blue-500 focus-visible:ring-2 focus-visible:outline-none disabled:border-gray-400 disabled:bg-gray-100 disabled:text-gray-500 disabled:opacity-50',
      {
        xs: 'px-1 text-[11px]',
        sm: 'h-control-sm px-1.5',
        md: 'h-control-md px-2',
        lg: 'h-12 px-3 text-base'
      }[size ?? 'md'],
      {
        create: 'border-primary-600 bg-primary-500 hover:bg-primary-600 border text-white',
        access: 'border-primary-600 bg-primary-500 hover:bg-primary-600 border text-white',
        delete: 'border border-gray-500 bg-white text-gray-900! hover:bg-gray-200!',
        '': ''
      }[role ?? ''],
      {
        primary: 'border-primary-600 bg-primary-500 hover:bg-primary-600 border text-white',
        secondary: 'border border-gray-500 bg-white text-gray-900 hover:bg-gray-200',
        norm: 'border border-gray-300 bg-white text-gray-500 hover:text-black',
        liner: 'border border-gray-300 bg-white/30 text-gray-500 hover:bg-gray-100',
        ghost: 'bg-primary-400 text-white hover:bg-[#07D]',
        united: '-ml-0.5 rounded-l-none border! border-gray-300! bg-white! px-2! text-gray-700! hover:bg-gray-200/70!',
        none: 'border-transparent! bg-transparent! text-gray-900! hover:bg-gray-300/50!'
      }[variant ?? 'primary'],
      [disabled ? 'cursor-not-allowed' : 'cursor-pointer']
    ]"
    :type="type ?? 'button'"
    @click="$emit('click', $event)"
  >
    {{ label }}<Icon v-if="icon" :name="icon" :size="iconSize" :class="{ 'non-label': label === undefined }" /><slot />
  </button>
</template>
