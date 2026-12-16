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
        val e = prefs.edit().putString(KEY_SITE, site.origin + "/" + site.prefix)
        if (ResidentOrigin.linkOk(link)) e.putString(KEY_LINK, link) else e.remove(KEY_LINK)
        return e.commit()
    }

    /** Moving to another site: the binding, the link and the offer go (the credential is dropped by the bridge's forget). */
    fun unbind(): Boolean = prefs.edit().remove(KEY_SITE).remove(KEY_LINK).remove(KEY_OFFER).commit()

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
    }
}
