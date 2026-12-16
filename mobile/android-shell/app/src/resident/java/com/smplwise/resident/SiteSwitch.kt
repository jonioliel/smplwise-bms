package com.smplwise.resident

/** RED STUB (test-first): the order before security review 2026-12-16 M2 - replaced by the implementation. */
class SiteSwitch(
    private val steps: Steps,
    private val worker: (() -> Unit) -> Unit,
    private val main: (() -> Unit) -> Unit,
) {
    interface Steps {
        fun closePage()
        fun forgetDevice(): Boolean
        fun wipeFiles(): Boolean
        fun wipeWebStorage(done: (Boolean) -> Unit)
        fun wipeCookies(done: (Boolean) -> Unit)
        fun rebind()
        fun openNew()
        fun stayOnOld()
        fun finished(problems: List<String>)
    }

    fun run() {
        worker {
            steps.forgetDevice()
            main {
                steps.wipeWebStorage { }
                steps.wipeCookies { }
                steps.rebind()
                steps.closePage()
                steps.openNew()
            }
        }
    }
}
