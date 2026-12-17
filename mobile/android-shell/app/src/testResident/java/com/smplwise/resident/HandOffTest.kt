package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * TENANTS-ANDROID-2690, security review 2026-12-16 M1: a hand-off can come from any web page or app, so the app never binds to a
 * site, moves to another site or changes the kept building link without a yes from the person, on a native dialog that names the
 * full host. Invented addresses only (example.test).
 */
class HandOffTest {
    private val home = ResidentOrigin.site("https://home.example.test/home")!!
    private val other = ResidentOrigin.site("https://other.example.test:8443/b-2")!!
    private val link1 = "L".repeat(32)
    private val link2 = "M".repeat(32)

    @Test
    fun withNothingHandedAndNothingKeptTheAppAsksForTheLink() {
        assertEquals(HandOff.Step.NeedLink, HandOff.decide(null, null, null, null))
    }

    @Test
    fun aPlainLaunchOpensTheKeptSite() {
        assertEquals(HandOff.Step.Open(home, link1), HandOff.decide(home, link1, null, null))
    }

    @Test
    fun theFirstHandOffAsksAndNamesTheFullHost() {
        assertEquals(HandOff.Step.AskBind(home, link1, "home.example.test"), HandOff.decide(null, null, home, link1))
        assertEquals(HandOff.Step.AskBind(other, null, "other.example.test:8443"), HandOff.decide(null, null, other, null))
        // a malformed link is dropped, the question stays
        assertEquals(HandOff.Step.AskBind(home, null, "home.example.test"), HandOff.decide(null, null, home, "short"))
    }

    @Test
    fun anotherSiteAsksToMoveAndNamesTheNewHost() {
        assertEquals(HandOff.Step.AskSwitch(home, other, link2, "other.example.test:8443"), HandOff.decide(home, link1, other, link2))
    }

    @Test
    fun theKeptLinkNeverChangesWithoutAQuestion() {
        // same site, another link: ask (naming the host); the kept link stays until the answer
        assertEquals(HandOff.Step.AskLink(home, link2, "home.example.test"), HandOff.decide(home, link1, home, link2))
        // same site and a link where none was kept: still a change, still a question
        assertEquals(HandOff.Step.AskLink(home, link2, "home.example.test"), HandOff.decide(home, null, home, link2))
    }

    @Test
    fun theSameSiteWithTheSameLinkOrNoLinkJustOpens() {
        assertEquals(HandOff.Step.Open(home, link1), HandOff.decide(home, link1, home, link1))
        assertEquals(HandOff.Step.Open(home, link1), HandOff.decide(home, link1, home, null))
        assertEquals(HandOff.Step.Open(home, link1), HandOff.decide(home, link1, home, "not-a-link"))
    }

    /** Follow-up review A-L4: inside a Hebrew sentence the host is a left-to-right island (LRI ... PDI), so a digits-first or long
     *  host is drawn in its own order and cannot mix with the sentence around it. */
    @Test
    fun theHostIsShownAsAnIsolatedLeftToRightIsland() {
        assertEquals("\u2066123.example.test:8443\u2069", HandOff.isolated("123.example.test:8443"))
        assertEquals("\u2066home.example.test\u2069", HandOff.isolated(home.host))
    }
}
