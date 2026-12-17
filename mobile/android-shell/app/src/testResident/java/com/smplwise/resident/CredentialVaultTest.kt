package com.smplwise.resident

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

/**
 * TENANTS-ANDROID-2690: the device credential at rest (docs/security/TENANTS_RESIDENT_GATE.md 5.1, T6 / T7). On the phone the vault's
 * key is an AES-256-GCM key in the Android Keystore (secure hardware, never exportable); here the same sealing code runs with a
 * software key, so the format, the tamper check and the vault's rules are tested on the JVM. Invented values only.
 */
class CredentialVaultTest {
    private val credential = "arxr1_" + "Q".repeat(80)
    private val deviceId = "0123456789abcdef"

    private class MemorySlots : CredentialVault.Slots {
        val values = linkedMapOf<String, String>()
        var failWrites = false
        override fun get(name: String): String? = values[name]
        override fun commit(changes: Map<String, String?>): Boolean {
            if (failWrites) return false
            changes.forEach { (k, v) -> if (v == null) values.remove(k) else values[k] = v }
            return true
        }
    }

    private fun aesKey(): SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()

    @Test
    fun aSealedValueOpensOnlyWithItsKeyAndUntouched() {
        val key = aesKey()
        val sealer = AesGcmSealer { key }
        val plain = "secret value".toByteArray()
        val sealed = sealer.seal(plain)
        assertNotNull(sealed)
        assertFalse(String(sealed!!, Charsets.ISO_8859_1).contains("secret value"))
        assertArrayEquals(plain, sealer.open(sealed))
        // a fresh IV every time
        assertFalse(sealed.contentEquals(sealer.seal(plain)))
        // a flipped bit, a cut value, another key: nothing opens
        val flipped = sealed.copyOf().also { it[it.size - 1] = (it[it.size - 1].toInt() xor 1).toByte() }
        assertNull(sealer.open(flipped))
        assertNull(sealer.open(sealed.copyOf(10)))
        assertNull(AesGcmSealer { aesKey() }.open(sealed))
        // no key (the Keystore entry is gone): nothing seals or opens, nothing throws
        assertNull(AesGcmSealer { null }.seal(plain))
        assertNull(AesGcmSealer { null }.open(sealed))
    }

    @Test
    fun theVaultStoresOnlySealedBytes() {
        val slots = MemorySlots()
        val vault = CredentialVault(AesGcmSealer(aesKey().let { k -> { k } }), slots)
        assertTrue(vault.save(CredentialVault.Held(deviceId, credential)))
        assertEquals(1, slots.values.size)
        val stored = slots.values.values.single()
        assertFalse(stored.contains(credential))
        assertFalse(stored.contains(deviceId))
        assertEquals(CredentialVault.Held(deviceId, credential), vault.load())
    }

    @Test
    fun aValueThatNoLongerOpensIsDropped() {
        val slots = MemorySlots()
        CredentialVault(AesGcmSealer(aesKey().let { k -> { k } }), slots).save(CredentialVault.Held(deviceId, credential))
        // the Keystore key was replaced (restore to another phone, a cleared lock screen): the old value is useless
        val other = CredentialVault(AesGcmSealer(aesKey().let { k -> { k } }), slots)
        assertNull(other.load())
        assertTrue(slots.values.isEmpty())
    }

    @Test
    fun onlyAWellFormedCredentialIsKept() {
        val vault = CredentialVault(AesGcmSealer(aesKey().let { k -> { k } }), MemorySlots())
        assertFalse(vault.save(CredentialVault.Held("not-hex", credential)))
        assertFalse(vault.save(CredentialVault.Held(deviceId, "other_" + "Q".repeat(80))))
        assertFalse(vault.save(CredentialVault.Held(deviceId, "arxr1_short")))
        assertNull(vault.load())
    }

    @Test
    fun aFailedWriteIsReportedAndTheLatestValueStaysInMemory() {
        val slots = MemorySlots()
        val vault = CredentialVault(AesGcmSealer(aesKey().let { k -> { k } }), slots)
        assertTrue(vault.save(CredentialVault.Held(deviceId, credential)))
        slots.failWrites = true
        val next = "arxr1_" + "R".repeat(80)
        assertFalse(vault.save(CredentialVault.Held(deviceId, next)))
        // this process keeps using the newest credential (the gate already rotated it)
        assertEquals(next, vault.load()!!.credential)
    }

    @Test
    fun forgetRemovesEverything() {
        val slots = MemorySlots()
        val vault = CredentialVault(AesGcmSealer(aesKey().let { k -> { k } }), slots)
        vault.save(CredentialVault.Held(deviceId, credential))
        assertTrue(vault.forget())
        assertNull(vault.load())
        assertTrue(slots.values.isEmpty())
    }
}
