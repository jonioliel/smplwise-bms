package com.smplwise.resident

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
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
 * section 9). The site comes only from the download page's hand-off (`smplwise-resident://open` with the extras `site` and `building`)
 * and is kept; the WebView shows nothing but `https://<site>/<gate prefix>/...`:
 * - a navigation elsewhere: another https page, mailto: or tel: goes to the phone's own apps on a tap; everything else is blocked;
 * - every request the page makes (scripts, images, fetch, frames, service workers) to anywhere but the gate gets an empty 403;
 * - the page's bridge `window.ArxResidentApp` is a frozen object put in place before the page's own scripts, on the gate's origin
 *   only (BridgeProtocol); its calls come back through the WebView's prompt channel, tagged with a per-screen secret, and are
 *   answered by ResidentBridge - which keeps the device credential sealed in the phone and hands the page only the short session.
 * No cookie of another site, no file or content access, no geolocation, camera or microphone, no downloads, no popups.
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
    private var switchDialog: AlertDialog? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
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
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            showPanel(R.string.error_other_title, getString(R.string.webview_outdated), retry = false)
            return
        }
        arrive(intent, restoring = savedInstanceState != null)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) arrive(intent, restoring = false)
    }

    // ---- the hand-off ------------------------------------------------------------------------------------------------

    /** A hand-off binds the app to its site (asking first when that moves it off another site); a plain launch opens the kept one. */
    private fun arrive(intent: Intent?, restoring: Boolean) {
        val handed = handOff(intent)
        val bound = store.site(dev)
        when {
            handed == null && bound == null -> showPanel(R.string.need_link_title, getString(R.string.need_link), retry = false)
            handed == null -> open(bound!!, store.link)
            bound == null || handed.first == bound -> {
                store.bind(handed.first, handed.second)
                open(handed.first, handed.second ?: store.link, reload = !restoring)
            }
            else -> askToSwitch(bound, handed.first, handed.second)
        }
    }

    /** (site, building link) from the download page's intent, or null; the link is dropped when malformed. */
    private fun handOff(intent: Intent?): Pair<ResidentOrigin.Site, String?>? {
        if (intent?.action != Intent.ACTION_VIEW) return null
        val data = intent.data ?: return null
        if (data.scheme != "smplwise-resident" || data.host != "open") return null
        val s = ResidentOrigin.site(intent.getStringExtra(EXTRA_SITE), dev) ?: return null
        return s to intent.getStringExtra(EXTRA_BUILDING)?.takeIf { ResidentOrigin.linkOk(it) }
    }

    private fun askToSwitch(from: ResidentOrigin.Site, to: ResidentOrigin.Site, link: String?) {
        switchDialog?.dismiss()
        switchDialog = AlertDialog.Builder(this)
            .setTitle(R.string.switch_site_title)
            .setMessage(getString(R.string.switch_site_message, Uri.parse(to.origin).host ?: to.origin))
            .setNegativeButton(R.string.cancel) { _, _ -> open(from, store.link) }
            .setOnCancelListener { open(from, store.link) }
            .setPositiveButton(R.string.switch_site) { _, _ -> switchSite(from, to, link) }
            .show()
    }

    /** Leaves the old site completely (credential, device key, its cookies and storage), then opens the new one afresh. */
    private fun switchSite(from: ResidentOrigin.Site, to: ResidentOrigin.Site, link: String?) {
        val old = bridge ?: newBridge(from)
        bridgeThread.execute {
            old.forget()
            main.post {
                WebStorage.getInstance().deleteOrigin(from.origin)
                CookieManager.getInstance().removeAllCookies(null)
                store.unbind()
                store.bind(to, link)
                tearDownWebView()
                open(to, link ?: store.link)
            }
        }
    }

    // ---- the page ----------------------------------------------------------------------------------------------------

    private fun open(target: ResidentOrigin.Site, link: String?, reload: Boolean = true) {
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
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST)
        ) {
            ServiceWorkerControllerCompat.getInstance().setServiceWorkerClient(object : ServiceWorkerClientCompat() {
                override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? =
                    if (ResidentOrigin.requestAllowed(target, request.url.toString())) null else blocked()
            })
        }
        w.webViewClient = Client(target)
        w.webChromeClient = Chrome(target)
        w.setDownloadListener { _, _, _, _, _ -> } // no downloads into the phone from the page
        webHolder.addView(w, 0)
        webView = w
    }

    private fun tearDownWebView() {
        webView?.let { w ->
            (w.parent as? ViewGroup)?.removeView(w)
            w.stopLoading()
            w.destroy()
        }
        webView = null
        bridge = null
        site = null
    }

    private fun userAgent(): String =
        WebSettings.getDefaultUserAgent(this) + " SmplWiseResident/${BuildConfig.VERSION_NAME} (Android app)"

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
                        Updater.Outcome.NoOffer, Updater.Outcome.Handed -> Unit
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

    private fun showPanel(title: Int, message: String, retry: Boolean) {
        progress.visibility = View.GONE
        panel.findViewById<TextView>(R.id.panelTitle).setText(title)
        panel.findViewById<TextView>(R.id.panelMessage).text = message
        panel.findViewById<MaterialButton>(R.id.panelRetry).apply {
            visibility = if (retry) View.VISIBLE else View.GONE
            setOnClickListener { retry() }
        }
        panel.visibility = View.VISIBLE
        panel.bringToFront()
    }

    private fun hidePanel() {
        panel.visibility = View.GONE
    }

    private fun retry() {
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

    override fun onDestroy() {
        switchDialog?.dismiss()
        tearDownWebView()
        bridgeThread.shutdown()
        updateThread.shutdown()
        super.onDestroy()
    }

    private companion object {
        const val EXTRA_SITE = "site"
        const val EXTRA_BUILDING = "building"

        fun blocked() = WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    }
}
