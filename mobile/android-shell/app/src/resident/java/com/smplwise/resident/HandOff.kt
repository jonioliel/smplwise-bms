package com.smplwise.resident

/** RED STUB (test-first): the behaviour before security review 2026-12-16 M1 - replaced by the implementation. */
object HandOff {
    sealed class Step {
        object NeedLink : Step()
        data class Open(val site: ResidentOrigin.Site, val link: String?) : Step()
        data class AskBind(val site: ResidentOrigin.Site, val link: String?, val host: String) : Step()
        data class AskLink(val site: ResidentOrigin.Site, val link: String, val host: String) : Step()
        data class AskSwitch(val from: ResidentOrigin.Site, val to: ResidentOrigin.Site, val link: String?, val host: String) : Step()
    }

    fun decide(bound: ResidentOrigin.Site?, keptLink: String?, handed: ResidentOrigin.Site?, handedLink: String?): Step {
        val link = handedLink?.takeIf { ResidentOrigin.linkOk(it) }
        return when {
            handed == null && bound == null -> Step.NeedLink
            handed == null -> Step.Open(bound!!, keptLink)
            bound == null || handed == bound -> Step.Open(handed, link ?: keptLink)
            else -> Step.AskSwitch(bound, handed, link, handed.host)
        }
    }
}
