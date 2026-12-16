package com.smplwise.resident

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Process
import android.os.SystemClock
import java.io.File

/**
 * Restarts the residents' app in a new process after a move to another site (MoveWipe; lead decision 2026-12-16), so that the next
 * start can delete the WebView's data folder before any WebView exists. It runs in its own short-lived process (`:restart`, not
 * exported, shows nothing): it ends the app's main process, waits until that process is gone, starts the screen afresh in a new
 * task, and ends itself. The well-known "process phoenix" pattern. The screen's restart count travels with it (follow-up review
 * A-L3: after MoveWipe.MAX_RESTARTS automatic restarts in a row the screen shows its panel instead of restarting again).
 */
class RestartActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pid = intent.getIntExtra(EXTRA_PID, -1)
        if (pid > 0 && pid != Process.myPid()) {
            Process.killProcess(pid)
            val until = SystemClock.uptimeMillis() + WAIT_MS
            while (File("/proc/$pid").exists() && SystemClock.uptimeMillis() < until) SystemClock.sleep(STEP_MS)
        }
        startActivity(
            Intent(this, ResidentActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
                .putExtra(EXTRA_RESTARTS, intent.getIntExtra(EXTRA_RESTARTS, 0)),
        )
        finish()
        Runtime.getRuntime().exit(0)
    }

    companion object {
        const val EXTRA_PID = "pid"
        const val EXTRA_RESTARTS = "restarts"
        private const val WAIT_MS = 2_000L
        private const val STEP_MS = 50L
    }
}
