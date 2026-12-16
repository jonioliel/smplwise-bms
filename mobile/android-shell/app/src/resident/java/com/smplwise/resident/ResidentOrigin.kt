package com.smplwise.resident

import com.smplwise.arx.app.ServerUrls

/**
 * The single-origin rule of the residents' app (docs/security/TENANTS_RESIDENT_GATE.md T9 and section 9 "Building link hand-off").
 * The app is bound to one site: `https://<host>[:port]/<gate prefix>`, taken only from the download page's hand-off (after a yes on a
 * dialog naming the host - HandOff). It shows only that origin and path, lets no request of the page that passes the WebView's request
 * hook leave for another place, calls only its own gate routes, and downloads its update only from the same gate. A WebSocket, WebRTC,
 * DNS prefetch / preconnect and the redirect hops of sub-resources (an image redirected elsewhere - emulator run 2) never pass that
 * hook: for those the app relies on the gate page's Content-Security-Policy (`connect-src 'self'`, `script-src 'self'`,
 * `img-src 'self'`; pinned by smplwise_vms/backend/tests/test_tenants_android_2690.py - security review 2026-12-16 L1, follow-up
 * review A-I4). The gate prefix follows services/tenants/gate_settings (one lower-case segment, 2-20 characters).
 */
object ResidentOrigin {
    enum class Decision { IN_APP, EXTERNAL, BLOCK }

    /** services/tenants/gate_settings PREFIX_RE */
    val PREFIX = Regex("^[a-z][a-z0-9-]{1,19}$")

    /** the building link of the download page (frontend/src/resident/download-page.ts LINK_SHAPE) */
    val LINK = Regex("^[A-Za-z0-9_-]{32}$")

    /** the gate routes the app itself calls (services/tenants/gate_app.py) */
    private val ROUTES = setOf("pair/verify", "session", "app/update", "app/seen")
    private const val FILE_PATH = "/app/file/"
    private val FILE_TICKET = Regex("^[A-Za-z0-9_-]{1,128}$")
    private val HOST_LABEL = Regex("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$")

    data class Site(val origin: String, val prefix: String) {
        /** `https://host/prefix/` - the gate's page */
        val base: String get() = "$origin/$prefix/"

        /** The full host the dialogs name: `host[:port]` (a default port is never part of [origin]). */
        val host: String get() = origin.substringAfter("://")

        /** The page address; a well-formed building link rides only in the fragment (never sent to a server, never logged). */
        fun pageUrl(link: String?): String = if (linkOk(link)) "$base#$link" else base

        /** One of the app's own gate routes, or null. */
        fun apiUrl(path: String): String? = if (path in ROUTES) "${base}api/$path" else null

        /** The offer's package address, only on this gate: `/<prefix>/app/file/<ticket>`; null for anything else. */
        fun fileUrl(file: String): String? {
            val head = "/$prefix$FILE_PATH"
            if (!file.startsWith(head)) return null
            return if (FILE_TICKET.matches(file.substring(head.length))) origin + file else null
        }

        /** True when [url] is on this origin, at or below the gate's path, without a dot segment (encoded or not). */
        fun inScope(url: String?): Boolean {
            if (url.isNullOrEmpty() || trailingDotHost(url)) return false
            val p = ServerUrls.parse(url) ?: return false
            if (p.origin != origin) return false
            if (ServerUrls.hasDotSegments(p.rawPath)) return false
            return p.rawPath == "/$prefix" || p.rawPath.startsWith("/$prefix/")
        }
    }

    /** The site of a hand-off, or null: https only (plain http only to 127.0.0.1 in a debug build), one gate-prefix segment. */
    fun site(raw: String?, allowDevHttp: Boolean = false): Site? {
        if (raw.isNullOrEmpty() || raw != raw.trim() || trailingDotHost(raw)) return null
        val p = ServerUrls.parse(raw) ?: return null
        if (p.rawQuery != null || p.rawFragment != null || raw.contains('#') || raw.contains('?')) return null
        val scheme = p.origin.substringBefore("://")
        val hostPort = p.origin.substringAfter("://")
        val host = hostPort.substringBefore(':')
        val dev = allowDevHttp && host in ServerUrls.DEV_HTTP_HOSTS
        when {
            scheme == "https" && (dev || isPublicHost(host)) -> Unit
            scheme == "http" && dev -> Unit
            else -> return null
        }
        val segments = p.rawPath.split('/')
        // "/home" or "/home/": exactly one segment
        val prefix = when {
            segments.size == 2 && segments[0].isEmpty() -> segments[1]
            segments.size == 3 && segments[0].isEmpty() && segments[2].isEmpty() -> segments[1]
            else -> return null
        }
        if (!PREFIX.matches(prefix)) return null
        return Site(p.origin, prefix)
    }

    private fun isPublicHost(host: String): Boolean {
        if (host.length > 253) return false
        val labels = host.split('.')
        return labels.size >= 2 && labels.all { HOST_LABEL.matches(it) } && !labels.last().all { it.isDigit() }
    }

    fun linkOk(raw: String?): Boolean = raw != null && LINK.matches(raw)

    /**
     * `https://host./...`: ServerUrls.parse trims the dot, but a browser treats `host.` as another origin (and the bridge script is
     * not put there) - so it is never the site and never in scope (security review 2026-12-16 I1).
     */
    private fun trailingDotHost(url: String): Boolean {
        val authority = url.substringAfter("://", "").takeWhile { it != '/' && it != '?' && it != '#' }
        val host = authority.substringAfterLast('@')
        val name = if (host.startsWith("[")) host else host.substringBefore(':')
        return name.endsWith('.')
    }

    /**
     * Where a navigation goes. In the main frame: the gate's own pages stay in the app; another https page, mailto: and tel: go to the
     * phone's apps (on a tap); everything else is blocked. In a frame: only the gate's pages and the blank frame a page creates.
     */
    fun decide(site: Site, url: String, isMainFrame: Boolean): Decision {
        if (site.inScope(url)) return Decision.IN_APP
        if (!isMainFrame) return if (url == "about:blank") Decision.IN_APP else Decision.BLOCK
        if (url.any { it.isWhitespace() || it.isISOControl() }) return Decision.BLOCK
        val lower = url.lowercase()
        if (lower.startsWith("mailto:") || lower.startsWith("tel:")) return Decision.EXTERNAL
        val p = ServerUrls.parse(url) ?: return Decision.BLOCK
        return if (p.origin.startsWith("https://")) Decision.EXTERNAL else Decision.BLOCK
    }

    /** Whether a request of the page may reach the network: only the gate (and data: / blob: of this origin, made by the page). */
    fun requestAllowed(site: Site, url: String): Boolean =
        site.inScope(url) || url.startsWith("data:") || url.startsWith("blob:${site.origin}/")

    /** Whether a main document may be shown: the gate's pages, the blank page, or nothing yet. */
    fun mayShow(site: Site, url: String?): Boolean = url == null || url == "about:blank" || site.inScope(url)
}
