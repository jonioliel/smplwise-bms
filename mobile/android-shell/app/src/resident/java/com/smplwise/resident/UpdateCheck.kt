package com.smplwise.resident

/**
 * The self-update checks (docs/changes/CR-TENANTS-2690.md 10.4; docs/security/TENANTS_RESIDENT_GATE.md section 9 and T16). A package
 * reaches the system installer only when it comes from the same gate, its size and SHA-256 are the offer's, the platform reads it as
 * a package of this app (the same application id), its version code is the offered one and higher than the installed one, and it is
 * signed by exactly the running app's certificate(s). The page is told only the version and whether it is required.
 */
object UpdateCheck {
    /** services/tenants/app_release.MAX_APK_BYTES */
    const val MAX_BYTES = 200L * 1024 * 1024

    private val VERSION_NAME = Regex("^\\d{1,4}(\\.\\d{1,4}){0,3}$")
    private val SHA256 = Regex("^[0-9a-f]{64}$")

    data class Offer(val versionCode: Long, val versionName: String, val size: Long, val sha256: String, val file: String, val minVersion: Long)
    data class Installed(val packageName: String, val versionCode: Long, val signers: Set<String>)
    data class Archive(val packageName: String?, val versionCode: Long, val signers: Set<String>)
    enum class Refusal { OFFER, ORIGIN, SIZE, HASH, PACKAGE, APP_ID, VERSION, SIGNER }

    sealed class Verdict {
        object Install : Verdict()
        data class Refuse(val reason: Refusal) : Verdict()
    }

    /** The gate's `GET /api/app/update` answer as an offer, or null (no offer, or anything malformed). */
    fun offerOf(body: Map<String, Any?>?): Offer? {
        if (body == null || body["available"] != true) return null
        val code = body["version_code"] as? Long ?: return null
        val name = body["version_name"] as? String ?: return null
        val size = body["size"] as? Long ?: return null
        val sha = body["sha256"] as? String ?: return null
        val file = body["file"] as? String ?: return null
        val min = if (body.containsKey("min_version")) body["min_version"] as? Long ?: return null else 0L
        if (code <= 0 || !VERSION_NAME.matches(name) || size !in 1..MAX_BYTES || !SHA256.matches(sha)) return null
        if (file.isEmpty() || file.length > 512 || min < 0) return null
        return Offer(code, name, size, sha, file, min)
    }

    /** The lowest version the site still serves (0 when it names none). */
    fun minVersionOf(body: Map<String, Any?>?): Long = (body?.get("min_version") as? Long)?.takeIf { it >= 0 } ?: 0L

    fun check(site: ResidentOrigin.Site, offer: Offer, size: Long, sha256: String, archive: Archive?, installed: Installed): Verdict {
        fun refuse(r: Refusal) = Verdict.Refuse(r)
        if (site.fileUrl(offer.file) == null) return refuse(Refusal.ORIGIN)
        if (size != offer.size) return refuse(Refusal.SIZE)
        if (sha256 != offer.sha256) return refuse(Refusal.HASH)
        if (archive == null) return refuse(Refusal.PACKAGE)
        if (archive.packageName != installed.packageName) return refuse(Refusal.APP_ID)
        if (archive.versionCode != offer.versionCode || archive.versionCode <= installed.versionCode) return refuse(Refusal.VERSION)
        if (installed.signers.isEmpty() || archive.signers != installed.signers) return refuse(Refusal.SIGNER)
        return Verdict.Install
    }

    /** What `ArxResidentApp.update()` returns: "" (nothing newer), else the version and whether the site requires it. */
    fun pageOffer(offer: Offer?, minVersion: Long, installedCode: Long): String {
        if (offer == null || offer.versionCode <= installedCode) return ""
        return MiniJson.write(linkedMapOf("version" to offer.versionName, "required" to (minVersion > installedCode)))
    }
}

/**
 * One self-update at a time in the process, and a pause after each run (security review 2026-12-16 L4): a page calling
 * `installUpdate()` in a loop cannot start overlapping downloads of up to [UpdateCheck.MAX_BYTES] or burn the resident's mobile data.
 */
class UpdateLatch(private val clock: () -> Long, private val pauseMs: Long = PAUSE_MS) {
    private var running = false
    private var quietUntil = Long.MIN_VALUE

    /** True when a run may start now (and it is then marked as running). */
    @Synchronized
    fun tryStart(): Boolean {
        if (running || clock() < quietUntil) return false
        running = true
        return true
    }

    /** The run ended, however it ended: the next one may start after the pause. */
    @Synchronized
    fun finish() {
        running = false
        quietUntil = clock() + pauseMs
    }

    companion object {
        const val PAUSE_MS = 60_000L
    }
}
