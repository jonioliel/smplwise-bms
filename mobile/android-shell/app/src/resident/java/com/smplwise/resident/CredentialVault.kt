package com.smplwise.resident

import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Seals a value at rest. */
interface Sealer {
    fun seal(plain: ByteArray): ByteArray?
    fun open(sealed: ByteArray): ByteArray?
}

/**
 * AES-256-GCM with a fresh IV chosen by the cipher for every seal (the Android Keystore requires that). Format: version (1), IV length
 * (1), IV, ciphertext with its 128-bit tag. Any failure - no key, a changed byte, a cut value, another key - gives null, never an
 * exception. On the phone the key lives in the Keystore (HardwareKeys.vaultKey); the same code runs with a software key in tests.
 */
class AesGcmSealer(private val key: () -> SecretKey?) : Sealer {
    override fun seal(plain: ByteArray): ByteArray? = try {
        val k = key()
        if (k == null) {
            null
        } else {
            val c = Cipher.getInstance(TRANSFORMATION)
            c.init(Cipher.ENCRYPT_MODE, k)
            val iv = c.iv
            val body = c.doFinal(plain)
            if (iv == null || iv.size !in 12..16) null else byteArrayOf(VERSION, iv.size.toByte()) + iv + body
        }
    } catch (e: Exception) {
        null
    }

    override fun open(sealed: ByteArray): ByteArray? = try {
        val k = key()
        val ivLen = if (sealed.size >= 2) sealed[1].toInt() else -1
        if (k == null || sealed[0] != VERSION || ivLen !in 12..16 || sealed.size < 2 + ivLen + 16) {
            null
        } else {
            val c = Cipher.getInstance(TRANSFORMATION)
            c.init(Cipher.DECRYPT_MODE, k, GCMParameterSpec(128, sealed, 2, ivLen))
            c.doFinal(sealed, 2 + ivLen, sealed.size - 2 - ivLen)
        }
    } catch (e: Exception) {
        null
    }

    private companion object {
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val VERSION: Byte = 1
    }
}

/**
 * The device credential at rest (docs/security/TENANTS_RESIDENT_GATE.md 5.1, T6 / T7): one slot holding the sealed pair (device id,
 * credential); never the clear value. A value that no longer opens (the Keystore key is gone) is dropped. The newest value is kept in
 * memory as well: the gate rotates the credential at every exchange, so this process must go on with the newest one even when the
 * write to disk fails.
 */
class CredentialVault(private val sealer: Sealer, private val slots: Slots) {
    interface Slots {
        fun get(name: String): String?
        fun commit(changes: Map<String, String?>): Boolean
    }

    data class Held(val deviceId: String, val credential: String)

    @Volatile
    private var held: Held? = null

    @Synchronized
    fun save(value: Held): Boolean {
        if (!GateProtocol.deviceIdOk(value.deviceId) || !GateProtocol.credentialOk(value.credential)) return false
        held = value
        val sealed = sealer.seal("${value.deviceId}\n${value.credential}".toByteArray(Charsets.US_ASCII)) ?: return false
        return slots.commit(mapOf(SLOT to b64.encodeToString(sealed)))
    }

    @Synchronized
    fun load(): Held? {
        held?.let { return it }
        val stored = slots.get(SLOT) ?: return null
        val plain = try {
            sealer.open(Base64.getUrlDecoder().decode(stored))
        } catch (e: IllegalArgumentException) {
            null
        }
        val parts = plain?.toString(Charsets.US_ASCII)?.split('\n')
        val value = parts?.takeIf { it.size == 2 }?.let { Held(it[0], it[1]) }
            ?.takeIf { GateProtocol.deviceIdOk(it.deviceId) && GateProtocol.credentialOk(it.credential) }
        if (value == null) {
            slots.commit(mapOf(SLOT to null))
            return null
        }
        held = value
        return value
    }

    @Synchronized
    fun forget(): Boolean {
        held = null
        return slots.commit(mapOf(SLOT to null))
    }

    private companion object {
        const val SLOT = "credential.v1"
        val b64: Base64.Encoder = Base64.getUrlEncoder().withoutPadding()
    }
}
