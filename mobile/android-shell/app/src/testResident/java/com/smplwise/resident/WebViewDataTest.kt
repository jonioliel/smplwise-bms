package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

/**
 * TENANTS-ANDROID-2690, lead decision 2026-12-16: the WebView's whole data folder of the app - everything Chromium keeps for the
 * pages (local storage, IndexedDB, cookies, service workers, Cache Storage) - and the WebView's cache folders go at the start after a
 * move. Nothing else of the app is touched (its preferences, files and the update folder stay).
 */
class WebViewDataTest {
    private val root: File = Files.createTempDirectory("webviewdata").toFile()
    private val data = File(root, "data").apply { mkdirs() }
    private val cache = File(data, "cache").apply { mkdirs() }

    private fun put(dir: File, path: String) = File(dir, path).apply { parentFile.mkdirs(); writeText("x") }

    @Test
    fun theWebViewFoldersGoAndNothingElse() {
        put(data, "app_webview/Default/Service Worker/CacheStorage/abc/index.txt")
        put(data, "app_webview/Default/Service Worker/Database/000003.log")
        put(data, "app_webview/Default/Cookies")
        put(data, "app_webview/Default/Local Storage/leveldb/000003.log")
        put(data, "app_webview_other/Default/Cookies")
        put(data, "app_hws_webview/Default/Cookies")
        put(cache, "WebView/Default/HTTP Cache/data_0")
        put(cache, "org.chromium.android_webview/data_1")
        val prefs = put(data, "shared_prefs/resident_app.xml")
        val files = put(data, "files/keep.txt")
        val updates = put(cache, "updates/update-1.apk")
        val textures = put(data, "app_textures/t")

        assertTrue(WebViewData.wipe(data, cache))

        assertFalse(File(data, "app_webview").exists())
        assertFalse(File(data, "app_webview_other").exists())
        assertFalse(File(data, "app_hws_webview").exists())
        assertFalse(File(cache, "WebView").exists())
        assertFalse(File(cache, "org.chromium.android_webview").exists())
        assertTrue(prefs.exists() && files.exists() && updates.exists() && textures.exists())
        root.deleteRecursively()
    }

    @Test
    fun nothingToDeleteIsASuccess() {
        assertTrue(WebViewData.wipe(data, cache))
        assertTrue(WebViewData.wipe(File(root, "missing"), File(root, "missing-cache")))
        root.deleteRecursively()
    }

    @Test
    fun aFolderThatStaysIsAFailure() {
        put(data, "app_webview/Default/Cookies")
        assertFalse(WebViewData.wipe(data, cache, delete = { false }))
        assertTrue(File(data, "app_webview/Default/Cookies").exists())
        root.deleteRecursively()
    }

    @Test
    fun theFoldersAreFoundByTheirNames() {
        put(data, "app_webview/Default/Cookies")
        put(cache, "WebView/x")
        put(data, "app_web/x") // another folder that only starts like it
        assertEquals(listOf("WebView", "app_webview"), WebViewData.folders(data, cache)!!.map { it.name }.sorted())
        root.deleteRecursively()
    }

    /** Follow-up review A-L2: a delete that reports a failure, or throws, is a failure even when the folder looks gone afterwards. */
    @Test
    fun aDeleteThatReportsAFailureIsAFailure() {
        put(data, "app_webview/Default/Cookies")
        assertFalse(WebViewData.wipe(data, cache, delete = { it.deleteRecursively(); false }))
        put(data, "app_webview/Default/Cookies")
        assertFalse(WebViewData.wipe(data, cache, delete = { it.deleteRecursively(); throw java.io.IOException("busy") }))
        root.deleteRecursively()
    }

    /** Follow-up review A-L2: a folder that exists but cannot be listed is a failure, never "nothing left". */
    @Test
    fun aFolderThatCannotBeListedIsAFailure() {
        val notAFolder = File(root, "data-as-file").apply { writeText("x") } // exists, but listing it gives nothing
        assertNull(WebViewData.folders(notAFolder, cache))
        assertFalse(WebViewData.wipe(notAFolder, cache))
        root.deleteRecursively()
    }

    /** Follow-up review A-L2: a link inside (or named like) a WebView folder is deleted as a link; what it points to stays. */
    @Test
    fun aLinkIsDeletedAsALinkAndItsTargetStays() {
        val outside = File(root, "outside").apply { mkdirs() }
        val precious = put(outside, "keep.txt")
        put(data, "app_webview/Default/Cookies")
        val linked = try {
            Files.createSymbolicLink(File(data, "app_webview/Default/link").toPath(), outside.toPath())
            Files.createSymbolicLink(File(data, "app_webview_linked").toPath(), outside.toPath())
            true
        } catch (e: Exception) {
            false // this machine does not allow links (Windows without the privilege): the case cannot be built here
        }
        assumeTrue("symbolic links cannot be created on this machine", linked)
        assertTrue(WebViewData.wipe(data, cache))
        assertFalse(File(data, "app_webview").exists())
        assertFalse(Files.exists(File(data, "app_webview_linked").toPath(), java.nio.file.LinkOption.NOFOLLOW_LINKS))
        assertTrue(precious.exists())
        root.deleteRecursively()
    }
}

