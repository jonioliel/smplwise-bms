package com.smplwise.resident

import java.io.File

/**
 * The WebView's folders of the app (TENANTS-ANDROID-2690, lead decision 2026-12-16): the data folder Chromium keeps for the pages -
 * local storage, IndexedDB, cookies, service workers, Cache Storage (`app_webview`, also with a data-directory suffix, and the name
 * some vendors' WebView uses, `app_hws_webview`) - and the WebView's cache folders (`cache/WebView`, older WebViews
 * `cache/org.chromium.android_webview`). Deleted only at a start before any WebView exists in the process (MoveWipe). Nothing else of
 * the app is touched: its preferences, files and the update folder stay. Pure java.io: the screen passes the app's data and cache
 * folders.
 */
object WebViewData {
    // RED STUB (follow-up review A-L2): the old behaviour - a failed listing is "nothing", the delete follows links
    fun folders(dataDir: File, cacheDir: File): List<File>? {
        val data = dataDir.listFiles { f -> f.isDirectory && (f.name.startsWith("app_webview") || f.name.startsWith("app_hws_webview")) }
        val cache = cacheDir.listFiles { f -> f.isDirectory && (f.name.startsWith("WebView") || f.name == "org.chromium.android_webview") }
        return data.orEmpty().toList() + cache.orEmpty().toList()
    }

    /** Deletes every WebView folder; true when none is left afterwards (nothing to delete is a success). */
    fun wipe(dataDir: File, cacheDir: File, delete: (File) -> Boolean = { it.deleteRecursively() }): Boolean {
        folders(dataDir, cacheDir)!!.forEach { delete(it) }
        return folders(dataDir, cacheDir)!!.isEmpty()
    }
}
