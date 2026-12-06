plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.footballking.prototype"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.footballking.prototype"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "0.1"
    }
}