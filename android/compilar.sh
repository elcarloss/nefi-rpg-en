#!/usr/bin/env bash
# Builds the game APK. Usage: android/compilar.sh [debug|release]
#
# It needs a JDK 17 or later (with javac) and the Android SDK. If JAVA_HOME does not
# point to one, the JDK that Gradle has downloaded in ~/.gradle/jdks is used.
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

if [ -z "${JAVA_HOME:-}" ] || [ ! -x "${JAVA_HOME}/bin/javac" ]; then
  for jdk in "$HOME"/.gradle/jdks/*/; do
    if [ -x "${jdk}bin/javac" ]; then
      export JAVA_HOME="${jdk%/}"
      break
    fi
  done
fi

if [ -z "${JAVA_HOME:-}" ] || [ ! -x "${JAVA_HOME}/bin/javac" ]; then
  echo "A JDK 17 or later with javac is needed: set JAVA_HOME or install one." >&2
  exit 1
fi

variante="${1:-debug}"
case "$variante" in
  debug | release) ;;
  *) echo "Usage: $0 [debug|release]" >&2; exit 2 ;;
esac

./gradlew "assemble${variante^}"

apk="app/build/outputs/apk/$variante/app-$variante.apk"
if [ -f "$apk" ]; then
  echo
  echo "APK: $(pwd)/$apk"
fi
