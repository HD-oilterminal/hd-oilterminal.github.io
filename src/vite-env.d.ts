/// <reference types="vite/client" />

interface Window {
  _grid: any
  _session_time: number
}

declare var G: Record<string, import('./types/core').GridEntry>
