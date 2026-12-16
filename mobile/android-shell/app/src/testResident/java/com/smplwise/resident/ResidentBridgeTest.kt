package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.util.Base64
import javax.crypto.KeyGenerator

/**
 * TENANTS-ANDROID-2690: what the app does behind `window.ArxResidentApp` (CR-TENANTS-2690 10.2; docs/security/TENANTS_RESIDENT_GATE.md
 * 5.3, T7): it pairs and exchanges the device credential itself, keeps the credential sealed, signs every exchange with the device key,
 * and hands the page only the short session. A fake gate answers; invented values only.
 */
class ResidentBridgeTest {
    private val c1 = "arxr1_" + "A".repeat(80)
    private val c2 = "arxr1_" + "B".repeat(80)
    private val dev = "0123456789abcdef"
    private val attempt = "t".repeat(43)

    private class FakeGate : ResidentBridge.Http {
        val calls = mutableListOf<Triple<String, String?, String?>>() // path, body, session
        val answers = ArrayDeque<ResidentBridge.Answer>()
        override fun post(path: String, body: String, session: String?): ResidentBridge.Answer {
            calls += Triple(path, body, session)
            return answers.removeFirstOrNull() ?: ResidentBridge.Answer(0, null)
        }

        override fun get(path: String, session: String?): ResidentBridge.Answer {
            calls += Triple(path, null, session)
            return answers.removeFirstOrNull() ?: ResidentBridge.Answer(0, null)
        }
    }

    private class SoftKeys : ResidentBridge.Keys {
        var pair = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()
        var resets = 0
        override fun publicKey(): String? = JcaSigning.publicKey(pair.public)
        override fun sign(message: ByteArray): String? = JcaSigning.sign(pair.private, message)
        override fun reset() {
            resets++
            pair = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()
        }
    }

    private class MemorySlots : CredentialVault.Slots {
        val values = linkedMapOf<String, String>()
        var commits = 0
        var failNext = 0 // the next N commits fail (a full disk, a Keystore hiccup)
        override fun get(name: String): String? = values[name]
        override fun commit(changes: Map<String, String?>): Boolean {
            commits++
            if (failNext > 0) {
                failNext--
                return false
            }
            changes.forEach { (k, v) -> if (v == null) values.remove(k) else values[k] = v }
            return true
        }
    }

    private class MemoryOffers : ResidentBridge.Offers {
        override var page: String = ""
    }

    private val gate = FakeGate()
    private val keys = SoftKeys()
    private val slots = MemorySlots()
    private val vault = CredentialVault(AesGcmSealer(KeyGenerator.getInstance("AES").apply { init(256) }.generateKey().let { k -> { k } }), slots)
    private val offers = MemoryOffers()
    private var installs = 0
    private val bridge = ResidentBridge(
        http = gate, keys = keys, vault = vault, offers = offers, versionName = "1.0.0", versionCode = 5,
        clock = { 1765800000L }, background = { it.run() }, requestId = { "req-12345678" }, install = { installs++ },
    )

    private fun ok(vararg pairs: Pair<String, Any?>) = ResidentBridge.Answer(200, MiniJson.write(mapOf(*pairs)))

    private fun pair() {
        gate.answers += ok("device_id" to dev, "state" to "active", "kind" to "android", "credential" to c1)
        bridge.verify(attempt, "123456")
    }

    @Test
    fun versionIsTheAppsVersionName() {
        assertEquals("1.0.0", bridge.version())
    }

    @Test
    fun pairingKeepsTheCredentialAndTellsThePageOnlyTheDevice() {
        gate.answers += ok("device_id" to dev, "state" to "active", "kind" to "android", "credential" to c1)
        val page = bridge.verify(attempt, "123456")
        assertFalse(page.contains(c1))
        assertEquals(mapOf("status" to 200L, "device_id" to dev, "state" to "active", "kind" to "android"), MiniJson.parseObject(page))
        assertEquals(CredentialVault.Held(dev, c1), vault.load())
        val (path, body, session) = gate.calls.single()
        assertEquals("pair/verify", path)
        assertNull(session)
        val sent = MiniJson.parseObject(body)!!
        @Suppress("UNCHECKED_CAST")
        val device = sent["device"] as Map<String, Any?>
        assertEquals("android", device["kind"])
        assertEquals(keys.publicKey(), device["key"])
        assertEquals(attempt, sent["attempt"])
    }

    @Test
    fun aMalformedCodeOrAttemptNeverReachesTheGate() {
        assertEquals(422L, MiniJson.parseObject(bridge.verify(attempt, "12345"))!!["status"])
        assertEquals(422L, MiniJson.parseObject(bridge.verify("short", "123456"))!!["status"])
        assertTrue(gate.calls.isEmpty())
    }

    @Test
    fun aRefusedPairingStoresNothing() {
        gate.answers += ResidentBridge.Answer(409, "{\"code\":\"code_wrong\",\"attempts_left\":2}")
        val page = MiniJson.parseObject(bridge.verify(attempt, "123456"))!!
        assertEquals(mapOf("status" to 409L, "code" to "code_wrong", "attempts_left" to 2L), page)
        assertNull(vault.load())
    }

    @Test
    fun withoutAPairingThereIsNoSessionAndNoRequest() {
        assertEquals(mapOf("status" to 401L, "code" to "credential_invalid"), MiniJson.parseObject(bridge.session()))
        assertTrue(gate.calls.isEmpty())
    }

    @Test
    fun theExchangeIsSignedRotatesTheCredentialAndGivesThePageOnlyTheSession() {
        pair()
        gate.answers += ok("session" to "S".repeat(43), "expires_in" to 900L, "device_id" to dev, "credential" to c2)
        val page = bridge.session()
        assertEquals(mapOf("status" to 200L, "session" to "S".repeat(43), "expires_in" to 900L), MiniJson.parseObject(page))
        assertFalse(page.contains(c1) || page.contains(c2))
        // the new credential is kept, the old one is gone
        assertEquals(CredentialVault.Held(dev, c2), vault.load())
        val (path, body, _) = gate.calls[1]
        assertEquals("session", path)
        val sent = MiniJson.parseObject(body)!!
        assertEquals(c1, sent["credential"])
        assertEquals(1765800000L, sent["ts"])
        val sig = Base64.getUrlDecoder().decode(sent["signature"] as String)
        val message = GateProtocol.signedMessage(dev, 1765800000L, c1)
        assertTrue(Signature.getInstance("SHA256withECDSA").apply { initVerify(keys.pair.public); update(message) }.verify(sig))
    }

    @Test
    fun afterAnExchangeTheAppAsksForUpdatesAndReportsItsVersionOnce() {
        pair()
        gate.answers += ok("session" to "S".repeat(43), "expires_in" to 900L, "device_id" to dev, "credential" to c2)
        gate.answers += ok("available" to true, "version_code" to 6L, "version_name" to "1.1.0", "size" to 1000L, "sha256" to "ab".repeat(32),
            "filename" to "SmplWiseResident-1.1.0.apk", "file" to "/home/app/file/T1", "min_version" to 0L, "update_available" to true)
        gate.answers += ok("update_available" to true)
        bridge.session()
        assertEquals("{\"version\":\"1.1.0\",\"required\":false}", bridge.update())
        val paths = gate.calls.map { it.first }
        assertEquals(listOf("pair/verify", "session", "app/update", "app/seen"), paths)
        assertEquals("S".repeat(43), gate.calls[2].third)
        assertEquals(mapOf("version_code" to 5L, "version_name" to "1.0.0", "client_request_id" to "req-12345678"), MiniJson.parseObject(gate.calls[3].second))
        // the second exchange asks for updates again but reports the version no more
        gate.answers += ok("session" to "T".repeat(43), "expires_in" to 900L, "device_id" to dev, "credential" to c1)
        gate.answers += ok("available" to false, "min_version" to 0L)
        bridge.session()
        assertEquals(listOf("pair/verify", "session", "app/update", "app/seen", "session", "app/update"), gate.calls.map { it.first })
        assertEquals("", bridge.update())
    }

    @Test
    fun anEndedDeviceForgetsTheCredential() {
        pair()
        gate.answers += ResidentBridge.Answer(401, "{\"code\":\"device_ended\"}")
        assertEquals(mapOf("status" to 401L, "code" to "device_ended"), MiniJson.parseObject(bridge.session()))
        assertNull(vault.load())
    }

    @Test
    fun aClockOrSignatureRefusalKeepsThePairing() {
        pair()
        gate.answers += ResidentBridge.Answer(401, "{\"code\":\"stale_request\"}")
        assertEquals(401L, MiniJson.parseObject(bridge.session())!!["status"])
        assertNotNull(vault.load())
    }

    @Test
    fun aBrokenSuccessIsNotPassedOn() {
        pair()
        gate.answers += ok("session" to "S".repeat(43), "expires_in" to 900L, "device_id" to dev, "credential" to "leaked")
        val page = bridge.session()
        assertFalse(page.contains("leaked"))
        assertEquals(0L, MiniJson.parseObject(page)!!["status"])
        assertEquals(CredentialVault.Held(dev, c1), vault.load())
    }

    @Test
    fun forgetDropsTheCredentialAndTheDeviceKey() {
        pair()
        bridge.forget()
        assertNull(vault.load())
        assertEquals(1, keys.resets)
    }

    @Test
    fun installUpdateHandsOverToTheUpdater() {
        bridge.installUpdate()
        assertEquals(1, installs)
    }

    @Test
    fun theDispatcherAnswersEachMethodOfTheContract() {
        assertEquals("1.0.0", bridge.handle(BridgeProtocol.Call("version", emptyList())))
        assertEquals(401L, MiniJson.parseObject(bridge.handle(BridgeProtocol.Call("session", emptyList())))!!["status"])
        assertEquals("", bridge.handle(BridgeProtocol.Call("update", emptyList())))
        assertEquals("", bridge.handle(BridgeProtocol.Call("forget", emptyList())))
        assertEquals("", bridge.handle(BridgeProtocol.Call("installUpdate", emptyList())))
        assertEquals(1, installs)
    }
    // ---- security review 2026-12-16 L3: a credential that cannot be kept is never reported as kept --------------------------

    @Test
    fun aPairingWhoseCredentialCannotBeStoredIsRetriedOnceAndNotReportedAsPaired() {
        slots.failNext = 2
        gate.answers += ok("device_id" to dev, "state" to "active", "kind" to "android", "credential" to c1)
        val page = MiniJson.parseObject(bridge.verify(attempt, "123456"))!!
        assertEquals(mapOf("status" to 0L, "code" to "credential_unsaved"), page)
        assertEquals(2, slots.commits)
    }

    @Test
    fun oneFailedWriteIsRetriedAndThePairingStands() {
        slots.failNext = 1
        gate.answers += ok("device_id" to dev, "state" to "active", "kind" to "android", "credential" to c1)
        assertEquals(200L, MiniJson.parseObject(bridge.verify(attempt, "123456"))!!["status"])
        assertEquals(CredentialVault.Held(dev, c1), vault.load())
    }

    @Test
    fun aRotatedCredentialThatCannotBeStoredGivesThePageNoSessionAndTheAppGoesOnWithTheNewOne() {
        pair()
        slots.failNext = 2
        gate.answers += ok("session" to "S".repeat(43), "expires_in" to 900L, "device_id" to dev, "credential" to c2)
        assertEquals(mapOf("status" to 0L, "code" to "credential_unsaved"), MiniJson.parseObject(bridge.session()))
        // the gate already rotated: the next exchange presents the newest value (kept in memory), not the old one
        gate.answers += ok("session" to "T".repeat(43), "expires_in" to 900L, "device_id" to dev, "credential" to c1)
        assertEquals(200L, MiniJson.parseObject(bridge.session())!!["status"])
        val sessions = gate.calls.filter { it.first == "session" }
        assertEquals(c2, MiniJson.parseObject(sessions.last().second)!!["credential"])
    }

    // ---- security review 2026-12-16 M2: leaving a site --------------------------------------------------------------------

    @Test
    fun leavingRemovesTheCredentialAndTheDeviceKey() {
        pair()
        assertTrue(bridge.leave())
        assertNull(vault.load())
        assertEquals(1, keys.resets)
    }

    @Test
    fun aCredentialThatCannotBeRemovedFailsTheLeaveAndKeepsTheDeviceKey() {
        pair()
        slots.failNext = 1
        assertFalse(bridge.leave())
        assertEquals(0, keys.resets)
    }
}
