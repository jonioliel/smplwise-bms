import java.io.File
import java.security.KeyStore
import java.security.MessageDigest
import java.security.cert.X509Certificate
import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Two apps from one project (TENANTS-ANDROID-2690): the flavor "operator" is SmplWise Arx, the own-WebView shell for operators
// (unchanged; its code is src/operator), and the flavor "resident" is the residents' app of Tenant Relations (src/resident): its
// own application id, name, icon and signing key, one site, no server list. src/main holds only what both share (pure policies,
// the network and backup configuration).

// ---- operator: optional build-time settings (gradle.properties, or -ParxHost=... on the command line) -----------------------
val hostRe = Regex("^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$")
val arxHost: String = (findProperty("arxHost") as String? ?: "").trim().lowercase()
val arxPath: String = (findProperty("arxPath") as String? ?: "/arx/").trim()
val arxServerName: String = (findProperty("arxServerName") as String? ?: "").trim()
val arxVersionCode: Int = (findProperty("arxVersionCode") as String? ?: "1").trim().toIntOrNull()
    ?: error("arxVersionCode must be a positive integer")
val arxVersionName: String = (findProperty("arxVersionName") as String? ?: "2.0.0").trim()
require(arxHost.isEmpty() || hostRe.matches(arxHost)) {
    "arxHost must be empty or a bare public hostname such as site.example.com (no scheme, port or path); got '$arxHost'"
}
require(Regex("^/[A-Za-z0-9._~-]+/$").matches(arxPath)) {
    "arxPath must be one path segment with a leading and a trailing slash, such as /arx/; got '$arxPath'"
}
require(arxVersionCode > 0) { "arxVersionCode must be a positive integer" }
require(Regex("^[0-9A-Za-z.+-]{1,40}$").matches(arxVersionName)) { "arxVersionName: letters, digits and . + - only" }
val defaultServerUrl = if (arxHost.isEmpty()) "" else "https://$arxHost$arxPath"

fun javaString(s: String) = "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\""

// ---- residents' app: build-time settings ---------------------------------------------------------------------------------
//   residentVersionCode  integer; raise it for every package a site offers (the app installs only a HIGHER version code)
//   residentVersionName  1 to 4 numbers with dots (1.0.0): the gate keeps only such versions for the management's screen
//   residentAppName      the name under the icon; empty = "SmplWise Resident" of the resources (one name in every language)
val residentVersionCode: Int = (findProperty("residentVersionCode") as String? ?: "1").trim().toIntOrNull()
    ?: error("residentVersionCode must be a positive integer")
val residentVersionName: String = (findProperty("residentVersionName") as String? ?: "1.0.0").trim()
val residentAppName: String = (findProperty("residentAppName") as String? ?: "").trim()
require(residentVersionCode > 0) { "residentVersionCode must be a positive integer" }
require(Regex("^\\d{1,4}(\\.\\d{1,4}){0,3}$").matches(residentVersionName)) {
    "residentVersionName must be 1 to 4 numbers with dots, such as 1.0.0; got '$residentVersionName'"
}
require(residentAppName.length <= 30 && residentAppName.none { it in "<>&\"'@?\\" || it.isISOControl() }) {
    "residentAppName: at most 30 characters, no markup or resource characters"
}

// ---- operator release signing: keystore.properties next to this project (gitignored) or ARX_KEYSTORE_* environment variables;
// without either, assembleOperatorRelease builds an unsigned APK ----------------------------------------------------------
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.isFile) f.inputStream().use { load(it) }
}
fun signingValue(prop: String, env: String): String? =
    (keystoreProps.getProperty(prop) ?: System.getenv(env))?.takeIf { it.isNotBlank() }
val releaseStoreFile = signingValue("storeFile", "ARX_KEYSTORE_FILE")
val releaseStorePassword = signingValue("storePassword", "ARX_KEYSTORE_PASSWORD")
val releaseKeyAlias = signingValue("keyAlias", "ARX_KEY_ALIAS")
val releaseKeyPassword = signingValue("keyPassword", "ARX_KEY_PASSWORD") ?: releaseStorePassword
val canSignRelease = releaseStoreFile != null && releaseStorePassword != null && releaseKeyAlias != null

// ---- residentSigning: the residents' app is signed ONLY with the owner's own key (CR-TENANTS-2690 10.5, decision Q20: new and
// separate from the operator app's key). Its location and passwords come from the environment of the build and from nowhere else;
// the key itself is never in the repository, a build log, the add-on image or the test server. Without them a release build of the
// residents' app stops at checkResidentReleaseKey; debug builds use the SDK's debug key (the download offer refuses those).
val residentStoreFile: String? = System.getenv("RESIDENT_KEYSTORE_FILE")?.takeIf { it.isNotBlank() }
val residentStorePassword: String? = System.getenv("RESIDENT_KEYSTORE_PASSWORD")?.takeIf { it.isNotBlank() }
val residentKeyAlias: String? = System.getenv("RESIDENT_KEY_ALIAS")?.takeIf { it.isNotBlank() }
val residentKeyPassword: String? = System.getenv("RESIDENT_KEY_PASSWORD")?.takeIf { it.isNotBlank() } ?: residentStorePassword
val canSignResident = residentStoreFile != null && residentStorePassword != null && residentKeyAlias != null
// The operator app's release certificate (scripts/stage_apk.py EXPECTED_CERT_SHA256): never accepted as the residents' key.
val operatorCertSha256 = "9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925"
// The pin (security review 2026-12-16 L6): once the owner's key exists, its PUBLIC certificate SHA-256 goes into gradle.properties
// (residentCertSha256) or RESIDENT_CERT_SHA256; a release build then accepts that certificate and no other. Empty until then.
val residentCertSha256: String = ((findProperty("residentCertSha256") as String?)?.takeIf { it.isNotBlank() }
    ?: System.getenv("RESIDENT_CERT_SHA256") ?: "").trim().lowercase().replace(":", "")
require(residentCertSha256.isEmpty() || Regex("^[0-9a-f]{64}$").matches(residentCertSha256)) {
    "residentCertSha256 / RESIDENT_CERT_SHA256 must be empty or a certificate SHA-256 (64 hex characters)"
}
// Until the pin exists, a release build of the residents' app needs this one-time flag (-PresidentFirstRelease=true): the very first
// release, whose printed fingerprint then becomes the pin (follow-up review A-L5). Once the pin is set the flag changes nothing.
val residentFirstRelease: Boolean = (findProperty("residentFirstRelease") as String?)?.trim() == "true"

fun sha256Hex(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

// The SDK debug certificate(s) of this machine (its debug keystore, with the SDK's well-known password): never accepted as the
// residents' key, whatever alias or name a copy of it carries (security review 2026-12-16 L6). Read at build time - it differs per
// machine, so it is never written into the repository. Empty when this machine has no debug keystore.
// A debug keystore that exists but cannot be read stops the check (follow-up review A-L5): it never silently counts as "no debug key".
fun sdkDebugCertSha256s(): Set<String> {
    val home = System.getenv("ANDROID_USER_HOME")?.takeIf { it.isNotBlank() }?.let { File(it) }
        ?: File(System.getProperty("user.home"), ".android")
    val keystore = File(home, "debug.keystore")
    if (!keystore.isFile) return emptySet()
    return try {
        val store = KeyStore.getInstance(keystore, "android".toCharArray())
        store.aliases().toList().mapNotNull { store.getCertificate(it)?.encoded }.map { sha256Hex(it) }.toSet()
    } catch (e: Exception) {
        throw GradleException("This machine's SDK debug keystore ($keystore) cannot be read, so the residents' release key cannot be compared with it: ${e.message}")
    }
}

android {
    namespace = "com.smplwise.arx.app"
    compileSdk = 36

    defaultConfig {
        minSdk = 26
        targetSdk = 35
    }

    signingConfigs {
        if (canSignRelease) {
            create("operatorRelease") {
                storeFile = rootProject.file(releaseStoreFile!!)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
        if (canSignResident) {
            create("residentRelease") {
                storeFile = file(residentStoreFile!!)
                storePassword = residentStorePassword
                keyAlias = residentKeyAlias
                keyPassword = residentKeyPassword
                // v2 + v3: every Android this app installs on verifies v2; v3 keeps a later key rotation possible
                enableV1Signing = false
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    flavorDimensions += "audience"
    productFlavors {
        create("operator") {
            dimension = "audience"
            // Different from the Trusted Web Activity (com.smplwise.arx), so both install side by side during the trial.
            applicationId = "com.smplwise.arx.app"
            versionCode = arxVersionCode
            versionName = arxVersionName
            buildConfigField("String", "DEFAULT_SERVER_URL", javaString(defaultServerUrl))
            buildConfigField("String", "DEFAULT_SERVER_NAME", javaString(arxServerName))
            if (canSignRelease) signingConfig = signingConfigs.getByName("operatorRelease")
        }
        create("resident") {
            dimension = "audience"
            // services/tenants/app_release.APPLICATION_ID; can never change once phones have it
            applicationId = "com.smplwise.resident"
            versionCode = residentVersionCode
            versionName = residentVersionName
            manifestPlaceholders["residentLabel"] = residentAppName.ifEmpty { "@string/resident_app_name" }
            if (canSignResident) signingConfig = signingConfigs.getByName("residentRelease")
        }
    }

    buildTypes {
        getByName("debug") {
            // Debug builds only: plain http to 127.0.0.1 (a local backend forwarded with adb reverse), for a smoke test
            // against a local development backend. Release builds are https-only (ServerUrls, network security config).
            buildConfigField("boolean", "ALLOW_DEV_HTTP", "true")
        }
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            buildConfigField("boolean", "ALLOW_DEV_HTTP", "false")
            // no key here: each flavor brings its own (above), so one app's key can never sign the other app
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    // No Google Play services and no Firebase (owner decision 2026-09-29): AndroidX and Material Components only.
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("com.google.android.material:material:1.12.0")
    // The operator app only: its start-up splash and its app lock. The biometric library adds USE_BIOMETRIC / USE_FINGERPRINT to the
    // merged manifest, which the residents' app must not ask for (security review 2026-12-16 L5).
    "operatorImplementation"("androidx.core:core-splashscreen:1.0.1")
    "operatorImplementation"("androidx.biometric:biometric:1.1.0")
    testImplementation("junit:junit:4.13.2")
}

// A release build of the residents' app - every build type of the resident flavor except debug, a build type added later too
// (follow-up review A-L5) - needs the owner's key: without RESIDENT_KEYSTORE_FILE / _PASSWORD / RESIDENT_KEY_ALIAS the build stops
// here (nothing unsigned or debug-signed is produced under a release name). With them, the certificate must not be the SDK debug key
// (compared by fingerprint) or the operator app's key, and it must be exactly the pinned certificate (residentCertSha256) - only the
// very first release, before a pin exists, passes without one, with -PresidentFirstRelease=true; its SHA-256 is printed for the
// operations guide and the server's pin.
val checkResidentReleaseKey = tasks.register("checkResidentReleaseKey") {
    group = "verification"
    description = "Stops a release build of the residents' app without the owner's key (RESIDENT_KEYSTORE_* environment variables)."
    doLast {
        if (!canSignResident) {
            throw GradleException(
                "The residents' app is released only with the owner's key: set RESIDENT_KEYSTORE_FILE, RESIDENT_KEYSTORE_PASSWORD and " +
                    "RESIDENT_KEY_ALIAS (and RESIDENT_KEY_PASSWORD if it differs) in the environment of this build. The key is never " +
                    "kept in the repository. For a test build use assembleResidentDebug (debug key).",
            )
        }
        val store = KeyStore.getInstance(KeyStore.getDefaultType())
        file(residentStoreFile!!).inputStream().use { store.load(it, residentStorePassword!!.toCharArray()) }
        val cert = store.getCertificate(residentKeyAlias) as? X509Certificate
            ?: throw GradleException("RESIDENT_KEY_ALIAS names no certificate in RESIDENT_KEYSTORE_FILE")
        val fingerprint = sha256Hex(cert.encoded)
        if (fingerprint in sdkDebugCertSha256s()) {
            throw GradleException("The residents' app is never released with the SDK debug key (its certificate fingerprint is this machine's debug certificate)")
        }
        if (cert.subjectX500Principal.name.contains("CN=Android Debug")) {
            throw GradleException("The residents' app is never released with an SDK debug key (CN=Android Debug)")
        }
        if (fingerprint == operatorCertSha256) {
            throw GradleException("This is the operator app's key; the residents' app has its own key (decision Q20)")
        }
        if (residentCertSha256.isNotEmpty() && fingerprint != residentCertSha256) {
            throw GradleException("This is not the residents' key pinned in residentCertSha256 / RESIDENT_CERT_SHA256 (got $fingerprint)")
        }
        if (residentCertSha256.isEmpty() && !residentFirstRelease) {
            throw GradleException(
                "No residents' key is pinned yet (residentCertSha256 in gradle.properties). Only the very first release passes without " +
                    "it, with -PresidentFirstRelease=true; then pin the fingerprint it prints (docs/operations/RESIDENT_APP_HE.md section 4).",
            )
        }
        logger.lifecycle("Residents' app release certificate SHA-256: $fingerprint")
    }
}
// Every residents' variant that is not debug: preResident<BuildType>Build, except the debug build type and the unit / instrumented test
// builds (which produce no package of their own).
fun guardsResidentRelease(task: String): Boolean {
    val variant = Regex("^preResident(.+)Build$").matchEntire(task)?.groupValues?.get(1) ?: return false
    return variant != "Debug" && !variant.endsWith("UnitTest") && !variant.endsWith("AndroidTest")
}
tasks.matching { guardsResidentRelease(it.name) }.configureEach { dependsOn(checkResidentReleaseKey) }

if (!canSignRelease) {
    logger.lifecycle("SmplWise Arx shell: no release signing configured (keystore.properties or ARX_KEYSTORE_*); assembleOperatorRelease builds an unsigned APK")
}
if (!canSignResident) {
    logger.lifecycle("Residents' app: no release key in the environment (RESIDENT_KEYSTORE_*); a release build of the residents' app stops at checkResidentReleaseKey")
}
