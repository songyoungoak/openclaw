import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execa } from "execa";

// Dynamically generate date-based subdirectory
const today = new Date();
const year = today.getFullYear();
const month = String(today.getMonth() + 1).padStart(2, "0"); // Months are 0-indexed
const day = String(today.getDate()).padStart(2, "0");
const dateSubdir = `캡쳐일(${year}-${month}-${day})`;

const baseDestinationDir = "/Users/song/git-repo/tcg_card_db/captures/pokemon";
const finalScreenshotDestinationDir = path.join(baseDestinationDir, dateSubdir);

async function runCommand(command, args = [], description, expectJsonOutput = false) {
  const fullCommandString = `${command} ${args.join(" ")}`;
  console.log(`\n[실행 중] 명령: ${description}`);

  try {
    const { stdout, stderr } = await execa(command, args, { cwd: "/Users/song/git-repo/openclaw" });

    if (stdout) {
      console.log(`[명령 출력] stdout:\n${String(stdout)}`);
    }
    if (stderr) {
      console.error(`[명령 오류] stderr:\n${String(stderr)}`);
    }

    if (expectJsonOutput) {
      const relevantOutputLines = String(stdout)
        .split("\n")
        .filter(
          (line) =>
            !line.startsWith(">") &&
            !line.startsWith("node scripts/run-node.mjs") &&
            line.trim() !== "",
        );
      let jsonCandidate = relevantOutputLines[relevantOutputLines.length - 1];

      if (jsonCandidate) {
        // openclaw가 출력한 결과물 양끝의 따옴표 제거
        if (jsonCandidate.startsWith('"') && jsonCandidate.endsWith('"')) {
          jsonCandidate = jsonCandidate.substring(1, jsonCandidate.length - 1);
        }
        // 내부의 이스케이프된 따옴표(\") 복원
        jsonCandidate = jsonCandidate.replace(/\\"/g, '"');

        try {
          return JSON.parse(jsonCandidate);
        } catch (parseError) {
          // [해결] parseError를 명시적으로 String() 처리
          console.warn(
            `[경고] JSON 파싱 실패 (${String(parseError)}). 원시 출력: ${String(stdout)}`,
          );
          return stdout;
        }
      } else {
        console.warn(`[경고] 파싱할 JSON을 찾을 수 없음. 원시 출력: ${String(stdout)}`);
        return stdout;
      }
    }
    return stdout;
  } catch (error) {
    // [해결] error를 명시적으로 String() 처리
    console.error(`[명령 실패] '${fullCommandString}' 실행 중 오류: ${String(error)}`);
    throw error;
  }
}

async function scrollAndCapture() {
  const url =
    "https://www.pokemon-card.com/card-search/index.php?keyword=&se_ta=pokemon&regulation_sidebar_form=all&sc_hp_s=&sc_run_away_s=0&sc_run_away_e=&pg=&illust=&sm_and_keyword=true&page=1";

  await fs.mkdir(finalScreenshotDestinationDir, { recursive: true });

  // 1. 메인 검색 페이지로 이동
  await runCommand("pnpm", ["openclaw", "browser", "navigate", url], `메인 페이지 로딩`);
  await new Promise((resolve) => setTimeout(resolve, 5000));

  // 2. 이미지 요소 식별 및 고유 ID 추출
  const evaluateScript = `JSON.stringify(
    Array.from(document.querySelectorAll('.SearchResultList-box .List_item a')).map(anchor => {
      const img = anchor.querySelector('img');
      if (!img) return null;
      
      const imgSrc = img ? (img.getAttribute('data-src') || img.src) : null;
      const cardName = img.getAttribute('alt') || 'Unknown';
      
      // /050085_P_BIDORU.jpg 와 같은 패턴에서 앞의 숫자(고유번호)만 추출
      const match = imgSrc ? imgSrc.match(/\\/[0]*([0-9]+)_/) : null;
      const cardId = match ? match[1] : null;

      if (!cardId) return null;

      return {
          cardId: cardId,
          cardName: cardName,
          detailPageUrl: 'https://www.pokemon-card.com/card-search/details.php/card/' + cardId + '/regu/all'
      };
    }).filter(item => item !== null)
  )`;

  const imageElementsOutput = await runCommand(
    "pnpm",
    ["openclaw", "browser", "evaluate", "--fn", evaluateScript],
    `카드 고유 번호 및 정보 추출`,
    true,
  );

  let imageElements = [];
  try {
    if (typeof imageElementsOutput === "string") {
      let jsonString = imageElementsOutput.trim();
      if (jsonString.startsWith('"') && jsonString.endsWith('"')) {
        jsonString = jsonString.substring(1, jsonString.length - 1);
      }
      imageElements = JSON.parse(jsonString);
    } else {
      imageElements = imageElementsOutput;
    }

    console.log(`[분석 완료] 총 ${imageElements.length}개의 카드를 찾았습니다.`);
  } catch (e) {
    // [해결] e를 명시적으로 String() 처리
    console.error(`[오류] 데이터 파싱 실패: ${String(e)}`);
    return;
  }

  // 3. 상세 페이지 다이렉트 캡처 루프
  for (const [index, card] of imageElements.entries()) {
    console.log(
      `\n[진행률 ${index + 1}/${imageElements.length}] ${card.cardName} (ID: ${card.cardId}) 캡처 준비...`,
    );

    // 상세 페이지 직접 이동
    await runCommand(
      "pnpm",
      ["openclaw", "browser", "navigate", card.detailPageUrl],
      `상세 페이지 이동`,
    );
    await new Promise((resolve) => setTimeout(resolve, 3000)); // 페이지 렌더링 대기

    // 이름에 사용할 수 없는 특수문자 제거
    const safeCardName = card.cardName.replace(/[^a-zA-Z0-9가-힣_-]/g, "");
    const captureFileName = `${safeCardName}_${card.cardId}.png`;
    const finalCapturePath = path.join(finalScreenshotDestinationDir, captureFileName);

    const screenshotOutput = await runCommand(
      "pnpm",
      ["openclaw", "browser", "screenshot", "--full-page", "--type", "png"],
      `상세 페이지 스크린샷 촬영`,
      false,
    );

    // 경로 추출 및 정리
    let savedImagePath = String(screenshotOutput).trim();
    const lines = savedImagePath.split("\n");
    savedImagePath = lines[lines.length - 1].trim();

    if (savedImagePath.startsWith('"') && savedImagePath.endsWith('"')) {
      savedImagePath = savedImagePath.substring(1, savedImagePath.length - 1);
    }
    if (savedImagePath.startsWith("MEDIA:")) {
      savedImagePath = savedImagePath.substring(6);
    }
    savedImagePath = savedImagePath.replace(/^~/, os.homedir());

    // 파일 확인 및 이동
    try {
      await fs.access(savedImagePath);
      await fs.rename(savedImagePath, finalCapturePath);
      console.log(`[저장 완료] 💾 ${captureFileName}`);
    } catch (error) {
      // [해결] error를 명시적으로 String() 처리
      console.error(
        `[오류] 스크린샷 파일 이동 실패 (경로: ${savedImagePath}, 원인: ${String(error)})`,
      );
    }
  }

  console.log(`\n🎉 모든 작업이 성공적으로 완료되었습니다!`);
}

void scrollAndCapture();
