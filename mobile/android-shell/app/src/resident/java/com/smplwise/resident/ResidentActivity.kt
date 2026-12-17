package com.smplwise.resident

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.DialogInterface
import android.content.Intent
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.ServiceWorkerClientCompat
import androidx.webkit.ServiceWorkerControllerCompat
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.android.material.button.MaterialButton
import com.smplwise.arx.app.BuildConfig
import com.smplwise.arx.app.LoadErrors
import com.smplwise.arx.app.R
import java.io.ByteArrayInputStream
import java.security.SecureRandom
import java.util.UUID
import java.util.concurrent.Executors

/**
 * The residents' app: one screen, one WebView, one site (docs/changes/CR-TENANTS-2690.md 10.2; docs/security/TENANTS_RESIDENT_GATE.md
 * section 9). The site comes only from the download page's hand-off (`smplwise-resident://open` with the extras `site` and `building`),
 * after a yes on a native dialog that names its full host (HandOff: the first bind, another building link, another site), and is kept;
 * moving to another site wipes everything of the old one first (SiteSwitch), then restarts the app, whose next start deletes the
 * WebView's data folder before any WebView exists and only then opens the new site (MoveWipe); while a move is pending, no way into
 * the screen opens anything (entryBlocked; follow-up review A-M1). The WebView shows nothing but
 * `https://<site>/<prefix>/...`:
 * - a navigation elsewhere: another https page, mailto: or tel: goes to the phone's own apps on a tap; everything else is blocked;
 * - every request that passes the WebView's request hook (documents, scripts, images, fetch / XHR, frames, service-worker requests) to
 *   anywhere but the gate gets an empty 403. A WebSocket, WebRTC, DNS prefetch / preconnect and the redirect hops of sub-resources
 *   (an image redirected elsewhere - emulator run 2) never pass that hook: for those the app relies on the gate page's
 *   Content-Security-Policy (`connect-src 'self'`, `script-src 'self'`, `img-src 'self'`; security review 2026-12-16 L1, follow-up
 *   review A-I4);
 * - the page's bridge `window.ArxResidentApp` is a frozen object put in place before the page's own scripts, on the gate's origin
 *   only (BridgeProtocol); its calls come back through the WebView's prompt channel, tagged with a per-screen secret, and are
 *   answered by ResidentBridge - which keeps the device credential sealed in the phone and hands the page only the short session.
 * No cookie of another site, no file or content access, no geolocation, camera or microphone, no downloads, no popups, and no
 * picture of the screen in the recent-apps list (security review 2026-12-16 L2).
 */
class ResidentActivity : AppCompatActivity() {
    private val dev get() = BuildConfig.ALLOW_DEV_HTTP
    private val main = Handler(Looper.getMainLooper())

    /** The bridge's calls run here, one at a time (each may wait for the network). */
    private val bridgeThread = Executors.newSingleThreadExecutor()

    /** Updates download on their own thread: a large package must not hold up the bridge. */
    private val updateThread = Executors.newSingleThreadExecutor()

    private lateinit var store: ResidentStore
    private lateinit var root: View
    private lateinit var webHolder: FrameLayout
    private lateinit var progress: View
    private lateinit var panel: View

    private var site: ResidentOrigin.Site? = null
    private var webView: WebView? = null
    private var bridge: ResidentBridge? = null
    private var nonce: String = ""
    private var failedUrl: String? = null
    private var lastExternal = 0L
    private var lastRendererRestart = 0L
    private var dialog: AlertDialog? = null

    /** Automatic restarts that led to this start (RestartActivity; follow-up review A-L3); 0 once a start went through. */
    private var restarts = 0

    /** The "move did not finish" panel is up: nothing opens until the person's tap restarts the app. */
    private var moveHeld = false

    /** A move is under way in this screen (SiteSwitch, from the mark to the restart): its own restart step ends it. */
    private var switching = false

    private var resumed = false
    private var restartAskedAt = 0L

    /** Automatic restarts asked from this process that did not end it (blocked in the background): they count towards the bound. */
    private var restartsHere = 0

    /** One look again after a restart request had its time (a single pending one, however often the screen was entered). */
    private val lookAgain = Runnable { if (!isDestroyed && resumed) entryBlocked() }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        // the recent-apps thumbnail never shows the pairing code, messages or payment demands (Android 13+ hides only the
        // thumbnail; below that the only way is a secure window, which also blocks screenshots)
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false) else window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        store = ResidentStore(this)
        setContentView(R.layout.activity_resident)
        root = findViewById(R.id.root)
        webHolder = findViewById(R.id.webHolder)
        progress = findViewById(R.id.progress)
        panel = findViewById(R.id.panel)
        WindowCompat.getInsetsController(window, root).isAppearanceLightStatusBars = true
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom))
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) {
            val w = webView
            if (w != null && panel.visibility != View.VISIBLE && w.canGoBack()) w.goBack() else finish()
        }
        restarts = intent.getIntExtra(RestartActivity.EXTRA_RESTARTS, 0).coerceIn(0, MoveWipe.MAX_RESTARTS)
        // a move to another site completes here, before anything of a WebView runs in this process (MoveWipe): the WebView's folders,
        // the old site's device key and the temporary files go; the stored credential goes with the new binding (moves.complete)
        when (MoveWipe(store.moves).atStart(webViewStarted, restarts) { wipeForMove() }) {
            MoveWipe.Start.Restart -> {
                restartApp()
                return
            }
            MoveWipe.Start.WipeFailed -> {
                showMoveFailed()
                return
            }
            MoveWipe.Start.Normal, MoveWipe.Start.Moved -> restarts = 0
        }
        webViewStarted = true
        if (!webViewUsable()) {
            showPanel(R.string.error_other_title, getString(R.string.webview_outdated), retry = false)
            return
        }
        arrive(intent, restoring = savedInstanceState != null)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (entryBlocked()) return // a hand-off (or a tap on the icon) while a move is pending opens nothing
        if (webViewUsable()) arrive(intent, restoring = false)
    }

    override fun onResume() {
        super.onResume()
        resumed = true
        // coming back while a move is pending: a restart asked for in the background may have been blocked - ask again (A-L3)
        if (::store.isInitialized) entryBlocked()
    }

    override fun onPause() {
        resumed = false
        super.onPause()
    }

    /**
     * The bridge needs the document-start script, and the request rule needs the service-worker hook (without it a service worker's
     * requests would go out unchecked - security review 2026-12-16 L1): a WebView without either is treated as outdated.
     */
    private fun webViewUsable(): Boolean {
        webViewStarted = true // asking loads the WebView's package into this process
        return WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST)
    }

    // ---- a pending move (MoveWipe) -----------------------------------------------------------------------------------

    /**
     * Every way into the screen after its start - a hand-off, a tap on the icon, coming back, a retry, any page opening - asks this
     * first (follow-up review A-M1). With a move pending nothing opens - neither the old site nor the new one: the app restarts (its
     * next start completes the move before any WebView exists), or the "move did not finish" panel stays. During this screen's own
     * move (SiteSwitch) its restart step ends it. True when the caller must open nothing.
     */
    private fun entryBlocked(): Boolean {
        if (switching) return true
        return when (MoveWipe(store.moves).atEntry(moveHeld, restarts + restartsHere)) {
            MoveWipe.Entry.Open -> false
            MoveWipe.Entry.Restart -> {
                dropDialog()
                tearDownWebView()
                hidePanel()
                progress.visibility = View.VISIBLE
                if (!restartApp()) {
                    // a restart was asked a moment ago: look again once it had its time (it ends this process when it works)
                    main.removeCallbacks(lookAgain)
                    main.postDelayed(lookAgain, RESTART_GAP_MS)
                }
                true
            }
            MoveWipe.Entry.Hold -> {
                showMoveFailed()
                true
            }
        }
    }

    /** The move could not complete: nothing opens; "Try again" restarts the app (a tap of the person, not counted as automatic). */
    private fun showMoveFailed() {
        moveHeld = true
        dropDialog()
        tearDownWebView()
        showPanel(R.string.move_failed_title, getString(R.string.move_failed), retry = true, onRetry = { restartApp(automatic = false) })
    }

    /** Closes an open question without taking it as an answer (it belongs to what is no longer shown). */
    private fun dropDialog() {
        dialog?.let {
            dialog = null
            it.dismiss()
        }
    }

    /** The start after a move: the WebView's folders, the old site's device key and the temporary files; true when nothing stayed. */
    private fun wipeForMove(): Boolean {
        HardwareKeys(this).reset()
        val files = Updater.wipe(applicationContext)
        return WebViewData.wipe(dataDir, cacheDir) && files
    }

    // ---- the hand-off ------------------------------------------------------------------------------------------------

    /**
     * A plain launch opens the kept site. A hand-off never binds, moves or changes the kept link silently: the person says yes on a
     * native dialog that names the full host first, and nothing of a new site loads before that (HandOff; security review M1).
     */
    private fun arrive(intent: Intent?, restoring: Boolean) {
        if (entryBlocked()) return
        val handed = handOff(intent)
        dialog?.dismiss()
        dialog = null
        when (val step = HandOff.decide(store.site(dev), store.link, handed?.first, handed?.second)) {
            HandOff.Step.NeedLink -> showNeedLink()
            is HandOff.Step.Open -> open(step.site, step.link, reload = handed == null || !restoring)
            is HandOff.Step.AskBind -> ask(
                R.string.first_bind_title, getString(R.string.first_bind_message, HandOff.isolated(step.host)), R.string.first_bind_ok,
                yes = {
                    store.bind(step.site, step.link)
                    open(step.site, step.link)
                },
                no = { if (store.site(dev) == null) showNeedLink() },
            )
            is HandOff.Step.AskLink -> ask(
                R.string.relink_title, getString(R.string.relink_message, HandOff.isolated(step.host)), R.string.relink_ok,
                yes = {
                    store.bind(step.site, step.link)
                    open(step.site, step.link)
                },
                no = { open(step.site, store.link, reload = false) },
            )
            is HandOff.Step.AskSwitch -> ask(
                R.string.switch_site_title, getString(R.string.switch_site_message, HandOff.isolated(step.host)), R.string.switch_site,
                yes = { switchSite(step.from, step.to, step.link) },
                no = { open(step.from, store.link, reload = false) },
            )
        }
    }

    private fun showNeedLink() = showPanel(R.string.need_link_title, getString(R.string.need_link), retry = false)

    /**
     * (site, building link) from the download page's intent, or null; the link is dropped when malformed. A start from the recent-apps
     * list re-delivers the last intent: that is a plain launch, not a new hand-off (no question again for a link already answered).
     */
    private fun handOff(intent: Intent?): Pair<ResidentOrigin.Site, String?>? {
        if (intent?.action != Intent.ACTION_VIEW) return null
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
        val data = intent.data ?: return null
        if (data.scheme != "smplwise-resident" || data.host != "open") return null
        val s = ResidentOrigin.site(intent.getStringExtra(EXTRA_SITE), dev) ?: return null
        return s to intent.getStringExtra(EXTRA_BUILDING)?.takeIf { ResidentOrigin.linkOk(it) }
    }

    /** One native question at a time; a dismissed dialog counts as "no". Taps through an overlay are ignored. */
    private fun ask(title: Int, message: String, yesLabel: Int, yes: () -> Unit, no: () -> Unit) {
        var answered = false
        val d = AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(message)
            .setNegativeButton(R.string.cancel) { _, _ ->
                answered = true
                no()
            }
            .setPositiveButton(yesLabel) { _, _ ->
                answered = true
                yes()
            }
            .setOnDismissListener { if (!answered && dialog === it) no() }
            .create()
        dialog = d
        d.show()
        d.getButton(DialogInterface.BUTTON_POSITIVE)?.filterTouchesWhenObscured = true
        d.getButton(DialogInterface.BUTTON_NEGATIVE)?.filterTouchesWhenObscured = true
    }

    /**
     * Leaves the old site completely (SiteSwitch; security review 2026-12-16 M2, follow-up review A-L1): first the new site is stored
     * as pending with a "wipe needed" mark (one write); then the old page closes, the credential and device key go on the bridge thread
     * (after its pending calls), then the web storage `deleteAllData()` reaches, all cookies, the HTTP cache and the app's temporary
     * files; then the app restarts: the next start deletes the WebView's whole data folder (Cache Storage and service workers
     * included, which `deleteAllData()` leaves on WebView 101) before any WebView exists, and only then binds and opens the new site
     * (MoveWipe; lead decision 2026-12-16). When the mark cannot be written nothing is closed or wiped and the old site stays.
     */
    private fun switchSite(from: ResidentOrigin.Site, to: ResidentOrigin.Site, link: String?) {
        val old = bridge ?: newBridge(from)
        switching = true
        progress.visibility = View.VISIBLE
        SiteSwitch(
            object : SiteSwitch.Steps {
                override fun closePage() = tearDownWebView(wipe = true)

                override fun forgetDevice(): Boolean = old.leave()

                override fun wipeFiles(): Boolean = Updater.wipe(applicationContext)

                override fun wipeWebStorage(done: (Boolean) -> Unit) {
                    val storage = WebStorage.getInstance()
                    storage.deleteAllData()
                    // getOrigins is answered after the deletion queued before it. An empty answer does NOT cover Cache Storage and
                    // service-worker registrations (WebView 101 kept both, emulator run 2): the folder wipe at the restart removes them
                    storage.getOrigins { origins -> done(origins == null || origins.isEmpty()) }
                    main.postDelayed({ done(false) }, WIPE_WAIT_MS)
                }

                override fun wipeCookies(done: (Boolean) -> Unit) {
                    val cookies = CookieManager.getInstance()
                    cookies.removeAllCookies {
                        cookies.flush()
                        done(true)
                    }
                    main.postDelayed({ done(false) }, WIPE_WAIT_MS)
                }

                // the new site is only pending: it is bound at the next start, after the WebView's folders are gone
                override fun mark(): Boolean = MoveWipe(store.moves).begin(store.kept(to), link)

                override fun restart() {
                    switching = false // from here a blocked restart is asked again when the person comes back (entryBlocked)
                    if (isDestroyed) return // the mark stays: the next start completes the move
                    restartApp()
                }

                override fun stayOnOld() {
                    switching = false
                    if (isDestroyed) return
                    progress.visibility = View.GONE
                    open(from, store.link, reload = false)
                }

                override fun finished(problems: List<String>) {
                    // after the mark the restart's start removes what is left; without it nothing was touched
                    if (!isDestroyed && "mark" in problems) toast(R.string.switch_site_failed)
                }
            },
            worker = { bridgeThread.execute(it) },
            main = { main.post(it) },
        ).run()
    }

    // ---- the page ----------------------------------------------------------------------------------------------------

    private fun open(target: ResidentOrigin.Site, link: String?, reload: Boolean = true) {
        if (entryBlocked()) return
        hidePanel()
        if (site != target || webView == null) {
            tearDownWebView()
            site = target
            buildWebView(target)
            webView?.loadUrl(target.pageUrl(link))
        } else if (reload) {
            webView?.loadUrl(target.pageUrl(link))
        }
    }

    private fun newBridge(target: ResidentOrigin.Site): ResidentBridge {
        val ua = userAgent()
        val http = GateHttp(target, ua)
        val keys = HardwareKeys(this)
        val vault = CredentialVault(AesGcmSealer { keys.vaultKey() }, store.slots)
        lateinit var made: ResidentBridge
        made = ResidentBridge(
            http = http,
            keys = keys,
            vault = vault,
            offers = store,
            versionName = BuildConfig.VERSION_NAME,
            versionCode = BuildConfig.VERSION_CODE,
            clock = { System.currentTimeMillis() / 1000 },
            background = { bridgeThread.execute(it) },
            requestId = { UUID.randomUUID().toString() },
            install = { startUpdate(target, http, made, ua) },
        )
        return made
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun buildWebView(target: ResidentOrigin.Site) {
        webViewStarted = true // whatever way led here (follow-up review A-M1): the folders are never deleted under this WebView
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        val w = WebView(this).apply { layoutParams = FrameLayout.LayoutParams(-1, -1) }
        w.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false) // target=_blank stays in this WebView and passes the navigation rule
            javaScriptCanOpenWindowsAutomatically = false
            setGeolocationEnabled(false)
            userAgentString = userAgent()
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
            WebSettingsCompat.setSafeBrowsingEnabled(w.settings, true)
        }
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(w, false)
        }
        nonce = BridgeProtocol.newNonce(SecureRandom())
        WebViewCompat.addDocumentStartJavaScript(w, BridgeProtocol.script(nonce, target.prefix), setOf(target.origin))
        bridge = newBridge(target)
        // service workers' requests pass the same rule (webViewUsable() made sure the hook exists)
        ServiceWorkerControllerCompat.getInstance().setServiceWorkerClient(object : ServiceWorkerClientCompat() {
            override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? =
                if (ResidentOrigin.requestAllowed(target, request.url.toString())) null else blocked()
        })
        w.webViewClient = Client(target)
        w.webChromeClient = Chrome(target)
        w.setDownloadListener { _, _, _, _, _ -> } // no downloads into the phone from the page
        webHolder.addView(w, 0)
        webView = w
    }

    /** Removes the page; with [wipe] its HTTP cache (shared by the app), history and form data go first. */
    private fun tearDownWebView(wipe: Boolean = false) {
        webView?.let { w ->
            (w.parent as? ViewGroup)?.removeView(w)
            w.stopLoading()
            if (wipe) {
                w.clearCache(true)
                w.clearHistory()
                w.clearFormData()
            }
            w.destroy()
        }
        webView = null
        bridge = null
        site = null
    }

    private fun userAgent(): String {
        webViewStarted = true // the default user agent starts the WebView's code in this process
        return WebSettings.getDefaultUserAgent(this) + " SmplWiseResident/${BuildConfig.VERSION_NAME} (Android app)"
    }

    private inner class Client(private val target: ResidentOrigin.Site) : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url.toString()
            return when (ResidentOrigin.decide(target, url, request.isForMainFrame)) {
                ResidentOrigin.Decision.IN_APP -> false
                ResidentOrigin.Decision.EXTERNAL -> {
                    if (request.hasGesture()) openExternal(request.url)
                    true
                }
                ResidentOrigin.Decision.BLOCK -> true
            }
        }

        /** Every request of the page and its frames: only the gate itself (and data: / blob: the page made) reaches the network. */
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            if (ResidentOrigin.requestAllowed(target, request.url.toString())) null else blocked()

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            if (guard(view, url)) return
            progress.visibility = View.VISIBLE
        }

        override fun onPageFinished(view: WebView, url: String) {
            progress.visibility = View.GONE
            CookieManager.getInstance().flush()
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
            guard(view, url) // back / forward and restored history are checked too
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) showError(LoadErrors.ofNetworkError(error.errorCode, isOnline()), request.url.toString())
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (!request.isForMainFrame) return
            LoadErrors.ofHttpStatus(response.statusCode)?.let { showError(it, request.url.toString()) }
        }

        @SuppressLint("WebViewClientOnReceivedSslError")
        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            handler.cancel() // never past a certificate error
            showError(LoadErrors.Kind.TLS, error.url)
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // the page's renderer died: build the WebView again at most once in 30 s, else show the error panel
            val now = SystemClock.elapsedRealtime()
            val again = lastRendererRestart == 0L || now - lastRendererRestart > 30_000
            tearDownWebView()
            if (again) {
                lastRendererRestart = now
                open(target, store.link)
            } else {
                showError(LoadErrors.Kind.OTHER, null)
            }
            return true
        }

        /** A main document outside the gate (a POST form, history) is stopped and the gate's page loads instead. */
        private fun guard(view: WebView, url: String?): Boolean {
            if (ResidentOrigin.mayShow(target, url)) return false
            view.stopLoading()
            view.loadUrl(target.pageUrl(store.link))
            return true
        }
    }

    private inner class Chrome(private val target: ResidentOrigin.Site) : WebChromeClient() {
        override fun onProgressChanged(view: WebView, newProgress: Int) {
            if (newProgress >= 100) progress.visibility = View.GONE
        }

        /** The bridge: only a tagged call with this screen's secret, from the gate's own page, of a method of the contract. */
        override fun onJsPrompt(view: WebView, url: String, message: String, defaultValue: String?, result: JsPromptResult): Boolean {
            val call = BridgeProtocol.parse(target, url, message, nonce)
            val b = bridge
            if (call == null || b == null || site != target) {
                result.cancel()
                return true
            }
            bridgeThread.execute {
                val answer = try {
                    b.handle(call)
                } catch (e: Exception) {
                    MiniJson.write(mapOf("status" to 0, "code" to "offline"))
                }
                // only to the WebView that asked, while it is still the screen's (a torn-down WebView is never touched)
                main.post { if (webView === view && !isDestroyed) result.confirm(answer) }
            }
            return true
        }

        // the gate's page uses none of these; a page must not be able to raise app-looking dialogs
        override fun onJsAlert(view: WebView, url: String, message: String, result: JsResult): Boolean {
            result.cancel()
            return true
        }

        override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
            result.cancel()
            return true
        }

        override fun onJsBeforeUnload(view: WebView, url: String, message: String, result: JsResult): Boolean {
            result.confirm()
            return true
        }

        override fun onPermissionRequest(request: PermissionRequest) = request.deny()

        override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) =
            callback.invoke(origin, false, false)

        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            callback.onReceiveValue(null)
            return true
        }
    }

    // ---- self-update -------------------------------------------------------------------------------------------------

    private fun startUpdate(target: ResidentOrigin.Site, http: ResidentBridge.Http, b: ResidentBridge, ua: String) {
        main.post {
            if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
                toast(R.string.update_allow)
                try {
                    startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
                } catch (e: ActivityNotFoundException) {
                    // nothing to open; the toast says what to do
                }
                return@post
            }
            toast(R.string.update_downloading)
            updateThread.execute {
                val outcome = Updater(applicationContext, target, http, { b.freshSession() }, ua).run()
                main.post {
                    when (outcome) {
                        is Updater.Outcome.Refused -> toast(R.string.update_refused)
                        Updater.Outcome.Failed -> toast(R.string.update_failed)
                        Updater.Outcome.NoOffer, Updater.Outcome.Handed, Updater.Outcome.Busy -> Unit
                    }
                }
            }
        }
    }

    // ---- helpers -----------------------------------------------------------------------------------------------------

    private fun openExternal(uri: Uri) {
        val now = SystemClock.elapsedRealtime()
        if (now - lastExternal < 1_000) return // one hand-off per second at most
        lastExternal = now
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: ActivityNotFoundException) {
            toast(R.string.no_app_for_link)
        }
    }

    private fun showError(kind: LoadErrors.Kind, url: String?) {
        failedUrl = url
        val (title, message) = when (kind) {
            LoadErrors.Kind.OFFLINE -> R.string.error_offline_title to R.string.error_offline
            LoadErrors.Kind.NOT_FOUND -> R.string.error_not_found_title to R.string.error_not_found
            LoadErrors.Kind.TIMEOUT -> R.string.error_timeout_title to R.string.error_timeout
            LoadErrors.Kind.TLS -> R.string.error_tls_title to R.string.error_tls
            LoadErrors.Kind.SERVER -> R.string.error_server_title to R.string.error_server
            else -> R.string.error_other_title to R.string.error_other
        }
        showPanel(title, getString(message), retry = true)
    }

    private fun showPanel(title: Int, message: String, retry: Boolean, onRetry: (() -> Unit)? = null) {
        progress.visibility = View.GONE
        panel.findViewById<TextView>(R.id.panelTitle).setText(title)
        panel.findViewById<TextView>(R.id.panelMessage).text = message
        panel.findViewById<MaterialButton>(R.id.panelRetry).apply {
            visibility = if (retry) View.VISIBLE else View.GONE
            setOnClickListener { if (onRetry != null) onRetry() else retry() }
        }
        panel.visibility = View.VISIBLE
        panel.bringToFront()
    }

    private fun hidePanel() {
        panel.visibility = View.GONE
    }

    private fun retry() {
        if (entryBlocked()) return
        val target = site ?: store.site(dev)
        if (target == null) return
        val again = failedUrl?.takeIf { ResidentOrigin.mayShow(target, it) }
        failedUrl = null
        hidePanel()
        if (webView == null) open(target, store.link) else webView?.loadUrl(again ?: target.pageUrl(store.link))
    }

    private fun isOnline(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val caps = cm.getNetworkCapabilities(cm.activeNetwork ?: return false) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun toast(res: Int) = Toast.makeText(this, res, Toast.LENGTH_LONG).show()

    /**
     * Ends this process and starts the screen in a new one (RestartActivity), whose start completes the move first (MoveWipe). One
     * request at a time: false when one was asked less than [RESTART_GAP_MS] ago. An [automatic] restart counts towards
     * MoveWipe.MAX_RESTARTS; the person's tap on "Try again" starts the count afresh.
     */
    private fun restartApp(automatic: Boolean = true): Boolean {
        val now = SystemClock.elapsedRealtime()
        if (restartAskedAt != 0L && now - restartAskedAt < RESTART_GAP_MS) return false
        restartAskedAt = now
        startActivity(
            Intent(this, RestartActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra(RestartActivity.EXTRA_PID, android.os.Process.myPid())
                .putExtra(RestartActivity.EXTRA_RESTARTS, if (automatic) restarts + 1 else 0),
        )
        if (automatic) restartsHere++
        return true
    }

    override fun onDestroy() {
        main.removeCallbacks(lookAgain)
        dropDialog() // a dismissal by the screen going away is not an answer
        tearDownWebView()
        bridgeThread.shutdown()
        updateThread.shutdown()
        super.onDestroy()
    }

    private companion object {
        const val EXTRA_SITE = "site"
        const val EXTRA_BUILDING = "building"

        /** How long a wipe step may take before it counts as failed (and the move goes on, reported). */
        const val WIPE_WAIT_MS = 5_000L

        /** One restart request at a time: RestartActivity waits up to 2 s for this process to end. */
        const val RESTART_GAP_MS = 3_000L

        /** True once anything of a WebView ran in this process: the WebView's folders are never deleted under it (MoveWipe). */
        @Volatile
        var webViewStarted = false

        fun blocked() = WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    }
}
