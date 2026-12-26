#!/bin/sh
# Builds the universal, ad-hoc signed app and zips it for a GitHub release.
set -eu
cd "$(dirname "$0")"
xcodebuild -project "Unseen for Facebook/Unseen for Facebook.xcodeproj" \
  -scheme "Unseen for Facebook" -configuration Release -derivedDataPath build \
  -destination "generic/platform=macOS" \
  CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM= DEPLOYMENT_POSTPROCESSING=YES -quiet
ditto -c -k --keepParent "build/Build/Products/Release/Unseen for Facebook.app" build/Unseen-for-Facebook.zip
