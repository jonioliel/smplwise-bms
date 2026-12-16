package com.smplwise.resident

/**
 * Leaving one site for another (security review 2026-12-16 M2; follow-up review A-L1). The app holds one site at a time, so moving
 * wipes everything:
 * 1. first the new site is stored as pending with a "wipe needed" mark, in one synchronous write ([Steps.mark]) - before anything is
 *    closed or wiped, so a move interrupted anywhere after the person's yes completes at the next start (MoveWipe). When the mark
 *    cannot be written nothing is closed or wiped and the old site stays ([Steps.stayOnOld]);
 * 2. the old page is closed (main thread), so no page, timer or worker of the old site runs or writes again;
 * 3. on the worker thread - after the bridge's pending calls, so an exchange in flight cannot store a credential afterwards - the
 *    old site's credential and device key go (one more try when that fails), then the app's temporary files;
 * 4. on the main thread, the web storage WebStorage.deleteAllData() removes, then all cookies; each reports back (or times out,
 *    reported as failed) before the next starts. On WebView 101 this leaves Cache Storage and service-worker registrations (emulator
 *    run 2), so steps 3 and 4 are only the first line:
 * 5. then the app restarts ([Steps.restart]); the next start deletes the WebView's whole data folder, the device key and the
 *    temporary files before any WebView exists, and only then binds the new site and clears the mark together with any stored
 *    credential, in one write (MoveWipe; ResidentStore.moves.complete), and opens it.
 * The old site's credential is never presented to the new one: a credential that could not be removed here is cleared by that
 * write at the latest, before any page of the new site runs. Whatever did not complete is reported ([Steps.finished]). Pure: the
 * screen supplies the steps and the two threads; the callbacks of [Steps.wipeWebStorage] and [Steps.wipeCookies] come on the main
 * thread.
 */
class SiteSwitch(
    private val steps: Steps,
    private val worker: (() -> Unit) -> Unit,
    private val main: (() -> Unit) -> Unit,
) {
    interface Steps {
        /** Main thread, after the mark: tear the old page down (its cache, history and form data cleared on the way). */
        fun closePage()

        /** Worker thread: the old site's credential and device key; false when the credential could not be removed (the next start clears it). */
        fun forgetDevice(): Boolean

        /** Worker thread: the app's temporary files (downloaded updates); false when something stayed. */
        fun wipeFiles(): Boolean

        /** Main thread: all web storage; [done] once it reports back (true = nothing left). */
        fun wipeWebStorage(done: (Boolean) -> Unit)

        /** Main thread: all cookies, flushed to disk; [done] once the cookie store reports back. */
        fun wipeCookies(done: (Boolean) -> Unit)

        /** Main thread, first: store the new site as pending, with the "wipe needed" mark, in one write (MoveWipe.begin); false when not written. */
        fun mark(): Boolean

        /** Main thread: restart the app, whose next start deletes the WebView's folders and opens the new site (MoveWipe). */
        fun restart()

        /** Main thread: the mark could not be written - nothing was closed or wiped; the old site stays. */
        fun stayOnOld()

        /** Main thread, last: what did not complete ("mark", "device", "files", "storage", "cookies"); empty when all went well. */
        fun finished(problems: List<String>)
    }

    fun run() {
        // the mark first (follow-up review A-L1): from here on a move interrupted anywhere completes at the next start
        if (!attempt { steps.mark() }) {
            steps.stayOnOld()
            steps.finished(listOf("mark"))
            return
        }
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
                        steps.restart()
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
