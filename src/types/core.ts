import type {
  CellEditor,
  CellIndex,
  CellLayoutColumnItem,
  ClickData,
  ColumnLayoutDirection,
  ColumnStyleObject,
  ColumnSummaryStyleObject,
  GridBase,
  GridCell,
  GridView,
  LocalDataProvider,
  LocalTreeDataProvider,
  RowObject,
  TreeView,
  ValueType
} from 'realgrid'
import type { useI18n } from 'vue-i18n'

export interface Code {
  key: string
  name: string
  english?: string
  order?: number
  ref1?: string
  ref2?: string
  ref3?: string
  ref4?: string
  ref5?: string
  ref6?: string
  ref7?: string
  ref8?: string
}

export type Codes = Record<string, Code[]>

export type CodeSystem = ReturnType<typeof codeSystem>

export type Translator = ReturnType<typeof useI18n>['t']

export interface GridProps {
  /**
   * 그리드 제목 (엑셀 다운로드 파일명으로 사용)
   */
  title: string
  columns: Columns | ArrayColumns
  id?: string
  rows?: Rows | PagedRows
  height?: string
  /**
   * 'tree-group': 분기점의 체크에 따라 직계 자식 `checked=false, disabled`
   * 'radio': 한 행만 선택(라디오 버튼)
   */
  checkable?: boolean | 'tree-group' | 'headless' | 'radio'
  editable?: boolean
  groupable?: boolean
  /**
   * 그리드 행번호 표시
   */
  numberable?: boolean
  /**
   * 상태바 숨김 (editable 에서도 숨김)
   */
  stateInvisible?: boolean
  /**
   * 상태바 보임 (editable 아니어도 보임)
   */
  stateVisible?: boolean
  headerHeight?: number
  fixed?: Fixed
  excel?: GridExcel
  contextMenu?: Record<string, (row: RowObject | undefined, cell: ClickData, grid: GridBase) => void>
  /**
   * 페이지당 표출되는 행의 개수
   */
  size?: number
  /**
   * 페이지 정보가 없을 때도 페이지네이션 자리(높이)만 차지
   */
  occupyEmptyPagination?: boolean
  /**
   * 위/아래 방향키로 선택없이 행 이동 가능
   */
  nonSelectMovable?: boolean
}

export type Row = RowObject
export type Rows = Row[]

export type PagedRows = {
  totalCount: number
  total_page: number
  page: number
  size?: number
  list: Rows
}

// 그리드/트리를 교집합으로 선언해 G[id] 에서 캐스팅 없이 양쪽 메서드를 쓸 수 있게 한다 (대입 지점에서 as GridEntry)
export type GridEntry = GridView &
  TreeView & {
    provider: LocalDataProvider & LocalTreeDataProvider
  }

export type GridExcel = { bridge: Function; get: (filename?: string | undefined | null, rows?: Rows) => void }

export interface Fixed {
  column?: number
  row?: number
}

export interface TreeProps extends GridProps {
  treeColumnKey?: string
  expanded?: boolean
}

export interface ColumnHeader {
  template?: string
  values?: Record<string, string>
  templateEvents?: Array<{
    selector: string
    event: Record<string, (event: Event) => void>
  }>
}

export type ColumnOption = [label: string, value: string] | Option

export interface Column {
  key?: string
  width?: number
  type?: ValueType | string
  json?: boolean
  header?: ColumnHeader | string | string[]
  visible?: boolean
  editable?: boolean
  editor?: CellEditor
  styleName?: string
  code?: string
  codeFilter?: (code: Code) => boolean
  options?: (ColumnOption | any)[]
  values?: string[]
  labels?: string[]
  align?: 'left' | 'right' | 'center'
  numberFormat?: string
  prefix?: string
  suffix?: string
  renderer?: Record<string, unknown>
  icon?: string | ((value?: any) => string)
  iconWithValue?: boolean
  displaying?: (value: any, cell: CellIndex, grid: GridBase) => any

  /**
   * 그룹핑(groupable) 시 그룹 푸터에 표시할 요약 값.
   * 'sum' | 'avg' 또는 그룹에 속한 행들을 받아 직접 계산하는 함수.
   * displaying 이 지정돼 있으면 계산 결과에도 동일하게 적용
   */
  summary?: 'sum' | 'avg' | ((rows: Rows) => any)
  styling?: (cell: GridCell, grid: GridBase) => string | ColumnStyleObject | ColumnSummaryStyleObject | undefined

  /**
   * 셀 병합
   *
   * sample:
   * <pre>
   * spanning: (index: number, grid: GridBase, item: CellLayoutColumnItem) => {
   *   return (grid as TreeView).getParent(index) === -1 ? 2 : 1
   * }
   * </pre>
   *
   * @return {number} - 값 만큼 셀 병합
   */
  spanning?: (index: number, grid: GridBase, item: CellLayoutColumnItem) => number

  /**
   * "Y", "N" 선택옵션
   */
  yesOrNo?: boolean
}

export interface ColumnGroup {
  header?: string | string[] | ColumnHeader
  direction?: ColumnLayoutDirection
  /**
   * 하위 컬럼 헤더 숨김 여부 (기본 false)
   */
  hideChildHeaders?: boolean
  subColumns: Record<string, Column>
}

export type Columns = Record<string, Column | ColumnGroup>

export type ArrayColumns = [string, (string | string[] | ColumnHeader)?, Column?][]

export interface Option {
  label: string
  value?: string | number
  disabled?: boolean
}

type OptionLabel = string
type OptionValue = string
export type OptionArray = [OptionLabel, OptionValue]

export interface TabItem extends Option {
  count?: number
}

export type Checked = boolean | 'indeterminate' | 'Y' | 'N' | string

export interface MenuLv1Item {
  menu_id: string
  menu_nm: string
  menu_nm_eng?: string
  dsply_ordr: number
  icon_nm?: string
}

export interface MenuLv2Item extends Record<string, unknown> {
  menu_id: string
  upper_menu_id: string
  menu_nm: string
  menu_nm_eng?: string
  page_url: string
  controller_url: string
  dsply_ordr: number
  access?: boolean
  create?: boolean
  delete?: boolean
}
