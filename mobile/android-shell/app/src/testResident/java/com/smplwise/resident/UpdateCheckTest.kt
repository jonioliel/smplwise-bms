package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * TENANTS-ANDROID-2690: the self-update checks (docs/changes/CR-TENANTS-2690.md 10.4; docs/security/TENANTS_RESIDENT_GATE.md section 9
 * and T16 - hash mismatch, lower version, other signer, other origin). A package reaches the system installer only when its size and
 * SHA-256 are the offer's, its application id is the app's own, its version code is higher and it is signed by exactly the running
 * app's certificate. Invented values only.
 */
class UpdateCheckTest {
    private val site = ResidentOrigin.site("https://home.example.test/home")!!
    private val sha = "ab".repeat(32)
    private val cert = "c1".repeat(32)
    private val installed = UpdateCheck.Installed("com.smplwise.resident", 5, setOf(cert))

    private fun offerBody(vararg changes: Pair<String, Any?>): Map<String, Any?> = linkedMapOf<String, Any?>(
        "available" to true, "version_code" to 6L, "version_name" to "1.1.0", "size" to 1000L, "sha256" to sha,
        "filename" to "SmplWiseResident-1.1.0.apk", "file" to "/home/app/file/Tk_1-a", "min_version" to 0L, "update_available" to true,
    ).apply { changes.forEach { (k, v) -> if (v == null) remove(k) else put(k, v) } }

    private val offer get() = UpdateCheck.offerOf(offerBody())!!
    private val good = UpdateCheck.Archive("com.smplwise.resident", 6, setOf(cert))

    private fun verdict(size: Long = 1000, hash: String = sha, archive: UpdateCheck.Archive? = good, o: UpdateCheck.Offer = offer) =
        UpdateCheck.check(site, o, size, hash, archive, installed)

    @Test
    fun theGatesOfferIsRead() {
        val o = offer
        assertEquals(6L, o.versionCode)
        assertEquals("1.1.0", o.versionName)
        assertEquals(1000L, o.size)
        assertEquals(sha, o.sha256)
        assertEquals("/home/app/file/Tk_1-a", o.file)
        assertEquals(0L, o.minVersion)
    }

    @Test
    fun aMalformedOfferIsNoOffer() {
        assertNull(UpdateCheck.offerOf(null))
        assertNull(UpdateCheck.offerOf(mapOf("available" to false, "min_version" to 3L)))
        listOf(
            "available" to false, "version_code" to 0L, "version_code" to "6", "version_name" to "1 1", "version_name" to null,
            "size" to 0L, "size" to UpdateCheck.MAX_BYTES + 1, "sha256" to "AB".repeat(32), "sha256" to "ab", "file" to null,
            "file" to 7L, "min_version" to -1L,
        ).forEach { assertNull("accepted ${it.first}=${it.second}", UpdateCheck.offerOf(offerBody(it))) }
        assertEquals(3L, UpdateCheck.minVersionOf(mapOf("available" to false, "min_version" to 3L)))
        assertEquals(0L, UpdateCheck.minVersionOf(mapOf("available" to false)))
    }

    @Test
    fun aPackageThatPassesEveryCheckGoesToTheInstaller() {
        assertEquals(UpdateCheck.Verdict.Install, verdict())
    }

    @Test
    fun theFileMustComeFromTheSameGate() {
        val foreign = UpdateCheck.offerOf(offerBody("file" to "https://evil.example.test/home/app/file/x"))
        val other = foreign ?: offer.copy(file = "https://evil.example.test/home/app/file/x")
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.ORIGIN), verdict(o = other))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.ORIGIN), verdict(o = offer.copy(file = "/arx/app/file/x")))
    }

    @Test
    fun sizeAndHashMustBeTheOffers() {
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.SIZE), verdict(size = 999))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.SIZE), verdict(size = 1001))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.HASH), verdict(hash = "cd".repeat(32)))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.HASH), verdict(hash = sha.uppercase()))
    }

    @Test
    fun theFileMustBeAPackageOfThisApp() {
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.PACKAGE), verdict(archive = null))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.APP_ID), verdict(archive = good.copy(packageName = "com.smplwise.arx.app")))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.APP_ID), verdict(archive = good.copy(packageName = null)))
    }

    @Test
    fun theVersionCodeMustBeHigher() {
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.VERSION), verdict(archive = good.copy(versionCode = 5)))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.VERSION), verdict(archive = good.copy(versionCode = 4)))
        // the package must be the version the offer named, not just any higher one
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.VERSION), verdict(archive = good.copy(versionCode = 7)))
    }

    @Test
    fun theSignerMustBeExactlyTheRunningAppsCertificate() {
        val other = "d2".repeat(32)
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.SIGNER), verdict(archive = good.copy(signers = setOf(other))))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.SIGNER), verdict(archive = good.copy(signers = setOf(cert, other))))
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.SIGNER), verdict(archive = good.copy(signers = emptySet())))
        val unsigned = installed.copy(signers = emptySet())
        assertEquals(UpdateCheck.Verdict.Refuse(UpdateCheck.Refusal.SIGNER), UpdateCheck.check(site, offer, 1000, sha, good.copy(signers = emptySet()), unsigned))
    }

    @Test
    fun thePageIsToldOnlyAVersionAndWhetherItIsRequired() {
        assertEquals("", UpdateCheck.pageOffer(null, 0, 5))
        assertEquals("", UpdateCheck.pageOffer(offer.copy(versionCode = 5), 0, 5))
        assertEquals("{\"version\":\"1.1.0\",\"required\":false}", UpdateCheck.pageOffer(offer, 0, 5))
        assertEquals("{\"version\":\"1.1.0\",\"required\":true}", UpdateCheck.pageOffer(offer, 6, 5))
        val page = MiniJson.parseObject(UpdateCheck.pageOffer(offer, 0, 5))
        assertNotNull(page)
        assertTrue(page!!.keys == setOf("version", "required"))
    }
    // ---- security review 2026-12-16 L4: one update at a time, and a pause after each run -------------------------------------

    @Test
    fun oneUpdateRunsAtATimeAndAPageCannotLoopDownloads() {
        var now = 1_000L
        val latch = UpdateLatch(clock = { now }, pauseMs = 60_000L)
        assertTrue(latch.tryStart())
        assertFalse("a second run while one is working", latch.tryStart())
        latch.finish()
        now += 59_999L
        assertFalse("a run right after the last one", latch.tryStart())
        now += 1L
        assertTrue(latch.tryStart())
    }
}
