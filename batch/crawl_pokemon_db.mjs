import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os"; // 스크린샷 경로 파싱을 위해 추가
import path from "node:path";
import { execa } from "execa";

const BASE_DEST_DIR = "/Users/song/git-repo/tcg_card_db/captures/crawling/pocketmon";
const PROGRESS_FILE = path.join(BASE_DEST_DIR, ".progress"); // 진행 상황 저장용 파일

const TOTAL_PAGES = 439; // 목표 페이지 수

// 실행 인자 확인 (--overwrite가 있으면 덮어쓰기, 없으면 스킵)
const args = process.argv.slice(2);
const IS_OVERWRITE_MODE = args.includes("--overwrite");

async function runCommand(command, args = [], description, expectJsonOutput = false) {
  const _fullCommandString = `${command} ${args.join(" ")}`;
  console.log(`\n[실행] ${description}`);

  try {
    const { stdout, stderr: _stderr } = await execa(command, args, {
      cwd: "/Users/song/git-repo/openclaw",
    });
    if (expectJsonOutput) {
      const lines = String(stdout)
        .split("\n")
        .filter((line) => !line.startsWith(">") && !line.startsWith("node ") && line.trim() !== "");
      let jsonCandidate = lines[lines.length - 1];

      if (jsonCandidate) {
        if (jsonCandidate.startsWith('"') && jsonCandidate.endsWith('"')) {
          jsonCandidate = jsonCandidate.substring(1, jsonCandidate.length - 1);
        }
        jsonCandidate = jsonCandidate.replace(/\\"/g, '"');
        try {
          return JSON.parse(jsonCandidate);
        } catch (_parseError) {
          console.warn(`\n[경고] JSON 파싱 실패: ${String(_parseError)}`);
          return null;
        }
      }
    }
    return String(stdout);
  } catch (error) {
    console.error(`\n[오류] 명령 실패 (${description}): ${String(error)}`);
    return null;
  }
}

// 이미지 다이렉트 다운로드
async function downloadImage(url, filepath) {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP 상태 오류: ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.writeFile(filepath, buffer);
    return true;
  } catch (error) {
    console.error(`\n[오류] 이미지 다운로드 실패 (${url}): ${String(error)}`);
    return false;
  }
}

// [중요] 디렉토리명 정제 및 '스마트' 중복 검사 로직
function getTargetDirectory(cardData) {
  const safeName = (cardData.card_name || "Unknown")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, "_");
  const safeNum = (cardData.card_number || "000").replace(/[^a-zA-Z0-9_-]/g, "");

  let baseDir = path.join(BASE_DEST_DIR, safeName, safeNum);
  let targetDir = baseDir;
  let idx = 0;

  // 디렉토리가 존재할 경우, '이전에 스크래핑하다 멈춘 동일한 카드'인지 '동명이인의 다른 카드'인지 검사
  while (fsSync.existsSync(targetDir)) {
    const expMark = cardData.expansion_mark || "UnkExp";
    const evoStage = cardData.evolution_stage || "UnkEvo";
    const regMark = cardData.regulation_mark || "UnkReg";
    const rawFileName = `${expMark}_${safeName}_${evoStage}_${regMark}_${safeNum}`;
    const safeBaseName = rawFileName.replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, "_");

    const jsonPath = path.join(targetDir, `${safeBaseName}.json`);

    // JSON 파일이 존재하면 읽어서 URL 비교
    if (fsSync.existsSync(jsonPath)) {
      try {
        const existingData = JSON.parse(fsSync.readFileSync(jsonPath, "utf8"));
        // 이미지 URL이 같다면 완전히 동일한 카드이므로 이 폴더를 재사용 (덮어쓰기나 스킵 판단용)
        if (existingData.image_url === cardData.image_url) {
          break;
        }
      } catch {} // 🚨 [수정 1] ESLint 경고 해결: 사용하지 않는 에러 변수 생략 🚨
    } else {
      // 폴더만 있고 JSON이 없으면 크래시된 폴더일 확률이 높으므로 재사용
      break;
    }

    // 내용이 다른 카드라면 001, 002 번호를 붙여 새 폴더 탐색
    idx++;
    targetDir = path.join(baseDir, String(idx).padStart(3, "0"));
  }
  return targetDir;
}

// ============================================================================
// [브라우저 내부 실행용 파싱 함수 1: 목록 URL 추출]
// ============================================================================
function extractUrls() {
  const regex = new RegExp("/0*([0-9]+)_");
  return Array.from(document.querySelectorAll(".SearchResultList-box .List_item a"))
    .map((a) => {
      const img = a.querySelector("img");
      const match = img ? (img.getAttribute("data-src") || img.src).match(regex) : null;
      return match
        ? "https://www.pokemon-card.com/card-search/details.php/card/" + match[1] + "/regu/all"
        : null;
    })
    .filter((url) => url !== null);
}

// ============================================================================
// [브라우저 내부 실행용 파싱 함수 2: 상세 데이터 추출]
// * 분석 기준 HTML: /Users/song/git-repo/tcg_card_db/captures/crawling/2026-03-08/pokemon_card_50090.html
// 🚨 [주의: 스코프 고립의 원칙 (Scope Isolation)] 🚨
// ============================================================================
function extractCardData() {
  const safeText = (sel) =>
    document.querySelector(sel) ? document.querySelector(sel).innerText.trim() : null;
  const safeAttr = (sel, attr) =>
    document.querySelector(sel) ? document.querySelector(sel).getAttribute(attr) : null;

  const data = {};

  // 1. 진화 단계
  data.evolution_stage = safeText(".TopInfo .type");

  // 2 & 3. 진화 전 이미지 참조 및 조건
  const evOn = document.querySelector(".evolution.ev_on");
  if (evOn && evOn.nextElementSibling && evOn.nextElementSibling.classList.contains("ev_off")) {
    data.pre_evolution_image_ref = evOn.nextElementSibling.innerText.trim();
    data.evolution_condition = data.pre_evolution_image_ref + "から進化";
  } else {
    data.pre_evolution_image_ref = null;
    data.evolution_condition = null;
  }

  // 4. 카드 이름
  data.card_name = safeText("h1.Heading1");

  // 5. 체력 (HP)
  const hpText = safeText(".hp-num");
  data.hp = hpText ? parseInt(hpText, 10) : null;

  // 6. 속성 아이콘
  const typeSpan = document.querySelector(".td-r .icon");
  data.element_type = typeSpan ? typeSpan.className.replace("icon", "").trim() : null;

  // 7. 메인 일러스트 설명 (LLM 처리용 빈 공간)
  data.artwork_description = null;

  // 8. 도감 정보 (텍스트 묶음)
  const pokedexBox = document.querySelector(".card.Text-fjalla");
  if (pokedexBox) {
    const h4 = pokedexBox.querySelector("h4");
    const p = pokedexBox.querySelector("p");
    data.pokedex_specs = (h4 ? h4.innerText.trim() : "") + " " + (p ? p.innerText.trim() : "");
  } else {
    data.pokedex_specs = null;
  }

  // 9~12. 첫 번째 기술 정보
  data.attack_1_cost = [];
  data.attack_1_name = null;
  data.attack_1_damage = null;
  data.attack_1_effect = null;

  const wazaHeader = Array.from(document.querySelectorAll("h2")).find((el) =>
    el.innerText.includes("ワザ"),
  );
  if (
    wazaHeader &&
    wazaHeader.nextElementSibling &&
    wazaHeader.nextElementSibling.tagName === "H4"
  ) {
    const atkNameEl = wazaHeader.nextElementSibling;
    const icons = atkNameEl.querySelectorAll(".icon");
    icons.forEach((i) => data.attack_1_cost.push(i.className.replace("icon", "").trim()));

    const dmgEl = atkNameEl.querySelector(".f_right");
    data.attack_1_damage = dmgEl ? dmgEl.innerText.trim() : null;

    let atkName = atkNameEl.innerText;
    if (dmgEl) {
      atkName = atkName.replace(dmgEl.innerText, "");
    }
    data.attack_1_name = atkName.trim();

    if (atkNameEl.nextElementSibling && atkNameEl.nextElementSibling.tagName === "P") {
      data.attack_1_effect = atkNameEl.nextElementSibling.innerText.trim();
    }
  }

  // 13~15. 약점, 저항력, 후퇴비용
  const trs = document.querySelectorAll("table tr");
  if (trs.length > 1) {
    const tds = trs[1].querySelectorAll("td");
    if (tds[0]) {
      data.weakness = tds[0].innerText.trim();
    }
    if (tds[1]) {
      data.resistance = tds[1].innerText.trim();
    }
    if (tds[2]) {
      data.retreat_cost = tds[2].querySelectorAll(".icon").length;
    }
  }

  // 16. 일러스트레이터
  data.illustrator = safeText(".author a");

  // 17~19. 레귤레이션 마크, 카드번호
  const subtextEl = document.querySelector(".subtext");
  if (subtextEl) {
    const regImg = subtextEl.querySelector("img.img-regulation");
    data.regulation_mark = regImg ? regImg.getAttribute("alt") : null;
    const textParts = subtextEl.innerText.split("/");
    if (textParts.length === 2) {
      data.card_number = textParts[0].replace(/[^0-9]/g, "").trim();
    }
  }

  // 18. (수정) 확장팩 이름 및 상세 URL 파싱
  const expansionEl = document.querySelector(".SubSection .List_item a");
  if (expansionEl) {
    data.expansion_mark = expansionEl.innerText.trim();
    data.expansion_url = expansionEl.getAttribute("href")
      ? "https://www.pokemon-card.com" + expansionEl.getAttribute("href")
      : null;
  } else {
    data.expansion_mark = null;
    data.expansion_url = null;
  }

  // 20. 플레이버 텍스트
  const flavorEl = document.querySelector(".card.Text-fjalla hr");
  if (flavorEl && flavorEl.nextElementSibling) {
    data.flavor_text = flavorEl.nextElementSibling.innerText.trim();
  }

  // 21. 저작권
  data.copyright = safeText(".Footer_information p");

  // 22. 포켓몬 카드 이미지 URL
  const imgUrl = safeAttr(".LeftBox img.fit", "src");
  data.image_url = imgUrl ? "https://www.pokemon-card.com" + imgUrl : null;

  // 23. 전체 진화 트리 배열 파싱
  data.evolution_chain = [];
  const evolutionNodes = document.querySelectorAll(".evolution");
  evolutionNodes.forEach((node) => {
    const nameNode = node.querySelector("a");
    if (nameNode) {
      data.evolution_chain.push({
        name: nameNode.innerText.trim(),
        is_current: node.classList.contains("ev_on"),
        url: nameNode.getAttribute("href")
          ? "https://www.pokemon-card.com" + nameNode.getAttribute("href")
          : null,
      });
    }
  });

  return data;
}

// ----------------------------------------------------------------------------
// 추출 함수들을 즉시 실행 함수(IIFE) 문자열로 변환하여 Openclaw에 전달합니다.
// ----------------------------------------------------------------------------
const getUrlsScript = `JSON.stringify((${extractUrls.toString()})())`;
const detailPageEvaluateScript = `JSON.stringify((${extractCardData.toString()})())`;

// ============================================================================
// 메인 스크래핑 프로세스
// ============================================================================
async function main() {
  // [추가] 이어하기를 위한 시작 페이지 파악
  await fs.mkdir(BASE_DEST_DIR, { recursive: true });
  let startPage = 1;
  try {
    if (fsSync.existsSync(PROGRESS_FILE)) {
      const savedProgress = fsSync.readFileSync(PROGRESS_FILE, "utf8");
      startPage = parseInt(savedProgress.trim(), 10) || 1;
      console.log(`\n========================================`);
      console.log(`💾 [진행 상황 복구] ${startPage} 페이지부터 이어하기를 시작합니다.`);
      console.log(`========================================`);
    }
  } catch {} // 🚨 [수정 2] ESLint 경고 해결: 사용하지 않는 에러 변수 생략 🚨

  for (let page = startPage; page <= TOTAL_PAGES; page++) {
    // 현재 처리 중인 페이지 기록 (스크립트 크래시 대비)
    fsSync.writeFileSync(PROGRESS_FILE, String(page), "utf8");

    console.log(`\n========================================`);
    console.log(`[페이지 이동] ${page} / ${TOTAL_PAGES} 페이지 스크래핑 시작`);
    console.log(`========================================`);

    const searchUrl = `https://www.pokemon-card.com/card-search/index.php?keyword=&se_ta=pokemon&regulation_sidebar_form=all&sc_hp_s=&sc_hp_e=&sc_run_away_s=0&sc_run_away_e=&pg=&illust=&sm_and_keyword=true&page=${page}`;

    // 1. 목록 페이지 접근
    await runCommand(
      "pnpm",
      ["openclaw", "browser", "navigate", searchUrl],
      `목록 ${page}페이지 로딩`,
    );
    await new Promise((r) => setTimeout(r, 5000));

    // 2. URL 추출
    const cardUrls = await runCommand(
      "pnpm",
      ["openclaw", "browser", "evaluate", "--fn", getUrlsScript],
      "카드 상세 URL 배열 추출",
      true,
    );

    if (!cardUrls || !Array.isArray(cardUrls) || cardUrls.length === 0) {
      console.error(
        `\n[오류] 페이지 ${page}에서 URL을 찾을 수 없거나 데이터가 비어있습니다. 건너뜁니다.`,
      );
      continue;
    }

    console.log(`[확인] 페이지 ${page}에서 총 ${cardUrls.length}개의 포켓몬 카드 발견.`);

    // 3. 개별 상세 페이지 순차적 진입 및 데이터/이미지 로컬 저장
    for (const [index, url] of cardUrls.entries()) {
      console.log(`\n  -> [진행률 ${index + 1}/${cardUrls.length}] 상세 정보 파싱 중...`);
      await runCommand("pnpm", ["openclaw", "browser", "navigate", url], `상세 페이지 렌더링`);
      await new Promise((r) => setTimeout(r, 3000));

      const cardData = await runCommand(
        "pnpm",
        ["openclaw", "browser", "evaluate", "--fn", detailPageEvaluateScript],
        "DOM 데이터 추출",
        true,
      );

      if (!cardData || !cardData.card_name) {
        console.warn(`  -> [경고] 데이터 파싱에 실패했습니다. (URL: ${url})`);
        continue;
      }

      // 로컬 디렉토리 설정 및 파일명 규격화
      const targetDir = getTargetDirectory(cardData);
      await fs.mkdir(targetDir, { recursive: true });

      const expMark = cardData.expansion_mark || "UnkExp";
      const cardName = cardData.card_name || "UnkName";
      const evoStage = cardData.evolution_stage || "UnkEvo";
      const regMark = cardData.regulation_mark || "UnkReg";
      const cardNum = cardData.card_number || "UnkNum";

      const rawFileName = `${expMark}_${cardName}_${evoStage}_${regMark}_${cardNum}`;
      const safeBaseName = rawFileName.replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, "_");

      const jsonPath = path.join(targetDir, `${safeBaseName}.json`);
      const imgPath = path.join(targetDir, `${safeBaseName}.jpg`);
      const screenPath = path.join(targetDir, `screen_${safeBaseName}.jpg`);

      // [추가] 스킵 / 덮어쓰기 논리 처리
      if (!IS_OVERWRITE_MODE) {
        if (
          fsSync.existsSync(jsonPath) &&
          fsSync.existsSync(imgPath) &&
          fsSync.existsSync(screenPath)
        ) {
          console.log(`  ⏩ [스킵] 이미 모든 파일이 존재합니다: ${safeBaseName}`);
          continue;
        }
      }

      // 파일 저장 진행
      try {
        await fs.writeFile(jsonPath, JSON.stringify(cardData, null, 2), "utf8");

        if (cardData.image_url) {
          await downloadImage(cardData.image_url, imgPath);
        }

        // [추가] 전체 페이지 스크린샷 캡처
        const screenshotOutput = await runCommand(
          "pnpm",
          ["openclaw", "browser", "screenshot", "--full-page", "--type", "jpeg"],
          `상세 페이지 전체 스크린샷 촬영`,
          false,
        );

        let savedImagePath = String(screenshotOutput).trim();
        const screenLines = savedImagePath.split("\n");
        savedImagePath = screenLines[screenLines.length - 1].trim();

        if (savedImagePath.startsWith('"') && savedImagePath.endsWith('"')) {
          savedImagePath = savedImagePath.substring(1, savedImagePath.length - 1);
        }
        if (savedImagePath.startsWith("MEDIA:")) {
          savedImagePath = savedImagePath.substring(6);
        }
        savedImagePath = savedImagePath.replace(/^~/, os.homedir());

        try {
          await fs.access(savedImagePath);
          await fs.rename(savedImagePath, screenPath);
          console.log(`  ✅ [저장 성공] JSON, 원본 이미지, 스크린샷 캡처 완료 (${targetDir})`);
        } catch (screenError) {
          console.warn(`  ⚠️ [경고] 스크린샷 파일 이동 실패: ${String(screenError)}`);
        }
      } catch (fileError) {
        console.error(`  -> [오류] 파일 저장 중 문제 발생: ${String(fileError)}`);
      }
    }
  }

  // 성공적으로 439페이지까지 완료하면 progress 파일 삭제
  if (fsSync.existsSync(PROGRESS_FILE)) {
    fsSync.unlinkSync(PROGRESS_FILE);
  }
  console.log(`\n🎉 1~${TOTAL_PAGES}페이지 전체 포켓몬 카드 크롤링이 종료되었습니다!`);
}

void main();
