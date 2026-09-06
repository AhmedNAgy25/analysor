/**
 * Shared safety limits for untrusted HAR input.
 *
 * This module intentionally has no imports so it can be consumed from both
 * the browser bundle (`src/lib/*`, bundler resolution) and the Node CLI
 * (`src/cli/*`, nodenext resolution) without dragging either module system
 * into the other.
 */

/** Refuse raw HAR text / inflated archive output beyond this (approx. bytes). */
export const MAX_HAR_BYTES = 200 * 1024 * 1024
/** Refuse captures with more entries than this. */
export const MAX_HAR_ENTRIES = 100_000
