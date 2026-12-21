/**
 * Paused on 21 December 2026 until the privacy notice is published. The database
 * refuses new addresses too (20261221000110_pause_pilot_list.sql), so opening
 * the list again needs both.
 */
export const PILOT_LIST_OPEN: boolean = false;

/** Bump when the waiting-list consent wording in forms.tsx changes, so we know what each person agreed to. */
export const WAITLIST_CONSENT_VERSION = "2026-12-18";
