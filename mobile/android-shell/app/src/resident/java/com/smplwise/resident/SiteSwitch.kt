package com.smplwise.resident

/**
 * Leaving one site for another (security review 2026-12-16 M2). The app holds one site at a time, so moving wipes everything:
 * 1. the old page is closed first (main thread), so no page, timer or worker of the old site runs or writes again;
 * 2. on the worker thread - after the bridge's pending calls, so an exchange in flight cannot store a credential afterwards - the
 *    old site's credential and device key go (one more try when that fails), then the app's temporary files;
 * 3. on the main thread, the web storage WebStorage.deleteAllData() removes, then all cookies; each reports back (or times out,
 *    reported as failed) before the next starts. On WebView 101 this leaves Cache Storage and service-worker registrations (emulator
 *    run 2), so it is only the first line:
 * 4. then the new site is stored as pending with a "wipe needed" mark ([Steps.rebind]) and the app restarts ([Steps.openNew]); the
 *    next start deletes the WebView's whole data folder before any WebView exists, and only then binds and opens the new site
 *    (MoveWipe; emulator run 3 showed Cache Storage and service workers gone).
 * When the credential cannot be removed the app stays on the old site: the old site's credential must never be presented to the new
 * one. Whatever did not complete is reported ([Steps.finished]). Pure: the screen supplies the steps and the two threads; the
 * callbacks of [Steps.wipeWebStorage] and [Steps.wipeCookies] come on the main thread.
 */
class SiteSwitch(
    private val steps: Steps,
    private val worker: (() -> Unit) -> Unit,
    private val main: (() -> Unit) -> Unit,
) {
    interface Steps {
        /** Main thread: tear the old page down (its cache, history and form data cleared on the way). */
        fun closePage()

        /** Worker thread: the old site's credential and device key; false when the credential could not be removed. */
        fun forgetDevice(): Boolean

        /** Worker thread: the app's temporary files (downloaded updates); false when something stayed. */
        fun wipeFiles(): Boolean

        /** Main thread: all web storage; [done] once it reports back (true = nothing left). */
        fun wipeWebStorage(done: (Boolean) -> Unit)

        /** Main thread: all cookies, flushed to disk; [done] once the cookie store reports back. */
        fun wipeCookies(done: (Boolean) -> Unit)

        /** Main thread: store the new site as pending, with the "wipe needed" mark (MoveWipe.begin); false when not written. */
        fun mark(): Boolean

        /** Main thread: restart the app, whose next start deletes the WebView's folders and opens the new site (MoveWipe). */
        fun restart()

        /** Main thread: the credential could not be removed - open the old site again. */
        fun stayOnOld()

        /** Main thread, last: what did not complete ("device", "files", "storage", "cookies"); empty when all went well. */
        fun finished(problems: List<String>)
    }

    fun run() {
        steps.closePage()
        worker {
            val forgotten = attempt { steps.forgetDevice() } || attempt { steps.forgetDevice() }
            val files = attempt { steps.wipeFiles() }
            main {
                val problems = mutableListOf<String>()
                if (!forgotten) problems += "device"
                if (!files) problems += "files"
                once(steps::wipeWebStorage) { storage ->
                    if (!storage) problems += "storage"
                    once(steps::wipeCookies) { cookies ->
                        if (!cookies) problems += "cookies"
                        // RED STUB (follow-up review A-L1): the old order - the mark comes last, only when the credential went
                        if (forgotten && attempt { steps.mark() }) {
                            steps.restart()
                        } else {
                            steps.stayOnOld()
                        }
                        steps.finished(problems.toList())
                    }
                }
            }
        }
    }

    private fun attempt(step: () -> Boolean): Boolean = try {
        step()
    } catch (e: Exception) {
        false
    }

    /** Runs [step] and goes on exactly once: at its first answer, or as failed when the step itself throws. */
    private fun once(step: ((Boolean) -> Unit) -> Unit, next: (Boolean) -> Unit) {
        var answered = false
        val done: (Boolean) -> Unit = { ok ->
            if (!answered) {
                answered = true
                next(ok)
            }
        }
        try {
            step(done)
        } catch (e: Exception) {
            done(false)
        }
    }
}
