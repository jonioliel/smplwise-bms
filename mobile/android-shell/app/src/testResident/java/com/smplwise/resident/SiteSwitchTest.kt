package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * TENANTS-ANDROID-2690, security review 2026-12-16 M2: leaving one site for another. The old page closes first; then the old site's
 * credential and device key go and everything the WebView holds is wiped; the new site opens only after the storage and cookie wipes
 * have reported back. When the credential cannot be removed, the app stays on the old site (its credential must never reach the new
 * one) and says that the move did not complete.
 */
class SiteSwitchTest {
    private class Recorder : SiteSwitch.Steps {
        val log = mutableListOf<String>()
        var forgetAnswers = ArrayDeque(listOf(true))
        var forgetThrows = false
        var files = true
        var storageCallback: ((Boolean) -> Unit)? = null
        var cookieCallback: ((Boolean) -> Unit)? = null
        var problems: List<String>? = null

        override fun closePage() { log += "closePage" }
        override fun forgetDevice(): Boolean {
            log += "forgetDevice"
            if (forgetThrows) throw IllegalStateException("keystore")
            return forgetAnswers.removeFirstOrNull() ?: false
        }
        override fun wipeFiles(): Boolean { log += "wipeFiles"; return files }
        override fun wipeWebStorage(done: (Boolean) -> Unit) { log += "wipeWebStorage"; storageCallback = done }
        override fun wipeCookies(done: (Boolean) -> Unit) { log += "wipeCookies"; cookieCallback = done }
        override fun rebind() { log += "rebind" }
        override fun openNew() { log += "openNew" }
        override fun stayOnOld() { log += "stayOnOld" }
        override fun finished(problems: List<String>) { log += "finished"; this.problems = problems }
    }

    private val steps = Recorder()
    private val threads = mutableListOf<String>()
    private val switch = SiteSwitch(steps, worker = { threads += "worker"; it() }, main = { threads += "main"; it() })

    @Test
    fun theOldPageClosesFirstAndTheNewSiteOpensOnlyAfterEveryWipeReportedBack() {
        switch.run()
        assertEquals(listOf("closePage", "forgetDevice", "wipeFiles", "wipeWebStorage"), steps.log)
        steps.storageCallback!!(true)
        assertEquals("wipeCookies", steps.log.last())
        assertFalse("opened before the cookies were gone", "openNew" in steps.log)
        steps.cookieCallback!!(true)
        assertEquals(listOf("closePage", "forgetDevice", "wipeFiles", "wipeWebStorage", "wipeCookies", "rebind", "openNew", "finished"),
            steps.log)
        assertEquals(emptyList<String>(), steps.problems)
        // the credential and the files on the worker thread (after the bridge's pending calls), the WebView's stores on the main one
        assertEquals(listOf("worker", "main"), threads)
    }

    @Test
    fun aLateSecondAnswerOpensNothingTwice() {
        switch.run()
        steps.storageCallback!!(true)
        steps.storageCallback!!(false)
        steps.cookieCallback!!(true)
        steps.cookieCallback!!(false) // e.g. the time-out after the real answer
        assertEquals(1, steps.log.count { it == "wipeCookies" })
        assertEquals(1, steps.log.count { it == "openNew" })
        assertEquals(emptyList<String>(), steps.problems)
    }

    @Test
    fun aFailedForgetIsTriedOnceMoreThenTheWipeStillRunsAndTheAppStaysOnTheOldSite() {
        steps.forgetAnswers = ArrayDeque(listOf(false, false))
        switch.run()
        steps.storageCallback!!(true)
        steps.cookieCallback!!(true)
        assertEquals(2, steps.log.count { it == "forgetDevice" })
        assertTrue("wipeWebStorage" in steps.log && "wipeCookies" in steps.log && "wipeFiles" in steps.log)
        assertFalse("rebind" in steps.log || "openNew" in steps.log)
        assertEquals("stayOnOld", steps.log[steps.log.size - 2])
        assertEquals(listOf("device"), steps.problems)
    }

    @Test
    fun aForgetThatThrowsCountsAsFailed() {
        steps.forgetThrows = true
        switch.run()
        steps.storageCallback!!(true)
        steps.cookieCallback!!(true)
        assertFalse("openNew" in steps.log)
        assertEquals(listOf("device"), steps.problems)
    }

    @Test
    fun aSecondForgetThatWorksMovesOn() {
        steps.forgetAnswers = ArrayDeque(listOf(false, true))
        switch.run()
        steps.storageCallback!!(true)
        steps.cookieCallback!!(true)
        assertEquals(listOf("rebind", "openNew", "finished"), steps.log.takeLast(3))
        assertEquals(emptyList<String>(), steps.problems)
    }

    @Test
    fun anIncompleteWipeIsReportedButTheMoveGoesOn() {
        steps.files = false
        switch.run()
        steps.storageCallback!!(false)
        steps.cookieCallback!!(false)
        assertTrue("openNew" in steps.log)
        assertEquals(listOf("files", "storage", "cookies"), steps.problems)
    }
}
