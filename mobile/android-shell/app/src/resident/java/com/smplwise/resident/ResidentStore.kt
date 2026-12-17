package com.smplwise.resident

import android.content.Context
import android.content.SharedPreferences

/**
 * What the residents' app keeps between runs (app-private preferences; excluded from every backup and device transfer by the shared
 * backup rules): the site the app is bound to (`https://<host>/<gate prefix>`), the building link it was handed (not a key - it opens
 * nothing without a number on a card - but it is never logged), the last update offer for the page, and the sealed device credential
 * (CredentialVault: sealed with a key in the phone's secure hardware; this file never holds it in clear).
 */
class ResidentStore(context: Context) : ResidentBridge.Offers {
    private val prefs: SharedPreferences = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** The bound site, or null (not yet handed a link, or the stored value no longer passes the rule). */
    fun site(allowDevHttp: Boolean): ResidentOrigin.Site? = ResidentOrigin.site(prefs.getString(KEY_SITE, null), allowDevHttp)

    /** The building link last handed over, or null. */
    val link: String? get() = prefs.getString(KEY_LINK, null)?.takeIf { ResidentOrigin.linkOk(it) }

    /**
     * Binds the app to [site] with exactly [link] (none when it is null or malformed). Called only after the person said yes on a
     * dialog naming the host (HandOff: the first bind, another building link, another site) - never silently.
     */
    fun bind(site: ResidentOrigin.Site, link: String?): Boolean {
        val e = prefs.edit().putString(KEY_SITE, kept(site))
        if (ResidentOrigin.linkOk(link)) e.putString(KEY_LINK, link) else e.remove(KEY_LINK)
        return e.commit()
    }

    /** Moving to another site: the binding, the link and the offer go (the credential is dropped by the bridge's forget). */
    fun unbind(): Boolean = prefs.edit().remove(KEY_SITE).remove(KEY_LINK).remove(KEY_OFFER).commit()

    /** A site as this file keeps it: `https://<host>/<gate prefix>`. */
    fun kept(site: ResidentOrigin.Site): String = site.origin + "/" + site.prefix

    /**
     * The pending move and its "wipe needed" mark (MoveWipe): written with commit, so they are on disk before the app restarts. The
     * completion binds the pending site and link (the link only when well formed), drops the old offer, clears the mark and every
     * vault slot (the sealed credential - whatever the old site left there never reaches the new one; follow-up review A-M1), in one
     * write.
     */
    val moves: MoveWipe.Marks = object : MoveWipe.Marks {
        override fun pending(): MoveWipe.Pending? =
            if (!prefs.getBoolean(KEY_WIPE, false)) null else MoveWipe.Pending(prefs.getString(KEY_MOVE_SITE, null), prefs.getString(KEY_MOVE_LINK, null))

        override fun mark(site: String, link: String?): Boolean {
            val e = prefs.edit().putBoolean(KEY_WIPE, true).putString(KEY_MOVE_SITE, site)
            if (ResidentOrigin.linkOk(link)) e.putString(KEY_MOVE_LINK, link) else e.remove(KEY_MOVE_LINK)
            return e.commit()
        }

        override fun complete(p: MoveWipe.Pending): Boolean {
            val e = prefs.edit().remove(KEY_WIPE).remove(KEY_MOVE_SITE).remove(KEY_MOVE_LINK).remove(KEY_OFFER)
            prefs.all.keys.filter { it.startsWith(VAULT_PREFIX) }.forEach { e.remove(it) }
            if (p.site != null) e.putString(KEY_SITE, p.site) else e.remove(KEY_SITE)
            if (ResidentOrigin.linkOk(p.link)) e.putString(KEY_LINK, p.link) else e.remove(KEY_LINK)
            return e.commit()
        }
    }

    override var page: String
        get() = prefs.getString(KEY_OFFER, "").orEmpty()
        set(value) {
            prefs.edit().putString(KEY_OFFER, value).apply()
        }

    /** The vault's storage: writes are committed (on disk before the page hears of a new credential). */
    val slots: CredentialVault.Slots = object : CredentialVault.Slots {
        override fun get(name: String): String? = prefs.getString(VAULT_PREFIX + name, null)

        override fun commit(changes: Map<String, String?>): Boolean {
            val e = prefs.edit()
            changes.forEach { (k, v) -> if (v == null) e.remove(VAULT_PREFIX + k) else e.putString(VAULT_PREFIX + k, v) }
            return e.commit()
        }
    }

    private companion object {
        const val PREFS = "resident_app"
        const val KEY_SITE = "site"
        const val KEY_LINK = "link"
        const val KEY_OFFER = "offer.page"
        const val VAULT_PREFIX = "vault."
        const val KEY_WIPE = "move.wipe"
        const val KEY_MOVE_SITE = "move.site"
        const val KEY_MOVE_LINK = "move.link"
    }
}
