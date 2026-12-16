package com.smplwise.resident

/**
 * What a hand-off may do (security review 2026-12-16 M1; docs/security/TENANTS_RESIDENT_GATE.md section 9 "Building link hand-off").
 * The download page's `smplwise-resident://open` link can come from any web page or installed app, and the app shows its site full
 * screen without an address bar - so the app never binds to a site, moves to another site or changes the kept building link without
 * a yes from the person, on a native dialog that names the full host (`host[:port]`, as the phone resolves it; an internationalised
 * name shows in its `xn--` form). Until that yes nothing of the handed site is loaded. A plain launch opens the kept site.
 */
object HandOff {
    sealed class Step {
        /** Not bound and nothing handed: the "open the link from your building's page" panel. */
        object NeedLink : Step()

        /** Open [site] with [link] (the kept ones); nothing is stored. */
        data class Open(val site: ResidentOrigin.Site, val link: String?) : Step()

        /** The first hand-off: ask, naming [host]; yes binds the app to [site] (with [link]) and opens it, no loads nothing. */
        data class AskBind(val site: ResidentOrigin.Site, val link: String?, val host: String) : Step()

        /** The kept site with another building link: ask, naming [host]; yes keeps [link]; either way the kept site opens. */
        data class AskLink(val site: ResidentOrigin.Site, val link: String, val host: String) : Step()

        /** Another site: ask, naming the new [host]; yes leaves [from] completely (SiteSwitch) and opens [to], no reopens [from]. */
        data class AskSwitch(val from: ResidentOrigin.Site, val to: ResidentOrigin.Site, val link: String?, val host: String) : Step()
    }

    /**
     * The host as a left-to-right island inside the dialog's (Hebrew) sentence: LEFT-TO-RIGHT ISOLATE ... POP DIRECTIONAL ISOLATE, so a
     * host that begins with digits or is long is drawn in its own order and never mixes with the words around it (follow-up review
     * A-L4). The host itself is `host[:port]` as the phone resolves it, never changed.
     */
    fun isolated(host: String): String = "\u2066" + host + "\u2069"

    /** [bound] / [keptLink]: what the app keeps; [handed] / [handedLink]: the hand-off (null for a plain launch). */
    fun decide(bound: ResidentOrigin.Site?, keptLink: String?, handed: ResidentOrigin.Site?, handedLink: String?): Step {
        val link = handedLink?.takeIf { ResidentOrigin.linkOk(it) }
        val kept = keptLink?.takeIf { ResidentOrigin.linkOk(it) }
        return when {
            handed == null && bound == null -> Step.NeedLink
            handed == null -> Step.Open(bound!!, kept)
            bound == null -> Step.AskBind(handed, link, handed.host)
            handed != bound -> Step.AskSwitch(bound, handed, link, handed.host)
            link == null || link == kept -> Step.Open(bound, kept)
            else -> Step.AskLink(bound, link, bound.host)
        }
    }
}
