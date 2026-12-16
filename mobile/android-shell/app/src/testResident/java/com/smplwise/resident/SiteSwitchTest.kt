package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * TENANTS-ANDROID-2690, security review 2026-12-16 M2 and the follow-up review A-L1: leaving one site for another. First the move is
 * marked (the new site pending, "wipe needed") in one write, BEFORE anything is closed or wiped, so a move interrupted anywhere after
 * the person said yes completes at the next start (MoveWipe); then the old page closes, the old site's credential and device key go
 * and the WebView's stores are wiped as a first line; then the app restarts. When the mark cannot be written nothing is wiped
 * and the app stays on the old site. A credential that cannot be removed no longer stops the move: the next start clears the stored
 * credential together with the new binding (ResidentStore.moves.complete) and deletes the device key.
 */
class SiteSwitchTest {
    private class Recorder : SiteSwitch.Steps {
        val log = mutableListOf<String>()
        var markOk = true
        var markThrows = false
        var forgetAnswers = ArrayDeque(listOf(true))
        var forgetThrows = false
        var files = true
        var storageCallback: ((Boolean) -> Unit)? = null
        var cookieCallback: ((Boolean) -> Unit)? = null
        var problems: List<String>? = null

        override fun closePage() { log += "closePage" }
        override fun mark(): Boolean {
            log += "mark"
            if (markThrows) throw IllegalStateException("disk")
            return markOk
        }
        override fun forgetDevice(): Boolean {
            log += "forgetDevice"
            if (forgetThrows) throw IllegalStateException("keystore")
            return forgetAnswers.removeFirstOrNull() ?: false
        }
        override fun wipeFiles(): Boolean { log += "wipeFiles"; return files }
        override fun wipeWebStorage(done: (Boolean) -> Unit) { log += "wipeWebStorage"; storageCallback = done }
        override fun wipeCookies(done: (Boolean) -> Unit) { log += "wipeCookies"; cookieCallback = done }
        override fun restart() { log += "restart" }
        override fun stayOnOld() { log += "stayOnOld" }
        override fun finished(problems: List<String>) { log += "finished"; this.problems = problems }
    }

    private val steps = Recorder()
    private val threads = mutableListOf<String>()
    private val switch = SiteSwitch(steps, worker = { threads += "worker"; it() }, main = { threads += "main"; it() })

    @Test
    fun theMoveIsMarkedFirstBeforeAnythingIsClosedOrWiped() {
        switch.run()
        assertEquals(listOf("mark", "closePage", "forgetDevice", "wipeFiles", "wipeWebStorage"), steps.log)
        steps.storageCallback!!(true)
        assertEquals("wipeCookies", steps.log.last())
        assertFalse("restarted before the cookies were gone", "restart" in steps.log)
        steps.cookieCallback!!(true)
        assertEquals(listOf("mark", "closePage", "forgetDevice", "wipeFiles", "wipeWebStorage", "wipeCookies", "restart", "finished"),
            steps.log)
        assertEquals(emptyList<String>(), steps.problems)
        // the credential and the files on the worker thread (after the bridge's pending calls), the WebView's stores on the main one
        assertEquals(listOf("worker", "main"), threads)
    }

    @Test
    fun aMarkThatCannotBeWrittenClosesAndWipesNothingAndStaysOnTheOldSite() {
        steps.markOk = false
        switch.run()
        assertEquals(listOf("mark", "stayOnOld", "finished"), steps.log)
        assertEquals(listOf("mark"), steps.problems)
        assertEquals(emptyList<String>(), threads)
    }

    @Test
    fun aMarkThatThrowsCountsAsNotWritten() {
        steps.markThrows = true
        switch.run()
        assertEquals(listOf("mark", "stayOnOld", "finished"), steps.log)
        assertEquals(listOf("mark"), steps.problems)
    }

    @Test
    fun aLateSecondAnswerRestartsOnlyOnce() {
        switch.run()
        steps.storageCallback!!(true)
        steps.storageCallback!!(false)
        steps.cookieCallback!!(true)
        steps.cookieCallback!!(false) // e.g. the time-out after the real answer
        assertEquals(1, steps.log.count { it == "wipeCookies" })
        assertEquals(1, steps.log.count { it == "restart" })
        assertEquals(emptyList<String>(), steps.problems)
    }

    @Test
    fun aFailedForgetIsTriedOnceMoreAndTheMoveStillCompletesAtTheNextStart() {
        steps.forgetAnswers = ArrayDeque(listOf(false, false))
        switch.run()
        steps.storageCallback!!(true)
        steps.cookieCallback!!(true)
        assertEquals(2, steps.log.count { it == "forgetDevice" })
        assertTrue("wipeWebStorage" in steps.log && "wipeCookies" in steps.log && "wipeFiles" in steps.log)
        assertEquals(listOf("restart", "finished"), steps.log.takeLast(2))
        assertFalse("stayOnOld" in steps.log)
        assertEquals(listOf("device"), steps.problems)
    }

    @Test
    fun aForgetThatThrowsIsReportedAndTheMoveGoesOn() {
        steps.forgetThrows = true
        switch.run()
        steps.storageCallback!!(true)
        steps.cookieCallback!!(true)
        assertTrue("restart" in steps.log)
        assertEquals(listOf("device"), steps.problems)
    }

    @Test
    fun anIncompleteWipeIsReportedButTheMoveGoesOn() {
        steps.files = false
        switch.run()
        steps.storageCallback!!(false)
        steps.cookieCallback!!(false)
        assertTrue("restart" in steps.log)
        assertEquals(listOf("files", "storage", "cookies"), steps.problems)
    }
}
