import fs from "node:fs/promises"; // Import fs/promises for mkdir and rename
import os from "node:os"; // Add os module import
import path from "node:path";
import { execa } from "execa";

// The final destination for screenshots, as requested by the user.
// Openclaw will save to ~/.openclaw/media/browser by default,
// and this script will move it to the final destination.

// Dynamically generate date-based subdirectory
const today = new Date();
const year = today.getFullYear();
const month = String(today.getMonth() + 1).padStart(2, "0"); // Months are 0-indexed
const day = String(today.getDate()).padStart(2, "0");
const dateSubdir = `캡쳐일(${year}-${month}-${day})`;

const baseDestinationDir = "/Users/song/git-repo/tcg_card_db/captures/naver";
const finalScreenshotDestinationDir = path.join(baseDestinationDir, dateSubdir);

async function runCommand(command, args = [], description, expectJsonOutput = false) {
  const fullCommandString = `${command} ${args.join(" ")}`;
  console.log(`[실행 중] 명령: ${fullCommandString} - ${description}`); // 한글 로그

  try {
    const { stdout, stderr } = await execa(command, args, { cwd: "/Users/song/git-repo/openclaw" });

    if (stdout) {
      console.log(`[명령 출력] stdout:
${stdout}`); // 한글 로그
    }
    if (stderr) {
      console.error(`[명령 오류] stderr:
${stderr}`); // 한글 로그
    }

    if (expectJsonOutput) {
      const jsonStartIndex = stdout.lastIndexOf("{");
      const jsonEndIndex = stdout.lastIndexOf("}");
      if (jsonStartIndex !== -1 && jsonEndIndex !== -1 && jsonEndIndex > jsonStartIndex) {
        const jsonString = stdout.substring(jsonStartIndex, jsonEndIndex + 1);
        return jsonString;
      } else {
        console.warn(`[경고] JSON 출력 예상했으나 찾지 못함. 원시 출력: ${stdout}`);
        return stdout; // Return raw output if JSON not found
      }
    }
    return stdout;
  } catch (error) {
    console.error(`[명령 실패] '${fullCommandString}' 명령 실행 중 오류 발생:
${String(error)}`); // 한글 로그
    throw error;
  }
}

async function scrollAndCapture() {
  const url = "https://www.naver.com";

  // Ensure the final destination directory exists
  await fs.mkdir(finalScreenshotDestinationDir, { recursive: true });

  // 1. Navigate to URL
  await runCommand("pnpm", ["openclaw", "browser", "navigate", url], `"${url}" URL로 이동`);
  await new Promise((resolve) => setTimeout(resolve, 3000)); // 3초 대기

  // 2. Take screenshot (once)
  const screenshotFileName = `naver_screenshot.png`;
  const screenshotOutput = await runCommand(
    "pnpm",
    ["openclaw", "browser", "screenshot", "--full-page", "--type", "png"],
    `스크린샷 캡처`,
    false, // Corrected to false
  );
  console.log(`[스크린샷 결과] 스크린샷 출력:`, String(screenshotOutput));

  // Parse path from screenshotOutput (stdout) and handle ~
  let savedImagePath = String(screenshotOutput).trim();
  const lines = savedImagePath.split("\n");
  savedImagePath = lines[lines.length - 1]; // 마지막 줄 가져오기

  if (savedImagePath.startsWith("MEDIA:")) {
    savedImagePath = savedImagePath.substring("MEDIA:".length);
  }
  savedImagePath = savedImagePath.replace(/^~/, os.homedir());

  const finalImagePath = path.join(finalScreenshotDestinationDir, screenshotFileName);

  try {
    // Ensure the destination directory exists if not already created above
    await fs.mkdir(path.dirname(finalImagePath), { recursive: true });
    await fs.rename(savedImagePath, finalImagePath);
    console.log(`[저장 완료] 스크린샷이 "${finalImagePath}"에 저장되었습니다.`);
  } catch (fileError) {
    console.error(`[오류] 스크린샷 파일 이동 실패: ${String(fileError)}`);
    console.error(`[원시 출력] ${String(screenshotOutput)}`);
  }

  console.log(
    `[작업 완료] 전체 페이지 캡처 작업이 완료되었습니다. 스크린샷은 "${finalScreenshotDestinationDir}" 경로에 저장되었습니다.`,
  );
}

void scrollAndCapture();
