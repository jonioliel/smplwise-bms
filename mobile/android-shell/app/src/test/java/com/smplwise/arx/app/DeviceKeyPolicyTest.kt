package com.smplwise.arx.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import com.smplwise.arx.app.DeviceKeyPolicy.Promote
import com.smplwise.arx.app.DeviceKeyPolicy.PromptKind
import org.junit.Test

/** MFA-DEVICEKEY-2490 (+ MFA-DEVICEKEY-ATTEST-2490 attestation challenge, FIX-PHONEKEY-2570 prompt from the signed payload): what the app agrees to sign with the phone key (DeviceKeyPolicy) and the bridge calls that reach it. */
class DeviceKeyPolicyTest {
    private val origin = "https://site.example.com"
    private val key = "dk_0123456789abcdef01234567"
    private val nonce = "dkn_" + "A".repeat(43)

    private fun p(purpose: String, o: String = origin, user: String = "u1", k: String = key, action: String = "-") =
        "arx-device-key|v1|$purpose|$o|$user|$k|$action|$nonce"

    @Test
    fun onlyThisServersPayloadsAreSigned() {
        assertNotNull(DeviceKeyPolicy.acceptable(p("step_up", action = "system.configure"), origin, key))
        assertNotNull(DeviceKeyPolicy.acceptable(p("step_up"), "https://SITE.example.com:443/", key))
        assertNull(DeviceKeyPolicy.acceptable(p("step_up", o = "https://evil.example.com"), origin, key))
        assertNull(DeviceKeyPolicy.acceptable(p("step_up", o = "http://site.example.com"), origin, key))
    }

    @Test
    fun aPayloadMustNameThisAppsKeyExceptARegistration() {
        assertNull(DeviceKeyPolicy.acceptable(p("step_up", k = "dk_ffffffffffffffffffffffff"), origin, key))
        assertNull(DeviceKeyPolicy.acceptable(p("step_up"), origin, null))
        assertNotNull(DeviceKeyPolicy.acceptable(p("register", k = "-"), origin, null))
        assertNull(DeviceKeyPolicy.acceptable(p("register"), origin, null)) // a registration names no key yet
        assertNotNull(DeviceKeyPolicy.acceptable(p("sign_in", user = "-"), origin, key))
        assertNull(DeviceKeyPolicy.acceptable(p("sign_in"), origin, key)) // a sign-in payload carries no user
    }

    @Test
    fun malformedPayloadsAreRefused() {
        assertNull(DeviceKeyPolicy.parse("arx-device-key|v2|step_up|$origin|u1|$key|-|$nonce"))
        assertNull(DeviceKeyPolicy.parse(p("disarm")))
        assertNull(DeviceKeyPolicy.parse(p("step_up", action = "Bad Action")))
        assertNull(DeviceKeyPolicy.parse(p("step_up") + "|extra"))
        assertNull(DeviceKeyPolicy.parse("arx-device-key|v1|step_up|$origin|u1|$key|-|short"))
        assertNull(DeviceKeyPolicy.parse("x".repeat(DeviceKeyPolicy.MAX_PAYLOAD + 1)))
        assertNull(DeviceKeyPolicy.parse(null))
    }

    @Test
    fun theScreenLockIsOfferedOnlyWhereAPerUseKeyCanTakeIt() { // owner q23 b; per-use + screen lock needs Android 11 (API 30)
        assertEquals(DeviceKeyPolicy.AUTH_ANY, DeviceKeyPolicy.effectiveKind(null, 30))
        assertEquals(DeviceKeyPolicy.AUTH_ANY, DeviceKeyPolicy.effectiveKind("biometric_or_screen_lock", 34))
        assertEquals(DeviceKeyPolicy.AUTH_BIOMETRIC, DeviceKeyPolicy.effectiveKind("biometric", 34))
        assertEquals(DeviceKeyPolicy.AUTH_BIOMETRIC, DeviceKeyPolicy.effectiveKind(null, 29))
    }

    @Test
    fun oneKeyPerServer() {
        val a = DeviceKeyPolicy.alias("https://site.example.com")
        assertEquals(a, DeviceKeyPolicy.alias("https://SITE.example.com:443"))
        assertNotEquals(a, DeviceKeyPolicy.alias("https://other.example.com"))
        assertTrue(a.startsWith("arx_device_key_v1_") && a.length == "arx_device_key_v1_".length + 24)
    }

    /** FIX-PHONEKEY-2570 (second deep review SA2-02): the prompt says what the SIGNED payload says - the page's text plays no part. */
    private fun promptFor(payload: String) = DeviceKeyPolicy.promptOf(DeviceKeyPolicy.acceptable(payload, origin, key) ?: DeviceKeyPolicy.acceptable(payload, origin, null)!!)

    @Test
    fun thePromptIsBuiltFromTheSignedPayloadOnly() {
        // a page that asks to sign a permission change while it shows "open the door" gets the permission change on the phone
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.PERMISSIONS), promptFor(p("step_up", action = "rbac.assign")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.DOOR), promptFor(p("step_up", action = "door.open")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.DISARM), promptFor(p("step_up", action = "alarm.disarm")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.BYPASS), promptFor(p("step_up", action = "alarm.bypass")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.USERS), promptFor(p("step_up", action = "identity.local.manage")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.FACTOR_RESET), promptFor(p("step_up", action = "auth.second_factor.reset")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.SETTINGS), promptFor(p("step_up", action = "system.configure")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.SETTINGS), promptFor(p("step_up", action = "nvr.configure")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.RESTORE), promptFor(p("step_up", action = "backup.restore")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.OTHER, "tickets.manage"), promptFor(p("step_up", action = "tickets.manage")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.IDENTITY), promptFor(p("step_up")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.REGISTER), promptFor(p("register", k = "-")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.SIGN_IN), promptFor(p("sign_in", user = "-")))
    }

    /** FIX-SA3-2571 (third deep review SA3-02): the line names the exact signed action - no family guess that says something else. */
    @Test
    fun thePromptNamesTheExactSignedAction() {
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.BACKUP), promptFor(p("step_up", action = "backup.manage"))) // settings / a manual backup
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.RESTORE), promptFor(p("step_up", action = "backup.restore")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.DOOR), promptFor(p("step_up", action = "access.doors.open")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.DOOR), promptFor(p("step_up", action = "access.release")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.OTHER, "access.doors.automate"), promptFor(p("step_up", action = "access.doors.automate"))) // not a door opening
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.SYSTEM_UPDATE), promptFor(p("step_up", action = "system.update")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.PARTNERS), promptFor(p("step_up", action = "partner.manage")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.BRIDGE_ROTATE), promptFor(p("step_up", action = "bridge.key.rotate")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.BRIDGE), promptFor(p("step_up", action = "bridge.key.code_revealed")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.ADMIN_ROLE), promptFor(p("step_up", action = "rbac.system_admin.assign")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.KEY_ADD), promptFor(p("step_up", action = "auth.device_key.register")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.KEY_REVOKE), promptFor(p("step_up", action = "auth.device_key.revoke")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.FACTORS), promptFor(p("step_up", action = "auth.something_new")))
        assertEquals(DeviceKeyPolicy.Prompt(PromptKind.SETTINGS), promptFor(p("step_up", action = "tickets.configure")))
    }

    /** FIX-SA3-2571 (SA3-01): the new key lives beside the active one; the fingerprint prefix matches the server's `fp`. */
    @Test
    fun theNewKeyHasItsOwnSlotAndTheServersFingerprintPrefix() {
        val a = DeviceKeyPolicy.alias("https://site.example.com")
        assertEquals(listOf(a, a + "_b"), DeviceKeyPolicy.slots(a))
        assertEquals(a + "_b", DeviceKeyPolicy.otherSlot(a, a))
        assertEquals(a, DeviceKeyPolicy.otherSlot(a, a + "_b"))
        // SHA-256("abc") = ba7816bf8f01cfea...: the first 16 hex characters, as services/app_refresh_key.fingerprint_prefix
        assertEquals("ba7816bf8f01cfea", DeviceKeyPolicy.fingerprintPrefix("abc".toByteArray(Charsets.UTF_8)))
    }

    /**
     * ANDROID-211: the app's `pendingFp` for a real P-256 key equals the server's `fp`. The vector was computed by the server's own
     * code (services/app_refresh_key.parse_public_key + fingerprint_prefix) for a fixed key; the JVM's X.509 encoding of the same key
     * (what `PublicKey.getEncoded()` gives on Android) is byte for byte the bytes the app sends.
     */
    @Test
    fun theWaitingKeysFingerprintIsTheServersFp() {
        val publicKey = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAERxw-dYxJBChbun5TEY7Q9SSt6wdX0lvS-Oew1236cUzdUg96yoqLkXrMN_Ud6PDJu-OthYOC5wLcJaEtCfeoWA"
        val der = java.util.Base64.getUrlDecoder().decode(publicKey)
        assertEquals("c4d91143230d3307", DeviceKeyPolicy.fingerprintPrefix(der))
        val reEncoded = java.security.KeyFactory.getInstance("EC").generatePublic(java.security.spec.X509EncodedKeySpec(der)).encoded
        assertTrue(der.contentEquals(reEncoded))
        assertEquals(publicKey, DeviceKeyPolicy.b64u(reEncoded))
    }

    /** ANDROID-211: a phone upgraded from 2.1.0 keeps its key in the plain alias; a damaged stored slot never points elsewhere. */
    @Test
    fun theActiveSlotDefaultsToThePlainAlias() {
        val a = DeviceKeyPolicy.alias("https://site.example.com")
        assertEquals(a, DeviceKeyPolicy.activeSlot(a, null)) // 2.1.0 and earlier: no slot stored
        assertEquals(a + "_b", DeviceKeyPolicy.activeSlot(a, a + "_b"))
        assertEquals(a, DeviceKeyPolicy.activeSlot(a, a))
        assertEquals(a, DeviceKeyPolicy.activeSlot(a, "arx_device_key_v1_other_b")) // another server's slot is not this one's
        assertEquals(a, DeviceKeyPolicy.activeSlot(a, ""))
    }

    /** ANDROID-211: only a key create() recorded is a waiting key - an entry without its fingerprint is a leftover. */
    @Test
    fun aWaitingKeyNeedsItsEntryAndItsRecordedFingerprint() {
        assertEquals("c4d91143230d3307", DeviceKeyPolicy.waitingFp(true, "c4d91143230d3307"))
        assertNull(DeviceKeyPolicy.waitingFp(true, null)) // an old entry whose deletion failed, a create cut short
        assertNull(DeviceKeyPolicy.waitingFp(false, "c4d91143230d3307")) // the entry is gone (the Keystore was cleared)
        assertNull(DeviceKeyPolicy.waitingFp(true, "C4D91143230D3307"))
        assertNull(DeviceKeyPolicy.waitingFp(true, "c4d91143230d330"))
    }

    /** FIX-SA3-2571 (review 6 R6SM-12): a waiting key is replaced only when the page names it after reading the list. */
    @Test
    fun aWaitingKeyIsReplacedOnlyByName() {
        assertTrue(DeviceKeyPolicy.mayCreate(null, ""))
        assertTrue(DeviceKeyPolicy.mayCreate(null, "c4d91143230d3307"))
        assertTrue(DeviceKeyPolicy.mayCreate("c4d91143230d3307", "c4d91143230d3307"))
        assertFalse(DeviceKeyPolicy.mayCreate("c4d91143230d3307", "")) // the bridge sends "" when the page names none
        assertFalse(DeviceKeyPolicy.mayCreate("c4d91143230d3307", "0000000000000000"))
    }

    /** FIX-SA3-2571 (SA3-01) + ANDROID-211: setKeyId promotes only a waiting key and never under the active key's own id. */
    @Test
    fun setKeyIdPromotesOnlyAWaitingKey() {
        val other = "dk_ffffffffffffffffffffffff"
        val fp = "c4d91143230d3307"
        assertEquals(Promote.PROMOTE, DeviceKeyPolicy.promoteOf(other, fp, true, key)) // the normal registration: old key active, new one waits
        assertEquals(Promote.PROMOTE, DeviceKeyPolicy.promoteOf(other, fp, false, null)) // the first key of this phone
        assertEquals(Promote.ALREADY_ACTIVE, DeviceKeyPolicy.promoteOf(key, null, true, key)) // a repeated setKeyId
        assertEquals(Promote.ALREADY_ACTIVE, DeviceKeyPolicy.promoteOf(key, fp, true, key)) // never the new key under the old id
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(other, null, true, key)) // nothing waits: the active key keeps its id
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(key, null, false, null)) // no key at all
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf("not-a-key-id", fp, true, key))
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(null, fp, true, key))
    }

    /** ANDROID-212 (review 2.61 M4): setKeyId({keyId, fp}) promotes the waiting key only when it is the key the server registered. */
    @Test
    fun setKeyIdWithTheServersFpPromotesOnlyThatKey() {
        val other = "dk_ffffffffffffffffffffffff"
        val a = "c4d91143230d3307" // the key the server registered
        val b = "0123456789abcdef" // a key another registration made meanwhile
        assertEquals(Promote.PROMOTE, DeviceKeyPolicy.promoteOf(other, a, true, key, a))
        assertEquals(Promote.PROMOTE, DeviceKeyPolicy.promoteOf(other, a, false, null, a)) // the first key of this phone
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(other, b, true, key, a)) // the review's race: never B under A's id
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(other, b, false, null, a))
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(other, null, true, key, a)) // nothing waits
        assertEquals(Promote.ALREADY_ACTIVE, DeviceKeyPolicy.promoteOf(key, b, true, key, a)) // a repeated setKeyId stays a no-op
        // a malformed fp is refused, never read as "no fp" (which would promote whatever waits)
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(other, a, true, key, ""))
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(other, a, true, key, "C4D91143230D3307"))
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(other, a, true, key, "c4d91143230d330"))
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf("not-a-key-id", a, true, key, a))
        // an older page (2.58-2.61) sends the id only: the waiting key is promoted as in 2.1.1
        assertEquals(Promote.PROMOTE, DeviceKeyPolicy.promoteOf(other, b, true, key, null))
    }

    /** ANDROID-212 (review 2.61 M4): while a create runs, a second create (and a sign, setKeyId, remove) answers `busy`. */
    @Test
    fun aCreateIsNotOverlappedByAnotherPhoneKeyCall() {
        for (t in listOf("deviceKeyCreate", "deviceKeySign", "deviceKeySetId", "deviceKeyDelete")) {
            assertTrue(t, DeviceKeyPolicy.busyFor(t, creating = true, signing = false))
            assertFalse(t, DeviceKeyPolicy.busyFor(t, creating = false, signing = false))
        }
        assertFalse(DeviceKeyPolicy.busyFor("deviceKeyStatus", creating = true, signing = true)) // status always answers
        assertTrue(DeviceKeyPolicy.busyFor("deviceKeySign", creating = false, signing = true)) // one prompt at a time (as before)
        assertTrue(DeviceKeyPolicy.busyFor("deviceKeyCreate", creating = false, signing = true)) // the waiting key is not replaced mid-sign
        assertFalse(DeviceKeyPolicy.busyFor("deviceKeySetId", creating = false, signing = true))
        assertFalse(DeviceKeyPolicy.busyFor("deviceKeyDelete", creating = false, signing = true))
        assertTrue(BridgePolicy.DEVICE_KEY_TYPES.all { it == "deviceKeyStatus" || DeviceKeyPolicy.busyFor(it, creating = true, signing = false) })
    }

    /**
     * ANDROID-212 (review 2.61 M4), the review's scenario on the phone's state machine (the pure parts of WebActivity / DeviceKey):
     * two registrations overlap; the old good key must stay active and the server's key must be the one promoted.
     */
    @Test
    fun twoOverlappingRegistrationsNeverLeaveTheWrongKeyActive() {
        val serverIdOfA = "dk_aaaaaaaaaaaaaaaaaaaaaaaa"
        val fpA = "aaaaaaaaaaaaaaaa"
        val fpB = "bbbbbbbbbbbbbbbb"
        var creating = false
        var waiting: String? = null
        // flow 1: create (nothing waits) - the UI thread marks the create before the io job
        assertFalse(DeviceKeyPolicy.busyFor("deviceKeyCreate", creating, false))
        assertTrue(DeviceKeyPolicy.mayCreate(waiting, ""))
        creating = true
        // flow 2 (a double tap): its create arrives before flow 1's answer - refused, nothing is replaced
        assertTrue(DeviceKeyPolicy.busyFor("deviceKeyCreate", creating, false))
        waiting = fpA
        creating = false // flow 1's answer
        // flow 2 again after the answer, naming no waiting key: refused as `pending` (the page re-reads the list first)
        assertFalse(DeviceKeyPolicy.mayCreate(waiting, ""))
        // even if a page did replace A with B (it named A as replaceFp), A's id with A's fp never promotes B
        assertTrue(DeviceKeyPolicy.mayCreate(waiting, fpA))
        waiting = fpB
        assertEquals(Promote.REFUSE, DeviceKeyPolicy.promoteOf(serverIdOfA, waiting, true, key, fpA))
        // and the right key is promoted when it is the one waiting
        assertEquals(Promote.PROMOTE, DeviceKeyPolicy.promoteOf(serverIdOfA, fpA, true, key, fpA))
    }

    @Test
    fun theBridgeTellsThePageItKeepsTheActiveKeyUntilTheServerConfirms() {
        val js = BridgeScript.source("2.1.1", "/arx/", "0123abcd")
        assertTrue(js.contains("atomicKeys: true")) // the page offers the registration only to an app that does this (SA3-01)
        assertTrue(js.contains("document.documentElement.inert = true")) // SA4-03: nothing of the page is reachable while locked
        assertTrue(js.contains("replaceFp: String((o && o.replaceFp) || '')")) // review 6 R6SM-12: a waiting key is replaced only by name
        // ANDROID-212 (review 2.61 M4): setKeyId takes {keyId, fp} and still a plain id (an older page); the page learns it from the flag
        assertTrue(js.contains("setKeyIdFp: true"))
        assertTrue(js.contains("var o = (k !== null && typeof k === 'object') ? k : { keyId: k };"))
        assertTrue(js.contains("keyId: String(o.keyId), fp: String(o.fp || '')"))
    }

    @Test
    fun anApprovalShowsTheSignedNumber() { // the number inside the signed action, not one the page claims
        assertEquals(DeviceKeyPolicy.Prompt(DeviceKeyPolicy.PromptKind.APPROVAL, "42"), promptFor(p("step_up", action = "auth.push_approval.n42")))
        assertEquals(DeviceKeyPolicy.PromptKind.FACTORS, promptFor(p("step_up", action = "auth.push_approval.n4")).kind) // not a 2-digit number
    }

    @Test
    fun theBridgeDoesNotPassThePagesTextToTheApp() {
        val js = BridgeScript.source("2.1.0", "/arx/", "0123abcd")
        assertTrue(js.contains("sign: function (payload) { return ask({ type: 'deviceKeySign', payload: String(payload) }); }"))
        assertFalse(js.contains("text: String(text"))
        assertTrue(js.contains("signedPrompt: true")) // the page offers the registration only to an app that does this
    }

    @Test
    fun theBridgeOffersTheDeviceKeyCalls() {
        val js = BridgeScript.source("2.0.0", "/arx/", "0123abcd")
        assertTrue(js.contains("deviceKey: deviceKey"))
        assertTrue(js.contains("m.type !== 'deviceKeyResult'"))
        assertTrue(BridgePolicy.MESSAGE_TYPES.containsAll(BridgePolicy.DEVICE_KEY_TYPES))
        assertEquals("AAEC", DeviceKeyPolicy.b64u(byteArrayOf(0, 1, 2)))
        assertTrue(js.contains("payload: String((o && o.payload) || '')")) // MFA-DEVICEKEY-ATTEST-2490: create() takes the register payload
    }

    @Test
    fun theAttestationChallengeIsTheHashOfThisServersRegisterPayload() { // MFA-DEVICEKEY-ATTEST-2490 (owner Q52)
        val reg = p("register", k = "-")
        val expected = java.security.MessageDigest.getInstance("SHA-256").digest(reg.toByteArray(Charsets.UTF_8))
        assertTrue(expected.contentEquals(DeviceKeyPolicy.attestationChallenge(reg, origin)))
        assertEquals(32, DeviceKeyPolicy.attestationChallenge(reg, origin)!!.size)
        assertNull(DeviceKeyPolicy.attestationChallenge(p("register", o = "https://evil.example.com", k = "-"), origin))
        assertNull(DeviceKeyPolicy.attestationChallenge(p("step_up", action = "system.configure"), origin)) // only a registration
        assertNull(DeviceKeyPolicy.attestationChallenge(null, origin))
        assertEquals(listOf("AAEC"), DeviceKeyPolicy.chainB64(listOf(byteArrayOf(0, 1, 2))))
    }
}
