package com.smplwise.resident

/**
 * Moving to another site, completed at the next start of the app (TENANTS-ANDROID-2690, lead decision 2026-12-16). Emulator run 2
 * showed that `WebStorage.deleteAllData()` leaves the old origin's Cache Storage and service-worker registrations (WebView 101), and
 * nothing in the WebView API removes them. Only deleting the WebView's data folder removes everything, and that is safe only in a
 * process where no WebView has started yet. So:
 * 1. the move ([begin]) stores the new site as pending together with a "wipe needed" mark, in one synchronous write; the old binding
 *    stays (its credential is already gone - SiteSwitch), and the screen restarts the app's process;
 * 2. every start ([atStart]) runs before anything touches a WebView: with a mark, it deletes the WebView's folders; only when that
 *    succeeded does it bind the pending site and clear the mark (again one write), and the screen opens the new site;
 * 3. a failed wipe opens nothing - neither the new site nor the old one - and keeps the mark, so the next start tries again; so does
 *    a start that was interrupted anywhere before the mark was cleared;
 * 4. a mark seen in a process whose WebView has already started is never wiped under that WebView: the screen restarts again;
 * 5. (follow-up review A-M1) while a mark is pending, no other way into the screen opens anything either ([atEntry]: a hand-off, a
 *    tap on the icon, a retry, coming back to the app): the screen restarts, or keeps the "move did not finish" panel;
 * 6. (follow-up review A-L3) automatic restarts are bounded: after [MAX_RESTARTS] restarts in a row that still find a WebView
 *    running, the panel shows instead (its button restarts once more, on the person's tap).
 * Pure: the preferences are [Marks]; the folder deletion is the caller's (WebViewData); the restart count comes with the restart.
 */
class MoveWipe(private val marks: Marks) {
    companion object {
        /** Automatic restarts in a row (each passes its count to the next start) before the panel shows instead. */
        const val MAX_RESTARTS = 2
    }

    interface Marks {
        /** The move waiting for its wipe, or null when there is no mark. */
        fun pending(): Pending?

        /** Stores [site] (as kept: `https://<host>/<prefix>`) and [link] as pending, with the mark; synchronous; false when not written. */
        fun mark(site: String, link: String?): Boolean

        /**
         * Binds the app to the pending site and link, clears the mark and any stored credential (the old site's credential must never
         * reach the new one - follow-up review A-M1), in one synchronous write; false when not written.
         */
        fun complete(p: Pending): Boolean
    }

    data class Pending(val site: String?, val link: String?)

    sealed class Start {
        /** No mark: the normal start. */
        object Normal : Start()

        /** The WebView's folders are gone and the app is bound to the new site: open it. */
        object Moved : Start()

        /** The folders could not be deleted (or the mark not cleared): open nothing, say so; the mark stays for the next start. */
        object WipeFailed : Start()

        /** A WebView already runs in this process: restart the app again before wiping. */
        object Restart : Start()
    }

    sealed class Entry {
        /** No mark: go on. */
        object Open : Entry()

        /** A move is pending: open nothing, restart the app (its next start completes the move). */
        object Restart : Entry()

        /** A move is pending and the "move did not finish" panel is up (or the restarts are used up): open nothing, keep the panel. */
        object Hold : Entry()
    }

    /** Every way into the screen after its start ([held]: the panel is up; [restarts]: automatic restarts that led to this start). */
    fun atEntry(held: Boolean, restarts: Int): Entry = when {
        marks.pending() == null -> Entry.Open
        held || restarts >= MAX_RESTARTS -> Entry.Hold
        else -> Entry.Restart
    }

    fun begin(site: String, link: String?): Boolean = marks.mark(site, link)

    fun atStart(webViewStarted: Boolean, restarts: Int = 0, wipe: () -> Boolean): Start {
        val pending = marks.pending() ?: return Start.Normal
        if (webViewStarted) return if (restarts < MAX_RESTARTS) Start.Restart else Start.WipeFailed
        val wiped = try {
            wipe()
        } catch (e: Exception) {
            false
        }
        if (!wiped) return Start.WipeFailed
        return if (marks.complete(pending)) Start.Moved else Start.WipeFailed
    }
}
