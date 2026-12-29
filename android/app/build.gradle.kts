import javax.inject.Inject
import java.util.Properties
import org.gradle.api.DefaultTask
import org.gradle.api.file.ConfigurableFileCollection
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.FileSystemOperations
import org.gradle.api.tasks.InputFiles
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.gradle.api.tasks.TaskAction

plugins {
    id("com.android.application")
}

/**
 * Copies the game files (the root of the repository) inside the APK, in
 * assets/www. It runs on every build, so there is no copy of the
 * files in the repository and the APK always carries the latest version.
 */
abstract class SincronizarJuego : DefaultTask() {

    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val archivos: ConfigurableFileCollection

    @get:OutputDirectory
    abstract val destino: DirectoryProperty

    @get:Inject
    abstract val sistemaDeArchivos: FileSystemOperations

    @TaskAction
    fun sincronizar() {
        val salida = destino.get().asFile
        sistemaDeArchivos.delete { delete(salida) }
        sistemaDeArchivos.copy {
            from(archivos)
            into(salida.resolve("www"))
        }
    }
}

val sincronizarJuego = tasks.register<SincronizarJuego>("sincronizarJuego") {
    val raiz = rootProject.layout.projectDirectory.dir("../").asFile
    archivos.from(
        rootProject.fileTree(raiz) {
            include("index.html", "styles.css")
            include("favicon.svg", "favicon.ico")
            include("src/**")
            include("vendor/**")
            include("models/**")
        }
    )
    destino.set(layout.buildDirectory.dir("juego"))
}

android {
    namespace = "com.comoasiapps.viajedenefi"
    compileSdk = 36

    defaultConfig {
        // Id propio, distinto del de la version en espanol: asi las dos apps
        // conviven instaladas en el mismo telefono sin pisarse.
        applicationId = "com.comoasiapps.nephisjourney"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Signs with the release key. The credentials live in
            // android/keystore.properties, which is not versioned; if the file
            // is missing, the APK comes out unsigned (fine for testing).
            val props = Properties().apply {
                val f = rootProject.file("keystore.properties")
                if (f.exists()) f.inputStream().use { load(it) }
            }
            if (props.containsKey("storeFile")) {
                signingConfig = signingConfigs.create("release") {
                    storeFile = file(props.getProperty("storeFile"))
                    storePassword = props.getProperty("storePassword")
                    keyAlias = props.getProperty("keyAlias")
                    keyPassword = props.getProperty("keyPassword")
                }
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

androidComponents {
    onVariants { variante ->
        variante.sources.assets?.addGeneratedSourceDirectory(sincronizarJuego, SincronizarJuego::destino)
    }
}
