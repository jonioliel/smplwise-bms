package com.smplwise.resident

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.os.Build
import android.os.SystemClock
import androidx.core.content.pm.PackageInfoCompat
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Self-update (docs/changes/CR-TENANTS-2690.md 10.4; docs/security/TENANTS_RESIDENT_GATE.md section 9, T16). Runs off the main thread:
 * 1. a session of the app's own (never the page's word) and the gate's offer `GET /api/app/update` on the bound site;
 * 2. the package from the offer's file address - accepted only on the same gate (`/<prefix>/app/file/...`), no redirect, at most the
 *    offered size (one byte more stops the download), hashed while it is written to the app's private cache;
 * 3. UpdateCheck: size and SHA-256 equal to the offer, the package's own application id, a HIGHER version code (the offered one), and
 *    exactly the running app's signing certificate - read by the platform from the package's verified signature;
 * 4. only then a PackageInstaller session of this package, hashed again while it is copied in (the bytes checked are the bytes
 *    installed; a mismatch abandons the session); the system installer asks the resident and enforces the same signer again.
 * Any refusal leaves the installed app as it is and removes the file. One run at a time in the process, and a pause after each
 * (UpdateLatch); each run has its own temporary file under `cache/updates` (security review 2026-12-16 L4).
 */
class Updater(
    private val context: Context,
    private val site: ResidentOrigin.Site,
    private val http: ResidentBridge.Http,
    private val session: () -> String?,
    private val userAgent: String,
) {
    sealed class Outcome {
        object Handed : Outcome()
        object NoOffer : Outcome()
        object Failed : Outcome()
        object Busy : Outcome()
        data class Refused(val reason: UpdateCheck.Refusal) : Outcome()
    }

    fun run(): Outcome {
        if (!latch.tryStart()) return Outcome.Busy
        val dir = File(context.cacheDir, DIR).apply { mkdirs() }
        val file = try {
            File.createTempFile("update-", ".apk", dir)
        } catch (e: IOException) {
            latch.finish()
            return Outcome.Failed
        }
        dir.listFiles()?.forEach { if (it != file) it.delete() } // a download a stopped process left behind
        try {
            val s = session() ?: return Outcome.Failed
            val answer = http.get("app/update", s)
            if (answer.status != 200) return Outcome.Failed
            val offer = UpdateCheck.offerOf(MiniJson.parseObject(answer.body)) ?: return Outcome.NoOffer
            val url = site.fileUrl(offer.file) ?: return Outcome.Refused(UpdateCheck.Refusal.ORIGIN)
            val (size, sha) = download(url, offer.size, file) ?: return Outcome.Failed
            val verdict = UpdateCheck.check(site, offer, size, sha, archiveOf(file), installed())
            if (verdict is UpdateCheck.Verdict.Refuse) return Outcome.Refused(verdict.reason)
            return if (install(file, sha)) Outcome.Handed else Outcome.Refused(UpdateCheck.Refusal.HASH)
        } catch (e: Exception) {
            return Outcome.Failed
        } finally {
            file.delete()
            latch.finish()
        }
    }

    /** (bytes written, SHA-256 hex) or null; stops at [cap] + 1 bytes (the check then refuses the size). */
    private fun download(url: String, cap: Long, into: File): Pair<Long, String>? {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = GateHttp.CONNECT_MS
                readTimeout = 60_000
                useCaches = false
                setRequestProperty("User-Agent", userAgent)
            }
            if (conn.responseCode != 200) return null
            val digest = MessageDigest.getInstance("SHA-256")
            var total = 0L
            conn.inputStream.use { input ->
                into.outputStream().use { out ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        total += n
                        if (total > cap) return total to ""
                        digest.update(buf, 0, n)
                        out.write(buf, 0, n)
                    }
                }
            }
            return total to digest.digest().joinToString("") { "%02x".format(it) }
        } catch (e: IOException) {
            return null
        } finally {
            conn?.disconnect()
        }
    }

    private fun installed(): UpdateCheck.Installed {
        val info = packageInfo { flags -> context.packageManager.getPackageInfo(context.packageName, flags) }
        return UpdateCheck.Installed(context.packageName, info?.let { PackageInfoCompat.getLongVersionCode(it) } ?: Long.MAX_VALUE, signers(info))
    }

    /** What the platform reads from the downloaded package (null when it is not a package with a valid signature). */
    private fun archiveOf(file: File): UpdateCheck.Archive? {
        val info = packageInfo { flags -> context.packageManager.getPackageArchiveInfo(file.path, flags) } ?: return null
        return UpdateCheck.Archive(info.packageName, PackageInfoCompat.getLongVersionCode(info), signers(info))
    }

    private fun packageInfo(get: (Int) -> PackageInfo?): PackageInfo? = try {
        @Suppress("DEPRECATION")
        get(if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES)
    } catch (e: Exception) {
        null
    }

    /** SHA-256 of the current signer certificate(s): every signer of a multi-signer package, else the newest of a rotation history. */
    private fun signers(info: PackageInfo?): Set<String> {
        if (info == null) return emptySet()
        val sigs = if (Build.VERSION.SDK_INT >= 28) {
            val si = info.signingInfo ?: return emptySet()
            if (si.hasMultipleSigners()) si.apkContentsSigners?.toList().orEmpty() else listOfNotNull(si.signingCertificateHistory?.lastOrNull())
        } else {
            @Suppress("DEPRECATION")
            info.signatures?.toList().orEmpty()
        }
        val sha = MessageDigest.getInstance("SHA-256")
        return sigs.map { s -> sha.digest(s.toByteArray()).joinToString("") { "%02x".format(it) } }.toSet()
    }

    /** Copies [file] into an installer session, hashing it again on the way; false (session abandoned) when it is not [sha]. */
    private fun install(file: File, sha: String): Boolean {
        val installer = context.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(context.packageName)
        }
        val id = installer.createSession(params)
        try {
            installer.openSession(id).use { s ->
                val digest = MessageDigest.getInstance("SHA-256")
                s.openWrite("base.apk", 0, file.length()).use { out ->
                    file.inputStream().use { input ->
                        val buf = ByteArray(64 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n < 0) break
                            digest.update(buf, 0, n)
                            out.write(buf, 0, n)
                        }
                    }
                    s.fsync(out)
                }
                if (digest.digest().joinToString("") { "%02x".format(it) } != sha) {
                    s.abandon()
                    return false
                }
                val intent = Intent(context, InstallReceiver::class.java).setPackage(context.packageName)
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
                s.commit(PendingIntent.getBroadcast(context, id, intent, flags).intentSender)
            }
            return true
        } catch (e: Exception) {
            try {
                installer.abandonSession(id)
            } catch (ignored: Exception) {
                // already gone
            }
            throw e
        }
    }

    companion object {
        private const val DIR = "updates"
        private val latch = UpdateLatch({ SystemClock.elapsedRealtime() })

        /** The app's temporary files (leftover downloads), removed when the app moves to another site (SiteSwitch). */
        fun wipe(context: Context): Boolean {
            val dir = File(context.cacheDir, DIR)
            return !dir.exists() || dir.deleteRecursively()
        }
    }
}
