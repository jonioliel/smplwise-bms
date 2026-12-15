package com.smplwise.resident

import java.security.SecureRandom

// TENANTS-ANDROID-2690: stub for the red-first run; the implementation follows.
object BridgeProtocol {
    const val OBJECT = ""
    const val TAG = "arxr1:"
    val METHODS: List<String> = emptyList()

    data class Call(val method: String, val args: List<String>)

    fun newNonce(random: SecureRandom): String = ""
    fun parse(site: ResidentOrigin.Site, frameUrl: String?, message: String?, nonce: String): Call? = null
    fun script(nonce: String, prefix: String): String = ""
}
