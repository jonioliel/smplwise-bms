package com.smplwise.resident

import java.security.MessageDigest
import java.security.PrivateKey
import java.security.PublicKey
import java.security.Signature
import java.util.Base64

/**
 * What the residents' app sends to its gate and what it lets the page see (services/tenants/gate_app.py r_pair_verify and r_session;
 * gate_session.signed_message; docs/security/TENANTS_RESIDENT_GATE.md 5.1 and 5.3). The device credential goes only between the app and
 * the gate: the page is told the device's id and state after pairing, and only the short session after an exchange.
 */
object GateProtocol {
    /** gate_session.SIGN_LABEL */
    const val SIGN_LABEL = "arx-gate-exchange-v1"

    /** gate_crypto credential prefix: `arxr1_` + base64url of 60 random bytes */
    const val CREDENTIAL_PREFIX = "arxr1_"

    /** gate_pairing.device_label accepts it; the management sees it in the devices list */
    const val DEVICE_LABEL = "Android · app"

    /** gate_pairing attempt ids: base64url of 32 bytes */
    val ATTEMPT = Regex("^[A-Za-z0-9_-]{43}$")

    private val CREDENTIAL = Regex("^arxr1_[A-Za-z0-9_-]{80}$")
    private val DEVICE_ID = Regex("^[0-9a-f]{16}$")
    private val CODE = Regex("^[0-9]{6}$")
    private val SESSION = Regex("^[A-Za-z0-9_-]{16,256}$")
    private val WORD = Regex("^[a-z][a-z0-9_]{0,39}$")
    private val ENDS_DEVICE = setOf("device_ended", "credential_invalid")
    private val b64 = Base64.getUrlEncoder().withoutPadding()

    data class Paired(val deviceId: String, val credential: String)
    data class Exchanged(val session: String, val expiresIn: Long, val credential: String)

    fun credentialOk(credential: String?): Boolean = credential != null && CREDENTIAL.matches(credential)
    fun deviceIdOk(deviceId: String?): Boolean = deviceId != null && DEVICE_ID.matches(deviceId)

    fun sha256Hex(value: String): String =
        MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }

    /** gate_session.signed_message: what the device key signs for one exchange. */
    fun signedMessage(deviceId: String, ts: Long, credential: String): ByteArray =
        "$SIGN_LABEL\n$deviceId\n$ts\n${sha256Hex(credential)}".toByteArray(Charsets.US_ASCII)

    fun verifyBody(attempt: String, code: String, publicKey: String, appVersion: String): String = MiniJson.write(
        linkedMapOf(
            "attempt" to attempt,
            "code" to code,
            "device" to linkedMapOf("kind" to "android", "label" to DEVICE_LABEL, "key" to publicKey, "app_version" to appVersion),
        ),
    )

    fun sessionBody(credential: String, ts: Long, signature: String): String =
        MiniJson.write(linkedMapOf("credential" to credential, "ts" to ts, "signature" to signature))

    fun seenBody(versionCode: Int, versionName: String, requestId: String): String =
        MiniJson.write(linkedMapOf("version_code" to versionCode, "version_name" to versionName, "client_request_id" to requestId))

    fun codeOk(code: String?): Boolean = code != null && CODE.matches(code)
    fun attemptOk(attempt: String?): Boolean = attempt != null && ATTEMPT.matches(attempt)

    fun pairedOf(status: Int, body: Map<String, Any?>?): Paired? {
        if (status != 200 || body == null) return null
        val id = body["device_id"] as? String
        val credential = body["credential"] as? String
        if (!deviceIdOk(id) || !credentialOk(credential)) return null
        return Paired(id!!, credential!!)
    }

    /** The page's answer to a pairing: the device's id and state, never the credential. */
    fun verifyForPage(status: Int, body: Map<String, Any?>?): String {
        val paired = pairedOf(status, body) ?: return if (status == 200) failureForPage(0, null) else failureForPage(status, body)
        val out = linkedMapOf<String, Any?>("status" to 200, "device_id" to paired.deviceId)
        (body!!["state"] as? String)?.takeIf { WORD.matches(it) }?.let { out["state"] = it }
        (body["kind"] as? String)?.takeIf { WORD.matches(it) }?.let { out["kind"] = it }
        return MiniJson.write(out)
    }

    fun exchangedOf(status: Int, body: Map<String, Any?>?): Exchanged? {
        if (status != 200 || body == null) return null
        val session = body["session"] as? String
        val expires = body["expires_in"] as? Long
        val credential = body["credential"] as? String
        if (session == null || !SESSION.matches(session) || expires == null || expires <= 0 || !credentialOk(credential)) return null
        return Exchanged(session, expires, credential!!)
    }

    /** The page's answer to an exchange: only the short session. */
    fun sessionForPage(exchanged: Exchanged): String =
        MiniJson.write(linkedMapOf("status" to 200, "session" to exchanged.session, "expires_in" to exchanged.expiresIn))

    /** A refusal for the page: the status, the gate's code, and only the numbers the page shows (attempts, waiting time, limit). */
    fun failureForPage(status: Int, body: Map<String, Any?>?): String {
        if (status <= 0) return MiniJson.write(linkedMapOf("status" to 0, "code" to "offline"))
        val out = linkedMapOf<String, Any?>("status" to status)
        val code = (body?.get("code") as? String)?.takeIf { WORD.matches(it) }
        out["code"] = code ?: if (status >= 500) "server_error" else "refused"
        for (k in listOf("attempts_left", "retry_after_s", "limit")) {
            (body?.get(k) as? Long)?.takeIf { it in 0..1_000_000 }?.let { out[k] = it }
        }
        return MiniJson.write(out)
    }

    /** True when the gate says this device is over (ended by the management or by sign-out): the app drops what it holds. */
    fun endsDevice(status: Int, body: Map<String, Any?>?): Boolean = status >= 400 && (body?.get("code") as? String) in ENDS_DEVICE

    internal fun b64url(bytes: ByteArray): String = b64.encodeToString(bytes)
}

/** ES256 with the JCA: the Keystore's non-exportable key on the phone, a software key in the JVM tests. */
object JcaSigning {
    /** DER ECDSA signature over [message] with SHA-256, base64url; null when the key cannot sign. */
    fun sign(key: PrivateKey, message: ByteArray): String? = try {
        val s = Signature.getInstance("SHA256withECDSA")
        s.initSign(key)
        s.update(message)
        GateProtocol.b64url(s.sign())
    } catch (e: Exception) {
        null
    }

    /** SubjectPublicKeyInfo DER, base64url - what the gate registers at pairing. */
    fun publicKey(key: PublicKey): String = GateProtocol.b64url(key.encoded)
}
