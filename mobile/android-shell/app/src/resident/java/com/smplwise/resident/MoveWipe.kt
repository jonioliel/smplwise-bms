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
 * 4. a mark seen in a process whose WebView has already started is never wiped under that WebView: the screen restarts again.
 * Pure: the preferences are [Marks]; the folder deletion is the caller's (WebViewData).
 */
class MoveWipe(private val marks: Marks) {
    interface Marks {
        /** The move waiting for its wipe, or null when there is no mark. */
        fun pending(): Pending?

        /** Stores [site] (as kept: `https://<host>/<prefix>`) and [link] as pending, with the mark; synchronous; false when not written. */
        fun mark(site: String, link: String?): Boolean

        /** Binds the app to the pending site and link and clears the mark, in one synchronous write; false when not written. */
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

    fun begin(site: String, link: String?): Boolean = marks.mark(site, link)

    fun atStart(webViewStarted: Boolean, wipe: () -> Boolean): Start {
        val pending = marks.pending() ?: return Start.Normal
        if (webViewStarted) return Start.Restart
        val wiped = try {
            wipe()
        } catch (e: Exception) {
            false
        }
        if (!wiped) return Start.WipeFailed
        return if (marks.complete(pending)) Start.Moved else Start.WipeFailed
    }
}
