import fs from 'node:fs';
import path from 'node:path';
import { VERSION } from './version.mjs';
import { compileDeck } from './compiler.mjs';
import { startServer } from './server.mjs';
import { validateDeck } from './validator.mjs';
import { captureDeck } from './capture.mjs';
import { installFontPreset, listFontPresets } from './lib/fonts.mjs';
import { startStudio } from './studio.mjs';
import { openUrl } from './lib/open-browser.mjs';
import { formatDiag } from './lib/diagnostics.mjs';
import { loadManifest } from './lib/manifest.mjs';
import { formatCommentsForCli, loadComments, resolveComments } from './lib/comments.mjs';
import { initDeck, newSlide, upgradeDeck } from './lib/scaffold.mjs';
import { toPosix } from './lib/util.mjs';

function parseArgs(argv) {
  const args = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok === '--version' || tok === '-v') {
      args.flags.version = true;
    } else if (tok === '--help' || tok === '-h') {
      args.flags.help = true;
    } else if (tok.startsWith('--')) {
      const eq = tok.indexOf('=');
      if (eq !== -1) {
        args.flags[tok.slice(2, eq)] = tok.slice(eq + 1);
      } else {
        const key = tok.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--')) {
          args.flags[key] = next;
          i++;
        } else {
          args.flags[key] = true;
        }
      }
    } else {
      args._.push(tok);
    }
  }
  return args;
}

function printHelp() {
  console.log(`deck-studio v${VERSION}

사용법:
  node cli/deck.mjs <명령> [옵션]

공통 옵션:
  --root <dir>                                    대상 덱 루트 지정 (기본: 현재 작업 디렉터리)

명령:
  studio [--port 3000] [--open]                  프로젝트 홈 & 통합 스튜디오 서버 시작
  init <dir> [--force]                            새 독립 실행형 덱 프로젝트 생성
  new <slug> [--after <id>] [--layout standard|bleed] [--chapter <name>] [--title <text>]
                                                  새 슬라이드 조각 생성 및 deck.json 등록
  dev [--port 3000] [--poll [ms]] [--open]        로컬 프리뷰 서버 + SSE + 인스펙터/코멘트 API 시작
  validate [--json] [--strict]                    전체 정적 린트 실행 (E01~E14, W01~W19)
  capture [--slide <id>] [--all] [--all-steps] [--offline] [--port 3000]
                                                  Playwright 1920×1080 캡처 및 DOM 감사
  build [--out <path>] [--external-assets]        validate 통과 후 오프라인 단일 HTML 번들 생성
  comments [resolve <id...>] [--slide <id>] [--all]
                                                  브라우저 코멘트 조회 또는 해결 처리
  fonts [프리셋명]                                로컬 폰트 프리셋 목록 조회 또는 번들 설치
  upgrade --from <도구경로>                       덱의 cli/·runtime/만 지정 도구 버전으로 갱신
  help                                            도움말 출력`);
}

function formatBytes(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

async function runDev(root, flags) {
  const port = flags.port !== undefined && flags.port !== true ? Number(flags.port) : 3000;
  const poll = flags.poll === true ? 300 : flags.poll ? Number(flags.poll) : null;
  const srv = await startServer({ root, port, poll });
  const url = `http://127.0.0.1:${srv.port}/`;
  console.log(`deck-studio v${VERSION} 개발 서버 실행 중: ${url}`);
  console.log(`대상 덱: ${toPosix(root)}`);
  if (flags.open) {
    openUrl(url);
  }

  const shutdown = async () => {
    console.log('\n개발 서버를 종료합니다...');
    await srv.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

async function runStudio(flags) {
  const port = flags.port !== undefined && flags.port !== true ? Number(flags.port) : 3000;
  const toolRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
  const hub = await startStudio({ toolRoot, port });
  const url = `http://127.0.0.1:${hub.port}/`;
  console.log(`deck-studio v${VERSION} 홈 서버 실행 중: ${url}`);
  if (flags.open) {
    openUrl(url);
  }

  const shutdown = async () => {
    console.log('\n스튜디오 서버를 종료합니다...');
    await hub.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

async function runBuild(root, flags) {
  const validation = await validateDeck(root);
  if (validation.errors.length > 0) {
    for (const w of validation.warnings) {
      console.warn(`[경고] ${formatDiag(w)}`);
    }
    for (const e of validation.errors) {
      console.error(`[오류] ${formatDiag(e)}`);
    }
    console.error(`빌드 중단: validate 오류 ${validation.errors.length}건`);
    process.exit(1);
  }

  const manifest = loadManifest(root);
  if (manifest.fatal) {
    for (const e of manifest.errors) console.error(formatDiag(e));
    process.exit(1);
  }

  const externalAssets = Boolean(flags['external-assets']);
  const result = await compileDeck(root, { mode: 'build', externalAssets });

  // Merge validation warnings with any build-specific warnings (e.g., W08_EXTERNAL_VIDEO)
  const seenWarn = new Set();
  const allWarnings = [...validation.warnings, ...result.warnings].filter((w) => {
    const key = `${w.file}|${w.line}|${w.col}|${w.code}`;
    if (seenWarn.has(key)) return false;
    seenWarn.add(key);
    return true;
  });

  for (const w of allWarnings) {
    console.warn(`[경고] ${formatDiag(w)}`);
  }

  if (result.errors.length > 0 || result.fatal || !result.html) {
    for (const e of result.errors) {
      console.error(`[오류] ${formatDiag(e)}`);
    }
    console.error(`빌드 실패: 오류 ${result.errors.length}건`);
    process.exit(1);
  }

  const outRel =
    typeof flags.out === 'string' ? flags.out : manifest.config.build.output || 'dist/deck.html';
  const outAbs = path.resolve(root, outRel);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, result.html, 'utf8');

  for (const cp of result.copies) {
    const dest = path.resolve(path.dirname(outAbs), cp.toRel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(cp.from, dest);
  }

  const htmlBytes = Buffer.byteLength(result.html, 'utf8');
  console.log(
    `빌드 완료: ${toPosix(path.relative(root, outAbs))} (${formatBytes(htmlBytes)}, 슬라이드 ${result.slides.length}장)`
  );

  if (result.assets.length > 0) {
    const top5 = [...result.assets].sort((a, b) => b.bytes - a.bytes).slice(0, 5);
    console.log('에셋 용량 Top 5:');
    for (const a of top5) {
      console.log(`  - ${a.rel}: ${formatBytes(a.bytes)} (참조 ${a.refs}회, ${a.mode})`);
    }
  }

  const warnAssetBytes = manifest.config.build.warnAssetBytes ?? 1572864;
  for (const a of result.assets) {
    if (a.bytes > warnAssetBytes) {
      console.warn(`[W03_ASSET_HEAVY] 단일 에셋 용량 초과: ${a.rel} (${formatBytes(a.bytes)})`);
    }
  }

  const warnTotalBytes = manifest.config.build.warnTotalBytes ?? 15728640;
  if (htmlBytes > warnTotalBytes) {
    console.warn(
      `[용량 경고] 번들 전체 크기가 권고 상한(${formatBytes(warnTotalBytes)})을 초과했습니다: ${formatBytes(htmlBytes)}`
    );
  }

  if (result.copies.some((c) => /\.(mp4|webm)$/i.test(c.toRel))) {
    console.log('[안내] 영상 에셋이 포함되어 dist/assets/에 별도 복사되었습니다(완전 단일 파일 아님).');
  }
}

async function runValidate(root, flags) {
  const result = await validateDeck(root);
  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          errors: result.errors,
          warnings: result.warnings,
        },
        null,
        2
      )
    );
  } else {
    for (const e of result.errors) console.error(`[오류] ${formatDiag(e)}`);
    for (const w of result.warnings) console.warn(`[경고] ${formatDiag(w)}`);
    console.log(`검사 완료: 오류 ${result.errors.length}건, 경고 ${result.warnings.length}건`);
  }
  if (result.errors.length > 0 || (flags.strict && result.warnings.length > 0)) {
    process.exit(1);
  }
}

function runInit(args, flags) {
  const target = args[1];
  if (!target) {
    console.error('사용법: node cli/deck.mjs init <dir> [--force]');
    process.exit(1);
  }
  const res = initDeck(target, { force: Boolean(flags.force) });
  console.log(`프로젝트 초기화 완료: ${toPosix(res.targetDir)} (deck-studio v${res.version})`);
  console.log('다음 명령으로 시작할 수 있습니다:');
  console.log(`  cd ${toPosix(res.targetDir)}`);
  console.log('  node cli/deck.mjs dev');
}

function runNew(root, args, flags) {
  const slug = args[1];
  if (!slug) {
    console.error(
      '사용법: node cli/deck.mjs new <slug> [--after <id>] [--layout standard|bleed] [--chapter <name>] [--title <text>]'
    );
    process.exit(1);
  }
  const res = newSlide(root, slug, {
    after: typeof flags.after === 'string' ? flags.after : null,
    layout: typeof flags.layout === 'string' ? flags.layout : 'standard',
    chapter: typeof flags.chapter === 'string' ? flags.chapter : '새 챕터',
    title: typeof flags.title === 'string' ? flags.title : null,
  });
  console.log(`새 슬라이드 생성 및 등록 완료: ${res.file} (id: ${res.id})`);
}

function runUpgrade(root, flags) {
  const from = typeof flags.from === 'string' ? flags.from : null;
  if (!from) {
    console.error('사용법: node cli/deck.mjs upgrade --from <도구경로> [--root <dir>]');
    process.exit(1);
  }
  const res = upgradeDeck(root, from);
  console.log(`업그레이드 완료: v${res.fromVersion} -> v${res.toVersion}`);
}

function runComments(root, args, flags) {
  const sub = args[1];
  if (sub === 'resolve') {
    const ids = args.slice(2);
    if (ids.length === 0) {
      console.error('사용법: node cli/deck.mjs comments resolve <id...>');
      process.exit(1);
    }
    const res = resolveComments(root, ids);
    if (res.resolved.length > 0) {
      console.log(`해결 처리 완료: ${res.resolved.join(', ')}`);
    }
    if (res.notFound.length > 0) {
      console.warn(`찾을 수 없는 코멘트 ID: ${res.notFound.join(', ')}`);
      if (res.resolved.length === 0) process.exit(1);
    }
    return;
  }

  const data = loadComments(root);
  let list = data.comments;
  if (typeof flags.slide === 'string') {
    list = list.filter((c) => c.slideId === flags.slide);
  }
  if (!flags.all) {
    list = list.filter((c) => c.status === 'open');
  }
  console.log(formatCommentsForCli(list));
}

async function runCapture(root, flags) {
  const slide = typeof flags.slide === 'string' ? flags.slide : null;
  const all = Boolean(flags.all);
  const allSteps = Boolean(flags['all-steps']);
  const offline = Boolean(flags.offline);
  const port = flags.port !== undefined && flags.port !== true ? Number(flags.port) : 3000;

  const res = await captureDeck(root, { slide, all, allSteps, offline, port });
  console.log(`캡처 완료: ${res.outDir} (슬라이드 ${res.results.length}장)`);
  for (const r of res.results) {
    console.log(
      `  - ${r.slideId}: PNG ${r.screenshots.length}장, ${r.auditFile} (이슈 ${r.issueCount}건)`
    );
    for (const ce of r.consoleErrors) {
      console.error(`    [consoleError] step ${ce.step}: ${ce.text}`);
    }
    for (const oe of r.overflowElements) {
      console.error(`    [overflow] step ${oe.step} ${oe.selector} (${oe.edges.join(', ')})`);
    }
    for (const ct of r.clippedTextElements) {
      console.error(`    [clipped] step ${ct.step} ${ct.selector} ("${ct.text}")`);
    }
    for (const bi of r.brokenImages) {
      console.error(`    [brokenImage] step ${bi.step} ${bi.src}`);
    }
    for (const mf of r.missingFonts) {
      console.error(`    [missingFont] step ${mf.step} ${mf.family}`);
    }
  }

  if (res.totalIssues > 0) {
    console.error(`DOM 감사 실패: 총 이슈 ${res.totalIssues}건`);
    process.exit(1);
  }
}

async function runFonts(root, args, _flags) {
  const presetId = args[1];
  if (!presetId) {
    console.log('사용 가능한 로컬 폰트 프리셋:');
    for (const p of listFontPresets()) {
      console.log(`  - ${p.id.padEnd(16)} ${p.label} (${p.fileCount}개 파일)`);
    }
    console.log('설치: node cli/deck.mjs fonts <프리셋명> [--root <dir>]');
    return;
  }
  const res = await installFontPreset(root, presetId);
  console.log(`폰트 설치 완료: ${res.preset} (${res.installed.length}개 파일, ${formatBytes(res.totalBytes)})`);
  for (const f of res.installed) {
    console.log(`  - ${f.src} (${f.family} ${f.weight})`);
  }
}

async function main() {
  const { _, flags } = parseArgs(process.argv.slice(2));
  if (flags.version) {
    console.log(VERSION);
    return;
  }
  const cmd = _[0];
  if (flags.help || !cmd || cmd === 'help') {
    printHelp();
    return;
  }

  const root = path.resolve(typeof flags.root === 'string' ? flags.root : process.cwd());

  if (cmd === 'studio') {
    await runStudio(flags);
  } else if (cmd === 'dev') {
    await runDev(root, flags);
  } else if (cmd === 'build') {
    await runBuild(root, flags);
  } else if (cmd === 'validate') {
    await runValidate(root, flags);
  } else if (cmd === 'init') {
    runInit(_, flags);
  } else if (cmd === 'new') {
    runNew(root, _, flags);
  } else if (cmd === 'upgrade') {
    runUpgrade(root, flags);
  } else if (cmd === 'comments') {
    runComments(root, _, flags);
  } else if (cmd === 'fonts') {
    await runFonts(root, _, flags);
  } else if (cmd === 'capture') {
    await runCapture(root, flags);
  } else {
    console.error(`알 수 없는 명령입니다: ${cmd}`);
    printHelp();
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(Number.isInteger(err.exitCode) ? err.exitCode : 1);
});
