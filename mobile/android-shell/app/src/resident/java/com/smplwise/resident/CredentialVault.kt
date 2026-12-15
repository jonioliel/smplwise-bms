package com.smplwise.resident

import javax.crypto.SecretKey

// TENANTS-ANDROID-2690: stub for the red-first run; the implementation follows.
interface Sealer {
    fun seal(plain: ByteArray): ByteArray?
    fun open(sealed: ByteArray): ByteArray?
}

class AesGcmSealer(private val key: () -> SecretKey?) : Sealer {
    override fun seal(plain: ByteArray): ByteArray? = plain
    override fun open(sealed: ByteArray): ByteArray? = sealed
}

class CredentialVault(private val sealer: Sealer, private val slots: Slots) {
    interface Slots {
        fun get(name: String): String?
        fun commit(changes: Map<String, String?>): Boolean
    }

    data class Held(val deviceId: String, val credential: String)

    fun save(held: Held): Boolean = false
    fun load(): Held? = null
    fun forget(): Boolean = false
}
