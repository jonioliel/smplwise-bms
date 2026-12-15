package com.smplwise.resident

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.spec.ECGenParameterSpec
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey

/**
 * The residents' app's two keys in the Android Keystore (docs/security/TENANTS_RESIDENT_GATE.md 5.1, T7). Both are generated inside the
 * phone's secure hardware - StrongBox when the phone has it, else the trusted environment - and can never be exported; only public
 * material leaves the Keystore.
 * - the device key: ES256 (P-256, SHA-256), signs every credential exchange; its public key (SubjectPublicKeyInfo DER, base64url) is
 *   registered at pairing; a new one after sign-out ([reset]);
 * - the vault key: AES-256-GCM (random IV per seal, chosen by the Keystore), seals the device credential at rest (CredentialVault).
 * No user authentication is bound to either key: the exchange runs without a prompt; the app's data is excluded from backups and
 * transfers, so neither key nor credential leaves the phone.
 */
class HardwareKeys(context: Context) : ResidentBridge.Keys {
    private val strongBox = Build.VERSION.SDK_INT >= 28 &&
        context.packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)

    private fun keyStore(): KeyStore = KeyStore.getInstance(STORE).apply { load(null) }

    @Synchronized
    override fun publicKey(): String? = try {
        val existing = keyStore().getCertificate(DEVICE_ALIAS)?.publicKey
        JcaSigning.publicKey(existing ?: generateDevice())
    } catch (e: Exception) {
        null
    }

    @Synchronized
    override fun sign(message: ByteArray): String? = try {
        (keyStore().getKey(DEVICE_ALIAS, null) as? PrivateKey)?.let { JcaSigning.sign(it, message) }
    } catch (e: Exception) {
        null
    }

    @Synchronized
    override fun reset() {
        try {
            keyStore().deleteEntry(DEVICE_ALIAS)
        } catch (e: Exception) {
            // nothing to delete
        }
    }

    /** The vault's key (created on first use); null when the Keystore cannot give one (the vault then keeps nothing). */
    @Synchronized
    fun vaultKey(): SecretKey? = try {
        (keyStore().getKey(VAULT_ALIAS, null) as? SecretKey) ?: generateVault()
    } catch (e: Exception) {
        null
    }

    private fun generateDevice(): java.security.PublicKey {
        fun make(box: Boolean): java.security.PublicKey {
            val spec = KeyGenParameterSpec.Builder(DEVICE_ALIAS, KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .apply { if (box && Build.VERSION.SDK_INT >= 28) setIsStrongBoxBacked(true) }
                .build()
            val gen = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STORE)
            gen.initialize(spec)
            return gen.generateKeyPair().public
        }
        return withStrongBoxFallback { make(it) }
    }

    private fun generateVault(): SecretKey {
        fun make(box: Boolean): SecretKey {
            val spec = KeyGenParameterSpec.Builder(VAULT_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .apply { if (box && Build.VERSION.SDK_INT >= 28) setIsStrongBoxBacked(true) }
                .build()
            val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE)
            gen.init(spec)
            return gen.generateKey()
        }
        return withStrongBoxFallback { make(it) }
    }

    /** StrongBox first when the phone has one; a phone whose StrongBox refuses the key falls back to the trusted environment. */
    private fun <T> withStrongBoxFallback(make: (Boolean) -> T): T = try {
        make(strongBox)
    } catch (e: Exception) {
        if (strongBox) make(false) else throw e
    }

    companion object {
        private const val STORE = "AndroidKeyStore"
        const val DEVICE_ALIAS = "resident.device.v1"
        const val VAULT_ALIAS = "resident.vault.v1"
    }
}
