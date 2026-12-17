package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.KeyPairGenerator
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.security.spec.X509EncodedKeySpec
import java.util.Base64

/**
 * TENANTS-ANDROID-2690: what the app sends to the gate and what it lets the page see (services/tenants/gate_app.py r_pair_verify and
 * r_session; gate_session.signed_message). The expected exchange message below was computed with the server's own
 * gate_session.signed_message for the same invented values.
 */
class GateProtocolTest {
    private val credential = "arxr1_" + "A".repeat(80)

    @Test
    fun theSignedExchangeMessageIsTheServersByteForByte() {
        val expected = "arx-gate-exchange-v1\n0123456789abcdef\n1765800000\n7d1e2fb0f1c36810083d1f83771ca9a48c36dd631324dd6eee45903d65afdf59"
        assertEquals(expected, String(GateProtocol.signedMessage("0123456789abcdef", 1765800000L, credential), Charsets.US_ASCII))
        assertEquals("7d1e2fb0f1c36810083d1f83771ca9a48c36dd631324dd6eee45903d65afdf59", GateProtocol.sha256Hex(credential))
    }

    @Test
    fun theDeviceKeySignsWithEs256AndPublishesItsSpki() {
        // on the phone: a non-exportable P-256 key in the Keystore; here the same JCA calls with a software key
        val pair = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()
        val message = GateProtocol.signedMessage("0123456789abcdef", 1765800000L, credential)
        val sig = JcaSigning.sign(pair.private, message)
        assertNotNull(sig)
        assertTrue(Regex("^[A-Za-z0-9_-]+$").matches(sig!!))
        val raw = Base64.getUrlDecoder().decode(sig)
        assertTrue(Signature.getInstance("SHA256withECDSA").apply { initVerify(pair.public); update(message) }.verify(raw))
        val spki = JcaSigning.publicKey(pair.public)
        assertFalse(spki.contains('=') || spki.contains('+') || spki.contains('/'))
        val decoded = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(Base64.getUrlDecoder().decode(spki)))
        assertEquals(pair.public, decoded)
    }

    @Test
    fun thePairingBodyNamesAnAndroidDeviceWithItsKey() {
        val body = MiniJson.parseObject(GateProtocol.verifyBody("a".repeat(43), "123456", "PUBKEY", "1.0.0"))!!
        assertEquals(setOf("attempt", "code", "device"), body.keys)
        @Suppress("UNCHECKED_CAST")
        val device = body["device"] as Map<String, Any?>
        assertEquals("android", device["kind"])
        assertEquals("Android · app", device["label"])
        assertEquals("PUBKEY", device["key"])
        assertEquals("1.0.0", device["app_version"])
        val s = MiniJson.parseObject(GateProtocol.sessionBody(credential, 1765800000L, "SIG"))!!
        assertEquals(mapOf("credential" to credential, "ts" to 1765800000L, "signature" to "SIG"), s)
        val seen = MiniJson.parseObject(GateProtocol.seenBody(7, "1.2.0", "req-12345678"))!!
        assertEquals(mapOf("version_code" to 7L, "version_name" to "1.2.0", "client_request_id" to "req-12345678"), seen)
    }

    @Test
    fun malformedInputsNeverReachTheNetwork() {
        assertTrue(GateProtocol.codeOk("012345"))
        listOf("", "12345", "1234567", "12a456", " 123456").forEach { assertFalse(it, GateProtocol.codeOk(it)) }
        assertTrue(GateProtocol.attemptOk("a".repeat(43)))
        listOf("", "a".repeat(42), "a".repeat(44), "a".repeat(42) + "=").forEach { assertFalse(it, GateProtocol.attemptOk(it)) }
    }

    @Test
    fun thePageNeverSeesTheCredential() {
        val verified = mapOf("device_id" to "0123456789abcdef", "state" to "active", "kind" to "android", "credential" to credential)
        assertEquals(GateProtocol.Paired("0123456789abcdef", credential), GateProtocol.pairedOf(200, verified))
        val page = GateProtocol.verifyForPage(200, verified)
        assertFalse(page.contains(credential))
        assertEquals(mapOf("status" to 200L, "device_id" to "0123456789abcdef", "state" to "active", "kind" to "android"), MiniJson.parseObject(page))

        val exchanged = mapOf("session" to "S".repeat(43), "expires_in" to 900L, "device_id" to "0123456789abcdef", "credential" to credential)
        assertEquals(GateProtocol.Exchanged("S".repeat(43), 900L, credential), GateProtocol.exchangedOf(200, exchanged))
        val sessionPage = GateProtocol.sessionForPage(GateProtocol.exchangedOf(200, exchanged)!!)
        assertFalse(sessionPage.contains(credential))
        assertEquals(mapOf("status" to 200L, "session" to "S".repeat(43), "expires_in" to 900L), MiniJson.parseObject(sessionPage))
    }

    @Test
    fun aRefusalIsPassedOnWithItsCodeAndNothingElse() {
        val body = mapOf("code" to "code_wrong", "attempts_left" to 3L, "credential" to credential, "debug" to "x")
        val page = MiniJson.parseObject(GateProtocol.failureForPage(409, body))!!
        assertEquals(mapOf("status" to 409L, "code" to "code_wrong", "attempts_left" to 3L), page)
        assertEquals(mapOf("status" to 0L, "code" to "offline"), MiniJson.parseObject(GateProtocol.failureForPage(0, null)))
        assertEquals(mapOf("status" to 502L, "code" to "server_error"), MiniJson.parseObject(GateProtocol.failureForPage(502, null)))
    }

    @Test
    fun aSuccessWithoutAWellFormedCredentialIsNotASuccess() {
        assertNull(GateProtocol.pairedOf(200, mapOf("device_id" to "0123456789abcdef", "state" to "active", "kind" to "android")))
        assertNull(GateProtocol.pairedOf(200, mapOf("device_id" to "xyz", "credential" to credential)))
        assertNull(GateProtocol.pairedOf(409, mapOf("device_id" to "0123456789abcdef", "credential" to credential)))
        assertNull(GateProtocol.exchangedOf(200, mapOf("session" to "S", "expires_in" to 900L)))
        assertNull(GateProtocol.exchangedOf(200, mapOf("session" to "", "expires_in" to 900L, "credential" to credential)))
    }

    @Test
    fun anEndedDeviceDropsWhatTheAppHolds() {
        assertTrue(GateProtocol.endsDevice(401, mapOf("code" to "device_ended")))
        assertTrue(GateProtocol.endsDevice(401, mapOf("code" to "credential_invalid")))
        listOf("signature_invalid", "stale_request", "pending_approval", "rate_limited").forEach {
            assertFalse(it, GateProtocol.endsDevice(401, mapOf("code" to it)))
        }
        assertFalse(GateProtocol.endsDevice(0, null))
    }
}
