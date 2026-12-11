#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
PROJECT_DIR="$(pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

APP_NAME="Rooms Rental Manage"
APP_URL="https://rooms-rental-pro-manage.web.app"
PROJECT_ID="rooms-rental-pro-manage"
TARGET_EMAIL="phanine2013@gmail.com"
HOSTING_OK=0

echo "============================================================"
echo "  $APP_NAME - Auto Installer & Firebase Hosting Deploy"
echo "  Project: $PROJECT_ID ($TARGET_EMAIL)"
echo "============================================================"
echo ""

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] Node.js / npm is not installed."
  echo "Please install Node.js LTS from https://nodejs.org and run this file again."
  read -r -p "Press Enter to exit..."
  exit 1
fi

echo "[1/4] Installing dependencies (npm install)..."
if ! npm install; then
  echo "[WARN] Retrying npm install with --legacy-peer-deps..."
  npm install --legacy-peer-deps
fi
echo ""

echo "[2/4] Building web app for production (npm run build)..."
npm run build
echo ""

echo "[3/4] Checking Firebase Google account ($TARGET_EMAIL)..."
if ! npx --yes firebase-tools login:use "$TARGET_EMAIL" >/dev/null 2>&1; then
  echo "Logging out old Firebase CLI account to remove login_hint..."
  npx --yes firebase-tools logout >/dev/null 2>&1 || true
  echo "Browser will open now - please sign in with: $TARGET_EMAIL"
  npx --yes firebase-tools login || true
  npx --yes firebase-tools login:use "$TARGET_EMAIL" >/dev/null 2>&1 || true
else
  echo "Active Firebase account switched to $TARGET_EMAIL."
fi
echo ""

echo "[4/4] Deploying to Firebase Hosting ($PROJECT_ID)..."
if npx --yes firebase-tools deploy --only hosting --project "$PROJECT_ID"; then
  HOSTING_OK=1
else
  echo ""
  echo "[WARN] Firebase Hosting deploy did not complete for $PROJECT_ID."
  echo "  - Make sure you signed in with Google account: $TARGET_EMAIL"
  echo "  - Enable Firebase Hosting API if needed:"
  echo "    https://console.cloud.google.com/apis/library/firebasehosting.googleapis.com?project=$PROJECT_ID"
  echo ""
  echo "Creating Local App launcher on Desktop (http://localhost:4173) so you can use it immediately..."
  HOSTING_OK=0
fi
echo ""

# Create a macOS .app launcher on Desktop with the custom app icon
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

if [ "$HOSTING_OK" -eq 1 ]; then
  cat > "$APP_BUNDLE/Contents/MacOS/launch" <<EOF
#!/usr/bin/env bash
open "$APP_URL"
EOF
else
  cat > "$APP_BUNDLE/Contents/MacOS/launch" <<EOF
#!/usr/bin/env bash
export PATH="/opt/homebrew/bin:/usr/local/bin:\$PATH"
cd "$PROJECT_DIR"
if ! lsof -i :4173 >/dev/null 2>&1; then
  nohup npm run preview -- --port 4173 --host 127.0.0.1 >/tmp/rooms-rental-preview.log 2>&1 &
  sleep 2
fi
open "http://localhost:4173"
EOF
fi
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

echo "Created Desktop app: $APP_BUNDLE"
open "$APP_BUNDLE"

echo ""
echo "============================================================"
if [ "$HOSTING_OK" -eq 1 ]; then
  echo "  Complete! Desktop icon '$APP_NAME' points to $APP_URL"
else
  echo "  Complete! Desktop icon '$APP_NAME' runs locally at http://localhost:4173"
fi
echo "  You can drag '$APP_NAME.app' to your macOS Dock."
echo "============================================================"
read -r -p "Press Enter to close..."
