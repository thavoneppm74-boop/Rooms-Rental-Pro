#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

APP_NAME="Rooms Rental Manage"
APP_URL="https://rooms-rental-pro-manage.web.app"
PROJECT_ID="rooms-rental-pro-manage"

echo "============================================================"
echo "  $APP_NAME - Auto Installer & Firebase Hosting Deploy"
echo "  URL: $APP_URL"
echo "============================================================"
echo ""

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] Node.js / npm is not installed."
  echo "Please install Node.js LTS from https://nodejs.org and run this file again."
  read -r -p "Press Enter to exit..."
  exit 1
fi

echo "[1/4] Installing dependencies (npm install)..."
npm install
echo ""

echo "[2/4] Building web app for production (npm run build)..."
npm run build
echo ""

echo "[3/4] Logging into Firebase (Browser will open - please sign in with Google)..."
npx --yes firebase-tools login
echo ""

echo "[4/4] Deploying to Firebase Hosting ($PROJECT_ID)..."
npx --yes firebase-tools deploy --only hosting --project "$PROJECT_ID"
echo ""

SHORTCUT_PATH="$HOME/Desktop/$APP_NAME.webloc"
cat > "$SHORTCUT_PATH" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>URL</key>
  <string>$APP_URL</string>
</dict>
</plist>
EOF

# Create a macOS .app launcher on Desktop with the custom app icon when sips/iconutil are available
APP_BUNDLE="$HOME/Desktop/$APP_NAME.app"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources"
cat > "$APP_BUNDLE/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key>
  <string>launch</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>com.roomsrentalmanage.app</string>
  <key>CFBundleName</key>
  <string>$APP_NAME</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
</dict>
</plist>
EOF
cat > "$APP_BUNDLE/Contents/MacOS/launch" <<EOF
#!/usr/bin/env bash
open "$APP_URL"
EOF
chmod +x "$APP_BUNDLE/Contents/MacOS/launch"

if command -v sips >/dev/null 2>&1 && command -v iconutil >/dev/null 2>&1 && [ -f "public/app-logo.png" ]; then
  ICONSET="/tmp/RoomsRentalManage.iconset"
  rm -rf "$ICONSET" && mkdir -p "$ICONSET"
  sips -z 16 16     "public/app-logo.png" --out "$ICONSET/icon_16x16.png" >/dev/null
  sips -z 32 32     "public/app-logo.png" --out "$ICONSET/icon_16x16@2x.png" >/dev/null
  sips -z 32 32     "public/app-logo.png" --out "$ICONSET/icon_32x32.png" >/dev/null
  sips -z 64 64     "public/app-logo.png" --out "$ICONSET/icon_32x32@2x.png" >/dev/null
  sips -z 128 128   "public/app-logo.png" --out "$ICONSET/icon_128x128.png" >/dev/null
  sips -z 256 256   "public/app-logo.png" --out "$ICONSET/icon_128x128@2x.png" >/dev/null
  sips -z 256 256   "public/app-logo.png" --out "$ICONSET/icon_256x256.png" >/dev/null
  sips -z 512 512   "public/app-logo.png" --out "$ICONSET/icon_256x256@2x.png" >/dev/null
  sips -z 512 512   "public/app-logo.png" --out "$ICONSET/icon_512x512.png" >/dev/null
  iconutil -c icns "$ICONSET" -o "$APP_BUNDLE/Contents/Resources/AppIcon.icns" || true
  rm -rf "$ICONSET"
fi

echo "Created Desktop app & shortcut: $APP_BUNDLE"
echo "Opening $APP_URL..."
open "$APP_URL"

echo ""
echo "============================================================"
echo "  Complete! Desktop icon '$APP_NAME' created."
echo "  You can also drag '$APP_NAME.app' to your macOS Dock."
echo "============================================================"
read -r -p "Press Enter to close..."
