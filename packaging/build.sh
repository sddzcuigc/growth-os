#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

version=29.0.0
out="$PWD/release"
staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT
mkdir -p "$out"

build_desktop() {
  local os="$1" arch="$2" output="$3"
  env GOOS="$os" GOARCH="$arch" CGO_ENABLED=0 "${GO_BIN:-go}" build -trimpath -ldflags="-s -w" -o "$output" launcher.go
}

windows() {
  build_desktop windows amd64 "$out/GrowthForest-$version-windows-x64.exe"
}

macos() {
  local app="$staging/disk/Growth Forest.app"
  mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
  for arch in arm64 amd64; do
    build_desktop darwin "$arch" "$staging/go-$arch"
    local swift_arch="$arch"
    [[ "$arch" == amd64 ]] && swift_arch=x86_64
    swiftc -target "$swift_arch-apple-macos12.0" -O packaging/macos/App.swift -o "$staging/swift-$arch"
  done
  lipo -create "$staging/go-arm64" "$staging/go-amd64" -output "$app/Contents/MacOS/forest-server"
  lipo -create "$staging/swift-arm64" "$staging/swift-amd64" -output "$app/Contents/MacOS/GrowthForest"
  cp packaging/macos/Info.plist "$app/Contents/"
  sips -s format icns forest/icons/icon-512.png --out "$app/Contents/Resources/Forest.icns" >/dev/null
  codesign --force --sign - "$app/Contents/MacOS/forest-server"
  codesign --force --sign - "$app"
  codesign --verify --deep --strict "$app"
  ln -s /Applications "$staging/disk/Applications"
  hdiutil create -ov -volname "Growth Forest" -srcfolder "$staging/disk" -format UDZO "$out/GrowthForest-$version-macOS-universal.dmg"
}

android() {
  local tools="${ANDROID_BUILD_TOOLS:?set ANDROID_BUILD_TOOLS}"
  local jar="${ANDROID_JAR:?set ANDROID_JAR}"
  local build="$staging/android"
  local keystore="${ANDROID_KEYSTORE:-$PWD/.packaging-local/debug.jks}"
  export JAVA_HOME="${JAVA_HOME:?set JAVA_HOME to JDK 17}"
  mkdir -p "$build/res/drawable" "$build/assets" "$build/classes" "$build/dex" "$(dirname "$keystore")"
  cp forest/icons/icon-192.png "$build/res/drawable/forest_icon.png"
  cp -R forest "$build/assets/"
  "$tools/aapt2" compile --dir "$build/res" -o "$build/res.zip"
  "$tools/aapt2" link -I "$jar" --manifest packaging/android/AndroidManifest.xml \
    -A "$build/assets" -o "$build/unsigned.apk" "$build/res.zip"
  "$JAVA_HOME/bin/javac" --release 11 -encoding UTF-8 -classpath "$jar" -d "$build/classes" packaging/android/ForestActivity.java
  "$tools/d8" --min-api 26 --lib "$jar" --output "$build/dex" "$build/classes"/app/growthos/forest/*.class
  zip -q -j "$build/unsigned.apk" "$build/dex/classes.dex"
  "$tools/zipalign" -p -f 4 "$build/unsigned.apk" "$build/aligned.apk"
  if [[ ! -f "$keystore" ]]; then
    "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$keystore" -alias androiddebugkey -storepass android -keypass android \
      -dname 'CN=Growth Forest Offline Debug' -keyalg RSA -keysize 2048 -validity 10000
  fi
  "$tools/apksigner" sign --ks "$keystore" --ks-key-alias androiddebugkey --ks-pass pass:android \
    --key-pass pass:android --out "$out/GrowthForest-$version-android.apk" "$build/aligned.apk"
  "$tools/apksigner" verify --min-sdk-version 26 --verbose "$out/GrowthForest-$version-android.apk"
  rm -f "$out/GrowthForest-$version-android.apk.idsig"
}

web() {
  local root="$staging/html5"
  mkdir -p "$root"
  cp -R forest "$root/"
  cp packaging/offline-runtime.js "$root/forest/runtime-config.js"
  cp packaging/OFFLINE.md launcher.go "$root/"
  cp -R packaging "$root/"
  build_desktop linux amd64 "$root/start-linux-x64"
  build_desktop darwin arm64 "$root/start-macos-arm64"
  build_desktop windows amd64 "$root/start-windows-x64.exe"
  (cd "$root" && zip -qr -FS "$out/GrowthForest-$version-HTML5.zip" .)
}

case "${1:-all}" in
  mac) macos ;;
  windows) windows ;;
  android) android ;;
  web) web ;;
  all) windows; macos; android; web ;;
  *) printf 'Usage: bash packaging/build.sh [all|mac|windows|android|web]\n'; exit 2 ;;
esac
