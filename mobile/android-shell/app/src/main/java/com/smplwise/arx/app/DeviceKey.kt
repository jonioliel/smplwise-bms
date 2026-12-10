package com.smplwise.arx.app

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.ECGenParameterSpec

/**
 * The rules of the phone key (MFA-DEVICEKEY-2490; server: services/device_keys.py), pure Kotlin so they are unit-tested on the JVM.
 *
 * The server hands the page a payload `arx-device-key|v1|<purpose>|<origin>|<user or ->|<key id or ->|<action or ->|<nonce>`; the page
 * asks the app to sign it. The app signs only a payload made for ITS OWN server's origin (a page cannot get a signature for another
 * site), with a known purpose, and - except a registration - naming the app's own key for that server.
 */
object DeviceKeyPolicy {
    const val PREFIX = "arx-device-key"
    const val VERSION = "v1"
    const val AUTH_BIOMETRIC = "biometric"
    const val AUTH_ANY = "biometric_or_screen_lock" // owner q23 b: a fingerprint / face OR the phone's screen code (the default)
    val PURPOSES = setOf("register", "step_up", "sign_in")
    const val MAX_PAYLOAD = 400

    private val keyIdRe = Regex("^dk_[0-9a-f]{24}$")
    private val nonceRe = Regex("^dkn_[A-Za-z0-9_-]{40,60}$")
    private val actionRe = Regex("^[a-z][a-z0-9_.]{0,63}$")

    data class Payload(val purpose: String, val origin: String, val user: String, val keyId: String, val action: String, val nonce: String)

    fun isKeyId(value: String?): Boolean = value != null && keyIdRe.matches(value)

    fun parse(text: String?): Payload? {
        if (text == null || text.length > MAX_PAYLOAD) return null
        val f = text.split("|")
        if (f.size != 8 || f[0] != PREFIX || f[1] != VERSION || f.any { it.isEmpty() }) return null
        val p = Payload(f[2], f[3], f[4], f[5], f[6], f[7])
        if (p.purpose !in PURPOSES || !nonceRe.matches(p.nonce)) return null
        if (p.keyId != "-" && !isKeyId(p.keyId)) return null
        if (p.action != "-" && !actionRe.matches(p.action)) return null
        return p
    }

    /** The payload the app may sign for [serverOrigin] with its key [ownKeyId] (null: no key registered yet), or null. */
    fun acceptable(text: String?, serverOrigin: String, ownKeyId: String?): Payload? {
        val p = parse(text) ?: return null
        val server = BridgePolicy.canonicalOrigin(serverOrigin) ?: return null
        if (BridgePolicy.canonicalOrigin(p.origin) != server) return null
        return when (p.purpose) {
            "register" -> p.takeIf { it.keyId == "-" && it.user != "-" }
            "sign_in" -> p.takeIf { ownKeyId != null && it.keyId == ownKeyId && it.user == "-" }
            else -> p.takeIf { ownKeyId != null && it.keyId == ownKeyId && it.user != "-" }
        }
    }

    /**
     * What the key can really need: a per-use key that also accepts the screen lock exists only on Android 11 (API 30) and later;
     * below that a CryptoObject prompt is biometric only, whatever was asked. The app declares this kind to the server.
     */
    fun effectiveKind(requested: String?, sdk: Int): String = if (requested != AUTH_BIOMETRIC && sdk >= 30) AUTH_ANY else AUTH_BIOMETRIC

    /** One key per server (origin), so a key of one site never signs for another. */
    fun alias(serverOrigin: String): String {
        val canonical = BridgePolicy.canonicalOrigin(serverOrigin) ?: serverOrigin
        val digest = MessageDigest.getInstance("SHA-256").digest(canonical.toByteArray(Charsets.UTF_8))
        return "arx_device_key_v1_" + digest.take(12).joinToString("") { "%02x".format(it) }
    }

    /**
     * FIX-PHONEKEY-2570 (second deep review SA2-02): what the phone's prompt says. Built from the SIGNED payload only - its purpose and
     * its action (for a phone approval `auth.push_approval.n<NN>`, the number inside the signed bytes) - never from a text the page
     * passes: a script in the page cannot have the person confirm "open the door" while the key signs a permission change. The kinds
     * are mapped to the app's strings by WebActivity (R.string.device_key_prompt_*); [Prompt.arg] is the approval number or, for an
     * action of no known family, the signed action name itself.
     * FIX-SA3-2571 (third deep review SA3-02): the line names the EXACT action the server put in the payload (an exact table of the
     * gated actions; `backup.manage` is not "restore a backup", an `access.*` that is not a door opening is not "open a door"), and the
     * server binds a proof for a named action to exactly that action (one request). Only a payload without an action (IDENTITY) still
     * opens the session's window - and says so ("for a few minutes"). Same table as frontend/src/api/device-key-prompt.ts.
     */
    enum class PromptKind {
        REGISTER, SIGN_IN, IDENTITY, APPROVAL, DISARM, BYPASS, ALARM, DOOR, PERMISSIONS, ADMIN_ROLE, USERS, KEY_ADD, KEY_REVOKE, PASSKEY_ADD,
        PASSKEY_REMOVE, TWO_STEP_ON, RECOVERY_CODES, FACTOR_RESET, USER_PASSKEY_REMOVE, FACTORS, RESTORE, BACKUP, SYSTEM_UPDATE, BRIDGE,
        BRIDGE_ROTATE, PARTNERS, SETTINGS, OTHER,
    }

    data class Prompt(val kind: PromptKind, val arg: String? = null)

    private val approvalRe = Regex("^auth\\.push_approval\\.n([0-9]{2})$")

    /** The gated actions by their exact server id (services/step_up.py: GATED_PERMISSIONS, PHYSICAL_*, the once- and factor actions). */
    private val exact: Map<String, PromptKind> = mapOf(
        "alarm.disarm" to PromptKind.DISARM, "alarm.bypass" to PromptKind.BYPASS,
        "door.open" to PromptKind.DOOR, "door.unlock" to PromptKind.DOOR, "access.doors.open" to PromptKind.DOOR, "access.release" to PromptKind.DOOR,
        "rbac.assign" to PromptKind.PERMISSIONS, "rbac.roles.manage" to PromptKind.PERMISSIONS, "rbac.system_admin.assign" to PromptKind.ADMIN_ROLE,
        "identity.local.manage" to PromptKind.USERS, "users.ha_manage" to PromptKind.USERS,
        "auth.device_key.register" to PromptKind.KEY_ADD, "auth.device_key.revoke" to PromptKind.KEY_REVOKE,
        "auth.passkey.register" to PromptKind.PASSKEY_ADD, "auth.passkey.remove" to PromptKind.PASSKEY_REMOVE,
        "auth.second_factor.enroll" to PromptKind.TWO_STEP_ON, "auth.recovery_codes.regenerate" to PromptKind.RECOVERY_CODES,
        "auth.second_factor.reset" to PromptKind.FACTOR_RESET, "auth.local.passkey.removed" to PromptKind.USER_PASSKEY_REMOVE,
        "backup.restore" to PromptKind.RESTORE, "backup.manage" to PromptKind.BACKUP, "system.update" to PromptKind.SYSTEM_UPDATE,
        "bridge.key.code_revealed" to PromptKind.BRIDGE, "bridge.key.rotate" to PromptKind.BRIDGE_ROTATE, "partner.manage" to PromptKind.PARTNERS,
    )

    fun promptOf(p: Payload): Prompt {
        if (p.purpose == "register") return Prompt(PromptKind.REGISTER)
        if (p.purpose == "sign_in") return Prompt(PromptKind.SIGN_IN)
        val a = p.action
        if (a == "-") return Prompt(PromptKind.IDENTITY)
        approvalRe.matchEntire(a)?.let { return Prompt(PromptKind.APPROVAL, it.groupValues[1]) }
        exact[a]?.let { return Prompt(it) }
        return when {
            a.startsWith("alarm.") -> Prompt(PromptKind.ALARM)
            a.startsWith("auth.") -> Prompt(PromptKind.FACTORS)
            a.endsWith(".configure") -> Prompt(PromptKind.SETTINGS)
            else -> Prompt(PromptKind.OTHER, a)
        }
    }

    /**
     * FIX-SA3-2571 (third deep review SA3-01): the phone keeps TWO Keystore entries per server - the active key (its server id in the
     * preferences) and, while a registration runs, the new key beside it. The new key replaces the active one only when the page hands
     * over the id the server gave it ([DeviceKey.promote]); a refused, cancelled or unanswered registration leaves the active key
     * untouched. The entries are [alias] and [alias]`_b`; which one is active is kept in the preferences.
     */
    fun slots(alias: String): List<String> = listOf(alias, alias + "_b")

    fun otherSlot(alias: String, active: String): String = if (active == alias) alias + "_b" else alias

    /**
     * ANDROID-211: the entry that holds the ACTIVE key, from the stored slot name. Anything that is not one of [slots] (nothing stored:
     * a phone upgraded from 2.1.0 or earlier, whose key lives in [alias]; a damaged preference) means [alias].
     */
    fun activeSlot(alias: String, stored: String?): String = stored?.takeIf { it in slots(alias) } ?: alias

    private val fpRe = Regex("^[0-9a-f]{16}$")

    /**
     * ANDROID-211: the fingerprint prefix of the key that waits for the server - only when its Keystore entry exists AND [create]
     * recorded its fingerprint. An entry without a recorded fingerprint (an old key whose deletion failed after a promotion, a create
     * cut short between the Keystore and the preferences) is not a waiting key: it is never signed with for a registration, never
     * promoted, and the next create replaces it.
     */
    fun waitingFp(entryExists: Boolean, storedFp: String?): String? = storedFp?.takeIf { entryExists && fpRe.matches(it) }

    /** FIX-SA3-2571 (review 6 R6SM-12): a new key may replace a waiting one only when the page names it (`replaceFp`). */
    fun mayCreate(waitingFp: String?, replaceFp: String?): Boolean = waitingFp == null || replaceFp == waitingFp

    enum class Promote { PROMOTE, ALREADY_ACTIVE, REFUSE }

    /**
     * ANDROID-211: what `setKeyId(keyId)` does. The server never gives two keys the same id, so the active key's own id is a no-op
     * success even while a key waits (it is never promoted under the old key's id); otherwise only a waiting key is promoted.
     * ANDROID-212 (review 2.61 M4): [requestedFp] is the server's `fp` of the key it registered as [keyId] (`setKeyId({keyId, fp})`,
     * bridge flag `setKeyIdFp`). The waiting key is promoted only when it IS that key; a different waiting key (another registration
     * replaced it meanwhile) is refused and the active key stays. Null = an older page that sends the id only (2.58-2.61): the waiting
     * key is promoted as in 2.1.1 - the create guard ([busyFor]) is what keeps two registrations from overlapping there.
     */
    fun promoteOf(keyId: String?, waitingFp: String?, activeExists: Boolean, activeId: String?, requestedFp: String? = null): Promote = when {
        !isKeyId(keyId) -> Promote.REFUSE
        requestedFp != null && !fpRe.matches(requestedFp) -> Promote.REFUSE
        activeExists && activeId == keyId -> Promote.ALREADY_ACTIVE
        waitingFp == null -> Promote.REFUSE
        requestedFp != null && requestedFp != waitingFp -> Promote.REFUSE
        else -> Promote.PROMOTE
    }

    /**
     * ANDROID-212 (review 2.61 M4): which phone-key calls answer `busy` while a `create` runs ([creating]: from the tap until its answer,
     * the Keystore work included) or the phone's prompt is open ([signing]). A second create cannot start before the first one recorded
     * its key (so `mayCreate` always sees it), a registration is never signed while its key is being replaced, and the waiting key is
     * neither promoted nor deleted half-made. `status` always answers.
     */
    fun busyFor(type: String, creating: Boolean, signing: Boolean): Boolean = when (type) {
        "deviceKeyCreate", "deviceKeySign" -> creating || signing
        "deviceKeySetId", "deviceKeyDelete" -> creating
        else -> false
    }

    /** The 16-hex SHA-256 prefix of a key's SubjectPublicKeyInfo DER - what the server lists as `fp` (services/device_keys.view). */
    fun fingerprintPrefix(spki: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(spki).take(8).joinToString("") { "%02x".format(it) }

    fun b64u(bytes: ByteArray): String = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)

    /**
     * MFA-DEVICEKEY-ATTEST-2490 (owner Q52): the Keystore attestation challenge of a new key = SHA-256 of the server's REGISTER payload
     * the new key is about to sign (server: services/device_key_attestation.challenge_of). Only a register payload for this app's own
     * server is accepted - a page cannot have the app attest a key for another site or another purpose. Null: no attestation.
     */
    fun attestationChallenge(text: String?, serverOrigin: String): ByteArray? {
        val p = acceptable(text, serverOrigin, null) ?: return null
        if (p.purpose != "register") return null
        return MessageDigest.getInstance("SHA-256").digest(text!!.toByteArray(Charsets.UTF_8))
    }

    /** The certificate chain as the server takes it: leaf first, each certificate standard base64 DER. */
    fun chainB64(encoded: List<ByteArray>): List<String> = encoded.map { java.util.Base64.getEncoder().encodeToString(it) }
}

/**
 * The phone key itself: an EC P-256 key in the Android Keystore that signs only right after the phone confirmed its user, through
 * BiometricPrompt with a CryptoObject (design 4.4):
 * - `setUserAuthenticationRequired(true)`; API 30+: `setUserAuthenticationParameters(0, BIOMETRIC_STRONG [| DEVICE_CREDENTIAL])` - every
 *   signature needs its own confirmation; below API 30 a per-use key is biometric only;
 * - `setInvalidatedByBiometricEnrollment(true)`: a new fingerprint voids the key (threat T1); the app then says so and the user
 *   registers again;
 * - StrongBox when the phone has it, else the TEE;
 * - [create] attests the key (MFA-DEVICEKEY-ATTEST-2490, owner Q52): `setAttestationChallenge(SHA-256(register payload))` and the
 *   Keystore's certificate chain goes to the server with the registration, which checks it offline against Google's roots. A phone
 *   that cannot attest (no attestation keys, a vendor bug) still gets a key, without a chain: the server records `none` and its
 *   `security.device_key_attestation` decides (preferred: accepted; required: refused).
 *
 * Only public material leaves the Keystore. The server's id of the key and the declared kind are kept in plain preferences (they
 * are not secret).
 */
object DeviceKey {
    private const val STORE = "AndroidKeyStore"
    private const val PREFS = "arx_device_keys"

    sealed class Outcome {
        data class Signed(val signature: String) : Outcome()
        data class Failed(val reason: String) : Outcome() // cancelled | invalidated | no_key | unavailable | error
    }

    private fun keyStore(): KeyStore = KeyStore.getInstance(STORE).apply { load(null) }

    private fun has(entry: String): Boolean = try {
        keyStore().containsAlias(entry)
    } catch (e: Exception) {
        false
    }

    /** FIX-SA3-2571 (SA3-01): the Keystore entry that holds the ACTIVE key of [alias] (the server's confirmed key). */
    private fun activeEntry(context: Context, alias: String): String =
        DeviceKeyPolicy.activeSlot(alias, prefs(context).getString("$alias.entry", null))

    private fun pendingEntry(context: Context, alias: String): String = DeviceKeyPolicy.otherSlot(alias, activeEntry(context, alias))

    /** The active key of this server exists on the phone. */
    fun exists(context: Context, alias: String): Boolean = has(activeEntry(context, alias))

    /** The waiting key's `fp` (16 hex), or null when none waits (ANDROID-211: the entry AND its recorded fingerprint). */
    fun pendingFp(context: Context, alias: String): String? =
        DeviceKeyPolicy.waitingFp(has(pendingEntry(context, alias)), prefs(context).getString("$alias.pendingFp", null))

    /** A new key waits for the server's confirmation (created, not yet promoted). */
    fun pending(context: Context, alias: String): Boolean = pendingFp(context, alias) != null

    fun canSign(activity: AppCompatActivity, kind: String): Boolean =
        BiometricManager.from(activity).canAuthenticate(authenticators(kind)) == BiometricManager.BIOMETRIC_SUCCESS

    private fun authenticators(kind: String): Int =
        if (kind == DeviceKeyPolicy.AUTH_ANY && Build.VERSION.SDK_INT >= 30) BIOMETRIC_STRONG or DEVICE_CREDENTIAL else BIOMETRIC_STRONG

    /** A new key: its base64url SubjectPublicKeyInfo DER and, when it was attested, the Keystore chain (leaf first, base64 DER). */
    data class Created(val publicKey: String, val attestation: List<String>)

    /**
     * A new key for [alias], attested with [attestationChallenge] when one is given. FIX-SA3-2571 (SA3-01): it is created BESIDE the
     * active key (the pending entry; only an older pending key is replaced) and becomes the active key only in [promote], after the
     * server confirmed it - the active key is never deleted before that.
     */
    fun create(context: Context, alias: String, kind: String, attestationChallenge: ByteArray? = null): Created {
        val entry = pendingEntry(context, alias)
        dropPending(context, alias)
        val strongBox = Build.VERSION.SDK_INT >= 28 && context.packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)
        val made = try {
            generateAny(entry, kind, attestationChallenge, strongBox)
        } catch (e: Exception) {
            if (attestationChallenge == null) throw e
            // some phones cannot attest (no attestation keys provisioned, a vendor bug): a key without a chain, the server decides
            null
        }
        val publicKey = made ?: generateAny(entry, kind, null, strongBox)
        // ANDROID-212 (review 2.61 L7): commit, not apply - the waiting key is on disk before the page hears of it
        val recorded = prefs(context).edit().putString("$alias.pendingKind", kind)
            .putString("$alias.pendingFp", DeviceKeyPolicy.fingerprintPrefix(java.util.Base64.getUrlDecoder().decode(publicKey))).commit()
        if (!recorded) throw IllegalStateException("the waiting key could not be recorded")
        if (attestationChallenge == null || made == null) return Created(publicKey, emptyList())
        val chain = try {
            keyStore().getCertificateChain(entry)?.map { it.encoded }.orEmpty()
        } catch (e: Exception) {
            emptyList()
        }
        return Created(publicKey, if (chain.size >= 2) DeviceKeyPolicy.chainB64(chain) else emptyList())
    }

    /**
     * FIX-SA3-2571 (SA3-01): the server confirmed the waiting key as [keyId] - it becomes the active key, and only now the previous
     * active key is deleted. False when no key waits (nothing changes). [keyId] equal to the active key's id is a no-op success
     * (DeviceKeyPolicy.promoteOf). ANDROID-212 (review 2.61 M4): with [fp] (the server's fingerprint of the key it registered) only
     * that key is promoted; another waiting key is refused.
     */
    fun promote(context: Context, alias: String, keyId: String, fp: String? = null): Boolean {
        val activeExists = exists(context, alias)
        when (DeviceKeyPolicy.promoteOf(keyId, pendingFp(context, alias), activeExists, if (activeExists) keyId(context, alias) else null, fp)) {
            DeviceKeyPolicy.Promote.REFUSE -> return false
            DeviceKeyPolicy.Promote.ALREADY_ACTIVE -> return true
            DeviceKeyPolicy.Promote.PROMOTE -> Unit
        }
        val old = activeEntry(context, alias)
        val next = pendingEntry(context, alias)
        val p = prefs(context)
        val kind = p.getString("$alias.pendingKind", null) ?: DeviceKeyPolicy.AUTH_BIOMETRIC
        // ANDROID-212 (review 2.61 L7): commit, not apply - the new active pointer is on disk BEFORE the old entry is deleted; if the
        // write fails nothing is deleted and the key still waits (the page's adopt path tries again)
        val switched = p.edit().putString("$alias.entry", next).putString("$alias.id", keyId).putString("$alias.kind", kind)
            .remove("$alias.pendingKind").remove("$alias.pendingFp").commit()
        if (!switched) return false
        try {
            keyStore().deleteEntry(old)
        } catch (e: Exception) {
            // nothing to delete
        }
        return true
    }

    /** The waiting key only (a new registration replaces it; the active key stays). */
    private fun dropPending(context: Context, alias: String) {
        try {
            keyStore().deleteEntry(pendingEntry(context, alias))
        } catch (e: Exception) {
            // nothing to delete
        }
        prefs(context).edit().remove("$alias.pendingKind").remove("$alias.pendingFp").apply()
    }

    private fun generateAny(alias: String, kind: String, attestationChallenge: ByteArray?, strongBox: Boolean): String = try {
        generate(alias, kind, attestationChallenge, strongBox)
    } catch (e: Exception) {
        if (strongBox && (Build.VERSION.SDK_INT >= 28 && e is StrongBoxUnavailableException)) generate(alias, kind, attestationChallenge, false) else throw e
    }

    private fun generate(alias: String, kind: String, attestationChallenge: ByteArray?, strongBox: Boolean): String {
        val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
            .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
            .setDigests(KeyProperties.DIGEST_SHA256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)
            .apply {
                if (Build.VERSION.SDK_INT >= 30) {
                    val types = if (kind == DeviceKeyPolicy.AUTH_ANY) {
                        KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL
                    } else {
                        KeyProperties.AUTH_BIOMETRIC_STRONG
                    }
                    setUserAuthenticationParameters(0, types)
                } else {
                    @Suppress("DEPRECATION")
                    setUserAuthenticationValidityDurationSeconds(-1)
                }
                if (attestationChallenge != null) setAttestationChallenge(attestationChallenge) // MFA-DEVICEKEY-ATTEST-2490
                if (strongBox && Build.VERSION.SDK_INT >= 28) setIsStrongBoxBacked(true)
            }
            .build()
        val gen = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STORE)
        gen.initialize(spec)
        return DeviceKeyPolicy.b64u(gen.generateKeyPair().public.encoded)
    }

    /** Every key of [alias] - the active one and a waiting one (the page's remove(), a server deleted from the list). */
    fun delete(context: Context, alias: String) {
        DeviceKeyPolicy.slots(alias).forEach {
            try {
                keyStore().deleteEntry(it)
            } catch (e: Exception) {
                // nothing to delete
            }
        }
        prefs(context).edit().remove("$alias.id").remove("$alias.kind").remove("$alias.entry").remove("$alias.pendingKind")
            .remove("$alias.pendingFp").apply()
    }

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun keyId(context: Context, alias: String): String? = prefs(context).getString("$alias.id", null)?.takeIf { DeviceKeyPolicy.isKeyId(it) }

    fun kind(context: Context, alias: String): String = prefs(context).getString("$alias.kind", null) ?: DeviceKeyPolicy.AUTH_BIOMETRIC

    fun setKind(context: Context, alias: String, kind: String) = prefs(context).edit().putString("$alias.kind", kind).apply()

    /**
     * Asks the phone to confirm its user (BiometricPrompt with the key's Signature as the CryptoObject) and signs [payload] with the
     * key the confirmation unlocked. A key voided by a new fingerprint answers `invalidated` (and is deleted).
     * FIX-SA3-2571 (SA3-01): [waiting] = sign with the key that waits for the server (a `register` payload), else the active key.
     */
    fun sign(activity: AppCompatActivity, alias: String, payload: String, title: String, subtitle: String, negative: String, waiting: Boolean = false,
             onDone: (Outcome) -> Unit) {
        val kind = if (waiting) prefs(activity).getString("$alias.pendingKind", null) ?: DeviceKeyPolicy.AUTH_BIOMETRIC else kind(activity, alias)
        val entry = if (waiting) pendingEntry(activity, alias) else activeEntry(activity, alias)
        // ANDROID-211: a registration is signed only by the key create() recorded - never by a leftover entry without a fingerprint
        if (waiting && pendingFp(activity, alias) == null) return onDone(Outcome.Failed("no_key"))
        val signature = try {
            val key = keyStore().getKey(entry, null) as? PrivateKey ?: return onDone(Outcome.Failed("no_key"))
            Signature.getInstance("SHA256withECDSA").apply { initSign(key) }
        } catch (e: KeyPermanentlyInvalidatedException) {
            if (waiting) dropPending(activity, alias) else delete(activity, alias)
            return onDone(Outcome.Failed("invalidated"))
        } catch (e: Exception) {
            return onDone(Outcome.Failed("error"))
        }
        if (!canSign(activity, kind)) return onDone(Outcome.Failed("unavailable"))
        val callback = object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                AppLock.excursion = false
                val sig = result.cryptoObject?.signature ?: return onDone(Outcome.Failed("error"))
                val out = try {
                    sig.update(payload.toByteArray(Charsets.UTF_8))
                    Outcome.Signed(DeviceKeyPolicy.b64u(sig.sign()))
                } catch (e: Exception) {
                    Outcome.Failed("error")
                }
                onDone(out)
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                AppLock.excursion = false
                val cancelled = errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                    errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON || errorCode == BiometricPrompt.ERROR_CANCELED
                onDone(Outcome.Failed(if (cancelled) "cancelled" else "error"))
            }
        }
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setAllowedAuthenticators(authenticators(kind))
            .setConfirmationRequired(true)
            .apply { if (authenticators(kind) and DEVICE_CREDENTIAL == 0) setNegativeButtonText(negative) }
            .build()
        AppLock.excursion = true // below Android 11 a credential screen is an activity of its own (kept for symmetry with AppLock)
        BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), callback).authenticate(info, BiometricPrompt.CryptoObject(signature))
    }
}
