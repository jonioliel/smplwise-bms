package com.smplwise.resident

import java.io.File
import java.io.IOException
import java.nio.file.FileVisitResult
import java.nio.file.Files
import java.nio.file.LinkOption
import java.nio.file.Path
import java.nio.file.SimpleFileVisitor
import java.nio.file.attribute.BasicFileAttributes

/**
 * The WebView's folders of the app (TENANTS-ANDROID-2690, lead decision 2026-12-16): the data folder Chromium keeps for the pages -
 * local storage, IndexedDB, cookies, service workers, Cache Storage (`app_webview`, also with a data-directory suffix, and the name
 * some vendors' WebView uses, `app_hws_webview`) - and the WebView's cache folders (`cache/WebView`, older WebViews
 * `cache/org.chromium.android_webview`). Deleted only at a start before any WebView exists in the process (MoveWipe). Nothing else of
 * the app is touched: its preferences, files and the update folder stay. Pure java.io / java.nio: the screen passes the app's data
 * and cache folders.
 *
 * Follow-up review A-L2: a folder that exists but cannot be listed, or a delete that reports a failure or throws, is a failure (the
 * screen then says the move did not finish), never "nothing left"; a symbolic link is deleted as a link - nothing it points to is
 * followed or deleted.
 */
object WebViewData {
    private fun inData(name: String) = name.startsWith("app_webview") || name.startsWith("app_hws_webview")

    private fun inCache(name: String) = name.startsWith("WebView") || name == "org.chromium.android_webview"

    /** The WebView's entries (folders, and links or files of those names); null when a folder that exists cannot be listed. */
    fun folders(dataDir: File, cacheDir: File): List<File>? {
        val data = entries(dataDir) ?: return null
        val cache = entries(cacheDir) ?: return null
        return data.filter { inData(it.name) } + cache.filter { inCache(it.name) }
    }

    /** Deletes every WebView folder; true only when every delete succeeded and none is left (nothing to delete is a success). */
    fun wipe(dataDir: File, cacheDir: File, delete: (File) -> Boolean = ::deleteTree): Boolean {
        val found = folders(dataDir, cacheDir) ?: return false
        var ok = true
        for (f in found) {
            val deleted = try {
                delete(f)
            } catch (e: Exception) {
                false
            }
            if (!deleted) ok = false
        }
        return ok && folders(dataDir, cacheDir)?.isEmpty() == true
    }

    /** Deletes [f] and everything under it without following links (a link is deleted as a link); false when anything stayed. */
    fun deleteTree(f: File): Boolean {
        val root = f.toPath()
        return try {
            if (!Files.isDirectory(root, LinkOption.NOFOLLOW_LINKS)) {
                Files.deleteIfExists(root)
            } else {
                // walkFileTree without FOLLOW_LINKS reports a link as a file: it is deleted, its target never visited
                Files.walkFileTree(root, object : SimpleFileVisitor<Path>() {
                    override fun visitFile(file: Path, attrs: BasicFileAttributes): FileVisitResult {
                        Files.delete(file)
                        return FileVisitResult.CONTINUE
                    }

                    override fun postVisitDirectory(dir: Path, exc: IOException?): FileVisitResult {
                        if (exc != null) throw exc
                        Files.delete(dir)
                        return FileVisitResult.CONTINUE
                    }
                })
            }
            !Files.exists(root, LinkOption.NOFOLLOW_LINKS)
        } catch (e: IOException) {
            false
        } catch (e: SecurityException) {
            false
        }
    }

    /** The entries of [dir]; empty when it does not exist; null when it exists but cannot be listed. */
    private fun entries(dir: File): List<File>? {
        if (!Files.exists(dir.toPath(), LinkOption.NOFOLLOW_LINKS)) return emptyList()
        return dir.listFiles()?.toList()
    }
}
