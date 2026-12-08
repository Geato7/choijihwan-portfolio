// content.json -> 사이트 HTML 로 바꾸는 템플릿.
// Node(build.mjs)와 브라우저(admin 에디터 미리보기)에서 똑같이 쓰인다.
// 이 파일을 고치면 사이트의 "구조"가 바뀐다. 글 내용만 바꿀 거라면 content.json을 고칠 것.
//
// 사이트는 여러 장으로 나뉜다. 헤더 메뉴는 이 네 갈래만 보여준다.
//   index.html            소개
//   projects.html         프로젝트 목차(카드)
//   projects/<id>.html    프로젝트 하나
//   notes.html            기획 노트
//   contact.html          연락처

import { analyticsScript } from "./analytics.js";
import { gameCss, gameMarkup, gameScript } from "./game.js";

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const attr = (v) => esc(v);
const ICONS = {
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6.5 8-6.5s8 2.5 8 6.5"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  note:'<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h6"/>',
  pad:'<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="16" cy="11.5" r=".8"/><circle cx="18" cy="14" r=".8"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  up:'<path d="M12 19V5M5 12l7-7 7 7"/>',
  down:'<path d="M12 5v14M5 12l7 7 7-7"/>',
  arrow:'<path d="M7 17 17 7M8 7h9v9"/>',
  file:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 14h6M9 18h4"/>',
  tools:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  school:'<path d="M22 9 12 4 2 9l10 5 10-5z"/><path d="M6 11v5c3.5 2.5 8.5 2.5 12 0v-5M22 9v5"/>',
  wide:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 10h6M6 14h9"/>',
};
const ico = (name) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
const YT_ICON = '<svg class="ico ico-yt" viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="#ff0033"/><path d="M10 8.8v6.4l5.5-3.2z" fill="#fff"/></svg>';
// 본문 링크와 버튼 끝의 화살표 글자를 아이콘으로 바꾼다
const arrowsToIcons = (html) => html
  .replace(/\s*↗(?=\s*<\/(a|button)>)/g, ico("arrow"))
  .replace(/\s*↓(?=\s*<\/(a|button)>)/g, ico("down"))
  .replace(/\s*↑(?=\s*<\/(a|button)>)/g, ico("up"));

// 비어 있는 항목은 렌더하지 않는다 (에디터에서 지우면 사이트에서도 사라지도록)
const has = (v) => Array.isArray(v) ? v.length > 0 : !!v;

// projects/ 안의 페이지는 한 단계 깊으므로 상대 경로 앞에 ../ 가 붙는다.
// 절대 주소, 앵커, mailto, tel 은 그대로 둔다.
function resolve(href, prefix) {
  const v = String(href ?? "");
  if (!prefix || !v) return v;
  if (/^(https?:)?\/\//i.test(v) || /^(#|mailto:|tel:|\/)/.test(v)) return v;
  return prefix + v;
}

function btn(b, prefix) {
  const cls = b.style === "primary" ? "btn btn-primary" : "btn btn-outline";
  const target = b.newTab ? ' target="_blank" rel="noopener"' : "";
  return `<a class="${cls}" href="${attr(resolve(b.href, prefix))}"${target}>${esc(b.label)}</a>`;
}

function buttonRow(buttons, prefix) {
  if (!has(buttons)) return "";
  return `      <div class="cta-row">
${buttons.map((b) => "        " + btn(b, prefix)).join("\n")}
      </div>`;
}

function myPart(mp) {
  if (!mp || !has(mp.heading)) return "";
  const bullets = (mp.bullets || [])
    .filter((b) => has(b.strong) || has(b.text))
    .map((b) => `          <li>${has(b.strong) ? `<b>${esc(b.strong)}</b>` : ""}${esc(b.text)}</li>`)
    .join("\n");
  return `      <div class="my-part">
        <div class="mp-label">MY PART</div>
        <h3>${esc(mp.heading)}</h3>
${has(mp.intro) ? `        <p>${esc(mp.intro)}</p>\n` : ""}${bullets ? `        <ul>\n${bullets}\n        </ul>\n` : ""}      </div>`;
}

function gallery(items, fit, prefix) {
  if (!has(items)) return "";
  // 와이어프레임처럼 잘리면 안 되는 문서형 이미지는 fit="contain" 으로 통째로 보여준다
  // contain = 정해진 칸 안에 통째로, natural = 이미지 원본 비율 그대로
  const cls = fit === "contain" ? "gallery gallery-fit"
    : fit === "natural" ? "gallery gallery-natural"
    : "gallery";
  const figs = items
    .map(
      (g) => `        <figure>
          <img src="${attr(resolve(g.src, prefix))}" alt="${attr(g.alt)}" loading="lazy">
${has(g.caption) ? `          <figcaption>${esc(g.caption)}</figcaption>\n` : ""}        </figure>`
    )
    .join("\n");
  return `      <div class="${cls}">
${figs}
      </div>`;
}

function wideShot(w, prefix) {
  if (!w || !has(w.src)) return "";
  return `      <figure class="wide-shot">
        <img src="${attr(resolve(w.src, prefix))}" alt="${attr(w.alt)}" loading="lazy">
${has(w.caption) ? `        <figcaption>${esc(w.caption)}</figcaption>\n` : ""}      </figure>`;
}

function stats(items) {
  if (!has(items)) return "";
  const cells = items
    .map((s) => `        <div class="stat"><div class="num">${esc(s.num)}</div><div class="lbl">${esc(s.label)}</div></div>`)
    .join("\n");
  return `      <div class="stat-row">
${cells}
      </div>`;
}

function videos(items) {
  if (!has(items)) return "";
  const boxes = items
    .map(
      (v) => `        <div class="video-box">
          <div class="ratio"><iframe src="https://www.youtube-nocookie.com/embed/${attr(v.youtubeId)}" title="${attr(v.title || v.label)}" allowfullscreen loading="lazy"></iframe></div>
          <div class="video-label">${esc(v.label)}</div>
        </div>`
    )
    .join("\n");
  return `      <div class="video-row">
${boxes}
      </div>`;
}

function details(items) {
  if (!has(items)) return "";
  const rows = items
    .map(
      (d) => `        <div class="detail-row">
          <dt>${esc(d.term)}</dt>
          <dd>${esc(d.desc)}</dd>
        </div>`
    )
    .join("\n");
  return `      <div class="detail-list">
${rows}
      </div>`;
}

function table(t) {
  if (!t || !has(t.headers)) return "";
  const head = t.headers.map((h) => `<th>${esc(h)}</th>`).join("");
  const body = (t.rows || [])
    .map((r) => `          <tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
    .join("\n");
  // 좁은 화면에서 열이 뭉개지지 않도록 스크롤 컨테이너로 감싼다
  return `      <div class="table-wrap">
        <table class="price-table">
          <thead>
            <tr>${head}</tr>
          </thead>
          <tbody>
${body}
          </tbody>
        </table>
      </div>`;
}

const DEFAULT_BLOCKS = ["myPart", "gallery", "wideShot", "stats", "videos", "details", "table", "buttons"];

// 케이스 스터디 맨 위 3줄 요약 — 문제 → 결정 → 결과. 훑어보는 사람용.
function caseSummary(cs) {
  if (!cs || !(has(cs.problem) || has(cs.decision) || has(cs.result))) return "";
  const row = (label, text) => (has(text)
    ? `        <div class="case-row"><span class="case-label">${esc(label)}</span><p>${esc(text)}</p></div>`
    : "");
  return `      <div class="case-summary">
${[row("문제", cs.problem), row("결정", cs.decision), row("결과", cs.result)].filter(Boolean).join("\n")}
      </div>`;
}

// 프로젝트가 어떤 역량 카테고리에 드는지 칩으로 보인다 (콘텐츠 기획과 시스템 기획 등).
// 채용 담당자가 상세 첫 화면에서 역량을 바로 잡게 하려는 것. 첫 화면 태그와 같은 .tag 를 쓴다.
function capTags(tags) {
  const list = (tags || []).filter(has);
  if (!list.length) return "";
  return `        <div class="tags section-tags">\n` +
    list.map((t) => `          <span class="tag">${esc(t)}</span>`).join("\n") +
    `\n        </div>\n`;
}

function project(p, featuredLabel, prefix) {
  const renderers = {
    myPart: () => myPart(p.myPart),
    gallery: () => gallery(p.gallery, p.galleryFit, prefix),
    wideShot: () => wideShot(p.wideShot, prefix),
    stats: () => stats(p.stats),
    videos: () => videos(p.videos),
    details: () => details(p.details),
    table: () => table(p.table),
    buttons: () => buttonRow(p.buttons, prefix),
  };
  const order = has(p.blocks) ? p.blocks : DEFAULT_BLOCKS;
  const body = order
    .map((key) => (renderers[key] ? renderers[key]() : ""))
    .filter(Boolean)
    .join("\n\n");

  const subtitle = has(p.titleSub)
    ? ` <span style="color:var(--text-faint); font-weight:400; font-size:0.55em;">${esc(p.titleSub)}</span>`
    : "";

  const numLine = has(p.num) || has(p.date)
    ? `        <div class="section-num">${esc(p.num)}${has(p.num) && has(p.date) ? " | " : ""}${has(p.date) ? `<span class="section-date">${esc(p.date)}</span>` : ""}</div>\n`
    : "";
  // featured 로 지정한 프로젝트에는 배지와 외곽선이 붙는다
  const badge = p.featured && has(featuredLabel)
    ? `        <div class="featured-badge">${esc(featuredLabel)}</div>\n`
    : "";

  return `  <!-- ${esc(p.id).toUpperCase()} -->
  <section class="project reveal${p.featured ? " project--featured" : ""}" id="${attr(p.id)}">
    <div class="wrap">
      <div class="section-head">
${badge}${numLine}        <h2>${esc(p.title)}${subtitle}</h2>
${has(p.role) ? `        <div class="role">${esc(p.role)}</div>\n` : ""}${has(p.lead) ? `        <p class="section-lead">${esc(p.lead)}</p>\n` : ""}${capTags(p.capTags)}      </div>

${caseSummary(p.caseSummary)}

${body}
    </div>
  </section>`;
}

// 프로젝트 상세 페이지 맨 아래 — 목록으로 돌아가거나 앞뒤 프로젝트로 넘어간다.
// 앞뒤는 목록에 보이는 프로젝트끼리만 잇는다. 목록에서 뺀 프로젝트(unlisted)는
// 이 줄에 끼지 않으므로 앞뒤 칸이 비고 '전체 보기' 만 남는다.
function pager(projects, current, indexLabel) {
  const row = listed(projects);
  const idx = row.findIndex((p) => p.id === current.id);
  const prev = idx < 0 ? undefined : row[idx - 1];
  const next = idx < 0 ? undefined : row[idx + 1];
  const link = (p, dir, label) =>
    `        <a class="pager-link pager-${dir}" href="${attr(p.id)}.html">
          <span class="pager-dir">${esc(label)}</span>
          <span class="pager-title">${esc(p.title)}</span>
        </a>`;
  return `  <nav class="pager-sec reveal" aria-label="프로젝트 이동">
    <div class="wrap">
      <a class="pager-index" href="../projects.html">← ${esc(indexLabel)} 전체 보기</a>
      <div class="pager-row">
${prev ? link(prev, "prev", "이전") : `        <span class="pager-link pager-empty"></span>`}
${next ? link(next, "next", "다음") : `        <span class="pager-link pager-empty"></span>`}
      </div>
    </div>
  </nav>`;
}

// 기획 노트 — 월별로 묶은 타임라인. 위쪽 칩으로 분류를 걸러 볼 수 있다.
function devlogEntry(e, prefix, id) {
  const excerpt = String(e.retro || "").split("\n")[0];
  return `<article class="devlog-entry note-card" id="${attr(id)}" data-tag="${attr(e.project || "")}" data-cat="${attr(e.category || "")}" data-genre="${attr(e.genre || "공통 기획 / 제작")}">
    <div class="note-card-top"><span class="note-genre">${esc(e.genre || "공통 기획 / 제작")}</span><time>${esc(e.date)}</time></div>
    <span class="note-project">${esc([e.project, e.category].filter(has).join(" | "))}</span><h3 class="devlog-title">${esc(e.title)}</h3><p class="note-excerpt">${esc(excerpt)}</p>
    ${has(e.retro) ? `<details class="note-details"><summary>기획 과정 읽기 <span>＋</span></summary><p class="devlog-retro">${esc(e.retro)}</p></details>` : ""}
    ${has(e.fileHref) ? `<a class="devlog-file" href="${attr(resolve(e.fileHref, prefix))}" target="_blank" rel="noopener">${esc(e.fileLabel || "자료 보기")} ↗</a>` : ""}
    ${(e.moreFiles || []).filter((f) => has(f.href)).map((f) => `<a class="devlog-file" href="${attr(resolve(f.href, prefix))}" target="_blank" rel="noopener">${esc(f.label || "자료 보기")} ↗</a>`).join("")}
  </article>`.replace(/^[ \t]+$/gm, "");
}

// "2026-06-22" -> "2026.06". 날짜가 없으면 빈 문자열.
const devlogMonth = (v) => (/^\d{4}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 7).replace("-", ".") : "");

// 최신 글이 위로 오도록 날짜 내림차순 정렬 — devlogSection과 playTable이
// 같은 순서를 써야 note-<i> 앵커가 서로 어긋나지 않는다.
function sortedDevlogEntries(dl) {
  return ((dl && dl.entries) || [])
    .filter((e) => has(e.title))
    .slice()
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
}

function devlogSection(dl, prefix) {
  const sorted = sortedDevlogEntries(dl);
  if (!sorted.length) return "";
  const genres = new Map(), projects = new Map(), cats = new Map();
  sorted.forEach(e => { const g=e.genre || "공통 기획 / 제작"; genres.set(g,(genres.get(g)||0)+1); if(e.project) projects.set(e.project,(projects.get(e.project)||0)+1); if(e.category) cats.set(e.category,(cats.get(e.category)||0)+1); });
  const genreChips=[...genres].sort((a,b)=>b[1]-a[1]);
  return `<section class="project notes-studio" id="notes"><div class="wrap">
    <div class="notes-heading"><div><div class="eyebrow">DESIGN JOURNAL</div><h1>${esc(dl.heading || "기획 노트")}</h1><p class="section-lead">${esc(dl.lead)}</p></div><div class="notes-count"><strong>${sorted.length}</strong><span>개의 작업 기록</span></div></div>
    <div class="notes-controls"><span class="filter-caption">장르로 찾아보기</span><div class="devlog-filter" id="devlogFilter"><button type="button" class="dl-chip is-on" data-genre="" aria-pressed="true">전체 <b>${sorted.length}</b></button>${genreChips.map(([g,n])=>`<button type="button" class="dl-chip" data-genre="${attr(g)}" aria-pressed="false">${esc(g)} <b>${n}</b></button>`).join("")}</div><div class="notes-search-row"><label>프로젝트<select id="noteProject"><option value="">전체 프로젝트</option>${[...projects].map(([p,n])=>`<option value="${attr(p)}">${esc(p)} (${n})</option>`).join("")}</select></label>${cats.size?`<label>작업 종류<select id="noteCat"><option value="">전체 작업</option>${[...cats].sort((a,b)=>b[1]-a[1]).map(([c,n])=>`<option value="${attr(c)}">${esc(c)} (${n})</option>`).join("")}</select></label>`:""}<label class="note-search">글 검색<input type="search" id="noteSearch" placeholder="제목, 게임 이름, 기획 내용 검색"></label><button type="button" id="noteReset">필터 초기화</button></div></div>
    <p id="noteResult" class="note-result" role="status">전체 ${sorted.length}개의 기록</p><div class="devlog-list note-grid" id="devlogList">${sorted.map((e,i)=>devlogEntry(e,prefix,`note-${i}`)).join("\n")}</div><p class="devlog-empty" id="devlogEmpty" hidden>조건에 맞는 글이 없습니다. 다른 장르를 고르거나 필터를 초기화해 보세요.</p>
  </div></section>`;
}
function devlogScript() {
 return `<script>(function(){
 const bar=document.getElementById('devlogFilter'); if(!bar)return;
 const project=document.getElementById('noteProject'), search=document.getElementById('noteSearch'),cat=document.getElementById('noteCat')||{value:'',addEventListener(){}}, cards=[...document.querySelectorAll('.note-card')];let genre='';
 function apply(){let shown=0;const q=search.value.trim().toLocaleLowerCase();cards.forEach(el=>{const on=(!genre||el.dataset.genre===genre)&&(!project.value||el.dataset.tag===project.value)&&(!cat.value||el.dataset.cat===cat.value)&&(!q||el.textContent.toLocaleLowerCase().includes(q));el.hidden=!on;if(on)shown++;});document.getElementById('devlogEmpty').hidden=shown>0;document.getElementById('noteResult').textContent=shown+'개의 기록'+(genre?' | '+genre:'');bar.querySelectorAll('button').forEach(b=>{const on=b.dataset.genre===genre;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});}
 bar.addEventListener('click',ev=>{const b=ev.target.closest('button');if(b){genre=b.dataset.genre;apply();}});project.addEventListener('change',apply);cat.addEventListener('change',apply);search.addEventListener('input',apply);document.getElementById('noteReset').addEventListener('click',()=>{genre='';project.value='';cat.value='';search.value='';apply();});
 function openHash(){const el=document.getElementById(location.hash.slice(1));if(el&&el.classList.contains('note-card')){genre='';project.value='';cat.value='';search.value='';apply();const d=el.querySelector('details');if(d)d.open=true;el.scrollIntoView();}}window.addEventListener('hashchange',openHash);const params=new URLSearchParams(location.search);if(params.has('project')){project.value=params.get('project');apply();}if(params.has('category')){cat.value=params.get('category');apply();}if(location.hash)setTimeout(openHash,100);
 })();</script>`;
}

// 게임 이름이 기획 노트 글의 제목과 회고에 나오면 그 글로 바로 가는 열을 붙인다.
// 데이터에 링크를 따로 적어두지 않아도, 새 노트가 그 게임을 언급하는 순간 자동으로 이어진다.
function playTable(t, dl) {
  if (!t || !has(t.headers)) return "";
  const notes = sortedDevlogEntries(dl);
  const head = t.headers.map((h) => `<th>${esc(h)}</th>`).join("") + "<th></th>";
  const body = (t.rows || [])
    .map((r) => {
      const game = String(r[1] || "").trim();
      const hit = game.length >= 2
        ? notes.findIndex((e) =>
            e.title.includes(game) || (e.retro || "").includes(game) ||
            (e.project && e.project.length >= 2 && game.includes(e.project)))
        : -1;
      const link = hit >= 0
        ? `<td><a class="devlog-jump" href="notes.html#note-${hit}" title="기획 노트로 이동" aria-label="기획 노트로 이동">🔗</a></td>`
        : "<td></td>";
      return `          <tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}${link}</tr>`;
    })
    .join("\n");
  return `      <div class="table-wrap">
        <table class="price-table play-table">
          <thead>
            <tr>${head}</tr>
          </thead>
          <tbody>
${body}
          </tbody>
        </table>
      </div>`;
}

// 게임 경험 — 플레이 이력 한 장. 숫자 줄 + 표만 쓴다.
// 게임 경험: 화면 가운데 큰 장르 도넛 (인터랙티브 그래픽) + 옆으로 나오는 게임 목록
const GENRE_DEEP = { strategy: "#7d68c8", shooter: "#4f9fc6", rpg: "#c8618d", survival: "#3fa57c", casual: "#98a43f", action: "#d77b4e", moba: "#647fd0" };
function playSortKey(t) {
  const h = /^([\d,.]+)시간$/.exec(t); if (h) return Number(h[1].replace(/,/g, ""));
  const y = /(\d+)년/.exec(t), m = /(\d+)개월/.exec(t);
  return (y ? Number(y[1]) * 1000 : 0) + (m ? Number(m[1]) * 80 : 0);
}
function donutArc(cx, cy, R, r, a0, a1) {
  const p = (rad, a) => [cx + rad * Math.sin(a), cy - rad * Math.cos(a)].map((v) => v.toFixed(2)).join(" ");
  const big = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(R, a0)}A${R} ${R} 0 ${big} 1 ${p(R, a1)}L${p(r, a1)}A${r} ${r} 0 ${big} 0 ${p(r, a0)}Z`;
}
function gameThumb(name, t, color) {
  if (!t) return `<div class="gt-thumb gt-none" style="background:${attr(color)}"><span>${esc(name)}</span></div>`;
  if (t.kind === "header") return `<div class="gt-thumb"><img src="${attr(t.src)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`;
  return `<div class="gt-thumb gt-icon" style="background:${attr(color)}"><img class="gt-bg" src="${attr(t.src)}" alt="" loading="lazy" referrerpolicy="no-referrer"><img class="gt-fg" src="${attr(t.src)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`;
}
function playSection(ph, dl) {
  if (!ph || !has((ph.table || {}).rows)) return "";
  const rows = ph.table.rows, mapping = ph.gameGenres || {}, thumbs = ph.gameThumbs || {};
  const timed = rows.filter((r) => /^[\d,.]+시간$/.test(r[3]));
  const total = timed.reduce((n, r) => n + Number(r[3].replace(/[^\d.]/g, "")), 0);
  const data = (ph.genreGroups || []).map((g) => {
    const games = rows.filter((r) => mapping[r[1]] === g.id).sort((a, b) => playSortKey(b[3]) - playSortKey(a[3]));
    const hours = games.filter((r) => /시간$/.test(r[3])).reduce((n, r) => n + parseFloat(r[3].replace(/,/g, "")), 0);
    return { ...g, games, hours, deep: GENRE_DEEP[g.id] || "#425b80" };
  }).filter((g) => g.games.length).sort((a, b) => b.games.length - a.games.length);
  const C = 300, R = 214, r = 132, gap = 0.014; let a = 0;
  const parts = data.map((g, i) => {
    const span = (g.games.length / rows.length) * Math.PI * 2, a0 = a + gap, a1 = a + span - gap, mid = a + span / 2; a += span;
    const sx = Math.sin(mid), cy = -Math.cos(mid);
    return { g, i, a0, a1, sx, right: sx >= 0, l1: [C + (R + 10) * sx, C + (R + 10) * cy], x2: C + (R + 34) * sx, y: C + (R + 34) * cy };
  });
  // 같은 쪽 이름표가 겹치지 않게 위아래로 벌린다
  for (const side of [true, false]) {
    const list = parts.filter((p) => p.right === side).sort((p, q) => p.y - q.y);
    for (let k = 1; k < list.length; k++) if (list[k].y - list[k - 1].y < 44) list[k].y = list[k - 1].y + 44;
  }
  const segs = parts.map(({ g, i, a0, a1, right, l1, x2, y }) => {
    const x3 = x2 + (right ? 18 : -18), tx = x3 + (right ? 8 : -8), anchor = right ? "start" : "end";
    return `<g class="seg-g" data-genre="${attr(g.id)}" style="--i:${i};--deep:${g.deep}" tabindex="0" role="button" aria-label="${attr(g.label)} ${g.games.length}개, 게임 목록 보기">
      <path class="donut-seg" d="${donutArc(C, C, R, r, a0, a1)}" fill="${attr(g.color)}"></path>
      <g class="seg-label"><polyline points="${l1[0].toFixed(1)},${l1[1].toFixed(1)} ${x2.toFixed(1)},${y.toFixed(1)} ${x3.toFixed(1)},${y.toFixed(1)}"></polyline>
      <text x="${tx.toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="${anchor}" class="seg-name">${esc(g.label)}</text>
      <text x="${tx.toFixed(1)}" y="${(y + 15).toFixed(1)}" text-anchor="${anchor}" class="seg-num">${g.games.length}개 | ${Math.round(g.hours).toLocaleString()}시간</text></g></g>`;
  }).join("");
  const heads = data.map((g) => `<div class="gp-head" data-genre="${attr(g.id)}" style="--deep:${g.deep};--pastel:${attr(g.color)}" hidden><div><span class="gp-kicker">GENRE</span><h2>${esc(g.label)}</h2><p>${esc(g.description || "")}</p></div><div class="gp-nums"><b>${g.games.length}<small>개</small></b><span>${Math.round(g.hours).toLocaleString()}시간 기록</span></div>${g.insight ? `<p class="gp-insight">${esc(g.insight)}</p>` : ""}</div>`).join("");
  const tiles = data.map((g) => g.games.map((r, i) => `<article class="gt" data-genre="${attr(g.id)}" data-game="${attr(r[1])}" style="--k:${Math.min(i, 12)};--deep:${g.deep}">${gameThumb(r[1], thumbs[r[1]], g.color)}<h3>${esc(r[1])}</h3><p><span>${esc(r[0])}</span><b>${esc(r[3])}</b></p></article>`).join("")).join("");
  const genreJson = JSON.stringify(Object.fromEntries(data.map((g) => [g.id, { label: g.label, n: g.games.length }]))).replace(/</g, "\\u003c");
  return `<section class="play-library play-explore-page" id="play"><div class="wrap">
  <div class="play-top"><div><div class="eyebrow">PLAYER'S LIBRARY</div><h1>${esc(ph.heading || "게임 경험")}</h1></div>
  <div class="play-chips">${[[rows.length + "개", "플레이한 게임"], [data.length + "개", "장르"], [Math.round(total).toLocaleString() + "시간", "누적 기록"], ["6년", "최장 (리그오브레전드)"]].map(([n, l]) => `<div><strong>${esc(n)}</strong><span>${esc(l)}</span></div>`).join("")}</div></div>
  <div class="play-stage" id="playStage">
    <div class="donut-wrap"><svg class="donut-svg" viewBox="-150 -10 900 620" aria-label="장르별 플레이한 게임 수">${segs}</svg>
      <div class="donut-center" aria-live="polite"><strong id="donutNum">${rows.length}</strong><span id="donutLabel">플레이한 게임</span></div></div>
    <p class="donut-hint" id="donutHint"><span class="hint-dot"></span>조각에 마우스를 올리면 그 장르의 게임이 옆에 펼쳐집니다</p>
    <aside class="genre-panel" aria-label="장르별 게임 목록"><button type="button" class="gp-close" id="gpClose" aria-label="목록 닫기">&times;</button>${heads}<div class="gt-grid">${tiles}</div></aside>
  </div>
  <p class="play-data-note">복합 장르는 대표 특성 하나로만 분류했습니다. 연과 개월로 기록한 게임은 시간 합계에 넣지 않았습니다. 썸네일은 Steam, App Store, Wikipedia의 공식 이미지를 링크했습니다.</p>
  <script type="application/json" id="genreData">${genreJson}</script>
  </div></section>`;
}
function playScript(){return `<script>(function(){const stage=document.getElementById('playStage');if(!stage)return;const G=JSON.parse(document.getElementById('genreData').textContent);const groups=[...stage.querySelectorAll('.seg-g')],heads=[...stage.querySelectorAll('.gp-head')],tiles=[...stage.querySelectorAll('.gt')],num=document.getElementById('donutNum'),lab=document.getElementById('donutLabel'),grid=stage.querySelector('.gt-grid'),center=stage.querySelector('.donut-center');let cur='',t=0;function setCenter(id){const n=id?G[id].n:tiles.length,l=id?G[id].label:'플레이한 게임';if(num.textContent==String(n)&&lab.textContent==l)return;num.textContent=n;lab.textContent=l;center.classList.remove('pop');void center.offsetWidth;center.classList.add('pop');}function hot(id){stage.classList.toggle('is-hovering',!!id);groups.forEach(g=>g.classList.toggle('is-hot',g.dataset.genre===id));setCenter(id||cur);}function open(id,game){if(!G[id])return;const same=cur===id;cur=id;stage.classList.add('is-open');groups.forEach(g=>g.classList.toggle('is-on',g.dataset.genre===id));if(!same){heads.forEach(h=>h.hidden=h.dataset.genre!==id);tiles.forEach(x=>{x.hidden=x.dataset.genre!==id;});grid.scrollTop=0;grid.classList.remove('anim');void grid.offsetWidth;grid.classList.add('anim');}tiles.forEach(x=>x.classList.toggle('is-hit',!!game&&x.dataset.game===game));setCenter(id);const hit=game&&tiles.find(x=>x.dataset.game===game);if(hit)setTimeout(()=>hit.scrollIntoView({block:'nearest'}),450);}function close(){cur='';stage.classList.remove('is-open');groups.forEach(g=>g.classList.remove('is-on'));setCenter('');}groups.forEach(g=>{const id=g.dataset.genre;g.addEventListener('mouseenter',()=>{hot(id);clearTimeout(t);t=setTimeout(()=>open(id),110);});g.addEventListener('mouseleave',()=>{clearTimeout(t);hot('');});g.addEventListener('focus',()=>hot(id));g.addEventListener('blur',()=>hot(''));g.addEventListener('click',()=>open(id));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(id);}});});document.getElementById('gpClose').addEventListener('click',close);document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});stage.querySelectorAll('.gt img').forEach(img=>img.addEventListener('error',()=>{const box=img.closest('.gt-thumb');box.className='gt-thumb gt-none';box.innerHTML='<span>'+img.closest('.gt').dataset.game+'</span>';}));const q=new URLSearchParams(location.search),game=q.get('game'),g=q.get('genre'),fromGame=game&&tiles.find(x=>x.dataset.game===game);if(fromGame)open(fromGame.dataset.genre,game);else if(g&&G[g])open(g);else if(matchMedia('(max-width:900px)').matches)open(groups[0].dataset.genre);})();</script>`;}

// unlisted 를 켠 프로젝트는 카드 목록, 앞뒤 이동, 사이트맵에서 빠진다.
// 페이지는 그대로 만들어지므로 주소를 아는 사람은 볼 수 있다 (기획 노트에서 링크한다).
function listed(projects) {
  return (projects || []).filter((p) => !p.unlisted);
}

// 프로젝트 카드 목차 — projects.html 의 본문이자 소개 페이지의 '대표 프로젝트' 구역.
// opts.tag  : 소개 페이지에는 h1(이름)이 이미 있으므로 h2 로 낮춰 넣는다.
// opts.more : 카드 아래 '전체 보기' 링크 { href, label }.
function projectIndex(projects, title, lead, prefix, opts) {
  const { tag = "h1", more = null } = opts || {};
  const cards = projects
    .map((p) => {
      // 썸네일은 따로 지정하지 않으면 큰 이미지 → 갤러리 첫 장 순으로 자동 선택
      // thumb 를 명시하면 그 값을 그대로 쓴다. 빈 문자열이면 "이미지 없음" 카드가 된다.
      const thumb = p.thumb !== undefined ? p.thumb
        : (p.wideShot && p.wideShot.src) || (p.gallery && p.gallery[0] && p.gallery[0].src) || "";
      // "05 — TEAM PROJECT" 에서 분류만 떼어낸다 (이미지 없는 카드에 쓴다)
      const kind = String(p.num || "").split("—").pop().trim();
      const inner = thumb
        ? `<img src="${attr(resolve(thumb, prefix))}" alt="" loading="lazy">`
        : `<span class="pcard-noimg">${esc(kind || p.title)}</span>`;
      return `        <a class="pcard" href="${attr(prefix)}projects/${attr(p.id)}.html">
          <span class="pcard-thumb">${inner}</span>
          <span class="pcard-body">
${has(p.num) || has(p.date) ? `            <span class="pcard-num">${esc(p.num)}${has(p.num) && has(p.date) ? " | " : ""}${esc(p.date)}</span>\n` : ""}            <span class="pcard-title">${esc(p.title)}</span>
            <span class="pcard-sum">${esc(p.cardSummary || p.role)}</span>
          </span>
        </a>`;
    })
    .join("\n");

  const moreLink = more && has(more.href)
    ? `\n      <a class="index-more" href="${attr(resolve(more.href, prefix))}">${esc(more.label)} →</a>`
    : "";
  return `  <section class="index-sec reveal" id="projects">
    <div class="wrap">
      <${tag} class="index-title">${esc(title)}</${tag}>
${has(lead) ? `      <p class="index-lead">${esc(lead)}</p>\n` : ""}      <div class="index-grid">
${cards}
      </div>${moreLink}
    </div>
  </section>`;
}

// 첫 화면 본문 순서 — 머리말/이름/소개 문장은 늘 위에 고정, 그 아래 세 칸만
// 에디터에서 순서를 바꿀 수 있다 (프로젝트 페이지의 blocks 와 같은 방식).
const DEFAULT_HERO_BLOCKS = ["tags", "buttons", "meta"];

// 첫 화면(소개)만 필드마다 좌/중앙/우 정렬을 고를 수 있다 — 다른 페이지는 손대지 않는다.
const textAlignStyle = (v) => (v === "center" || v === "right" ? ` style="text-align:${v}"` : "");
const rowAlignStyle = (v) => (v === "center" ? ` style="justify-content:center"` : v === "right" ? ` style="justify-content:flex-end"` : "");

// 요약 정보 4칸의 정렬 + 위아래와 좌우 여백(px) — 안 정하면 CSS 기본값 그대로.
// 좌우 값을 직접 정하면 첫/끝 칸을 컨테이너 끝에 맞추던 CSS 기본 동작(양끝 0)은 덮어써진다 —
// 사용자가 직접 값을 넣은 것이므로 의도된 동작.
function metaBoxStyle(m) {
  const parts = [];
  if (m.align === "center" || m.align === "right") parts.push(`text-align:${m.align}`);
  if (Number(m.padding) >= 0) parts.push(`padding-top:${m.padding}px`, `padding-bottom:${m.padding}px`);
  if (Number(m.paddingX) >= 0) parts.push(`padding-left:${m.paddingX}px`, `padding-right:${m.paddingX}px`);
  return parts.length ? ` style="${parts.join(";")}"` : "";
}

// 칸 안 "내용(줄바꿈 단위)" 텍스트 자체의 위아래와 좌우 여백 — 칸 전체 여백(metaBoxStyle)과는 별개.
function metaLinesStyle(m) {
  const parts = [];
  if (Number(m.linesPadding) >= 0) parts.push(`padding-top:${m.linesPadding}px`, `padding-bottom:${m.linesPadding}px`);
  if (Number(m.linesPaddingX) >= 0) parts.push(`padding-left:${m.linesPaddingX}px`, `padding-right:${m.linesPaddingX}px`);
  return parts.length ? ` style="${parts.join(";")}"` : "";
}

function hero(h, prefix) {
  const tags = (h.tags || []).filter(has).map((t) => `        <span class="tag">${esc(t)}</span>`).join("\n");
  // 옛 앵커 주소를 새 페이지로 옮겨준다 (content.json 을 고치지 않아도 동작하도록)
  // #projects 는 이제 소개 페이지 안의 '대표 프로젝트' 구역을 가리키므로 되돌리지 않는다
  const MAP = { "#contact": "contact.html", "#belief": "projects.html", "#home": "index.html", "#devlog": "notes.html", "devlog.html": "notes.html" };
  const buttons = (h.buttons || []).map((b) => (MAP[b.href] ? { ...b, href: MAP[b.href] } : b));
  const meta = (h.meta || [])
    .map(
      (m) => `        <div${metaBoxStyle(m)}>
          <div class="meta-label">${esc(m.label)}</div>
          <div class="meta-value"${metaLinesStyle(m)}>${(m.lines || []).map(esc).join("<br>")}</div>
        </div>`
    )
    .join("\n");

  // 칸마다 폭 비율(width, 기본 1)을 적어두면 그 값대로 fr 을 배분한다 —
  // 에디터에서 숫자만 바꾸면 폭이 바뀌도록.
  const metaCols = (h.meta || []).map((m) => `${Number(m.width) > 0 ? m.width : 1}fr`).join(" ");
  const renderers = {
    tags: () => (tags ? `      <div class="tags"${rowAlignStyle(h.tagsAlign)}>\n${tags}\n      </div>` : ""),
    buttons: () => (has(buttons) ? `      <div class="cta-row"${rowAlignStyle(h.buttonsAlign)}>\n${buttons.map((b) => "        " + btn(b, prefix)).join("\n")}\n      </div>` : ""),
    meta: () => (meta ? `      <div class="meta-grid" style="grid-template-columns:${attr(metaCols)}">\n${meta}\n      </div>` : ""),
  };
  const order = has(h.blocks) ? h.blocks : DEFAULT_HERO_BLOCKS;
  const body = order.map((key) => (renderers[key] ? renderers[key]() : "")).filter(Boolean).join("\n");

  return `  <section class="hero" id="home">
    <div class="wrap">
      <div class="eyebrow"${textAlignStyle(h.eyebrowAlign)}>${esc(h.eyebrow)}</div>
      <h1${textAlignStyle(h.nameAlign)}>${esc(h.name)}${has(h.subtitle) ? ` <span>${esc(h.subtitle)}</span>` : ""}</h1>
${has(h.lead) ? `      <p class="lead"${textAlignStyle(h.leadAlign)}>${esc(h.lead)}</p>\n` : ""}${body}
    </div>
  </section>`;
}

function skillSection(p) {
  return `<section class="skills-section" id="toolkit"><div class="wrap"><div class="profile-section-top"><div><div class="eyebrow">TOOLKIT</div><h2>아이디어를 실현하는 도구들.</h2></div><p class="skills-caption">만들고, 협업하고, 검증할 때 활용합니다.</p></div><div class="skill-grid">${(p.skills||[]).map((g,i)=>`<article class="skill-group skill-${i}" id="skill-group-${i}"><span class="skill-index">0${i+1}</span><h3>${esc(g.title)}</h3><p>${esc(g.description)}</p><div class="tool-icons">${g.tools.map(t=>`<div class="tool-item"><span class="tool-icon-wrap"><img src="assets/tools/${attr(p.toolIcons[t])}.svg" width="28" height="28" alt="" loading="lazy"></span><span>${esc(t)}</span></div>`).join("")}</div></article>`).join("")}</div></div></section>`;
}
function experienceVisuals(content) {
  const rows=content.playHistory.table.rows, counts=new Map();rows.forEach(r=>counts.set(r[0],(counts.get(r[0])||0)+1));
  const timed=rows.filter(r=>/^[\d,.]+시간$/.test(r[3])).map(r=>({name:r[1],hours:Number(r[3].replace(/[^\d.]/g,''))})).sort((a,b)=>b.hours-a.hours).slice(0,5);
  const max=timed[0]?.hours||1;
  return `<div class="experience-visuals"><figure class="platform-chart"><figcaption><span class="eyebrow">PLAY LIBRARY</span><h3>플랫폼을 넘나든 ${rows.length}개의 경험</h3></figcaption><div class="platform-donut" role="img" aria-label="${attr([...counts].map(([n,c])=>`${n==="기타"?"그 외":n} ${c}개`).join(", "))}"><span><strong>${rows.length}</strong>타이틀</span></div><ul>${[...counts].map(([name,n],i)=>`<li><i class="platform-dot dot-${i}"></i>${esc(name)}<strong>${n}개</strong></li>`).join("")}</ul></figure><figure class="time-chart"><figcaption><span class="eyebrow">TIME WELL PLAYED</span><h3>시간을 쌓으며 깊게 경험한 게임</h3></figcaption><div class="time-bars">${timed.map(r=>`<div><span>${esc(r.name)}</span><strong>${r.hours}시간</strong><div class="bar-track"><i style="width:${r.hours/max*100}%"></i></div></div>`).join("")}</div><p>시간 기록이 있는 타이틀 중 상위 5개, 기간으로 기록한 게임 제외</p></figure></div>`;
}

function profileHome(content) {
  const h = content.hero, p = content.profile;
  if (!p) return hero(h, "");
  return `<section class="hero profile-hero" id="home"><div class="wrap profile-grid">
    <div><div class="eyebrow">${esc(h.eyebrow)}</div><h1>${esc(h.name)} <span>${esc(h.subtitle)}</span></h1><h2 class="profile-statement">${esc(h.headline || "풍부한 프로젝트 경험을 갖춘 게임 기획자").replace(/\n/g, "<br>")}</h2><p class="lead">${esc(h.lead)}</p>${buttonRow(h.buttons, "")}</div>
    <aside class="profile-side"><figure class="portrait-frame"><img src="${attr(p.portrait)}" alt="게임 기획자 최지환의 프로필 사진" width="1086" height="1448"><figcaption>최지환 <span>GAME DESIGNER</span></figcaption></figure><div class="residence-card" aria-label="거주 경험과 언어 역량"><div class="eyebrow">LIFE & LANGUAGE</div><span class="residence-years">5<span>년</span></span><h2>${esc(p.residence)}</h2><p>${esc(p.duration)}</p><div class="language-list">${p.languages.map(x=>`<span>${esc(x)}</span>`).join("")}</div></div></aside>
  </div></section>
  <section class="profile-play"><div class="wrap"><div class="profile-section-top"><div><div class="eyebrow">PLAYER BEFORE DESIGNER</div><h2>오래 플레이한 경험이,<br>기획의 출발점입니다.</h2></div><a class="btn btn-outline" href="play.html">플레이 이력 전체 보기 ↗</a></div><div class="profile-stats">${content.playHistory.stats.slice(0,3).map(x=>`<div><strong>${esc(x.num)}</strong><span>${esc(x.label)}</span></div>`).join("")}</div><div class="play-insights">${p.playNotes.map(x=>`<article><h3>${esc(x.title)}</h3><p class="play-record">${esc(x.record)}</p><p>${esc(x.text)}</p></article>`).join("")}</div>${experienceVisuals(content)}<p class="profile-footnote">누적 시간은 시간 기록이 있는 ${content.playHistory.table.rows.filter(r=>/^[\d,.]+시간$/.test(r[3])).length}개 타이틀의 합계입니다. 플레이 기간과 누적 시간은 구분해 기록했습니다.</p></div></section>
  ${skillSection(p)}<section class="profile-about" id="about-me"><div class="wrap"><div class="eyebrow">ABOUT JIHWAN</div><h2>${esc(p.heading)}</h2><p class="profile-intro">${esc(p.intro)}</p><div class="life-chapters">${p.chapters.map(x=>`<article><span class="chapter-label">${esc(x.label)}</span><div><h3>${esc(x.title)}</h3>${x.date?`<span class="chapter-date">${esc(x.date)}</span>`:""}<p>${esc(x.text)}</p></div></article>`).join("")}</div><div class="resume-panel"><div><h3>이력과 작업 방식까지 더 자세히.</h3><p>프로젝트별 역할과 결과, 게임 경험, 출시 후 개선 과정을 통합 이력서와 자기소개서에 담았습니다.</p></div><a class="btn btn-primary" href="${attr(p.resume)}" target="_blank" rel="noopener">이력서와 자기소개서 PDF ↗</a></div></div></section>`;
}


function compactHome(content) {
  const p=content.profile, h=content.hero, ph=content.playHistory;
  const selected=(content.site.homeProjectIds||[]).map(id=>content.projects.find(x=>x.id===id)).filter(Boolean);
  const heading=(num,title,link)=>'<div class="overview-heading"><h2><span>'+num+'</span>'+title+'</h2>'+(link||'')+'</div>';
  const videoIds=content.projects.flatMap(x=>(x.videos||[]).map(v=>v.youtubeId)).filter(Boolean);
  const projectCards=selected.map((x,i)=>{
    const image=x.thumb||x.wideShot?.src||x.gallery?.[0]?.src;
    const platform=x.id==='flower-shop-tycoon'?'ROBLOX / 출시':x.id==='flower-rush'?'ZEPETO WORLD / 출시':x.id==='belief'?'AI 해커톤 / 콘텐츠 기획':x.id==='aftermath'?'협동 디펜스 / 레벨 설계':x.id==='sos'?'로그라이트 RPG / 마케팅':'노벨 어드벤처 / 시나리오';
    return '<a class="overview-project pastel-'+i+'" href="projects/'+attr(x.id)+'.html"><span class="project-arrow" aria-hidden="true">'+ico('arrow')+'</span><div class="overview-project-image">'+(image?'<img src="'+attr(image)+'" alt="" loading="lazy">':'')+'</div><h3>'+esc(x.title)+'</h3><p>'+esc(platform)+'</p></a>';
  }).join('');
  const charts=ph.genreGroups.map(g=>{const count=ph.table.rows.filter(r=>ph.gameGenres[r[1]]===g.id).length;return '<a class="overview-genre" href="play.html?genre='+attr(g.id)+'" data-home-genre="'+attr(g.id)+'"><span>'+esc(g.label)+'</span><div><i style="background:'+attr(g.color)+';width:'+count/21*100+'%"></i></div><b>'+count+'개</b></a>';}).join('');
  return '<div class="portfolio-overview wrap"><section class="overview-hero" id="home"><div class="overview-identity"><img src="'+attr(p.portrait)+'" alt="최지환 프로필 사진" width="90" height="120"><div><div class="eyebrow">GAME DESIGNER PORTFOLIO</div><h1>최지환</h1><p>'+esc(h.headline||'').replace(/\n/g,' ')+'</p>'+(videoIds.length?'<a class="btn overview-yt" href="https://www.youtube.com/watch_videos?video_ids='+attr(videoIds.join(','))+'" target="_blank" rel="noopener" title="게임 제작 영상 재생목록 (YouTube)">'+YT_ICON+'<span>게임 제작 영상 모아보기</span><b>'+videoIds.length+'</b></a>':'')+'</div></div><div class="overview-facts"><p><span>EXPERIENCE</span>프로젝트 7건, 출시작 2건</p><p><span>LANGUAGE</span>중국어 회화 (웨이하이 5년 거주)</p><a class="icon-link" href="#about-me">'+ico('user')+'<span>나에 대해</span></a></div></section>'+
  '<section class="overview-section" id="projects">'+heading('01','프로젝트와 활동 경력','<a href="projects.html">'+ico('grid')+'<span>전체 프로젝트</span></a>')+'<div class="overview-projects">'+projectCards+'</div></section>'+
  '<section class="overview-section overview-tools" id="toolkit">'+heading('02','주요 도구 및 환경','<a href="#about-me">'+ico('tools')+'<span>작업 방식</span></a>')+'<div class="overview-tool-grid">'+p.skills.map((g,i)=>'<div class="overview-tool-category" id="skill-group-'+i+'"><h3>'+esc(g.title)+'</h3><div>'+g.tools.map(tool=>'<a class="overview-tool" href="#skill-detail-'+i+'"><span class="tool-icon-wrap"><img src="assets/tools/'+attr(p.toolIcons[tool])+'.svg" width="30" height="30" alt="" loading="lazy"></span><span>'+esc(tool)+'</span></a>').join('')+'</div></div>').join('')+'</div></section>'+
  '<div class="overview-bottom"><section class="overview-section" id="education">'+heading('03','교육 사항')+'<div class="overview-education"><article><h3>게임 개발자 양성 과정</h3><p>경일 게임 아카데미, 게임 기획</p><span>2026.03–2026.12 수료</span></article><article><h3>상명대학교</h3><p>연극, 디지털콘텐츠 전공</p><span>2020.03–2026.02 졸업</span></article></div><a class="overview-detail-link" href="'+attr(p.resume)+'" target="_blank" rel="noopener">'+ico('school')+'<span>교육과 활동 이력 PDF</span></a></section>'+
  '<section class="overview-section" id="experience">'+heading('04','나의 게임 경험','<a href="play.html">'+ico('pad')+'<span>전체 기록</span></a>')+'<div class="overview-platforms" role="group" aria-label="게임 경험 플랫폼"><button type="button" data-home-platform="" aria-pressed="true">전체</button>'+['온라인','모바일','그 외'].map(name=>'<button type="button" data-home-platform="'+name+'" aria-pressed="false">'+(name==='그 외'?'기타':name)+'</button>').join('')+'</div><div class="overview-stats">'+ph.stats.slice(0,3).map(x=>'<a href="play.html"><strong>'+esc(x.num)+'</strong><span>'+esc(x.label)+'</span></a>').join('')+'</div><div class="overview-genres">'+charts+'</div><p class="overview-chart-note" id="homeChartNote" aria-live="polite">장르별 플레이 타이틀 수, 막대를 클릭해 기록 보기</p></section></div>'+
  '<section class="overview-section overview-about" id="about-me">'+heading('05','나에 대해 알아보기')+'<p>'+esc(p.intro)+'</p><div class="overview-story">'+p.chapters.map(x=>'<article><span>'+esc(x.label)+'</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.text)+'</p></article>').join('')+'</div><div class="overview-methods">'+p.skills.map((g,i)=>'<details id="skill-detail-'+i+'"><summary>'+esc(g.title)+'<span>+</span></summary><p>'+esc(g.description)+' | '+g.tools.map(esc).join(', ')+'</p></details>').join('')+'</div></section></div>';
}
function homeExperienceScript(content){return '<script>('+function(rows,mapping){
 const buttons=[...document.querySelectorAll('[data-home-platform]')],bars=[...document.querySelectorAll('[data-home-genre]')];
 function apply(platform){const selected=rows.filter(r=>!platform||r[0]===platform);const counts=bars.map(b=>selected.filter(r=>mapping[r[1]]===b.dataset.homeGenre).length);const max=Math.max(1,...counts);bars.forEach((b,i)=>{b.querySelector('i').style.width=counts[i]/max*100+'%';b.querySelector('b').textContent=counts[i]+'개';b.href='play.html?genre='+b.dataset.homeGenre+(platform?'&platform='+encodeURIComponent(platform):'');});buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.homePlatform===platform)));document.getElementById('homeChartNote').textContent=(platform||'전체')+' '+selected.length+'개 타이틀, 장르를 클릭해 기록 보기';}
 buttons.forEach(b=>b.addEventListener('click',()=>apply(b.dataset.homePlatform)));apply('');
 function openSkill(){const el=document.getElementById(location.hash.slice(1));if(el?.tagName==='DETAILS')el.open=true;}window.addEventListener('hashchange',openSkill);openSkill();
}.toString()+')('+JSON.stringify(content.playHistory.table.rows)+','+JSON.stringify(content.playHistory.gameGenres)+');</script>';}

// 연락처 — contact.html 의 본문
function contactSection(c, gameCta) {
  const links = [];
  if (has(c.phone)) links.push(`        <a class="btn btn-primary" href="tel:${attr(String(c.phone).replace(/[^0-9+]/g, ""))}">${esc(c.phone)}</a>`);
  if (has(c.email)) {
    links.push(`        <a class="btn btn-outline" href="mailto:${attr(c.email)}">${esc(c.email)}</a>`);
    // mailto 가 열리지 않는 환경(웹메일만 쓰는 PC 등)에서 막다른 길이 되지 않도록 복사 버튼을 함께 둔다
    links.push(`        <button type="button" class="btn btn-outline btn-copy" id="copyMail" aria-live="polite" data-email="${attr(c.email)}">${esc(c.copyLabel || "주소 복사")}</button>`);
  }

  return `  <section class="contact-sec reveal" id="contact">
    <div class="wrap">
      <h1>${esc(c.heading)}</h1>
${has(c.text) ? `      <p>${esc(c.text)}</p>\n` : ""}${links.length ? `      <div class="contact-links">\n${links.join("\n")}\n      </div>\n` : ""}${gameCta ? gameCta + "\n" : ""}    </div>
  </section>`;
}

// 이메일 주소 복사 — 성공하면 버튼 글자가 잠깐 바뀐다
function copyMailScript() {
  return `<script>
(function(){
  var b = document.getElementById('copyMail');
  if (!b) return;
  var label = b.textContent, timer;
  function done(ok){
    clearTimeout(timer);
    b.textContent = ok ? '복사됨' : '복사 실패';
    b.classList.toggle('is-done', ok);
    timer = setTimeout(function(){ b.textContent = label; b.classList.remove('is-done'); }, 1600);
  }
  function fallback(v){
    try {
      var t = document.createElement('textarea');
      t.value = v;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.top = '-1000px';
      document.body.appendChild(t);
      t.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(t);
      done(ok);
    } catch (e) { done(false); }
  }
  b.addEventListener('click', function(){
    var v = b.getAttribute('data-email') || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(v).then(function(){ done(true); }, function(){ fallback(v); });
    } else {
      fallback(v);
    }
  });
})();
</script>`;
}

// 모든 페이지 맨 아래에 붙는 한 줄
function siteFooter(c) {
  return `  <footer class="site-foot">
    <div class="wrap">
      <div class="foot-bottom">
        <span>${esc(c.copyright)}</span>
        <span><a href="#top">${esc(c.backToTop || "맨 위로")}${ico("up")}</a></span>
      </div>
    </div>
  </footer>`;
}


// 404 — GitHub Pages 가 없는 주소에 이 파일을 그대로 내준다.
// 이때 주소는 /projects/오타.html 같은 깊은 경로일 수 있으므로,
// 링크를 상대 경로로 두면 깨진다. 사이트 루트부터의 절대 경로를 쓴다.
function notFoundSection(site, root) {
  return `  <section class="notfound reveal">
    <div class="wrap">
      <div class="nf-code">404</div>
      <h1>이 주소에는 아무것도 없습니다</h1>
      <p>주소가 바뀌었거나 잘못 입력됐을 수 있습니다. 아래에서 찾아가 주세요.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${attr(root)}index.html">소개</a>
        <a class="btn btn-outline" href="${attr(root)}projects.html">프로젝트</a>
        <a class="btn btn-outline" href="${attr(root)}notes.html">기획 노트</a>
        <a class="btn btn-outline" href="${attr(root)}contact.html">연락처</a>
      </div>
    </div>
  </section>`;
}

/* ── 페이지 목록 ─────────────────────────────────────────────── */

function devlogCount(content) {
  return (((content.devlog || {}).entries) || []).filter((e) => has(e.title)).length;
}

function playCount(content) {
  return ((((content.playHistory || {}).table) || {}).rows || []).length;
}

export function sitePages(content) {
  const { projects = [] } = content;
  const pages = [
    { key: "index", path: "index.html", label: "소개" },
    { key: "projects", path: "projects.html", label: "프로젝트 목차" },
  ];
  for (const p of projects) {
    pages.push({
      key: `project:${p.id}`, path: `projects/${p.id}.html`,
      label: `프로젝트 — ${p.title}`,
      // 목록에서 뺀 프로젝트는 검색엔진 색인에서도 뺀다. 페이지는 그대로 만들어진다.
      noIndex: !!p.unlisted,
    });
  }
  // 코드 안의 이름은 devlog 로 두고, 화면에 보이는 이름과 주소만 기획 노트/notes 로 쓴다
  if (devlogCount(content)) pages.push({ key: "devlog", path: "notes.html", label: "기획 노트" });
  if (playCount(content)) pages.push({ key: "play", path: "play.html", label: "게임 경험" });
  pages.push({ key: "contact", path: "contact.html", label: "연락처" });
  return pages;
}

function navItems(content) {
  const { site, devlog } = content;
  const items = [
    ["index", site.homeNavLabel || "소개", "index.html"],
    ["projects", site.projectsNavLabel || "프로젝트", "projects.html"],
  ];
  if (devlogCount(content)) items.push(["devlog", (devlog && devlog.navLabel) || "기획 노트", "notes.html"]);
  if (playCount(content)) items.push(["play", (content.playHistory && content.playHistory.navLabel) || "게임 경험", "play.html"]);
  items.push(["contact", site.contactNavLabel || "연락처", "contact.html"]);
  return items;
}

function navBar(content, prefix, current) {
  return navItems(content)
    .map(([key, label, href]) =>
      `      <a class="nav-${key}${key === current ? " current" : ""}" href="${attr(prefix + href)}"${key === current ? ' aria-current="page"' : ""}>${esc(label)}</a>`)
    .join("\n");
}

const DOCK_ICONS = { index: "user", projects: "grid", devlog: "note", play: "pad", contact: "mail" };
// 오른쪽 고정 아이콘 바 — 어느 페이지에서든 주요 페이지와 맨 위로 바로 이동
function sideDock(content, prefix, current) {
  const links = navItems(content).map(([key, label, href]) =>
    `  <a href="${attr(prefix + href)}" data-tip="${attr(label)}" aria-label="${attr(label)}"${key === current ? ' class="current" aria-current="page"' : ""}>${ico(DOCK_ICONS[key])}</a>`);
  return `<nav class="side-dock" aria-label="빠른 이동">
${links.join("\n")}
  <hr>
  <a href="#top" data-tip="맨 위로" aria-label="맨 위로">${ico("up")}</a>
</nav>`;
}

/* ── 페이지 한 장 ────────────────────────────────────────────── */

function shell(content, css, o) {
  const { site, contact } = content;
  const prefix = o.prefix;
  const base = String(site.url || "").replace(/\/*$/, "/");
  const game = o.withGame ? gameMarkup(site) : null;
  const ogImg = base && site.ogImage ? base + site.ogImage + (site.ogImageVersion ? "?v=" + site.ogImageVersion : "") : "";
  const pageUrl = base ? base + (o.canonicalPath === "index.html" ? "" : o.canonicalPath) : "";

  return `<!DOCTYPE html>
<!--
  ⚠ 이 파일은 자동 생성됩니다. 직접 고치지 마세요 — 다음 배포 때 덮어써집니다.
  글을 고치려면 content.json 을 수정하세요 (웹 에디터: /admin/).
-->
<html lang="${attr(site.lang || "ko")}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(o.title)}</title>
<meta name="description" content="${attr(o.description)}">
${pageUrl ? `<link rel="canonical" href="${attr(pageUrl)}">` : ""}
<meta name="theme-color" content="${attr(site.themeColor || "#0a0a0a")}">

<link rel="icon" href="${attr(prefix)}favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="${attr(prefix)}apple-touch-icon.png">

<meta property="og:type" content="website">
<meta property="og:site_name" content="${attr(site.title)}">
<meta property="og:title" content="${attr(o.title)}">
<meta property="og:description" content="${attr(o.description)}">
<meta property="og:locale" content="ko_KR">${pageUrl ? `
<meta property="og:url" content="${attr(pageUrl)}">` : ""}${ogImg ? `
<meta property="og:image" content="${attr(ogImg)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(site.title)}">` : ""}

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(o.title)}">
<meta name="twitter:description" content="${attr(o.description)}">${ogImg ? `
<meta name="twitter:image" content="${attr(ogImg)}">` : ""}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700;900&display=swap" rel="stylesheet">
<script>
  // 첫 페인트 전에 테마를 정한다 (새로고침 때 흰 화면이 번쩍이는 것 방지)
  (function(){
    var el = document.documentElement;
    try{
      var saved = localStorage.getItem('theme');
      el.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
    }catch(e){
      el.setAttribute('data-theme','light');
    }
    // 등장 애니메이션의 '숨김' 상태는 이 클래스가 있을 때만 걸린다.
    // 스크립트가 아예 실행되지 못하면 클래스가 없으니 내용이 그대로 보인다.
    el.className += (el.className ? ' ' : '') + 'js';

    // 아래쪽 스크립트가 오류로 죽어 관찰자가 안 붙는 경우를 대비한 안전장치.
    setTimeout(function(){
      if (window.__revealReady) return;
      var items = document.querySelectorAll('.reveal');
      for (var i = 0; i < items.length; i++) items[i].classList.add('in');
    }, 2000);
  })();
</script>
<style>
${css}
${o.withGame ? gameCss() : ""}
</style>
</head>
<body>

<header class="nav" id="top">
  <div class="nav-inner">
    <a class="logo" href="${attr(prefix)}index.html">${esc(site.logo)}</a>
    <nav class="nav-links" id="navLinks">
${navBar(content, prefix, o.nav)}
    </nav>
    <div class="nav-actions">
${content.profile && content.profile.resume ? `      <a class="nav-pdf" href="${attr(prefix + content.profile.resume)}" target="_blank" rel="noopener" title="이력서와 자기소개서 PDF (A4 가로 7쪽)">${ico("file")}<span>이력서 PDF</span></a>` : ""}
${content.profile && content.profile.resumeLandscape ? `      <a class="nav-pdf nav-pdf-wide" href="${attr(prefix + content.profile.resumeLandscape)}" target="_blank" rel="noopener" title="가로 이력서와 자기소개서 PDF (A4 가로 7쪽)">${ico("wide")}<span>가로 이력서</span></a>` : ""}
      <button class="theme-toggle" id="themeToggle" type="button" aria-label="밝은 화면 / 어두운 화면 전환" title="밝게 / 어둡게">
        <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2"></circle>
          <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"></path>
        </svg>
        <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z"></path>
        </svg>
      </button>
      <button class="nav-toggle" id="navToggle" aria-label="메뉴 열기">
        <span></span><span></span><span></span>
      </button>
    </div>
  </div>
</header>
${sideDock(content, prefix, o.nav)}

<main>

${arrowsToIcons(o.body)}

${siteFooter(contact)}

</main>

<script>
  // mobile nav toggle
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  navToggle.addEventListener('click', () => navLinks.classList.toggle('open'));
  navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => navLinks.classList.remove('open')));

  // 테마 전환 — 선택은 이 브라우저에 기억된다
  const themeToggle = document.getElementById('themeToggle');
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // scroll reveal — 실패하면 애니메이션을 포기하고 전부 보여준다
  try {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
      // threshold 를 비율로 주면 화면보다 큰 섹션은 영영 조건을 못 채운다.
      // (기획 노트처럼 6,000px 짜리 섹션이 720px 화면에서 12% 를 넘길 수 없다)
      // 그래서 '한 픽셀이라도 들어오면' 으로 두고 아래쪽 여백으로 타이밍만 잡는다.
    }, { threshold: 0, rootMargin: "0px 0px -80px 0px" });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));
    window.__revealReady = true;
  } catch (err) {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
    window.__revealReady = true;
  }
</script>
${o.script || ""}
${o.withGame ? game.modal + "\n" + gameScript() : ""}
${analyticsScript(site.analytics)}
</body>
</html>
`;
}

/* ── 페이지별 본문 ───────────────────────────────────────────── */

export function renderPage(content, css, key = "index") {
  const { site, hero: h, projects = [], contact, devlog } = content;
  const siteName = site.logo || site.title || "";
  const gameOn = site.miniGame !== false;

  if (key === "404") {
    let root = "/";
    try { root = new URL(site.url).pathname.replace(/\/*$/, "/"); } catch (e) { root = "/"; }
    return shell(content, css, {
      prefix: root, nav: "", canonicalPath: "404.html",
      title: `페이지를 찾을 수 없습니다 — ${siteName}`,
      description: "요청한 주소를 찾을 수 없습니다.",
      body: notFoundSection(site, root),
    });
  }

  if (key === "projects") {
    const t = site.projectsIndexTitle || "프로젝트";
    return shell(content, css, {
      prefix: "", nav: "projects", canonicalPath: "projects.html",
      title: `${t} — ${siteName}`, description: site.description,
      body: projectIndex(listed(projects), t, site.projectsIndexLead, ""),
    });
  }

  if (key === "devlog") {
    const dl = devlog || {};
    return shell(content, css, {
      prefix: "", nav: "devlog", canonicalPath: "notes.html",
      title: `${dl.heading || "기획 노트"} — ${siteName}`,
      description: dl.lead || site.description,
      body: devlogSection(dl, ""),
      script: devlogScript(),
    });
  }

  if (key === "play") {
    const ph = content.playHistory || {};
    return shell(content, css, {
      prefix: "", nav: "play", canonicalPath: "play.html",
      title: `${ph.heading || "게임 경험"} — ${siteName}`,
      description: ph.lead || site.description,
      body: playSection(ph, content.devlog),
      script: playScript(),
    });
  }

  if (key === "contact") {
    const game = gameOn ? gameMarkup(site) : null;
    return shell(content, css, {
      prefix: "", nav: "contact", canonicalPath: "contact.html",
      title: `${site.contactNavLabel || "연락처"} — ${siteName}`,
      description: contact.text || site.description,
      body: contactSection(contact, gameOn ? game.cta : ""),
      script: copyMailScript(),
      withGame: gameOn,
    });
  }

  if (key.startsWith("project:")) {
    const id = key.slice("project:".length);
    const idx = projects.findIndex((p) => p.id === id);
    if (idx < 0) return "";
    const p = projects[idx];
    return shell(content, css, {
      prefix: "../", nav: "projects", canonicalPath: `projects/${id}.html`,
      title: `${p.title} — ${siteName}`,
      description: p.cardSummary || p.role || site.description,
      body: [project(p, site.featuredLabel, "../"),
             pager(projects, p, site.projectsIndexTitle || "프로젝트")].join("\n\n"),
    });
  }

  return shell(content, css, {
    prefix: "", nav: "index", canonicalPath: "index.html",
    title: site.title, description: site.description,
    body: compactHome(content), script: homeExperienceScript(content),
  });

}

// build.mjs 가 쓰는 진입점 — [{ path, html }, ...]
export function renderSite(content, css) {
  const pages = sitePages(content).map((pg) => ({
    path: pg.path,
    noIndex: !!pg.noIndex,
    html: renderPage(content, css, pg.key),
  }));
  // 404 와 옛 주소 안내는 목록/사이트맵에 넣지 않는다
  pages.push({ path: "404.html", html: renderPage(content, css, "404"), noIndex: true });
  if (devlogCount(content)) {
    // devlog.html -> notes.html. 이름을 바꾸기 전에 색인됐을 수 있어 남겨 둔다.
    pages.push({ path: "devlog.html", noIndex: true, html:
`<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex">
<link rel="canonical" href="notes.html">
<meta http-equiv="refresh" content="0; url=notes.html">
<title>기획 노트로 이동합니다</title>
</head>
<body>
<p><a href="notes.html">기획 노트로 이동합니다.</a></p>
<script>location.replace("notes.html");</script>
</body>
</html>
` });
  }
  return pages;
}
