package com.smplwise.resident

import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL

/**
 * The app's own calls to its gate (pairing, the credential exchange, the update offer, the version report): only the routes
 * ResidentOrigin.Site.apiUrl names, on the bound site, over https (the network security config allows nothing else in a release
 * build). No cookie is sent or kept (there is no cookie handler), a redirect is never followed (it answers as a failure), answers
 * are read up to [MAX_ANSWER] characters, and nothing of a request or an answer is logged.
 */
class GateHttp(private val site: ResidentOrigin.Site, private val userAgent: String) : ResidentBridge.Http {
    override fun post(path: String, body: String, session: String?): ResidentBridge.Answer = call("POST", path, body, session)

    override fun get(path: String, session: String?): ResidentBridge.Answer = call("GET", path, null, session)

    private fun call(method: String, path: String, body: String?, session: String?): ResidentBridge.Answer {
        val url = site.apiUrl(path) ?: return ResidentBridge.Answer(0, null)
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = CONNECT_MS
                readTimeout = READ_MS
                useCaches = false
                requestMethod = method
                setRequestProperty("Accept", "application/json")
                setRequestProperty("User-Agent", userAgent)
                if (session != null) setRequestProperty("X-Gate-Session", session)
                if (body != null) {
                    val bytes = body.toByteArray(Charsets.UTF_8)
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setFixedLengthStreamingMode(bytes.size)
                    outputStream.use { it.write(bytes) }
                }
            }
            val status = conn.responseCode
            val stream = if (status >= 400) conn.errorStream else conn.inputStream
            ResidentBridge.Answer(status, stream?.use { readCapped(it) })
        } catch (e: IOException) {
            ResidentBridge.Answer(0, null)
        } catch (e: SecurityException) {
            ResidentBridge.Answer(0, null)
        } finally {
            conn?.disconnect()
        }
    }

    private fun readCapped(input: InputStream): String? {
        val out = java.io.ByteArrayOutputStream()
        val buf = ByteArray(8192)
        while (true) {
            val n = input.read(buf)
            if (n < 0) break
            out.write(buf, 0, n)
            if (out.size() > MAX_ANSWER) return null
        }
        return out.toString(Charsets.UTF_8.name())
    }

    companion object {
        const val CONNECT_MS = 10_000
        const val READ_MS = 15_000
        const val MAX_ANSWER = MiniJson.MAX_CHARS
    }
}
