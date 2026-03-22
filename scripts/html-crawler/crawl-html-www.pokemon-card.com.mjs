import fs from "fs/promises"; // Use fs.promises for async operations
import path from "path";
import { fileURLToPath } from "url";
import { execa } from "execa"; // Import execa

// Get the directory of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TARGET_URL = "https://www.pokemon-card.com/card-search/details.php/card/50090/regu/all";
const BASE_SAVE_PATH = path.resolve(__dirname, "../../../tcg_card_db/captures/crawling"); // Adjust path as needed

async function crawlAndSaveHtml() {
  console.log(`[INFO] Starting HTML crawl for: ${TARGET_URL}`);

  try {
    // 1. Generate date-based folder
    const today = new Date();
    const dateFolder = today.toISOString().split("T")[0]; // YYYY-MM-DD
    const saveDirectory = path.join(BASE_SAVE_PATH, dateFolder);
    const saveFilePath = path.join(saveDirectory, "pokemon_card_50090.html");

    await fs.mkdir(saveDirectory, { recursive: true });
    console.log(`[INFO] Ensured save directory exists: ${saveDirectory}`);

    // Construct the full path to openclaw.mjs
    const openclawCliPath = path.resolve(__dirname, "../../openclaw.mjs");

    // 2. Navigate to the URL
    console.log(`[INFO] Navigating to ${TARGET_URL} using openclaw...`);
    const navigateResult = await execa("node", [
      openclawCliPath,
      "browser",
      "navigate",
      TARGET_URL,
    ]);
    console.log(`[DEBUG] openclaw navigate stdout: ${navigateResult.stdout}`);
    console.log(`[DEBUG] openclaw navigate stderr: ${navigateResult.stderr}`);
    console.log(`[INFO] Navigation complete.`);

    // 3. Wait for dynamic content (5 seconds)
    console.log(`[INFO] Waiting for 5 seconds for dynamic content to render...`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
    console.log(`[INFO] Wait complete.`);

    // 4. Evaluate and extract HTML
    console.log(`[INFO] Extracting HTML using openclaw browser evaluate...`);
    const evaluateResult = await execa("node", [
      openclawCliPath,
      "browser",
      "evaluate",
      "--fn",
      "document.documentElement.outerHTML",
    ]);
    const htmlContent = evaluateResult.stdout; // The HTML will be in stdout
    console.log(`[INFO] HTML extraction complete. Content length: ${htmlContent.length} bytes`);

    // 5. Save HTML to file
    await fs.writeFile(saveFilePath, htmlContent, "utf8");
    console.log(`[INFO] HTML successfully saved to: ${saveFilePath}`);
  } catch (error) {
    console.error(`[ERROR] An error occurred during HTML crawl:`);
    if (error.stderr) {
      console.error(`[ERROR] Stderr: ${error.stderr}`);
    }
    console.error(`[ERROR] Message: ${error.message}`);
    process.exit(1); // Exit with a non-zero code to indicate failure
  }
}

(async () => {
  await crawlAndSaveHtml();
})().catch((error) => {
  console.error(`[CRITICAL] Unhandled promise rejection: ${error.message}`);
  process.exit(1);
});
