<script setup lang="ts">
import 'quill/dist/quill.snow.css'
import 'quill-table-up/index.css'
import 'quill-table-up/table-creator.css'

import Quill from 'quill'
import TableUp, {
  defaultCustomSelect,
  TableAlign,
  TableMenuContextmenu,
  TableResizeLine,
  TableResizeScale,
  TableSelection,
  TableVirtualScrollbar
} from 'quill-table-up'
import { onMounted, ref, watch } from 'vue'

const props = defineProps<{ rows?: number | 'auto'; readonly?: boolean; placeholder?: string }>()

const model = defineModel<string>()
const el = ref<HTMLElement>()
let quill: Quill

class StickyTableAlign extends TableAlign {
  override update() {
    const box = this.alignBox
    const base = box?.offsetParent
    const wrapper = this.tableWrapperBlot?.domNode
    if (!box || !base || !this.tableBlot || !wrapper) return
    if (this.tableBlot.full || this.tableBlot.domNode.offsetWidth >= this.quill.root.offsetWidth) return this.hide()

    const origin = base.getBoundingClientRect()
    const rect = wrapper.getBoundingClientRect()
    const above = rect.top - origin.top - box.offsetHeight - 16
    const top = Math.min(Math.max(above, 4), rect.bottom - origin.top - box.offsetHeight)
    const left = rect.left - origin.left + (rect.width - box.offsetWidth) / 2

    Object.assign(box.style, { left: `${left}px`, top: `${top}px` })
  }
}

onMounted(() => {
  Quill.register({ [`modules/${TableUp.moduleName}`]: TableUp }, true)

  quill = new Quill(el.value!, {
    theme: 'snow',
    readOnly: props.readonly,
    modules: {
      toolbar: [
        ['bold', 'italic', 'underline'],
        [{ color: [] }, { background: [] }],
        [{ list: 'ordered' }, { list: 'bullet' }],
        [{ [TableUp.toolName]: [] }],
        ['clean']
      ],
      [TableUp.moduleName]: {
        customSelect: defaultCustomSelect,
        fullSwitch: false,
        modules: [
          { module: TableVirtualScrollbar },
          { module: StickyTableAlign },
          { module: TableResizeLine },
          { module: TableResizeScale },
          { module: TableSelection },
          { module: TableMenuContextmenu }
        ]
      }
    }
  })

  if (model.value) quill.clipboard.dangerouslyPasteHTML(model.value, 'silent')

  quill.on('text-change', () => {
    model.value = quill.getText().trim() ? quill.root.innerHTML : ''
  })
})

watch(
  () => props.readonly,
  value => quill?.enable(!value)
)

watch(model, value => {
  if (!quill || (value ?? '') === quill.root.innerHTML) return

  quill.setContents(quill.clipboard.convert({ html: value ?? '' }), 'silent')
})
</script>

<template>
  <div class="texteditor w-64" :class="{ readonly }" @click.capture.prevent>
    <div ref="el" :style="rows === 'auto' ? { height: '100%' } : { height: `calc(${rows ?? 3} * 1rem + 24px)` }">
      <p v-if="$props.placeholder" class="bg-gray-200 p-2 text-center">{{ $props.placeholder }}</p>
    </div>
    <textarea :value="model" tabindex="-1" aria-hidden="true" @focus="quill?.focus()" />
  </div>
</template>

<style>
.texteditor {
  flex: 1;
  position: relative;

  &:hover .ql-toolbar.ql-snow,
  &:focus-within .ql-toolbar.ql-snow {
    opacity: 1;
  }

  &.readonly .ql-toolbar.ql-snow {
    display: none;
  }

  .ql-toolbar.ql-snow {
    border: 0;
    padding: 0;
    opacity: 0.4;

    .ql-formats {
      margin-right: 0;
    }

    & + .ql-container.ql-snow {
      border: 1px solid var(--color-gray-300);
      border-radius: var(--radius-md);
    }
  }
}

.texteditor textarea {
  position: absolute;
  inset: auto 0 0 0;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>
