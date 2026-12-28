import javax.inject.Inject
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
        applicationId = "com.comoasiapps.viajedenefi"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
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
