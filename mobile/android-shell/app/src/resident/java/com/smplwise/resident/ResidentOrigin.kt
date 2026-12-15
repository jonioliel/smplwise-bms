package com.smplwise.resident

// TENANTS-ANDROID-2690: stub for the red-first run; the implementation follows.
object ResidentOrigin {
    enum class Decision { IN_APP, EXTERNAL, BLOCK }

    data class Site(val origin: String, val prefix: String) {
        val base: String get() = ""
        fun pageUrl(link: String?): String = ""
        fun apiUrl(path: String): String? = null
        fun fileUrl(file: String): String? = null
        fun inScope(url: String?): Boolean = false
    }

    fun site(raw: String?, allowDevHttp: Boolean = false): Site? = if (raw == "https://home.example.test/home") Site("", "") else null
    fun linkOk(raw: String?): Boolean = false
    fun decide(site: Site, url: String, isMainFrame: Boolean): Decision = Decision.BLOCK
    fun requestAllowed(site: Site, url: String): Boolean = false
    fun mayShow(site: Site, url: String?): Boolean = false
}
