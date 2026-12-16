package com.smplwise.resident

// RED STUB (TENANTS-ANDROID-2690, lead decision 2026-12-16): the old behaviour - no mark, nothing wiped at the start.
class MoveWipe(private val marks: Marks) {
    interface Marks {
        fun pending(): Pending?
        fun mark(site: String, link: String?): Boolean
        fun complete(p: Pending): Boolean
    }

    data class Pending(val site: String?, val link: String?)

    sealed class Start {
        object Normal : Start()
        object Moved : Start()
        object WipeFailed : Start()
        object Restart : Start()
    }

    fun begin(site: String, link: String?): Boolean = true

    fun atStart(webViewStarted: Boolean, wipe: () -> Boolean): Start = Start.Normal
}
