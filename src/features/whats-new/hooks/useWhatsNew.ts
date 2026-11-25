import { useEffect, useState } from 'react'
import changelog from '../../../../CHANGELOG.md?raw'
import { loadPreferences, savePreferences } from '../../../shared/lib/preferences'
import { parseReleases, unseenReleases, type Release } from '../lib/releaseNotes'

/** Read from the changelog at build time, so nothing is fetched. */
const RELEASES = parseReleases(changelog)
const CURRENT_VERSION = RELEASES[0]?.version ?? ''

function releasesToAnnounce(): Release[] {
  const { tourCompleted, lastSeenVersion } = loadPreferences()
  // Someone new gets the tour instead
  return tourCompleted ? unseenReleases(RELEASES, lastSeenVersion) : []
}

/** Opens once after an update with what changed, or any time on request with everything. */
export function useWhatsNew() {
  const [shown, setShown] = useState<Release[]>(releasesToAnnounce)

  useEffect(() => {
    savePreferences({ lastSeenVersion: CURRENT_VERSION })
  }, [])

  return {
    releases: shown,
    open: () => setShown(RELEASES),
    close: () => setShown([]),
  }
}
