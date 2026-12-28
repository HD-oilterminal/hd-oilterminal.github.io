<script setup lang="ts">
import type { ClickData, GridBase, LocalTreeDataProvider, RowObject, TreeView } from 'realgrid'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import Select from '../../components/commons/Select.vue'
import { useRealGrid } from '../../composables/useRealGrid'
import type { GridEntry, TreeProps } from '../../types/core'
import Pagination from '../commons/Pagination.vue'
import { type SearchableGrid, useGrid } from './RealGridOptions'

const props = withDefaults(defineProps<TreeProps>(), {
  columns: () => ({}),
  rows: () => [],
  height: '100%',
  editable: false,
  checkable: false,
  expanded: false
})

const emits = defineEmits<{
  cellClicked: [clickData: ClickData, grid: GridBase]
  rowClicked: [row: RowObject, data: ClickData, grid: GridBase]
  cellDblclicked: [data: ClickData, grid: GridBase]
  rowDblclicked: [row: RowObject, data: ClickData, grid: GridBase]
  paging: [page: number]
  sizing: [size: number]
  itemChecked: [itemIndex: number, checked: boolean, grid: GridBase]
  itemAllChecked: [checked: boolean, grid: GridBase]
  ready: [core: TreeView, data: LocalTreeDataProvider]
}>()

const { resolveColumns } = useRealGrid()
const { treeish } = useGrid()
const { t } = useI18n()

let core: TreeView
let data: LocalTreeDataProvider

const container = ref<HTMLDivElement>()
const pageable = computed(() => {
  return !Array.isArray(props.rows) && // 배열 형태 &
    typeof props.rows.page === 'number' // page 속성 포함 및 숫자 타입 이면, 페이지처리 Ok
    ? props.rows
    : undefined
})

const excel = (filename?: string) => {
  core.exportGrid({
    type: 'excel',
    target: 'local',
    fileName: filename ?? props.title,
    done: () => console.info('Excel Export Done')
  })
}

watch(
  () => props.rows,
  rows => {
    data?.setNestedRows({ rows: Array.isArray(rows) ? rows : rows.list }, 'rows', props.treeColumnKey ?? '')
    if (props.expanded) core?.expandAll()
  }
)

onMounted(() => {
  ;({ grid: core, provider: data } = treeish(props.title, container.value, {
    ...props,
    columns: resolveColumns(props.columns)
  }))

  if (props.id) (globalThis.G ??= {})[props.id] = Object.assign(core, { provider: data }) as GridEntry

  if (props.expanded) core.expandAll()

  core.onItemChecked = (grid, itemIndex, checked) => {
    if (props.checkable === 'tree-group') {
      for (const row of data.getDescendants(core.getDataRow(itemIndex)) ?? []) {
        const parentChecked = core.isCheckedRow(data.getParent(row))
        if (parentChecked) core.checkRow(row, false, false, false)
        core.setCheckableOfRow(row, !parentChecked)
      }
    }
    emits('itemChecked', itemIndex, checked, grid)
  }

  core.onItemAllChecked = (grid, checked) => emits('itemAllChecked', checked, grid)

  const click = (grid: GridBase, value: ClickData) => {
    emits('cellClicked', value, grid)

    if (value.dataRow != undefined) {
      emits('rowClicked', data.getJsonRow(value.dataRow), value, grid)
    }
  }

  core.onCellClicked = click

  const dblclick = (grid: GridBase, value: ClickData) => {
    if (value.dataRow != undefined) grid.showEditor(true)

    emits('cellDblclicked', value, grid)

    if (value.dataRow != undefined) emits('rowDblclicked', data.getJsonRow(value.dataRow), value, grid)
  }

  core.onCellDblClicked = dblclick

  core.onKeyDown = (grid, event) => {
    const action = { Enter: event.metaKey || event.ctrlKey ? click : dblclick, F2: dblclick }[event.key]
    if (!action || grid.isEditing()) return true

    const { column, fieldIndex, ...current } = grid.getCurrent()
    if (current.dataRow == undefined || current.dataRow < 0) return true

    action(grid, { field: fieldIndex, column: typeof column === 'string' ? column : column?.name, ...current })
    return false
  }

  core.onKeyUp = (grid, event) => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key) || grid.isEditing() || props.nonSelectMovable) return

    const { column, fieldIndex, ...current } = grid.getCurrent()
    if (current.dataRow == undefined || current.dataRow < 0) return

    emits(
      'rowClicked',
      data.getJsonRow(current.dataRow),
      { field: fieldIndex, column: typeof column === 'string' ? column : column?.name, ...current },
      grid
    )
  }

  const contextMenus = Object.keys(props.contextMenu ?? {}).map(label => ({ label, name: 'custom:' + label }))
  core.setContextMenu([
    ...(contextMenus.length ? [...contextMenus, { label: '-' }] : []),
    { label: t('검색'), name: 'search' },
    { label: t('엑셀 다운로드'), name: 'excel' },
    { label: '-' },
    { label: t('선택 복사'), name: 'copy' },
    { label: t('틀고정'), name: 'freeze' },
    { label: t('틀고정 해제'), name: 'unfreeze' }
  ])

  core.onContextMenuItemClicked = (grid, menu, cell) => {
    if (menu.name?.startsWith('custom:')) {
      props.contextMenu?.[menu.name.slice(7)]?.(
        cell.dataRow != undefined ? data.getJsonRow(cell.dataRow) : undefined,
        cell,
        grid
      )
    } else if (menu.name === 'excel') excel()
    else if (menu.name === 'copy') core.copyToClipboard(core.getSelection())
    else if (menu.name === 'search') (core as SearchableGrid).onSearching()
    else if (menu.name === 'freeze') {
      core.setFixedOptions({ colCount: core.getColumnNames(true, false).indexOf(cell.column ?? '') })
    } else if (menu.name === 'unfreeze') {
      core.setFixedOptions({ colCount: 0 })
    }
  }

  emits('ready', core, data)
})

onBeforeUnmount(() => {
  if (props.id) delete globalThis.G?.[props.id]

  data?.clearRows()
  core?.destroy()
})

defineExpose({
  get core() {
    return core
  },
  get data() {
    return data
  },
  remove() {
    let target = core.getCheckedRows(true)
    if (!target.length) target = core.getSelectedRows()

    if (target.length) data.removeRows(target, true)
  }
})
</script>

<template>
  <div class="realgrid-wrapper" :style="{ width: '100%', height }">
    <div ref="container" class="realgrid-container" />
    <div v-if="pageable" class="realgrid-pagination">
      <Pagination
        :model-value="pageable.page"
        :items-per-page="1"
        :total="pageable.total_page"
        @update:model-value="emits('paging', $event)"
      />
      <Select
        v-if="size"
        class="ml-4 p-3.75"
        :options="
          Array.from(new Set([size, 20, 50, 100]))
            .sort((a, b) => a - b)
            .map(i => ({ label: '' + i, value: '' + i }))
        "
        :model-value="size"
        @update:model-value="v => emits('sizing', Number(v))"
      />
    </div>
    <div v-else-if="occupyEmptyPagination" class="realgrid-pagination h-9" />
  </div>
</template>
