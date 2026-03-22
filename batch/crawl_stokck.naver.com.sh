#!/bin/bash

# Navigate to the project root
# Assuming the script is run from the project root or from a location where `pwd` is the project root.
# If not, adjust the path to the Node.js script accordingly.

echo "[INFO] Starting HTML crawling process..."

# Execute the Node.js script
node scripts/html-crawler/crawl-html-stock.naver.com.mjs

if [ $? -eq 0 ]; then
    echo "[INFO] HTML crawling completed successfully."
else
    echo "[ERROR] HTML crawling failed. Check the Node.js script output for details."
    exit 1
fi
