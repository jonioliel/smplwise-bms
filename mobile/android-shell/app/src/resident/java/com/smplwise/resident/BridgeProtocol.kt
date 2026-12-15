package com.smplwise.resident

import java.security.MessageDigest
import java.security.SecureRandom

/**
 * The one object the page gets: `window.ArxResidentApp` (the contract of frontend/src/resident/bridge.ts: synchronous methods that
 * return JSON text). No Java object is exposed to the page (no addJavascriptInterface): a short script, injected by the WebView before
 * the page's own scripts and only into documents of the gate's origin, defines a frozen object whose methods pass their call through
 * the page's blocking dialog channel - `prompt("arxr1:<token>:<JSON list>")` - which the app answers (ResidentActivity.onJsPrompt).
 * The app accepts a call only from a frame on the gate's path, with this WebView's random token, for a method of the closed list and
 * with arguments of the right shape.
 */
object BridgeProtocol {
    const val OBJECT = "ArxResidentApp"
    const val TAG = "arxr1:"
    val METHODS = listOf("version", "verify", "session", "forget", "update", "installUpdate")

    private val ARITY = mapOf("version" to 0, "verify" to 2, "session" to 0, "forget" to 0, "update" to 0, "installUpdate" to 0)
    private const val MAX_MESSAGE = 1024
    private const val MAX_ARG = 128
    private val NONCE = Regex("^[0-9a-f]{32}$")

    data class Call(val method: String, val args: List<String>)

    /** 128 random bits as 32 lower-case hex characters. */
    fun newNonce(random: SecureRandom): String = ByteArray(16).also { random.nextBytes(it) }.joinToString("") { "%02x".format(it) }

    fun parse(site: ResidentOrigin.Site, frameUrl: String?, message: String?, nonce: String): Call? {
        if (message == null || message.length > MAX_MESSAGE || !message.startsWith(TAG)) return null
        if (!NONCE.matches(nonce) || !site.inScope(frameUrl)) return null
        val rest = message.substring(TAG.length)
        if (rest.length < 33 || rest[32] != ':') return null
        if (!MessageDigest.isEqual(rest.substring(0, 32).toByteArray(), nonce.toByteArray())) return null
        val list = MiniJson.parseArray(rest.substring(33)) ?: return null
        val method = list.firstOrNull() as? String ?: return null
        val arity = ARITY[method] ?: return null
        val args = list.drop(1)
        if (args.size != arity) return null
        val strings = args.map { it as? String ?: return null }
        if (strings.any { it.length > MAX_ARG }) return null
        return Call(method, strings)
    }

    /** The document-start script (top frame of the gate's path only); the token stays inside its closure. */
    fun script(nonce: String, prefix: String): String {
        require(NONCE.matches(nonce)) { "token" }
        require(ResidentOrigin.PREFIX.matches(prefix)) { "prefix" }
        return """
(function () {
  'use strict';
  if (window.top !== window) return;
  var path = location.pathname;
  if (path !== '/$prefix' && path.indexOf('/$prefix/') !== 0) return;
  if (Object.prototype.hasOwnProperty.call(window, '$OBJECT')) return;
  var ask = window.prompt.bind(window); // bound now: the page's later changes to Function.prototype never see a call
  var stringify = JSON.stringify;
  var str = String;
  var tag = '$TAG$nonce:';
  function call(list) {
    var answer = ask(tag + stringify(list), '');
    return typeof answer === 'string' ? answer : '';
  }
  var app = Object.freeze({
    version: function () { return call(['version']); },
    verify: function (attempt, code) { return call(['verify', str(attempt), str(code)]); },
    session: function () { return call(['session']); },
    forget: function () { return call(['forget']); },
    update: function () { return call(['update']); },
    installUpdate: function () { return call(['installUpdate']); }
  });
  Object.defineProperty(window, '$OBJECT', { value: app, enumerable: false, configurable: false, writable: false });
})();
""".trimStart()
    }
}
