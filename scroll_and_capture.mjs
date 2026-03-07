import fs from "node:fs/promises"; // Import fs/promises for mkdir and rename
import path from "node:path";
import { execa } from "execa";

// The final destination for screenshots, as requested by the user.
// Openclaw will save to ~/.openclaw/media/browser by default,
// and this script will move it to the final destination.
const finalScreenshotDestinationDir = "/Users/song/git-repo/tcg_card_db/captures/naver";

async function runCommand(command, args = [], description) {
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
    return stdout;
  } catch (error) {
    console.error(`[명령 실패] '${fullCommandString}' 명령 실행 중 오류 발생:
${String(error)}`); // 한글 로그
    throw error;
  }
}

async function scrollAndCapture() {
  const url = "https://www.naver.com";
  const numScrolls = 3;
  const scrollAmount = "() => window.scrollBy(0, window.innerHeight * 0.8);"; // Scroll 80% of viewport height

  // Ensure the final destination directory exists
  await fs.mkdir(finalScreenshotDestinationDir, { recursive: true });

  // 1. Navigate to URL
  await runCommand("pnpm", ["openclaw", "browser", "navigate", url], `"${url}" URL로 이동`);

  // Loop for scrolling and capturing
  for (let i = 0; i <= numScrolls; i++) {
    // 2. Take screenshot
    const screenshotFileName = `naver_screenshot_${i + 1}.png`; // This is used for the final filename
    const params = JSON.stringify({
      method: "POST",
      path: "/screenshot",
      query: { profile: "openclaw" },
      body: {
        fullPage: false, // Capture only viewport
        type: "png",
      },
    });
    const screenshotOutput = await runCommand(
      "pnpm",
      ["openclaw", "gateway", "call", "browser.request", "--params", params],
      `${i + 1}번째 스크린샷 캡처`,
    );
    console.log(`[스크린샷 결과] ${i + 1}번째 스크린샷 출력:`, String(screenshotOutput)); // 한글 로그

    try {
      const outputJson = JSON.parse(String(screenshotOutput));
      const savedImagePath = outputJson.path; // This is where Openclaw saved it

      const finalImagePath = path.join(finalScreenshotDestinationDir, screenshotFileName);

      await fs.rename(savedImagePath, finalImagePath); // Move the file
      console.log(`[저장 완료] 스크린샷이 "${finalImagePath}"에 저장되었습니다.`);
    } catch (jsonError) {
      console.error(
        `[오류] 스크린샷 출력 JSON 파싱 실패 또는 파일 이동 실패: ${String(jsonError)}`,
      );
      console.error(`[원시 출력] ${String(screenshotOutput)}`);
    }

    // 3. Scroll down (if not the last iteration)
    if (i < numScrolls) {
      await runCommand(
        "pnpm",
        ["openclaw", "browser", "evaluate", "--fn", scrollAmount],
        `${i + 1}번째 페이지 스크롤`,
      );
      await new Promise((resolve) => setTimeout(resolve, 1000)); // 스크롤 후 1초 대기
    }
  }
  console.log(
    `[작업 완료] 스크롤 및 캡처 작업이 완료되었습니다. 스크린샷은 "${finalScreenshotDestinationDir}" 경로에 저장되었습니다.`,
  ); // 한글 로그
}

void scrollAndCapture();
