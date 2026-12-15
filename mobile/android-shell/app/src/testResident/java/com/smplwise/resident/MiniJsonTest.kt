package com.smplwise.resident

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** TENANTS-ANDROID-2690: the small JSON reader and writer of the residents' app (no org.json in the pure code, so it runs on the JVM). */
class MiniJsonTest {
    @Test
    fun readsWhatTheGateAnswers() {
        assertEquals(
            mapOf("a" to 1L, "b" to "x\"y\néא", "c" to listOf(true, false, null), "d" to mapOf("e" to 1.5), "f" to -2L),
            MiniJson.parseObject("{\"a\":1,\"b\":\"x\\\"y\\n\\u00e9א\",\"c\":[true,false,null],\"d\":{\"e\":1.5},\"f\":-2}"),
        )
        assertEquals(emptyMap<String, Any?>(), MiniJson.parseObject(" { } "))
    }

    @Test
    fun refusesAnythingDoubtful() {
        listOf(null, "", "[]", "1", "{", "{\"a\":1,}", "{\"a\":1}x", "{\"a\":1,\"a\":2}", "{'a':1}", "{\"a\":01}", "{\"a\":\"\u0001\"}",
            "{\"a\":" + "[".repeat(40) + "]".repeat(40) + "}", "{\"a\":\"" + "x".repeat(MiniJson.MAX_CHARS) + "\"}")
            .forEach { assertNull("accepted: $it", MiniJson.parseObject(it)) }
    }

    @Test
    fun writesPlainJson() {
        assertEquals("{\"status\":200,\"s\":\"a\\\"b\\\\c\\n\\u0001\",\"ok\":true,\"n\":null,\"l\":[1,\"x\"]}",
            MiniJson.write(linkedMapOf("status" to 200, "s" to "a\"b\\c\n\u0001", "ok" to true, "n" to null, "l" to listOf(1L, "x"))))
        assertEquals("\"א \"".replace(" ", "\\u2028"), MiniJson.write("א "))
    }
}
