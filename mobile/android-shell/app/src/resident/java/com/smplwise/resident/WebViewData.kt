package com.smplwise.resident

import java.io.File

// RED STUB (TENANTS-ANDROID-2690, lead decision 2026-12-16): the old behaviour - no folder is deleted.
object WebViewData {
    fun folders(dataDir: File, cacheDir: File): List<File> = emptyList()

    fun wipe(dataDir: File, cacheDir: File, delete: (File) -> Boolean = { it.deleteRecursively() }): Boolean = true
}
