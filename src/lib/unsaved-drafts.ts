// Edits whose save failed, kept in memory by id so leaving a tab (which unmounts the editor) does
// not lose them. The editor restores the draft on the next mount and retries the save.
export interface UnsavedDraft<T> {
  text: string
  extra: T
}

export function createDraftStash<T>() {
  const drafts = new Map<string, UnsavedDraft<T>>()
  return {
    keep: (id: string, text: string, extra: T) => void drafts.set(id, { text, extra }),
    get: (id: string) => drafts.get(id) ?? null,
    clear: (id: string) => void drafts.delete(id),
    size: () => drafts.size,
  }
}
