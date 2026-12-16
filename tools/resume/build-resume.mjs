// tools/resume/resume.html(범용본)을 files/최지환_가로이력서.pdf 로 인쇄합니다. 에피드게임즈 제출본은 resume-epidgames.html.
// 사용: node tools/resume/build-resume.mjs   (Chrome 또는 Edge 필요, 웹 폰트를 받으려면 인터넷 연결 필요)
// 출력은 약 15MB입니다. 2.5MB로 줄이려면 PyMuPDF로 이미지를 다시 압축합니다:
//   python -c "import pymupdf,sys;d=pymupdf.open(sys.argv[1]);d.rewrite_images(dpi_threshold=200,dpi_target=170,quality=82);d.save(sys.argv[2],garbage=4,deflate=True)" in.pdf out.pdf
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const out = path.join(root, "files", "최지환_가로이력서.pdf");
const browser = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((p) => p && existsSync(p));
if (!browser) throw new Error("Chrome/Edge를 찾지 못했습니다. CHROME 환경 변수로 경로를 지정하세요.");

execFileSync(browser, [
  "--headless=new",
  "--no-pdf-header-footer",
  "--virtual-time-budget=15000",
  `--print-to-pdf=${out}`,
  pathToFileURL(path.join(here, "resume.html")).href,
], { stdio: "inherit" });
console.log("PDF 생성:", out);
