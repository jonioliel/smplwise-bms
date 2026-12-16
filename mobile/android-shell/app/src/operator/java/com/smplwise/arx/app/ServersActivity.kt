package com.smplwise.arx.app

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.LayoutInflater
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebStorage
import android.widget.Button
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.TextView
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AlertDialog
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.floatingactionbutton.ExtendedFloatingActionButton
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.textfield.TextInputEditText
import com.google.android.material.textfield.TextInputLayout
import java.util.concurrent.Executors

/**
 * The launcher: the list of Arx servers (sites) this phone can open, and the app's own settings (auto-open, app lock).
 * Ported from the Trusted Web Activity branch's ServersActivity; a server now opens in the app's own WebView
 * (WebActivity) instead of the browser.
 *
 * - First start without servers: the list opens with the "add server" dialog.
 * - Exactly one server and "פתח אוטומטית" on (the default): the launcher opens it directly; the list is reached by a
 *   long press on the app icon (static shortcut "שרתים") or from inside the site ("החלף שרת").
 * - `arx://servers` shows the list; `arx://open?url=https://…` opens a link on a stored server, and offers to add the
 *   server when the link belongs to none (showing the full address and a warning; never adds or opens by itself).
 */
class ServersActivity : LockedActivity() {
    private lateinit var list: LinearLayout
    private lateinit var empty: TextView
    private val io = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    /** Set by `arx://open` with a link on no stored server. */
    private var offer: DeepLinks.Route.Offer? = null
    /** Set by `arx://open` for a stored server while a site is already open. */
    private var replace: DeepLinks.Route.Open? = null
    /**
     * Set by `arx://open` for a stored server while no site is open but the link may not open by itself (XSECFIX-297 M4): the app
     * lock is due (the link waits for the unlock), or the link asks the site to do something (`?do=...`: the user confirms first).
     */
    private var pendingOpen: DeepLinks.Route.Open? = null
    private val dev = BuildConfig.ALLOW_DEV_HTTP

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        store.seedOnce(BuildConfig.DEFAULT_SERVER_URL, BuildConfig.DEFAULT_SERVER_NAME)

        // The icon tapped while the app is already running: show what is running instead of reopening the site.
        if (savedInstanceState == null && !isTaskRoot && intent?.action == Intent.ACTION_MAIN &&
            intent?.hasCategory(Intent.CATEGORY_LAUNCHER) == true
        ) {
            finish()
            return
        }
        if (savedInstanceState == null && handleIntent(intent)) return

        setContentView(R.layout.activity_servers)
        // Edge-to-edge: the blue toolbar reaches under the status bar (light icons on it); the list pads itself.
        val toolbar = findViewById<View>(R.id.toolbar)
        val barHeight = toolbar.minimumHeight // ?attr/actionBarSize
        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.root)) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.updatePadding(left = bars.left, right = bars.right, bottom = bars.bottom)
            // the padding is inside the minimum height: grow it, so the title stays centred in its own bar
            toolbar.updatePadding(top = bars.top)
            toolbar.minimumHeight = barHeight + bars.top
            insets
        }
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = true
        }
        list = findViewById(R.id.list)
        empty = findViewById(R.id.empty)
        findViewById<ExtendedFloatingActionButton>(R.id.add).setOnClickListener { whenUnlocked { showServerDialog(null, null) } }
        findViewById<MaterialSwitch>(R.id.autoOpen).apply {
            isChecked = store.autoOpen
            setOnCheckedChangeListener { _, checked -> store.autoOpen = checked }
        }
        findViewById<TextView>(R.id.version).text = getString(R.string.version_line, BuildConfig.VERSION_NAME)
        setupLockSettings()
        setupGestureSetting()
        render()
        if (savedInstanceState == null) {
            if (offer != null || replace != null || pendingOpen != null) showPending()
            else if (store.servers().isEmpty()) whenUnlocked { showServerDialog(null, null) }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (handleIntent(intent)) return
        render()
        showPending()
    }

    /**
     * A link's question (add an unknown server / replace the open site) - never above the lock (security review M3) - and a link
     * that waited for the unlock (XSECFIX-297 M4): it opens only after the unlock, and one that asks the site to do something
     * only after the user confirms it.
     */
    private fun showPending() {
        whenUnlocked {
            if (replace != null) showReplace()
            if (offer != null) showOffer()
            if (pendingOpen != null) openPending()
        }
    }

    private fun openPending() {
        val route = pendingOpen ?: return
        pendingOpen = null
        if (WebActivity.running) {
            replace = route // a site was opened meanwhile: the replace question covers this link too
            showReplace()
            return
        }
        if (!DeepLinks.asksForAction(route.url)) {
            open(route.serverUrl, route.url)
            return
        }
        val dialog = track(
            MaterialAlertDialogBuilder(this)
                .setTitle(R.string.replace_site_title)
                .setMessage(getString(R.string.link_action_message) + "\n\n" + route.url)
                .setPositiveButton(R.string.replace_site_open) { _, _ -> open(route.serverUrl, route.url) }
                .setNegativeButton(R.string.cancel, null)
                .show(),
        )
        guardTouches(dialog)
    }

    override fun onDestroy() {
        super.onDestroy()
        io.shutdownNow()
    }

    /** True when the intent was handled by leaving this screen (a site was opened). */
    private fun handleIntent(intent: Intent?): Boolean {
        val data = intent?.dataString
        if (data != null && data.startsWith("arx:", ignoreCase = true)) {
            return when (val link = DeepLinks.parse(data)) {
                is DeepLinks.Link.Open -> openLink(link.target)
                else -> false // "servers" (and anything unknown): show the list
            }
        }
        val servers = store.servers()
        if (intent?.action == Intent.ACTION_MAIN && servers.size == 1 && store.autoOpen) {
            open(servers[0].url, servers[0].url)
            return true
        }
        return false
    }

    private fun openLink(target: String): Boolean {
        return when (val route = DeepLinks.route(target, store.servers().map { it.url }, dev)) {
            is DeepLinks.Route.Open -> {
                if (WebActivity.running) {
                    // a site is open (maybe an intercom call): ask before replacing it (security review L3)
                    replace = route
                    false
                } else if (AppLock.isDue(store) || DeepLinks.asksForAction(route.url)) {
                    // XSECFIX-297 M4: never load a site behind the lock from a link (the app may be closed and the phone in another
                    // hand): the link waits for the unlock; a link asking the site to do something (`?do=run`) is confirmed first
                    pendingOpen = route
                    false
                } else {
                    open(route.serverUrl, route.url)
                    true
                }
            }
            is DeepLinks.Route.Offer -> {
                offer = route
                false
            }
            DeepLinks.Route.Invalid -> false
        }
    }

    /** A link to a server that is not in the list: show the full address and a warning; add only on request. */
    private fun showOffer() {
        val route = offer ?: return
        offer = null
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_offer, null)
        view.findViewById<TextView>(R.id.offerUrl).text = route.fullUrl
        val dialog = track(
            MaterialAlertDialogBuilder(this)
                .setTitle(R.string.open_unknown_title)
                .setView(view)
                .setPositiveButton(R.string.add_server) { _, _ -> whenUnlocked { showServerDialog(null, route.serverUrl) } }
                .setNegativeButton(R.string.cancel, null)
                .show(),
        )
        guardTouches(dialog)
    }

    /** `arx://open` while a site is open: replace it only when the user says so. */
    private fun showReplace() {
        val route = replace ?: return
        replace = null
        val dialog = track(
            MaterialAlertDialogBuilder(this)
                .setTitle(R.string.replace_site_title)
                .setMessage(getString(R.string.replace_site_message) + "\n\n" + route.url)
                .setPositiveButton(R.string.replace_site_open) { _, _ -> open(route.serverUrl, route.url) }
                .setNegativeButton(R.string.cancel, null)
                .show(),
        )
        guardTouches(dialog)
    }

    /** No taps through another app's overlay on the buttons that add a server or open a link (security review L10). */
    private fun guardTouches(dialog: AlertDialog) {
        dialog.getButton(AlertDialog.BUTTON_POSITIVE)?.filterTouchesWhenObscured = true
    }

    private fun open(serverUrl: String, url: String) {
        WebActivity.open(this, serverUrl, url)
        finish()
    }

    private fun render() {
        val servers = store.servers()
        list.removeAllViews()
        empty.visibility = if (servers.isEmpty()) View.VISIBLE else View.GONE
        val inflater = LayoutInflater.from(this)
        val last = store.lastServerUrl
        servers.forEachIndexed { index, server ->
            val card = inflater.inflate(R.layout.item_server, list, false)
            card.findViewById<TextView>(R.id.name).text = server.name
            card.findViewById<TextView>(R.id.url).text = server.url
            if (servers.size > 1 && server.url == last) card.findViewById<View>(R.id.lastUsed).visibility = View.VISIBLE
            card.setOnClickListener { open(server.url, server.url) }
            card.setOnLongClickListener { showActions(it, server, index, servers.size); true }
            card.findViewById<MaterialButton>(R.id.more).setOnClickListener { showActions(it, server, index, servers.size) }
            list.addView(card)
        }
    }

    /** The ⋮ menu of a server; closed when the lock shows (security re-review, item 1). */
    private var popup: PopupMenu? = null

    override fun onLockChanged(locked: Boolean) {
        if (locked) {
            popup?.dismiss()
            popup = null
        }
    }

    private fun showActions(anchor: View, server: Server, index: Int, count: Int) {
        if (locked) return
        popup?.dismiss()
        popup = PopupMenu(this, anchor).apply {
            menu.add(0, 1, 0, R.string.action_open)
            menu.add(0, 2, 1, R.string.action_edit)
            if (index > 0) menu.add(0, 3, 2, R.string.action_move_up)
            if (index < count - 1) menu.add(0, 4, 3, R.string.action_move_down)
            menu.add(0, 5, 4, R.string.action_delete)
            setOnMenuItemClickListener {
                if (locked) return@setOnMenuItemClickListener true
                when (it.itemId) {
                    1 -> open(server.url, server.url)
                    2 -> whenUnlocked { showServerDialog(server, null) }
                    3 -> { store.move(server.id, -1); render() }
                    4 -> { store.move(server.id, +1); render() }
                    5 -> whenUnlocked { confirmDelete(server) }
                }
                true
            }
            setOnDismissListener { if (popup === it) popup = null }
            show()
        }
    }

    /**
     * FIX-SA3-2571 (third deep review SA3-05): deleting a server also removes its sign-in (cookies, the site's storage) and its phone key
     * from this phone - unless another entry opens the same site - and the dialog says so, and that the key stays registered on the
     * account until it is revoked there.
     */
    private fun confirmDelete(server: Server) {
        val shared = SiteForget.sharedWithAnother(store.servers().map { it.id to it.origin }, server.id, server.origin)
        // ANDROID-212 (review 2.61 L8): the dialog speaks of a phone key only when this phone holds one for the site (active or waiting)
        val hasKey = !shared && try {
            val alias = DeviceKeyPolicy.alias(server.origin)
            DeviceKey.exists(this, alias) || DeviceKey.pending(this, alias)
        } catch (e: Exception) {
            false
        }
        val message = when {
            shared -> R.string.delete_message_shared
            hasKey -> R.string.delete_message
            else -> R.string.delete_message_no_key
        }
        track(
            MaterialAlertDialogBuilder(this)
                .setTitle(R.string.delete_title)
                .setMessage(getString(message, server.name))
                .setPositiveButton(R.string.action_delete) { _, _ ->
                    store.delete(server.id)
                    if (!shared) forgetSite(server)
                    render()
                }
                .setNegativeButton(R.string.cancel, null)
                .show(),
        )
    }

    /** The site's web sign-in and phone key on this phone (SA3-05). Best effort per part; nothing here talks to the server. */
    private fun forgetSite(server: Server) {
        try {
            DeviceKey.delete(this, DeviceKeyPolicy.alias(server.origin))
        } catch (e: Exception) {
            // no key for this site
        }
        try {
            WebStorage.getInstance().deleteOrigin(server.origin)
        } catch (e: Exception) {
            // no WebView storage yet
        }
        try {
            val cookies = CookieManager.getInstance()
            val path = server.url.removePrefix(server.origin)
            val secure = server.origin.startsWith("https://")
            // ANDROID-212 (review 2.61 L9): getCookie(url) lists only the cookies whose path covers that url, so a cookie scoped to a
            // deeper path (the API's) is read at that path too; each one is ended at every path that could cover where it was found
            SiteForget.probePaths(path).forEach { probe ->
                SiteForget.cookieNames(cookies.getCookie(server.origin + probe)).forEach { name ->
                    SiteForget.cookiePaths(probe).forEach { p -> cookies.setCookie(server.origin + p, SiteForget.expiry(name, p, secure)) }
                }
            }
            cookies.flush()
        } catch (e: Exception) {
            // no WebView cookies yet
        }
    }

    // ---- app lock ------------------------------------------------------------------------------------------------------

    private fun setupGestureSetting() {
        val button = findViewById<Button>(R.id.gestureMode)
        val modes = ServersGesture.Mode.values()
        fun label(m: ServersGesture.Mode) = getString(when (m) {
            ServersGesture.Mode.OFF -> R.string.gesture_off
            ServersGesture.Mode.ANYWHERE -> R.string.gesture_anywhere
            ServersGesture.Mode.EDGE -> R.string.gesture_edge
        })
        fun refresh() { button.text = label(store.serversGesture) }
        button.setOnClickListener {
            whenUnlocked { showGestureDialog(modes, ::label) { refresh() } }
        }
        refresh()
    }

    /** SA4-04: never above the lock cover - opened through whenUnlocked. */
    private fun showGestureDialog(modes: Array<ServersGesture.Mode>, label: (ServersGesture.Mode) -> String, refresh: () -> Unit) {
        track(MaterialAlertDialogBuilder(this)
            .setTitle(R.string.gesture_title)
            .setSingleChoiceItems(modes.map { label(it) }.toTypedArray(), modes.indexOf(store.serversGesture)) { d, which ->
                store.serversGesture = modes[which]
                d.dismiss()
                refresh()
            }
            .setNegativeButton(R.string.cancel, null)
            .show())
    }

    private fun setupLockSettings() {
        val toggle = findViewById<MaterialSwitch>(R.id.lockSwitch)
        val minutes = findViewById<Button>(R.id.lockMinutes)
        fun refresh() {
            toggle.setOnCheckedChangeListener(null)
            toggle.isChecked = store.lockEnabled
            minutes.isEnabled = store.lockEnabled
            minutes.text = minutesLabel(store.lockMinutes)
            toggle.setOnCheckedChangeListener { _, checked -> onLockToggled(checked) { refresh() } }
        }
        minutes.setOnClickListener {
            whenUnlocked { showLockDelayDialog { refresh() } } // SA4-04: never above the lock cover
        }
        refresh()
    }

    /** FIX-SA3-2571 (fourth deep review SA4-04): a LONGER delay weakens the lock - the phone confirms the user first. */
    private fun showLockDelayDialog(refresh: () -> Unit) {
        val choices = LockPolicy.MINUTES_CHOICES
        track(MaterialAlertDialogBuilder(this)
            .setTitle(R.string.lock_after_title)
            .setSingleChoiceItems(choices.map { minutesLabel(it) }.toTypedArray(), choices.indexOf(store.lockMinutes)) { d, which ->
                d.dismiss()
                val chosen = choices[which]
                if (!LockPolicy.delayChangeNeedsPrompt(store.lockMinutes, chosen)) {
                    store.lockMinutes = chosen
                    refresh()
                } else if (!AppLock.canAuthenticate(this)) {
                    track(MaterialAlertDialogBuilder(this).setTitle(R.string.lock_title).setMessage(R.string.lock_try_again)
                        .setPositiveButton(R.string.ok, null).show())
                    refresh()
                } else {
                    AppLock.prompt(this, getString(R.string.lock_after_prompt), onSuccess = {
                        store.lockMinutes = chosen
                        refresh()
                    }, onFailure = { refresh() })
                }
            }
            .setNegativeButton(R.string.cancel, null)
            .show())
    }

    /**
     * Switching the lock on or off both need the phone to confirm the user first. FIX-SA3-2571 (SA4-04): when the phone cannot prompt,
     * the lock goes off only if the phone has no screen lock at all any more (LockPolicy.mayTurnOffWithoutPrompt); "cannot right now"
     * leaves it on and says to try again.
     */
    private fun onLockToggled(on: Boolean, done: () -> Unit) {
        val state = AppLock.authState(this)
        if (state != LockPolicy.AuthState.PROMPT) {
            val off = !on && LockPolicy.mayTurnOffWithoutPrompt(state)
            track(
                MaterialAlertDialogBuilder(this)
                    .setTitle(R.string.lock_title)
                    .setMessage(if (state == LockPolicy.AuthState.SWITCH_OFF) R.string.lock_unavailable else R.string.lock_try_again)
                    .setPositiveButton(R.string.ok, null)
                    .show(),
            )
            if (off) store.lockEnabled = false
            done()
            return
        }
        AppLock.prompt(this, getString(if (on) R.string.lock_enable_prompt else R.string.lock_disable_prompt), onSuccess = {
            store.lockEnabled = on
            done()
        }, onFailure = { done() })
    }

    private fun minutesLabel(m: Int): String = when (m) {
        0 -> getString(R.string.lock_immediately)
        1 -> getString(R.string.lock_one_minute)
        60 -> getString(R.string.lock_one_hour)
        else -> getString(R.string.lock_minutes, m)
    }

    // ---- add / edit --------------------------------------------------------------------------------------------------

    /**
     * Add ([existing] null) or edit a server. The address is normalised and checked against the site (at most 6 s); a
     * failed check warns but never blocks - "add anyway" saves it.
     */
    private fun showServerDialog(existing: Server?, prefillUrl: String?) {
        val view = LayoutInflater.from(this).inflate(R.layout.dialog_server, null)
        val nameLayout = view.findViewById<TextInputLayout>(R.id.nameLayout)
        val nameInput = view.findViewById<TextInputEditText>(R.id.nameInput)
        val urlLayout = view.findViewById<TextInputLayout>(R.id.urlLayout)
        val urlInput = view.findViewById<TextInputEditText>(R.id.urlInput)
        val status = view.findViewById<TextView>(R.id.status)
        nameInput.setText(existing?.name.orEmpty())
        urlInput.setText(existing?.url ?: prefillUrl.orEmpty())

        val dialog = MaterialAlertDialogBuilder(this)
            .setTitle(if (existing == null) R.string.add_server else R.string.edit_server)
            .setView(view)
            .setPositiveButton(R.string.save, null) // replaced below so a warning keeps the dialog open
            .setNegativeButton(R.string.cancel, null)
            .create()
        track(dialog)
        var warnedFor: String? = null

        fun save(url: String) {
            val host = (ServerUrls.normalize(url, allowDevHttp = dev) as? ServerUrls.Result.Ok)?.host ?: url
            val name = nameInput.text?.toString()?.trim().orEmpty().ifEmpty { host }
            if (existing == null) store.add(name, url) else store.update(existing.copy(name = name, url = url))
            render()
            dialog.dismiss()
        }

        dialog.setOnShowListener {
            val positive = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            positive.filterTouchesWhenObscured = true // security review L10
            positive.setOnClickListener {
                urlLayout.error = null
                nameLayout.error = null
                val result = ServerUrls.normalize(urlInput.text?.toString().orEmpty(), allowDevHttp = dev)
                if (result is ServerUrls.Result.Invalid) {
                    urlLayout.error = getString(problemText(result.problem))
                    return@setOnClickListener
                }
                val ok = result as ServerUrls.Result.Ok
                if (store.servers().any { it.url == ok.url && it.id != existing?.id }) {
                    urlLayout.error = getString(R.string.error_duplicate)
                    return@setOnClickListener
                }
                if (warnedFor == ok.url) { // second press after a warning: "add anyway"
                    save(ok.url)
                    return@setOnClickListener
                }
                positive.isEnabled = false
                status.visibility = View.VISIBLE
                status.setTextColor(getColor(R.color.textSecondary))
                status.setText(R.string.checking)
                // an address without a path is tried at /arx/ first, then at the site's root (ServerUrls.candidates)
                val tries = ServerUrls.candidates(urlInput.text?.toString().orEmpty(), dev).ifEmpty { listOf(ok.url) }
                io.execute {
                    var outcome: ServerCheck.Outcome = ServerCheck.Outcome.Unreachable("none")
                    var foundAt: String? = null
                    for ((i, candidate) in tries.withIndex()) {
                        val o = ServerCheck.check(candidate)
                        if (i == 0 || o is ServerCheck.Outcome.Arx) outcome = o
                        if (o is ServerCheck.Outcome.Arx) {
                            foundAt = candidate
                            break
                        }
                        if (o is ServerCheck.Outcome.Unreachable) break // the host itself does not answer
                    }
                    main.post {
                        if (!dialog.isShowing) return@post
                        positive.isEnabled = true
                        when (val result = outcome) {
                            is ServerCheck.Outcome.Arx -> {
                                // the site knows its own remote_path: correct a guessed default (`host` → /arx/)
                                val at = foundAt ?: ok.url
                                val fixed = result.path?.let {
                                    ServerUrls.normalize(ok.origin + it, allowDevHttp = dev) as? ServerUrls.Result.Ok
                                }?.url ?: at
                                if (store.servers().any { it.url == fixed && it.id != existing?.id }) {
                                    status.visibility = View.GONE
                                    urlLayout.error = getString(R.string.error_duplicate)
                                } else {
                                    save(fixed)
                                }
                            }
                            is ServerCheck.Outcome.NotArx -> {
                                warnedFor = ok.url
                                warn(status, positive, if (result.status > 0) getString(R.string.warn_not_arx, result.status) else getString(R.string.warn_not_arx_body), existing == null)
                            }
                            is ServerCheck.Outcome.Unreachable -> {
                                warnedFor = ok.url
                                warn(status, positive, getString(R.string.warn_unreachable), existing == null)
                            }
                        }
                    }
                }
            }
        }
        dialog.show()
    }

    private fun warn(status: TextView, positive: Button, message: String, adding: Boolean) {
        status.visibility = View.VISIBLE
        status.setTextColor(getColor(R.color.warning))
        status.text = message
        positive.setText(if (adding) R.string.add_anyway else R.string.save_anyway)
    }

    private fun problemText(problem: ServerUrls.Problem): Int = when (problem) {
        ServerUrls.Problem.EMPTY -> R.string.error_empty
        ServerUrls.Problem.NOT_HTTPS -> R.string.error_not_https
        ServerUrls.Problem.CREDENTIALS -> R.string.error_credentials
        ServerUrls.Problem.BAD_HOST -> R.string.error_host
        ServerUrls.Problem.BAD_PORT -> R.string.error_port
        ServerUrls.Problem.BAD_URL -> R.string.error_url
    }
}
