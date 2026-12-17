package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * TENANTS-ANDROID-2690, lead decision 2026-12-16 (the M2 gap of emulator run 2: Cache Storage and service workers survive
 * WebStorage.deleteAllData() on WebView 101). Moving to another site stores the new site as pending with a "wipe needed" mark and
 * restarts the app; the next start deletes the WebView's whole data folder before any WebView exists, and only after that succeeded
 * clears the mark and opens the new site. A failed wipe opens nothing (the screen says so); an interrupted start keeps the mark, so
 * the wipe runs again at the next start.
 */
class MoveWipeTest {
    /** The preferences file in memory: the bound site and link, the mark and the pending move. */
    private class Prefs : MoveWipe.Marks {
        var bound: String? = "https://old.example.com/home"
        var link: String? = "L".repeat(32)
        var pending: MoveWipe.Pending? = null
        var failWrites = false

        override fun pending(): MoveWipe.Pending? = pending

        override fun mark(site: String, link: String?): Boolean {
            if (failWrites) return false
            pending = MoveWipe.Pending(site, link)
            return true
        }

        override fun complete(p: MoveWipe.Pending): Boolean {
            if (failWrites) return false
            bound = p.site
            link = p.link
            pending = null
            return true
        }
    }

    private val prefs = Prefs()
    private val newSite = "https://new.example.com/home"
    private val newLink = "M".repeat(32)
    private var wipes = 0

    private fun wipe(ok: Boolean): () -> Boolean = { wipes++; ok }

    @Test
    fun aStartWithoutAMarkIsANormalStartAndWipesNothing() {
        assertEquals(MoveWipe.Start.Normal, MoveWipe(prefs).atStart(webViewStarted = false, wipe = wipe(true)))
        assertEquals(0, wipes)
        assertEquals("https://old.example.com/home", prefs.bound)
    }

    @Test
    fun theMoveStoresTheNewSiteAsPendingAndKeepsTheOldBindingUntilTheWipe() {
        assertTrue(MoveWipe(prefs).begin(newSite, newLink))
        assertEquals(MoveWipe.Pending(newSite, newLink), prefs.pending)
        assertEquals("https://old.example.com/home", prefs.bound) // nothing of the new site is bound before the wipe
    }

    @Test
    fun aMoveThatCannotBeMarkedIsNotStarted() {
        prefs.failWrites = true
        assertFalse(MoveWipe(prefs).begin(newSite, newLink))
        assertNull(prefs.pending)
    }

    @Test
    fun theNextStartWipesFirstThenBindsTheNewSiteAndClearsTheMark() {
        MoveWipe(prefs).begin(newSite, newLink)
        val start = MoveWipe(prefs).atStart(webViewStarted = false, wipe = wipe(true))
        assertEquals(MoveWipe.Start.Moved, start)
        assertEquals(1, wipes)
        assertEquals(newSite, prefs.bound)
        assertEquals(newLink, prefs.link)
        assertNull(prefs.pending)
        // the start after that is a normal one: no second wipe
        assertEquals(MoveWipe.Start.Normal, MoveWipe(prefs).atStart(webViewStarted = false, wipe = wipe(true)))
        assertEquals(1, wipes)
    }

    @Test
    fun aFailedWipeOpensNothingAndKeepsTheMarkForTheNextStart() {
        MoveWipe(prefs).begin(newSite, newLink)
        assertEquals(MoveWipe.Start.WipeFailed, MoveWipe(prefs).atStart(webViewStarted = false, wipe = wipe(false)))
        assertEquals(MoveWipe.Pending(newSite, newLink), prefs.pending)
        assertEquals("https://old.example.com/home", prefs.bound) // the new site is not bound, so it does not open
        // the next start tries again
        assertEquals(MoveWipe.Start.Moved, MoveWipe(prefs).atStart(webViewStarted = false, wipe = wipe(true)))
        assertEquals(newSite, prefs.bound)
    }

    @Test
    fun aWipeThatThrowsCountsAsFailed() {
        MoveWipe(prefs).begin(newSite, newLink)
        val start = MoveWipe(prefs).atStart(webViewStarted = false, wipe = { throw SecurityException("folder") })
        assertEquals(MoveWipe.Start.WipeFailed, start)
        assertEquals(MoveWipe.Pending(newSite, newLink), prefs.pending)
    }

    @Test
    fun anInterruptedMoveKeepsItsMarkAndTheWipeRunsAtTheNextStart() {
        MoveWipe(prefs).begin(newSite, newLink)
        // the app is killed here: no start ran; a new process reads the same preferences
        val later = MoveWipe(prefs)
        assertEquals(MoveWipe.Start.Moved, later.atStart(webViewStarted = false, wipe = wipe(true)))
        assertEquals(1, wipes)
        assertEquals(newSite, prefs.bound)
    }

    @Test
    fun aMarkSeenAfterAWebViewStartedInThisProcessNeverDeletesUnderIt() {
        MoveWipe(prefs).begin(newSite, newLink)
        assertEquals(MoveWipe.Start.Restart, MoveWipe(prefs).atStart(webViewStarted = true, wipe = wipe(true)))
        assertEquals(0, wipes)
        assertEquals(MoveWipe.Pending(newSite, newLink), prefs.pending)
    }

    @Test
    fun aMarkThatCannotBeClearedAfterTheWipeOpensNothing() {
        MoveWipe(prefs).begin(newSite, newLink)
        prefs.failWrites = true
        assertEquals(MoveWipe.Start.WipeFailed, MoveWipe(prefs).atStart(webViewStarted = false, wipe = wipe(true)))
        assertEquals("https://old.example.com/home", prefs.bound)
    }

    // ---- follow-up review A-M1 / A-L3: every way into the screen honours a pending move, and restarts are bounded

    @Test
    fun withoutAMarkEveryEntryOpens() {
        assertEquals(MoveWipe.Entry.Open, MoveWipe(prefs).atEntry(held = false, restarts = 0))
    }

    @Test
    fun anEntryWhileAMoveIsPendingOpensNothingAndAsksForARestart() {
        MoveWipe(prefs).begin(newSite, newLink)
        // a hand-off for the old site, a tap on the icon, a retry of the page: none may open the old site
        assertEquals(MoveWipe.Entry.Restart, MoveWipe(prefs).atEntry(held = false, restarts = 0))
        assertEquals("https://old.example.com/home", prefs.bound)
    }

    @Test
    fun anEntryWhileTheFailedMovePanelIsShownKeepsThePanelAndOpensNothing() {
        MoveWipe(prefs).begin(newSite, newLink)
        assertEquals(MoveWipe.Entry.Hold, MoveWipe(prefs).atEntry(held = true, restarts = 0))
    }

    @Test
    fun automaticRestartsAreBounded() {
        MoveWipe(prefs).begin(newSite, newLink)
        assertEquals(MoveWipe.Entry.Restart, MoveWipe(prefs).atEntry(held = false, restarts = MoveWipe.MAX_RESTARTS - 1))
        assertEquals(MoveWipe.Entry.Hold, MoveWipe(prefs).atEntry(held = false, restarts = MoveWipe.MAX_RESTARTS))
        // a start that still finds a WebView running after the last automatic restart shows the panel instead of restarting again
        assertEquals(MoveWipe.Start.Restart,
            MoveWipe(prefs).atStart(webViewStarted = true, restarts = MoveWipe.MAX_RESTARTS - 1, wipe = wipe(true)))
        assertEquals(MoveWipe.Start.WipeFailed,
            MoveWipe(prefs).atStart(webViewStarted = true, restarts = MoveWipe.MAX_RESTARTS, wipe = wipe(true)))
        assertEquals(0, wipes)
    }
}

