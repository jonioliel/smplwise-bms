package com.smplwise.resident

// TENANTS-ANDROID-2690: stub for the red-first run; the implementation follows.
class ResidentBridge(
    private val http: Http,
    private val keys: Keys,
    private val vault: CredentialVault,
    private val offers: Offers,
    private val versionName: String,
    private val versionCode: Int,
    private val clock: () -> Long,
    private val background: (Runnable) -> Unit,
    private val requestId: () -> String,
    private val install: () -> Unit,
) {
    data class Answer(val status: Int, val body: String?)

    interface Http {
        fun post(path: String, body: String, session: String?): Answer
        fun get(path: String, session: String?): Answer
    }

    interface Keys {
        fun publicKey(): String?
        fun sign(message: ByteArray): String?
        fun reset()
    }

    interface Offers {
        var page: String
    }

    fun handle(call: BridgeProtocol.Call): String = "x"
    fun version(): String = ""
    fun verify(attempt: String, code: String): String = ""
    fun session(): String = ""
    fun forget(): String = "x"
    fun update(): String = "x"
    fun installUpdate(): String = "x"
}
