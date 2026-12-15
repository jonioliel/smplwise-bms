package com.smplwise.resident

import java.security.PrivateKey
import java.security.PublicKey

// TENANTS-ANDROID-2690: stub for the red-first run; the implementation follows.
object GateProtocol {
    data class Paired(val deviceId: String, val credential: String)
    data class Exchanged(val session: String, val expiresIn: Long, val credential: String)

    fun sha256Hex(value: String): String = ""
    fun signedMessage(deviceId: String, ts: Long, credential: String): ByteArray = ByteArray(0)
    fun verifyBody(attempt: String, code: String, publicKey: String, appVersion: String): String = ""
    fun sessionBody(credential: String, ts: Long, signature: String): String = ""
    fun seenBody(versionCode: Int, versionName: String, requestId: String): String = ""
    fun codeOk(code: String?): Boolean = false
    fun attemptOk(attempt: String?): Boolean = false
    fun pairedOf(status: Int, body: Map<String, Any?>?): Paired? = null
    fun verifyForPage(status: Int, body: Map<String, Any?>?): String = ""
    fun exchangedOf(status: Int, body: Map<String, Any?>?): Exchanged? = null
    fun sessionForPage(exchanged: Exchanged): String = ""
    fun failureForPage(status: Int, body: Map<String, Any?>?): String = ""
    fun endsDevice(status: Int, body: Map<String, Any?>?): Boolean = true
}

object JcaSigning {
    fun sign(key: PrivateKey, message: ByteArray): String? = null
    fun publicKey(key: PublicKey): String = ""
}
