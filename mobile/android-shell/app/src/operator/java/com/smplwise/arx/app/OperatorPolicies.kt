package com.smplwise.arx.app

// TENANTS-ANDROID-2690: the operator app's own pure helpers, moved unchanged out of ShellPolicies.kt (src/main) so that the
// residents' flavor compiles no server-list code.

/**
 * FIX-SA3-2571 (third deep review SA3-05): what deleting a server from the list removes on THIS phone (pure). The server's web sign-in
 * (cookies, the site's storage) and its phone key are removed with the entry - unless another entry of the list opens the same site
 * (origin), whose sign-in they are as well. The server itself is not told: its row of the phone key stays active until revoked there.
 */
object SiteForget {
    /** Does an entry other than [deletedId] still open [origin]? Then nothing of the site is removed. */
    fun sharedWithAnother(entries: List<Pair<String, String>>, deletedId: String, origin: String): Boolean =
        entries.any { (id, o) -> id != deletedId && o == origin }

    /** The cookie names in a `CookieManager.getCookie(url)` answer (`a=1; b=2`). */
    fun cookieNames(header: String?): List<String> =
        header.orEmpty().split(';').mapNotNull { part -> part.substringBefore('=').trim().takeIf { it.isNotEmpty() } }.distinct()

    /**
     * The paths a cookie found at [sitePath] may have been set with: `/` and every leading part of the path, with and without the
     * trailing slash (`/arx/` -> `/`, `/arx`, `/arx/`). ANDROID-212: deeper paths give their prefixes too (`/arx/api/v1/`).
     */
    fun cookiePaths(sitePath: String): List<String> {
        val parts = sitePath.split('/').filter { it.isNotEmpty() }
        val out = mutableListOf("/")
        var prefix = ""
        parts.forEach { part ->
            prefix += "/$part"
            out += prefix
            out += "$prefix/"
        }
        return out
    }

    /**
     * ANDROID-212 (review 2.61 L9): where the app reads the site's cookies before it ends them - the origin's root, the site's path and
     * its API (`<site path>api/`, `<site path>api/v1/`; frontend/src/api/client.ts), so a cookie scoped to a deeper path is found too.
     */
    fun probePaths(sitePath: String): List<String> {
        val t = sitePath.trim('/')
        val site = if (t.isEmpty()) "/" else "/$t/"
        return listOf("/", site, site + "api/", site + "api/v1/").distinct()
    }

    /**
     * One `Set-Cookie` value that ends [name] for [path] now. FIX-SA3-2571 (review 6 R6SM-04): [secure] (an https site) adds `Secure`
     * - the WebView's cookie store refuses a `__Secure-` / `__Host-` line without it, so the sign-in cookie (`__Secure-arx_session`)
     * would survive. No `Domain`: the site's cookies are host-only, like this line.
     */
    fun expiry(name: String, path: String, secure: Boolean): String =
        "$name=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=$path" + if (secure) "; Secure; SameSite=Strict" else ""
}

/** Two-finger swipe up opens the server list. Pure, so the thresholds are unit-tested. */
object ServersGesture {
    enum class Mode(val key: String) {
        OFF("off"), ANYWHERE("anywhere"), EDGE("edge");

        companion object {
            fun of(key: String?): Mode = values().firstOrNull { it.key == key } ?: ANYWHERE
        }
    }

    const val MIN_RISE_DP = 120f
    const val MAX_MS = 700L
    const val EDGE_FRACTION = 0.25f
    private const val MAX_SPREAD_CHANGE = 0.25f

    /** The two fingers moved apart or together by more than a quarter of their starting distance: a pinch (zoom), never this gesture.
     *  Checked on every move as well as at the end, so a pinch that ends back at its starting distance is still ruled out. */
    fun isPinch(startSpread: Float, spread: Float): Boolean =
        startSpread > 0f && kotlin.math.abs(spread - startSpread) / startSpread > MAX_SPREAD_CHANGE

    /** Average of both fingers at the start and the end of one two-finger touch that never had a third finger. */
    fun isTrigger(
        mode: Mode, startY: Float, endY: Float, startX: Float, endX: Float,
        startSpread: Float, endSpread: Float, viewHeight: Float, durationMs: Long, density: Float,
    ): Boolean {
        if (mode == Mode.OFF || viewHeight <= 0f || durationMs > MAX_MS) return false
        val rise = startY - endY
        if (rise < MIN_RISE_DP * density) return false
        if (kotlin.math.abs(endX - startX) > rise / 2) return false // mostly vertical
        if (isPinch(startSpread, endSpread)) return false
        return mode != Mode.EDGE || startY >= viewHeight * (1f - EDGE_FRACTION)
    }
}
