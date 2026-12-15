package com.smplwise.resident

// TENANTS-ANDROID-2690: stub for the red-first run; the implementation follows.
object UpdateCheck {
    const val MAX_BYTES = 200L * 1024 * 1024

    data class Offer(val versionCode: Long, val versionName: String, val size: Long, val sha256: String, val file: String, val minVersion: Long)
    data class Installed(val packageName: String, val versionCode: Long, val signers: Set<String>)
    data class Archive(val packageName: String?, val versionCode: Long, val signers: Set<String>)
    enum class Refusal { OFFER, ORIGIN, SIZE, HASH, PACKAGE, APP_ID, VERSION, SIGNER }

    sealed class Verdict {
        object Install : Verdict()
        data class Refuse(val reason: Refusal) : Verdict()
    }

    fun offerOf(body: Map<String, Any?>?): Offer? = if (body == null) null else Offer(0, "", 0, "", "", 0)
    fun minVersionOf(body: Map<String, Any?>?): Long = -1
    fun check(site: ResidentOrigin.Site, offer: Offer, size: Long, sha256: String, archive: Archive?, installed: Installed): Verdict = Verdict.Install
    fun pageOffer(offer: Offer?, minVersion: Long, installedCode: Long): String = "x"
}
