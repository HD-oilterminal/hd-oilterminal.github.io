<script setup lang="ts">
import { ref } from 'vue'

import { state } from '../../composables/useAlert'
import Button from '../commons/Button.vue'
import Icon from '../commons/Icon.vue'

let previousGrid: any

const btnRef = ref()
const isExpanded = ref(false)
const visible = ref(false)

watch(state, state => {
  if (state) {
    if (window._grid && document.activeElement?.closest('.rg-grid')) {
      previousGrid = window._grid
      delete window._grid
    }

    isExpanded.value = false
    visible.value = true
    nextTick().then(() => btnRef.value?.focus())
  }
})

const onConfirm = (clicked?: boolean) => {
  if (!state.value) return
  if (state.value?.readonly && !clicked) return

  visible.value = false
}

const onAfterLeave = () => {
  state.value?.resolve()
  state.value = null

  if (previousGrid) {
    previousGrid.setFocus()
  }
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === 'Escape') onConfirm()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="alert-fade" @after-leave="onAfterLeave">
      <div v-if="state && visible" class="fixed inset-0 z-9999 flex items-center justify-center" @keydown="onKeydown">
        <div class="absolute inset-0 bg-black/40" @click="onConfirm()" />

        <div
          class="relative z-10 flex max-h-[80vh] w-100 flex-col overflow-hidden rounded-2xl bg-white px-4 pt-6 pb-4 shadow-2xl"
          @click.stop
        >
          <div class="shrink-0">
            <div class="mb-5 flex justify-center">
              <div
                class="flex h-12 w-12 items-center justify-center rounded-full"
                :class="state.icon ? state.iconClass || 'bg-gray-100 text-black' : 'bg-red-50'"
              >
                <Icon v-if="state.icon" :name="state.icon" :size="40" />
                <svg v-else class="h-10 w-10" viewBox="0 0 40 40" fill="none">
                  <circle cx="20" cy="20" r="18" fill="#FEE2E2" stroke="#EF4444" stroke-width="1.5" />
                  <path d="M14 14L26 26M26 14L14 26" stroke="#EF4444" stroke-width="2.5" stroke-linecap="round" />
                </svg>
              </div>
            </div>

            <!-- h3 v-if="state.title" class="mb-2 text-center text-lg text-gray-500">
              {{ state.title }}
            </h3 -->

            <p
              class="text-center leading-relaxed font-black tracking-normal whitespace-pre-wrap text-gray-900"
              v-html="state.message"
            />
          </div>

          <div v-if="state.detail" class="mt-3 flex min-h-0 flex-col" :class="isExpanded ? 'flex-1' : 'shrink-0'">
            <pre
              class="h-10 rounded-lg bg-gray-50 px-3 py-2.5 text-sm leading-relaxed tracking-normal whitespace-pre-wrap text-gray-600"
              :class="isExpanded ? 'min-h-0 flex-1 overflow-y-auto' : 'line-clamp-1 overflow-hidden'"
              v-html="state.detail"
            />
            <button
              class="m-2 shrink-0 cursor-pointer text-right text-sm text-blue-500 transition-colors hover:text-blue-700"
              @click="isExpanded = !isExpanded"
            >
              {{ $t(isExpanded ? '접기' : '펼치기') }}
            </button>
          </div>

          <div class="mt-6 shrink-0 text-center">
            <Button
              ref="btnRef"
              :label="state.confirmLabel || $t('확인')"
              variant="primary"
              class="w-[92%] py-4"
              @click="onConfirm(true)"
            />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<!--suppress CssUnusedSymbol -->
<style scoped>
.alert-fade-enter-active,
.alert-fade-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}

.alert-fade-enter-from,
.alert-fade-leave-to {
  opacity: 0;
  transform: scale(0.95);
}
</style>
