package com.smplwise.resident

/**
 * A small, strict JSON reader and writer for the residents' app: the gate's answers, the bridge's calls and what the page is told.
 * Pure Kotlin (no org.json), so every rule runs in the JVM unit tests. Strict on purpose: no duplicate keys, no trailing commas or
 * text, no leading zeros, no raw control characters, at most [MAX_DEPTH] levels and [MAX_CHARS] characters - anything doubtful is
 * no answer at all. Integers read as Long, other numbers as Double.
 */
object MiniJson {
    const val MAX_CHARS = 65_536
    const val MAX_DEPTH = 20

    /** The object [text] holds, or null when it is not exactly one well-formed JSON object. */
    fun parseObject(text: String?): Map<String, Any?>? {
        @Suppress("UNCHECKED_CAST")
        return parseValue(text) as? Map<String, Any?>
    }

    /** The array [text] holds, or null when it is not exactly one well-formed JSON array. */
    fun parseArray(text: String?): List<Any?>? = parseValue(text) as? List<Any?>

    private fun parseValue(text: String?): Any? {
        if (text == null || text.length > MAX_CHARS) return null
        return try {
            val r = Reader(text)
            r.ws()
            val v = r.value(0)
            r.ws()
            if (r.i != text.length) null else v
        } catch (e: Bad) {
            null
        }
    }

    private class Bad : Exception() {
        override fun fillInStackTrace(): Throwable = this
    }

    private class Reader(val s: String) {
        var i = 0

        fun ws() {
            while (i < s.length && (s[i] == ' ' || s[i] == '\t' || s[i] == '\n' || s[i] == '\r')) i++
        }

        fun value(depth: Int): Any? {
            if (i >= s.length) throw Bad()
            return when (s[i]) {
                '{' -> obj(depth + 1)
                '[' -> arr(depth + 1)
                '"' -> str()
                't' -> word("true", true)
                'f' -> word("false", false)
                'n' -> word("null", null)
                else -> num()
            }
        }

        fun word(w: String, v: Any?): Any? {
            if (!s.startsWith(w, i)) throw Bad()
            i += w.length
            return v
        }

        fun obj(depth: Int): Map<String, Any?> {
            if (depth > MAX_DEPTH) throw Bad()
            i++ // {
            val out = LinkedHashMap<String, Any?>()
            ws()
            if (i < s.length && s[i] == '}') {
                i++
                return out
            }
            while (true) {
                ws()
                if (i >= s.length || s[i] != '"') throw Bad()
                val k = str()
                if (out.containsKey(k)) throw Bad()
                ws()
                if (i >= s.length || s[i] != ':') throw Bad()
                i++
                ws()
                out[k] = value(depth)
                ws()
                if (i >= s.length) throw Bad()
                when (s[i]) {
                    ',' -> i++
                    '}' -> {
                        i++
                        return out
                    }
                    else -> throw Bad()
                }
            }
        }

        fun arr(depth: Int): List<Any?> {
            if (depth > MAX_DEPTH) throw Bad()
            i++ // [
            val out = ArrayList<Any?>()
            ws()
            if (i < s.length && s[i] == ']') {
                i++
                return out
            }
            while (true) {
                ws()
                out += value(depth)
                ws()
                if (i >= s.length) throw Bad()
                when (s[i]) {
                    ',' -> i++
                    ']' -> {
                        i++
                        return out
                    }
                    else -> throw Bad()
                }
            }
        }

        fun str(): String {
            i++ // the opening quote
            val b = StringBuilder()
            while (true) {
                if (i >= s.length) throw Bad()
                val c = s[i++]
                when {
                    c == '"' -> return b.toString()
                    c < ' ' -> throw Bad()
                    c == '\\' -> {
                        if (i >= s.length) throw Bad()
                        when (s[i++]) {
                            '"' -> b.append('"')
                            '\\' -> b.append('\\')
                            '/' -> b.append('/')
                            'b' -> b.append('\b')
                            'f' -> b.append('\u000c')
                            'n' -> b.append('\n')
                            'r' -> b.append('\r')
                            't' -> b.append('\t')
                            'u' -> {
                                if (i + 4 > s.length) throw Bad()
                                val hex = s.substring(i, i + 4)
                                if (!hex.all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) throw Bad()
                                b.append(hex.toInt(16).toChar())
                                i += 4
                            }
                            else -> throw Bad()
                        }
                    }
                    else -> b.append(c)
                }
            }
        }

        fun num(): Any {
            val start = i
            if (i < s.length && s[i] == '-') i++
            if (i >= s.length) throw Bad()
            if (s[i] == '0') {
                i++
            } else if (s[i] in '1'..'9') {
                while (i < s.length && s[i] in '0'..'9') i++
            } else {
                throw Bad()
            }
            var integer = true
            if (i < s.length && s[i] == '.') {
                integer = false
                i++
                if (i >= s.length || s[i] !in '0'..'9') throw Bad()
                while (i < s.length && s[i] in '0'..'9') i++
            }
            if (i < s.length && (s[i] == 'e' || s[i] == 'E')) {
                integer = false
                i++
                if (i < s.length && (s[i] == '+' || s[i] == '-')) i++
                if (i >= s.length || s[i] !in '0'..'9') throw Bad()
                while (i < s.length && s[i] in '0'..'9') i++
            }
            val t = s.substring(start, i)
            if (integer) return t.toLongOrNull() ?: throw Bad()
            val d = t.toDouble()
            if (!d.isFinite()) throw Bad()
            return d
        }
    }

    /** Plain JSON of maps (string keys, in their order), lists, strings, numbers, booleans and null. */
    fun write(value: Any?): String = StringBuilder().also { put(it, value) }.toString()

    private fun put(b: StringBuilder, v: Any?) {
        when (v) {
            null -> b.append("null")
            is String -> quote(b, v)
            is Boolean -> b.append(if (v) "true" else "false")
            is Int, is Long, is Short, is Byte -> b.append(v.toString())
            is Double -> b.append(if (v.isFinite()) v.toString() else "null")
            is Map<*, *> -> {
                b.append('{')
                var first = true
                for ((k, x) in v) {
                    if (!first) b.append(',')
                    first = false
                    quote(b, k as? String ?: throw IllegalArgumentException("JSON keys are strings"))
                    b.append(':')
                    put(b, x)
                }
                b.append('}')
            }
            is List<*> -> {
                b.append('[')
                v.forEachIndexed { n, x ->
                    if (n > 0) b.append(',')
                    put(b, x)
                }
                b.append(']')
            }
            else -> throw IllegalArgumentException("not a JSON value")
        }
    }

    private fun quote(b: StringBuilder, s: String) {
        b.append('"')
        for (c in s) {
            when {
                c == '"' -> b.append("\\\"")
                c == '\\' -> b.append("\\\\")
                c == '\n' -> b.append("\\n")
                c == '\r' -> b.append("\\r")
                c == '\t' -> b.append("\\t")
                c < ' ' || c == ' ' || c == ' ' -> {
                    val hex = Integer.toHexString(c.code)
                    b.append("\\u").append("0000".substring(hex.length)).append(hex)
                }
                else -> b.append(c)
            }
        }
        b.append('"')
    }
}
