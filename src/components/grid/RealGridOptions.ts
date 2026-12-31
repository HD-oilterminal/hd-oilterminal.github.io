import {
  type CellIndex,
  type CellLayoutColumnItem,
  type CellLayoutHeader,
  ColumnLayoutDirection,
  type ColumnObject,
  type ConfigObject,
  type DataColumn,
  type DataFieldInput,
  DataProviderBase,
  type DropDownCellEditor,
  GridBase,
  type GridCell,
  GridFitStyle,
  type GridItem,
  GridView,
  HandleVisibility,
  type LiteralColumn,
  LocalDataProvider,
  LocalTreeDataProvider,
  RowMaskType,
  SelectionMode,
  SelectionStyle,
  type SeriesColumn,
  TreeExpanderIconStyle,
  TreeView,
  ValueType
} from 'realgrid'
import { useI18n } from 'vue-i18n'

import type { Column, ColumnGroup, ColumnHeader, GridProps, Row, TreeProps } from '../../types/core'

declare module 'realgrid' {
  interface GridBase {
    /**
     * 그리드의 기본 `.clearCurrent()` 의 선택 행이 있을 때만 해제
     * (행 선택 없이 실행하면 오류 발생으로 확장)
     */
    resetCurrent(): void

    /**
     * 현재 선택된 행의 데이터를 반환 (선택된 행이 없으면 `undefined`)
     */
    getCurrentRowData(): Row | undefined

    /**
     * 데이터 프로바이더의 전체 행 데이터를 반환 (필터/정렬과 무관, 트리는 하위 행이 `rows` 로 중첩)
     */
    getAllRowData(): Row[]

    /**
     * 체크된 행들의 데이터를 반환 (트리는 접힌 하위 행도 포함)
     */
    getCheckedRowData(): Row[]
  }

  interface TreeView {
    /**
     * 펼쳐진 행이 하나라도 있으면 전체 접기, 없으면 전체 펼치기
     */
    expandToggle(): void
  }
}

GridBase.prototype.resetCurrent = function (this: GridBase, dataRow = -1) {
  if (dataRow > -1) this.setCurrent({ dataRow })
  else if ((this.getCurrent().itemIndex ?? -1) > -1) this.clearCurrent()
}

GridBase.prototype.getCurrentRowData = function (this: GridBase, dataRow = this.getCurrent().dataRow ?? -1) {
  return dataRow < 0 ? undefined : this.getDataSource().getJsonRow(dataRow)
}

GridBase.prototype.getAllRowData = function (this: GridBase) {
  const provider = this.getDataSource()
  return (provider instanceof LocalTreeDataProvider ? provider.getJsonRows(-1, true) : provider.getJsonRows()) as Row[]
}

GridBase.prototype.getCheckedRowData = function (this: GridBase) {
  const provider = this.getDataSource()
  const checked = this instanceof TreeView ? this.getCheckedRows(false) : (this as GridBase as GridView).getCheckedRows()
  return checked.map(row => provider.getJsonRow(row) as Row)
}

TreeView.prototype.expandToggle = function (this: TreeView) {
  for (let i = this.getItemCount(); i--; ) if (this.getModel(i, true).expanded) return this.collapseAll()
  this.expandAll()
}

export type ColumnType = DataColumn | SeriesColumn | LiteralColumn | ConfigObject | string

export type SearchableGrid<G extends GridBase = GridView | TreeView> = G & {
  onSearching: () => void
}

export type TreeGridItem = GridItem & { parentIndex: number }

export type SearchPosition = { x: number; y: number }

const compare = (v1: string, v2: string, caseSensitive: boolean, partialMatch: boolean) => {
  let s1 = String(v1 ?? '')
  let s2 = v2 == null ? '' : String(v2)
  if (!s1 && !s2) return true
  if (!s1 || !s2) return false
  if (!caseSensitive) {
    s1 = s1.toLowerCase()
    s2 = s2.toLowerCase()
  }
  return partialMatch ? s2.indexOf(s1) >= 0 : s1 === s2
}

// lookup 컬럼(values/labels)은 그리드 생성 시 고정이므로 최초 검색 때 한 번만 만들어 그리드별로 캐시
const labelMapsCache = new WeakMap<GridBase, Map<string, Map<string, string>>>()

export const YN = { values: ['Y', 'N'], labels: ['Y', 'N'] }

const getLabelMaps = (grid: GridBase, fields: string[]) => {
  let labelMaps = labelMapsCache.get(grid)
  if (!labelMaps) {
    // compareCallback 이 넘겨주는 fieldName 은 소문자로 정규화되므로 키도 소문자로 맞춘다
    labelMaps = new Map()
    for (const fieldName of fields) {
      const { values, labels } = grid.columnByField(fieldName) ?? {}
      if (values?.length && labels?.length) {
        labelMaps.set(fieldName.toLowerCase(), new Map(values.map((v, i) => [String(v), labels[i] ?? String(v)])))
      }
    }
    labelMapsCache.set(grid, labelMaps)
  }
  return labelMaps
}

/**
 * 그리드 내부 검색. labels/values 로 표현되는 lookup 컬럼은 value 대신 label 로 검색
 * @param grid
 * @param provider
 * @param value
 * @param reverse
 * @param position 검색 시작 위치. x 는 fields 배열 내 인덱스. 생략 시 현재 포커스 셀 (다음/이전 셀부터 검색)
 * @param fields 검색 대상 필드. 생략 시 전체 필드
 * @returns 검색된 셀의 위치 (x 는 fields 배열 내 인덱스). 없으면 undefined
 */
export const searchGrid = (
  grid: GridBase,
  provider: DataProviderBase,
  value: string = '',
  reverse: boolean = false,
  position?: SearchPosition,
  fields: string[] = provider.getFieldNames()
): SearchPosition | undefined => {
  if (!value) return

  const current = grid.getCurrent()
  const start = position ?? {
    x: fields.findIndex(f => f.toLowerCase() === current.fieldName?.toLowerCase()),
    y: current.itemIndex ?? -1
  }

  // 다음/이전 셀부터 검색. 범위를 벗어난 행/필드 넘김과 wrap 은 realgrid(2.10.2+)가 처리
  const labelMaps = getLabelMaps(grid, provider.getFieldNames())
  const result = grid.searchCell({
    fields,
    value,
    startIndex: start.y,
    startFieldIndex: start.x + (reverse ? -1 : 1),
    wrap: true,
    caseSensitive: false,
    partialMatch: true,
    reverse,
    compareCallback: (v1, v2, caseSensitive, partialMatch, _dataRow, fieldName) =>
      compare(v1, labelMaps.get(fieldName)?.get(String(v2)) ?? v2, caseSensitive, partialMatch)
  })

  if (result != null) {
    grid.setCurrent(result)
    return { x: fields.findIndex(f => f === result.fieldName), y: result.itemIndex ?? -1 }
  }

  return undefined
}

//
export const useGrid = () => {
  return {
    gridish: (title: string, container?: HTMLDivElement, props?: GridProps) => _gridish(title, container, props),
    treeish: (title: string, container?: HTMLDivElement, props?: TreeProps) => _treeish(title, container, props)
  }
}

export const useGridSearch = () => {
  console.log('gridSearch')
}

const _treeish = (title: string, container?: HTMLDivElement, props?: TreeProps) => {
  if (!container) throw new Error('Container is required!')

  return generate(title, new TreeView(container, false, { title }), new LocalTreeDataProvider(false), props!) as {
    grid: TreeView
    provider: LocalTreeDataProvider
  }
}

const _gridish = (title: string, container?: HTMLDivElement, props?: GridProps) => {
  if (!container) throw new Error('Container is required!')

  return generate(title, new GridView(container, false, { title }), new LocalDataProvider(false), props!) as {
    grid: GridView
    provider: LocalDataProvider
  }
}

const generate = (
  title: string,
  grid: GridView | TreeView,
  provider: LocalDataProvider | LocalTreeDataProvider,
  props: GridProps | TreeProps
): {
  grid: GridBase
  provider: DataProviderBase
} => {
  const { t } = useI18n()

  const entries = Object.entries(props.columns) as Array<[string, Column | ColumnGroup]>

  // top-level columns + all group children merged into dataColumns
  const dataColumns: Record<string, Column> = {}
  for (const [key, entry] of entries) {
    if ('subColumns' in entry) {
      Object.assign(dataColumns, (entry as ColumnGroup).subColumns)
    } else {
      dataColumns[key] = entry as Column
    }
  }

  provider.setFields(fieldsAdaptor(dataColumns))

  const rows = (Array.isArray(props.rows) ? props.rows : props.rows?.list) ?? []

  if (provider instanceof LocalTreeDataProvider) {
    const treeColumnKey = (props as TreeProps).treeColumnKey ?? ''
    provider.setNestedRows({ rows }, 'rows', treeColumnKey)
  } else {
    provider.setRows(rows)
  }

  grid.setColumns(columnsAdapter(dataColumns, props.editable))
  const hasEditor = Object.values(dataColumns).some(column => column.editor)
  grid.setEditOptions({ editable: props.editable || hasEditor, checkable: true, commitByCell: true, enterToNextCell: false })
  grid.setCheckBar({
    visible: !!props.checkable,
    showAll: props.checkable !== 'headless' && props.checkable !== 'radio',
    exclusive: props.checkable === 'radio'
  })
  grid.setDisplayOptions({
    showTooltip: true,
    tooltipEllipsisOnly: true,
    fitStyle: GridFitStyle.EVEN,
    selectionMode: SelectionMode.EXTENDED,
    selectionStyle: SelectionStyle.BLOCK,
    rowFocusType: RowMaskType.ROW,
    rowHeight: 28
  })
  grid.setFilteringOptions({ handleVisibility: HandleVisibility.HIDDEN })
  grid.setCopyOptions({ copyDisplayText: true, singleMode: false })
  grid.setPasteOptions({ convertLookupLabel: true })
  grid.setFooter({ visible: false })
  grid.setDataSource(provider)
  grid.setFixedOptions({ colCount: props.fixed?.column ?? 0, rowCount: props.fixed?.row ?? 0 })
  grid.setRowIndicator({ visible: props.numberable ?? false })
  grid.setStateBar({ visible: (!!props.editable && !props.stateInvisible) || props.stateVisible, errorVisible: true })
  grid.onContextMenuItemClicked = (_grid, menu, data) => {
    if (menu.name === 'excel') {
      _grid.exportGrid({ type: 'excel', target: 'local', fileName: title })
    } else if (data.dataRow !== undefined && menu.name === 'restore') {
      provider.restoreUpdatedRows(data.dataRow)
    }
  }

  if (entries.some(([, e]) => 'subColumns' in e)) {
    const spanningColumns: Array<{ key: string; spanning: NonNullable<Column['spanning']> }> = []

    grid.setColumnLayout(
      entries.map(([key, entry]) => {
        if ('subColumns' in entry) {
          const group = entry as ColumnGroup
          return {
            name: key,
            header: composeHeader(group.header),
            direction: group.direction ?? ColumnLayoutDirection.HORIZONTAL,
            hideChildHeaders: group.hideChildHeaders ?? true,
            items: Object.entries(group.subColumns).map(([childKey, childCol]) => {
              if (childCol.spanning)
                spanningColumns.push({
                  key: childKey,
                  spanning: (index, grid, item) => {
                    return childCol.spanning!(index, grid, item)
                  }
                })
              return childKey
            })
          }
        }

        if (entry.spanning) spanningColumns.push({ key, spanning: entry.spanning })

        return key
      })
    )

    for (const { key, spanning } of spanningColumns) {
      const colLayout = grid.layoutByColumn(key)
      if (colLayout)
        colLayout.spanCallback = (grid: GridBase, item: CellLayoutColumnItem, index: number) => {
          return spanning(index, grid, item)
        }
    }

    grid.header.height = 40
  }

  grid.header.height = (props.headerHeight ?? grid.header.height) || 30

  if (props.groupable && grid instanceof GridView) {
    grid.groupPanel.visible = true
  }

  if (grid instanceof TreeView && grid.treeOptions) {
    grid.treeOptions.expanderIconStyle = TreeExpanderIconStyle.SQUARE
    grid.treeOptions.iconVisible = false
  }

  const { searcher, dispose } = generateSearcher(grid, provider, t)
  const destroy = grid.destroy.bind(grid)

  return {
    grid: Object.assign(grid, {
      onSearching: () => {
        searcher.classList.remove('hidden')
      },
      destroy: () => {
        dispose()
        destroy()
      }
    }),
    provider
  }
}

const generateSearcher = (
  grid: GridBase,
  provider: LocalDataProvider | LocalTreeDataProvider,
  t: ReturnType<typeof useI18n>['t']
) => {
  const searcher = document.createElement('div')
  searcher.classList.add('realgrid-searcher', 'hidden')
  const input = document.createElement('input')
  input.setAttribute('placeholder', `${t('검색어')} Enter`)
  searcher.append(input)
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = t('닫기')
  searcher.append(button)

  const container = grid.getContainer()
  container.after(searcher)

  button.addEventListener('click', () => {
    searcher.classList.add('hidden')
    grid.setFocus()
  })

  input.addEventListener('keydown', e => {
    const { key, composed, shiftKey: reverse } = e

    if ('Enter' === key && composed) {
      e.preventDefault()
      e.stopPropagation()
      searchGrid(grid, provider, input.value, reverse)
    } else if ('Escape' === key) {
      e.preventDefault()
      e.stopPropagation()
      button.click()
    }
  })

  const onKeydown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && 'f' === e.key.toLowerCase()) {
      searcher.classList.remove('hidden')
      searcher.querySelector('input')?.focus()

      e.preventDefault()
      e.stopPropagation()
    }
  }
  container.addEventListener('keydown', onKeydown)

  return {
    searcher,
    dispose: () => {
      container.removeEventListener('keydown', onKeydown)
      searcher.remove()
    }
  }
}

const columnsAdapter = (columns: Record<string, Column>, editable?: boolean): ColumnType[] => {
  return Object.keys(columns).map(key => {
    const column = columns[key]
    const def: ColumnType = {
      name: column.key || key,
      fieldName: key,
      width: column.width,
      type: column.type ?? ValueType.TEXT,
      editable: column.editable ?? (column.editor ? true : (editable ?? false)),
      visible: column.visible ?? true
    }

    if (column.editor) def.editor = column.editor
    if (column.type === ValueType.NUMBER) column.align = 'right'
    if (column.yesOrNo) {
      column.values = ['Y', 'N']
      column.labels = ['Y', 'N']
    }

    if (column.header) {
      if (Array.isArray(column.header)) {
        def.header = {
          template: (column.header as string[]).slice(1).reduce((a, b) => a + `<i>${b ?? ''}</i>`, column.header[0] ?? ''),
          values: column.header
        }
      } else {
        def.header = typeof column.header === 'string' ? { text: column.header } : column.header
      }
    }

    if (column.styleName) def.styleName = column.styleName
    if (column.align) def.styleName = `${def.styleName ?? ''} rg-data-cell-${column.align}`

    if (column.options) {
      column.labels = column.options.map(o => o[0])
      column.values = column.options.map(o => o[1])
    }
    if (column.values?.length) {
      def.values = column.values
      def.labels = column.labels
      def.lookupDisplay = true
      if (def.editable) {
        def.editor = { type: 'dropdown' }
        def.editButtonVisibility = 'always'
      }
    }

    if (def.editor?.type === 'dropdown') {
      def.editor = {
        type: 'dropdown',
        domainOnly: true,
        textReadOnly: true,
        dropDownWhenClick: false,
        dropDownWhenEnter: true,
        ...column.editor
      } as DropDownCellEditor
    }

    if (column.icon) {
      def.renderer = {
        type: 'html',
        callback: (_: unknown, model: any) =>
          `<span class="rg-cell-icon material-symbols-outlined">${typeof column.icon === 'function' ? column.icon(model?.value) : column.icon}</span>${column.iconWithValue ? model?.value : ''}`
      }
    }
    if (column.renderer) def.renderer = column.renderer

    if (column.summary) {
      const { summary, displaying } = column
      def.groupFooter = {
        styleName: def.styleName,
        valueCallback: (grid: GridBase, col: { fieldName: string }, _index: number, group: { rows: number[] }) => {
          const provider = grid.getDataSource() as LocalDataProvider
          const rows = group.rows.filter(row => row !== -1)

          let value: unknown
          if (typeof summary === 'function') {
            value = summary(rows.map(row => provider.getJsonRow(row)))
          } else {
            const sum = rows.reduce((acc, row) => acc + (Number(provider.getValue(row, col.fieldName)) || 0), 0)
            value = summary === 'avg' ? (rows.length ? sum / rows.length : 0) : sum
          }
          return displaying ? displaying(value, undefined as unknown as CellIndex, grid) : value
        }
      }
    }

    if (column.displaying) {
      const displaying = column.displaying
      def.displayCallback = (_: GridBase, __: CellIndex, ___: unknown) => {
        return displaying(___, __, _)
      }
    }
    if (column.styling) {
      const styling = column.styling
      def.styleCallback = (_: GridBase, __: GridCell) => styling(__, _)
    }
    if (column.prefix) def.prefix = column.prefix
    if (column.suffix) def.suffix = column.suffix
    if (column.type === ValueType.NUMBER) {
      if (!column.displaying) {
        const fmt = column.numberFormat ?? '#,##0'
        const formatter = new Intl.NumberFormat(undefined, {
          maximumFractionDigits: fmt.includes('.') ? fmt.split('.')[1]?.replace(/[^0#]/g, '').length : 0,
          minimumFractionDigits: fmt.includes('.') ? (fmt.split('.')[1]?.match(/0/g)?.length ?? 0) : 0,
          useGrouping: fmt.includes(',')
        })
        def.displayCallback = (_: GridBase, __: CellIndex, value: unknown) => {
          if (value === null || value === undefined || value === '') return value as string
          const n = Number(value)
          return isNaN(n) ? String(value) : formatter.format(n)
        }
      }
    }

    return def
  })
}

const fieldsAdaptor = (columns: Record<string, Column>): DataFieldInput[] => {
  return Object.keys(columns).map(key => {
    return {
      fieldName: key,
      dataType: columns[key].json ? ValueType.OBJECT : ValueType.TEXT,
      displayCallback: columns[key].displaying,
      nullValue: '',
      defaultValue: ''
    }
  })
}

const composeHeader = (header: ColumnHeader | string | string[] = ''): CellLayoutHeader | ColumnObject => {
  if (typeof header === 'string') return { text: header as string }

  if (Array.isArray(header)) {
    return {
      template: (header as string[]).slice(1).reduce((a, b) => a + `<i>${b ?? ''}</i>`, header[0] ?? ''),
      values: header
    }
  }

  return header
}
