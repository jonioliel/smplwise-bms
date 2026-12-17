package com.smplwise.resident

/**
 * What the app does behind `window.ArxResidentApp` (docs/changes/CR-TENANTS-2690.md 10.2; docs/security/TENANTS_RESIDENT_GATE.md 5.1,
 * 5.3, T7). The app itself pairs with the gate and exchanges the device credential: it keeps the credential sealed (CredentialVault),
 * signs every exchange with the device key (Keys: a non-exportable Keystore key), stores the rotated credential, and hands the page
 * only the short session. After each exchange it asks the gate for an update offer (kept for the page's `update()`) and reports its
 * version once per run. Every method returns the JSON text the page's bridge contract expects (frontend/src/resident/bridge.ts).
 */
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

    /** The app's own calls to its gate (GateHttp on the phone). */
    interface Http {
        fun post(path: String, body: String, session: String?): Answer
        fun get(path: String, session: String?): Answer
    }

    /** The device key (HardwareKeys on the phone). */
    interface Keys {
        fun publicKey(): String?
        fun sign(message: ByteArray): String?
        fun reset()
    }

    /** Where the last update offer for the page is kept (ResidentStore on the phone). */
    interface Offers {
        var page: String
    }

    @Volatile
    private var seenReported = false

    fun handle(call: BridgeProtocol.Call): String = when (call.method) {
        "version" -> version()
        "verify" -> verify(call.args[0], call.args[1])
        "session" -> session()
        "forget" -> forget()
        "update" -> update()
        "installUpdate" -> installUpdate()
        else -> ""
    }

    fun version(): String = versionName

    /** Pairing: the code from WhatsApp for the page's attempt; the app registers its device key and keeps the credential. */
    @Synchronized
    fun verify(attempt: String, code: String): String {
        if (!GateProtocol.attemptOk(attempt) || !GateProtocol.codeOk(code)) {
            return MiniJson.write(linkedMapOf("status" to 422, "code" to "invalid_input"))
        }
        val key = keys.publicKey() ?: return MiniJson.write(linkedMapOf("status" to 0, "code" to "device_key_unavailable"))
        val answer = http.post("pair/verify", GateProtocol.verifyBody(attempt, code, key, versionName), null)
        val body = MiniJson.parseObject(answer.body)
        val paired = GateProtocol.pairedOf(answer.status, body)
        // a pairing whose credential could not be stored is not reported as paired (security review 2026-12-16 L3)
        if (paired != null && !keep(CredentialVault.Held(paired.deviceId, paired.credential))) return unsaved()
        return GateProtocol.verifyForPage(answer.status, body)
    }

    /** A short session for the page, from a signed exchange of the kept credential. */
    fun session(): String {
        val (exchanged, page) = exchange()
        if (exchanged != null) background.invoke(Runnable { afterExchange(exchanged.session) })
        return page
    }

    /** A session for the app's own use (the self-update); nothing is reported to the page. */
    fun freshSession(): String? = exchange().first?.session

    @Synchronized
    private fun exchange(): Pair<GateProtocol.Exchanged?, String> {
        val held = vault.load() ?: return null to MiniJson.write(linkedMapOf("status" to 401, "code" to "credential_invalid"))
        val ts = clock()
        val signature = keys.sign(GateProtocol.signedMessage(held.deviceId, ts, held.credential))
            ?: return null to MiniJson.write(linkedMapOf("status" to 0, "code" to "device_key_unavailable"))
        val answer = http.post("session", GateProtocol.sessionBody(held.credential, ts, signature), null)
        val body = MiniJson.parseObject(answer.body)
        val exchanged = GateProtocol.exchangedOf(answer.status, body)
        if (exchanged != null) {
            // The gate has rotated the credential. When the new value cannot be stored the page gets no session (status 0, its own
            // code); the vault keeps the new value in memory, so the page's next call exchanges the newest value and stores it again
            // - the old one on disk would read as reuse to the gate (security review 2026-12-16 L3).
            if (!keep(CredentialVault.Held(held.deviceId, exchanged.credential))) return null to unsaved()
            return exchanged to GateProtocol.sessionForPage(exchanged)
        }
        if (GateProtocol.endsDevice(answer.status, body)) {
            vault.forget()
            offers.page = ""
        }
        // a "success" without a well-formed answer is not passed on; the old credential stays
        return null to GateProtocol.failureForPage(if (answer.status == 200) 0 else answer.status, body)
    }

    private fun afterExchange(session: String) {
        val answer = http.get("app/update", session)
        if (answer.status == 200) {
            val body = MiniJson.parseObject(answer.body)
            if (body != null) offers.page = UpdateCheck.pageOffer(UpdateCheck.offerOf(body), UpdateCheck.minVersionOf(body), versionCode.toLong())
        }
        if (!seenReported) {
            val seen = http.post("app/seen", GateProtocol.seenBody(versionCode, versionName, requestId()), session)
            if (seen.status in 200..299) seenReported = true
        }
    }

    /** Sign-out on this phone: the credential, the device key and the offer go (the page signs out at the gate itself). */
    fun forget(): String {
        leave()
        return ""
    }

    /**
     * Leaves the site on this phone: the credential first; only when it is gone the device key and the offer as well. False when the
     * credential could not be removed - then the key stays too, so the app can stay on its site as it was (SiteSwitch).
     */
    @Synchronized
    fun leave(): Boolean {
        if (!vault.forget()) return false
        keys.reset()
        offers.page = ""
        seenReported = false
        return true
    }

    /** Stores a credential, with one more try when the write fails. */
    private fun keep(value: CredentialVault.Held): Boolean = vault.save(value) || vault.save(value)

    private fun unsaved(): String = MiniJson.write(linkedMapOf("status" to 0, "code" to "credential_unsaved"))

    fun update(): String = offers.page

    fun installUpdate(): String {
        install()
        return ""
    }
}
