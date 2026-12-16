package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.SecureRandom

/**
 * TENANTS-ANDROID-2690: the one frozen object the page gets (`window.ArxResidentApp`, the contract of frontend/src/resident/bridge.ts).
 * The WebView injects its script only into documents of the gate's origin; each call reaches the app through the page's own blocking
 * dialog channel and is accepted only from a frame on the gate's path, with this WebView's random token, for a method of the closed
 * list and with arguments of the right shape.
 */
class BridgeProtocolTest {
    private val site = ResidentOrigin.site("https://home.example.test/home")!!
    private val nonce = "0123456789abcdef0123456789abcdef"
    private fun msg(json: String, n: String = nonce) = BridgeProtocol.TAG + n + ":" + json

    @Test
    fun theMethodsAreThePagesContract() {
        assertEquals("ArxResidentApp", BridgeProtocol.OBJECT)
        assertEquals(listOf("version", "verify", "session", "forget", "update", "installUpdate"), BridgeProtocol.METHODS)
    }

    @Test
    fun aWellFormedCallFromTheGateIsAccepted() {
        assertEquals(BridgeProtocol.Call("version", emptyList()), BridgeProtocol.parse(site, "https://home.example.test/home/", msg("[\"version\"]"), nonce))
        assertEquals(
            BridgeProtocol.Call("verify", listOf("a".repeat(43), "123456")),
            BridgeProtocol.parse(site, "https://home.example.test/home/#code", msg("[\"verify\",\"${"a".repeat(43)}\",\"123456\"]"), nonce),
        )
    }

    @Test
    fun everythingElseIsIgnored() {
        val url = "https://home.example.test/home/"
        // another place, another token, no tag
        assertNull(BridgeProtocol.parse(site, "https://home.example.test/arx/", msg("[\"session\"]"), nonce))
        assertNull(BridgeProtocol.parse(site, "https://evil.example.test/home/", msg("[\"session\"]"), nonce))
        assertNull(BridgeProtocol.parse(site, null, msg("[\"session\"]"), nonce))
        assertNull(BridgeProtocol.parse(site, url, msg("[\"session\"]", "f".repeat(32)), nonce))
        assertNull(BridgeProtocol.parse(site, url, "[\"session\"]", nonce))
        assertNull(BridgeProtocol.parse(site, url, null, nonce))
        // unknown method, wrong arguments, not a list of strings, too long
        listOf(
            "[\"credential\"]", "[\"verify\",\"a\"]", "[\"session\",\"x\"]", "[\"verify\",1,2]", "{\"m\":\"session\"}", "[]",
            "[\"verify\",\"${"a".repeat(200)}\",\"123456\"]", "not json", "[\"version\"] x",
        ).forEach { assertNull("accepted: $it", BridgeProtocol.parse(site, url, msg(it), nonce)) }
    }

    @Test
    fun theTokenIsRandomAndLongEnough() {
        val a = BridgeProtocol.newNonce(SecureRandom())
        val b = BridgeProtocol.newNonce(SecureRandom())
        assertTrue(Regex("^[0-9a-f]{32}$").matches(a))
        assertNotEquals(a, b)
    }

    @Test
    fun theInjectedObjectIsFrozenTopFrameOnlyAndUsesTheDialogCapturedAtStart() {
        val js = BridgeProtocol.script(nonce, "home")
        assertTrue(js.contains("Object.freeze("))
        assertTrue(js.contains("Object.defineProperty(window, 'ArxResidentApp'"))
        assertTrue(js.contains("configurable: false"))
        assertTrue(js.contains("writable: false"))
        assertTrue(js.contains("window.top !== window"))
        assertTrue(js.contains("'/home/'"))
        // the page's own scripts run later: the dialog function and JSON are taken before them
        assertTrue(js.indexOf("window.prompt") < js.indexOf("Object.freeze("))
        assertTrue(js.contains("JSON.stringify"))
        BridgeProtocol.METHODS.forEach { assertTrue(it, js.contains("$it: function")) }
        // nothing but the token and the prefix is put into the script
        assertFalse(js.contains("credential"))
        assertFalse(js.contains("addJavascriptInterface"))
    }
}
