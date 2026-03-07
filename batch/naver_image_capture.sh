#!/usr/bin/env bash

# Set the Openclaw state directory to a temporary location
# This is where Openclaw will temporarily save its media files before they are moved by the mjs script
export OPENCLAW_STATE_DIR="/Users/song/.gemini/tmp/openclaw"

# Navigate to the openclaw project directory
cd /Users/song/git-repo/openclaw

# Run the Node.js script
node scroll_and_capture.mjs
