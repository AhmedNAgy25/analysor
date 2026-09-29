import { create } from 'zustand'
import type { StoreState, HarFile, Tab } from './types'
import { createFileSlice } from '../features/ingest/state/fileSlice'
import { createUISlice } from '../features/shell/state/uiSlice'
import { createFilterSlice } from '../features/requests/state/filterSlice'
import type { FilterState } from '../shared/lib/filter'
import type { SortKey } from '../features/requests/lib/requests'

export const useStore = create<StoreState>()((...a) => ({
  ...createFileSlice(...a),
  ...createUISlice(...a),
  ...createFilterSlice(...a),
}))

export function completeTour() {
  useStore.getState().completeTour()
}

export function useActiveHar(): HarFile | null {
  return useStore((s) => s.files.find((f) => f.id === s.activeId) ?? null)
}

export function useCompareHar(): HarFile | null {
  return useStore((s) => (s.compareId ? s.files.find((f) => f.id === s.compareId) ?? null : null))
}

export function loadFiles(files: FileList | File[]) {
  return useStore.getState().loadFiles(files)
}

export function removeFile(id: string) {
  useStore.getState().removeFile(id)
}

export function clearAll() {
  useStore.getState().clearAll()
}

export function setActive(id: string) {
  useStore.getState().setActive(id)
}

export function setCompare(id: string | null) {
  useStore.getState().setCompare(id)
}

export function toggleCompare(id: string) {
  useStore.getState().toggleCompare(id)
}

export function setTab(tab: Tab) {
  useStore.getState().setTab(tab)
}

export function selectEntry(index: number) {
  useStore.getState().selectEntry(index)
}

export function selectEntryInFile(fileId: string, index: number) {
  useStore.getState().selectEntryInFile(fileId, index)
}

export function setFilter(filter: FilterState) {
  useStore.getState().setFilter(filter)
}

export function setFilterDevNoise(enabled: boolean) {
  useStore.getState().setFilterDevNoise(enabled)
}

export function toggleDevNoise() {
  useStore.getState().toggleDevNoise()
}

export function jumpToFilter(partial: Partial<FilterState>) {
  useStore.getState().jumpToFilter(partial)
}

export function setSort(key: SortKey, dir: 1 | -1) {
  useStore.getState().setSort(key, dir)
}

export function toggleExpand(index: number) {
  useStore.getState().toggleExpand(index)
}

export function openEntry(index: number) {
  useStore.getState().openEntry(index)
}

export function collapseAll() {
  useStore.getState().collapseAll()
}

export function setHoveredEntry(index: number | null) {
  useStore.getState().setHoveredEntry(index)
}

export function setCursor(index: number | null) {
  useStore.getState().setCursor(index)
}

export function clearPendingSelect() {
  useStore.getState().clearPendingSelect()
}

export function clearError() {
  useStore.getState().clearError()
}

export function dismissSecurityNotice() {
  useStore.getState().dismissSecurityNotice()
}

export function sanitizeFile(fileId: string, options?: { inPlace?: boolean; download?: boolean }) {
  return useStore.getState().sanitizeFile(fileId, options)
}

export function setVisibleColumns(cols: string[]) {
  useStore.getState().setVisibleColumns(cols)
}

export function setColumnWidth(id: string, width: number) {
  useStore.getState().setColumnWidth(id, width)
}

export function resetColumns() {
  useStore.getState().resetColumns()
}

export function fetchStorageStats() {
  return useStore.getState().fetchStorageStats()
}

export function pruneStorage(options?: { keepCount?: number; maxAgeDays?: number }) {
  return useStore.getState().pruneStorage(options)
}

export function tagStorageArchive(id: string, tags: string[]) {
  return useStore.getState().tagStorageArchive(id, tags)
}

export function deleteStorageArchive(id: string) {
  return useStore.getState().deleteStorageArchive(id)
}

export function loadArchiveFromBackend(id: string) {
  return useStore.getState().loadArchiveFromBackend(id)
}

export * from './types'
