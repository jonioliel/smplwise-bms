package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * TENANTS-ANDROID-2690: the single-origin rule of the residents' app (docs/security/TENANTS_RESIDENT_GATE.md T9, section 9 "Building
 * link hand-off"). The app accepts only `https://<host>[:port]/<gate prefix>` from a hand-off, opens only that origin and path, and
 * sends nothing anywhere else. Invented addresses only (example.test).
 */
class ResidentOriginTest {
    private val site = ResidentOrigin.site("https://home.example.test/home")!!

    @Test
    fun theHandOffSiteIsOneHttpsOriginWithTheGatePrefix() {
        assertEquals("https://home.example.test", site.origin)
        assertEquals("home", site.prefix)
        assertEquals("https://home.example.test/home/", site.base)
        // a trailing slash and an explicit port are fine; the default port is dropped
        assertEquals("https://home.example.test", ResidentOrigin.site("https://home.example.test:443/home/")!!.origin)
        assertEquals("https://home.example.test:8443", ResidentOrigin.site("https://home.example.test:8443/b-2/")!!.origin)
        assertEquals("https://home.example.test", ResidentOrigin.site("https://HOME.Example.test/home")!!.origin)
    }

    @Test
    fun anythingElseIsNotASite() {
        listOf(
            null, "", " ", "home.example.test/home", "http://home.example.test/home", "ftp://home.example.test/home",
            "javascript:alert(1)", "intent://home.example.test/home", "https://home.example.test", "https://home.example.test/",
            "https://home.example.test/home/x", "https://home.example.test/Home", "https://home.example.test/h",
            "https://home.example.test/1home", "https://home.example.test/home?x=1", "https://home.example.test/home#frag",
            "https://user@home.example.test/home", "https://home.example.test:99999/home", "https://home.example.test/%68ome",
            "https://home.example.test/..", "https://home.example.test/home\\", "https://home .example.test/home",
            "https://home.example.test/" + "a".repeat(21), "https://localhost/home", "https://-bad.example.test/home",
        ).forEach { assertNull("accepted: $it", ResidentOrigin.site(it)) }
    }

    @Test
    fun plainHttpOnlyToTheLocalLoopbackInADebugBuild() {
        assertNull(ResidentOrigin.site("http://127.0.0.1:8099/home"))
        assertEquals("http://127.0.0.1:8099", ResidentOrigin.site("http://127.0.0.1:8099/home", allowDevHttp = true)!!.origin)
        assertNull(ResidentOrigin.site("http://home.example.test/home", allowDevHttp = true))
    }

    @Test
    fun theBuildingLinkIs32Base64UrlCharacters() {
        assertTrue(ResidentOrigin.linkOk("AbCdEfGhIjKlMnOpQrStUvWxYz012-_9"))
        listOf(null, "", "short", "AbCdEfGhIjKlMnOpQrStUvWxYz012-_9X", "AbCdEfGhIjKlMnOpQrStUvWxYz012+/9", "AbCdEfGhIjKlMnOpQrStUvWxYz012-_=")
            .forEach { assertFalse("accepted: $it", ResidentOrigin.linkOk(it)) }
    }

    @Test
    fun thePageAddressCarriesTheLinkOnlyInTheFragment() {
        val link = "AbCdEfGhIjKlMnOpQrStUvWxYz012-_9"
        assertEquals("https://home.example.test/home/#$link", site.pageUrl(link))
        assertEquals("https://home.example.test/home/", site.pageUrl(null))
        // a malformed link is never put into the address
        assertEquals("https://home.example.test/home/", site.pageUrl("bad link"))
    }

    @Test
    fun onlyTheGatePathOfThatOriginIsInScope() {
        listOf(
            "https://home.example.test/home/", "https://home.example.test/home", "https://home.example.test/home/#x",
            "https://home.example.test/home/assets/app.js", "https://home.example.test/home/api/me",
        ).forEach { assertTrue("refused: $it", site.inScope(it)) }
        listOf(
            null, "", "https://home.example.test/", "https://home.example.test/homes/", "https://home.example.test/arx/",
            "https://home.example.test/home/../arx/", "https://home.example.test/home/%2e%2e/arx/", "https://evil.example.test/home/",
            "http://home.example.test/home/", "https://home.example.test:8443/home/", "https://user@home.example.test/home/",
            "https://home.example.test.evil.test/home/", "javascript:alert(1)", "file:///sdcard/x.html", "data:text/html,x",
        ).forEach { assertFalse("accepted: $it", site.inScope(it)) }
    }

    @Test
    fun navigationStaysOnTheGateAndNowhereElse() {
        val d = ResidentOrigin::decide
        assertEquals(ResidentOrigin.Decision.IN_APP, d(site, "https://home.example.test/home/#/inbox", true))
        // the operator application on the same host is never opened inside the app
        assertEquals(ResidentOrigin.Decision.EXTERNAL, d(site, "https://home.example.test/arx/", true))
        assertEquals(ResidentOrigin.Decision.EXTERNAL, d(site, "https://other.example.test/", true))
        assertEquals(ResidentOrigin.Decision.EXTERNAL, d(site, "mailto:office@example.test", true))
        assertEquals(ResidentOrigin.Decision.EXTERNAL, d(site, "tel:+972500000000", true))
        listOf("http://other.example.test/", "javascript:alert(1)", "intent://x#Intent;end", "file:///x", "content://x/y", "data:text/html,x",
            "smplwise-resident://open", "arx://servers", "about:blank", "")
            .forEach { assertEquals("main frame: $it", ResidentOrigin.Decision.BLOCK, d(site, it, true)) }
        // frames: only the gate's own pages (and the blank frame a page creates); nothing from another place
        assertEquals(ResidentOrigin.Decision.IN_APP, d(site, "https://home.example.test/home/frame", false))
        assertEquals(ResidentOrigin.Decision.IN_APP, d(site, "about:blank", false))
        listOf("https://other.example.test/", "https://home.example.test/arx/", "data:text/html,x", "javascript:x")
            .forEach { assertEquals("frame: $it", ResidentOrigin.Decision.BLOCK, d(site, it, false)) }
    }

    /**
     * The request rule as the WebView applies it: to what reaches shouldInterceptRequest (documents, scripts, images, fetch / XHR,
     * frames, service-worker requests). A WebSocket, WebRTC and DNS prefetch / preconnect never pass through that hook, so this rule
     * cannot stop them: for those the app relies on the gate page's Content-Security-Policy (`connect-src 'self'`, `script-src 'self'`;
     * smplwise_vms/backend/tests/test_tenants_android_2690.py pins it) - security review 2026-12-16 L1.
     */
    @Test
    fun noRequestLeavesForAnotherPlace() {
        assertTrue(ResidentOrigin.requestAllowed(site, "https://home.example.test/home/api/session"))
        assertTrue(ResidentOrigin.requestAllowed(site, "https://home.example.test/home/assets/a.css"))
        assertTrue(ResidentOrigin.requestAllowed(site, "data:image/png;base64,AAAA"))
        assertTrue(ResidentOrigin.requestAllowed(site, "blob:https://home.example.test/1234"))
        listOf("https://home.example.test/arx/api/v1/me", "https://cdn.example.test/x.js", "https://home.example.test/",
            "http://home.example.test/home/x", "file:///x")
            .forEach { assertFalse("allowed: $it", ResidentOrigin.requestAllowed(site, it)) }
        assertTrue(ResidentOrigin.mayShow(site, "about:blank"))
        assertTrue(ResidentOrigin.mayShow(site, null))
        assertFalse(ResidentOrigin.mayShow(site, "https://home.example.test/arx/"))
    }

    @Test
    fun theHostTheDialogsNameIsTheFullHost() {
        assertEquals("home.example.test", site.host)
        assertEquals("home.example.test:8443", ResidentOrigin.site("https://home.example.test:8443/home")!!.host)
        assertEquals("home.example.test", ResidentOrigin.site("https://home.example.test:443/home")!!.host)
    }

    @Test
    fun aHostWithATrailingDotIsAnotherOrigin() {
        // a browser treats `host.` as another origin (security review 2026-12-16 I1): not a site, never in scope
        assertNull(ResidentOrigin.site("https://home.example.test./home"))
        assertFalse(site.inScope("https://home.example.test./home/"))
        assertFalse(ResidentOrigin.requestAllowed(site, "https://home.example.test.:443/home/api/session"))
        assertEquals(ResidentOrigin.Decision.BLOCK, ResidentOrigin.decide(site, "https://home.example.test./home/", false))
    }

    @Test
    fun theAppCallsOnlyItsOwnGateRoutes() {
        assertEquals("https://home.example.test/home/api/pair/verify", site.apiUrl("pair/verify"))
        assertEquals("https://home.example.test/home/api/session", site.apiUrl("session"))
        assertEquals("https://home.example.test/home/api/app/update", site.apiUrl("app/update"))
        assertEquals("https://home.example.test/home/api/app/seen", site.apiUrl("app/seen"))
        listOf("me", "../arx/api/v1/me", "session?x=1", "pair/start", "").forEach { assertNull("route: $it", site.apiUrl(it)) }
    }

    @Test
    fun thePackageFileComesFromTheSameGateOnly() {
        assertEquals("https://home.example.test/home/app/file/Ab_c-1", site.fileUrl("/home/app/file/Ab_c-1"))
        listOf("https://evil.example.test/home/app/file/x", "/arx/app/file/x", "/home/app/file/", "/home/app/file/../x",
            "//evil.example.test/home/app/file/x", "/home/app/file/x?y=1", "/home/app/file/x#y", "/home/app/files/x", "")
            .forEach { assertNull("file: $it", site.fileUrl(it)) }
        assertNotNull(site.fileUrl("/home/app/file/" + "a".repeat(32)))
    }
}
