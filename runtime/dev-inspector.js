(function () {
  'use strict';

  var stage = document.getElementById('stage');
  if (!stage) return;

  var params = new URLSearchParams(window.location.search);
  if (params.has('still') || params.has('presenter')) return;

  var RUNTIME_CLASSES = { in: 1, hi: 1, dim: 1, active: 1, 'deck-insp-hi': 1 };
  var PIN_SVG =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;vertical-align:-2px;">' +
    '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/>' +
    '<circle cx="12" cy="11" r="2.2"/>' +
    '</svg>';
  var PIN_BADGE_SVG =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="display:block;">' +
    '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/>' +
    '<circle cx="12" cy="11" r="2.2"/>' +
    '</svg>';
  var COMMENT_SVG =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">' +
    '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
    '</svg>';
  var STUDIO_SVG =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">' +
    '<path d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.4l-1.9-5.3L5 10.2l5.1-1.9z"/>' +
    '<path d="M19 3v3M20.5 4.5h-3"/>' +
    '</svg>';
  var PLAY_SVG =
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;">' +
    '<polygon points="6,4 20,12 6,20"/>' +
    '</svg>';
  var SAVE_SVG =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">' +
    '<path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 20h16"/>' +
    '</svg>';
  var MORE_SVG =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="display:block;">' +
    '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>' +
    '</svg>';
  var studioCtx = window.__DECK_STUDIO__ || {};
  var RAIL_WIDTH = 216;
  var BAR_HEIGHT = 48;

  var rootUi = document.createElement('div');
  rootUi.id = 'deck-inspector-root';
  rootUi.setAttribute('data-deck-ui', '1');
  document.body.appendChild(rootUi);

  var inspStyle = document.createElement('style');
  inspStyle.id = 'ds-inspector-ui-css';
  inspStyle.textContent =
    '#deck-inspector-root{color-scheme:dark;}' +
    '#deck-inspector-root *{scrollbar-width:thin;scrollbar-color:#334155 transparent;}' +
    '#deck-inspector-root *::-webkit-scrollbar{width:6px;height:6px;}' +
    '#deck-inspector-root *::-webkit-scrollbar-track{background:transparent;}' +
    '#deck-inspector-root *::-webkit-scrollbar-thumb{background:#334155;border-radius:999px;}' +
    '#deck-inspector-root *::-webkit-scrollbar-thumb:hover{background:#475569;}' +
    '#deck-inspector-root input::placeholder,#deck-inspector-root textarea::placeholder{color:#7C8EA8;}' +
    '.ds-checker-bg{background-color:#CBD5E1;background-image:linear-gradient(45deg,#94A3B8 25%,transparent 25%),linear-gradient(-45deg,#94A3B8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#94A3B8 75%),linear-gradient(-45deg,transparent 75%,#94A3B8 75%);background-size:10px 10px;background-position:0 0,0 5px,5px -5px,-5px 0;}';
  document.head.appendChild(inspStyle);

  var stageOverlay = document.createElement('div');
  stageOverlay.id = 'deck-inspector-stage-overlay';
  stageOverlay.style.cssText =
    'position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;pointer-events:none;z-index:9100;';
  rootUi.appendChild(stageOverlay);

  var toastEl = document.createElement('div');
  toastEl.id = 'deck-inspector-toast';
  toastEl.style.cssText =
    'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9955;' +
    'background:rgba(15,23,42,0.96);color:#F8FAFC;border:1px solid #38BDF8;' +
    'border-radius:999px;padding:8px 18px;font-family:"Pretendard","Noto Sans KR",sans-serif;' +
    'font-size:12.5px;font-weight:600;box-shadow:0 10px 28px rgba(0,0,0,0.45);' +
    'opacity:0;visibility:hidden;pointer-events:none;transition:opacity .15s ease;white-space:nowrap;';
  rootUi.appendChild(toastEl);

  var modeBadge = document.createElement('div');
  modeBadge.id = 'deck-inspector-mode';
  modeBadge.style.cssText =
    'position:fixed;top:60px;left:232px;z-index:9940;background:#1D4FBF;color:#FFFFFF;' +
    'border-radius:8px;padding:6px 12px;font-size:13px;font-weight:700;display:none;';
  rootUi.appendChild(modeBadge);

  // 1. Calm Top Header Bar (#deck-studio-bar)
  var studioBar = document.createElement('header');
  studioBar.id = 'deck-studio-bar';
  studioBar.style.cssText =
    'position:fixed;top:0;left:0;right:0;height:' +
    BAR_HEIGHT +
    'px;z-index:9935;' +
    'background:#0B1220;color:#F8FAFC;border-bottom:1px solid #1E293B;' +
    'padding:0 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;' +
    'font-family:"Pretendard","Noto Sans KR",sans-serif;font-size:13px;box-sizing:border-box;';

  var barLeft = document.createElement('div');
  barLeft.style.cssText = 'display:flex;align-items:center;gap:10px;min-width:0;';

  var barRight = document.createElement('div');
  barRight.style.cssText = 'display:flex;align-items:center;gap:8px;position:relative;';

  studioBar.appendChild(barLeft);
  studioBar.appendChild(barRight);
  rootUi.appendChild(studioBar);

  function mkBtn(id, label, styleVariant) {
    var b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.textContent = label;
    var bg = styleVariant === 'primary' ? '#1D4FBF' : styleVariant === 'ghost' ? 'transparent' : '#1E293B';
    var bd = styleVariant === 'primary' ? '#2563EB' : styleVariant === 'ghost' ? 'transparent' : '#334155';
    var fg = styleVariant === 'ghost' ? '#CBD5E1' : '#F8FAFC';
    b.style.cssText =
      'background:' +
      bg +
      ';color:' +
      fg +
      ';border:1px solid ' +
      bd +
      ';border-radius:7px;padding:6px 11px;font-size:12px;font-weight:600;cursor:pointer;' +
      'white-space:nowrap;display:inline-flex;align-items:center;gap:5px;transition:background .15s ease,border-color .15s ease,color .15s ease,box-shadow .15s ease;';
    return b;
  }

  function setBtnActive(btn, active) {
    if (!btn) return;
    if (btn.dataset && btn.dataset.capsule === '1') {
      btn.style.background = active ? '#0284C7' : 'transparent';
      btn.style.borderColor = active ? '#38BDF8' : 'transparent';
      btn.style.color = active ? '#FFFFFF' : '#CBD5E1';
      return;
    }
    btn.style.background = active ? '#0284C7' : '#1E293B';
    btn.style.borderColor = active ? '#38BDF8' : '#334155';
    btn.style.color = '#F8FAFC';
  }

  function setStudioBtnActive(active) {
    if (!btnCopyPrompt) return;
    btnCopyPrompt.style.boxShadow = active ? '0 0 0 2px rgba(56,189,248,0.45), 0 4px 16px rgba(2,132,199,0.45)' : '0 2px 10px rgba(2,132,199,0.28)';
    btnCopyPrompt.style.borderColor = active ? '#7DD3FC' : '#38BDF8';
  }

  if (studioCtx.hubUrl) {
    var btnHome = mkBtn('ds-btn-home', '← 홈');
    btnHome.style.background = 'transparent';
    btnHome.style.borderColor = '#273549';
    btnHome.style.color = '#CBD5E1';
    btnHome.style.padding = '5px 9px';
    btnHome.addEventListener('mouseenter', function () {
      btnHome.style.background = '#1E293B';
      btnHome.style.color = '#F8FAFC';
    });
    btnHome.addEventListener('mouseleave', function () {
      btnHome.style.background = 'transparent';
      btnHome.style.color = '#CBD5E1';
    });
    btnHome.addEventListener('click', function () {
      window.location.href = studioCtx.hubUrl;
    });
    barLeft.appendChild(btnHome);
  }

  var deckTitleEl = document.createElement('strong');
  deckTitleEl.id = 'ds-deck-title';
  deckTitleEl.style.cssText = 'font-size:14px;font-weight:700;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px;';
  barLeft.appendChild(deckTitleEl);

  var slideFilePill = document.createElement('button');
  slideFilePill.id = 'ds-slide-file';
  slideFilePill.type = 'button';
  slideFilePill.title = '클릭하여 슬라이드 파일 경로 복사';
  slideFilePill.style.cssText =
    'background:rgba(30,41,59,0.75);color:#A8B8CE;border:1px solid #24324D;border-radius:999px;' +
    'padding:3px 10px;font-size:11.5px;font-family:ui-monospace,Consolas,monospace;cursor:pointer;white-space:nowrap;transition:color .15s ease,border-color .15s ease;';
  slideFilePill.addEventListener('mouseenter', function () {
    slideFilePill.style.color = '#38BDF8';
    slideFilePill.style.borderColor = '#38BDF8';
  });
  slideFilePill.addEventListener('mouseleave', function () {
    slideFilePill.style.color = '#A8B8CE';
    slideFilePill.style.borderColor = '#24324D';
  });
  slideFilePill.addEventListener('click', function () {
    var info = getActiveSlideInfo();
    if (!info.file) return;
    copyText(info.file);
    showToast('파일 경로 복사됨: ' + info.file);
  });
  barLeft.appendChild(slideFilePill);

  // Right Group 1: AI Edit Capsule (Pin · Comments · AI Studio)
  var aiGroup = document.createElement('div');
  aiGroup.id = 'ds-bar-ai-group';
  aiGroup.style.cssText =
    'display:inline-flex;align-items:center;gap:3px;padding:3px;' +
    'background:#09101E;border:1px solid #1E293B;border-radius:10px;';

  var btnComment = mkBtn('ds-btn-comment', '', 'ghost');
  btnComment.dataset.capsule = '1';
  btnComment.innerHTML = PIN_SVG + '<span>핀 찍기</span>';
  btnComment.style.padding = '5px 9px';
  btnComment.title = '화면 위 수정할 위치를 클릭해 핀 남기기 (C)';
  btnComment.addEventListener('mouseenter', function () {
    if (!commentMode) { btnComment.style.background = '#17253D'; btnComment.style.color = '#F8FAFC'; }
  });
  btnComment.addEventListener('mouseleave', function () {
    if (!commentMode) { btnComment.style.background = 'transparent'; btnComment.style.color = '#CBD5E1'; }
  });

  var btnCommentsList = mkBtn('ds-btn-comments-list', '', 'ghost');
  btnCommentsList.dataset.capsule = '1';
  btnCommentsList.innerHTML =
    COMMENT_SVG +
    '<span>코멘트</span>' +
    '<span id="ds-btn-cmt-badge" style="display:none;background:#0284C7;color:#FFFFFF;border-radius:999px;padding:0 6px;font-size:10px;font-weight:800;line-height:16px;min-width:16px;text-align:center;"></span>';
  btnCommentsList.style.padding = '5px 9px';
  btnCommentsList.title = '등록된 코멘트 목록 보기 / 관리 (Shift+C)';
  btnCommentsList.addEventListener('mouseenter', function () {
    if (!commentsPanelOpen) { btnCommentsList.style.background = '#17253D'; btnCommentsList.style.color = '#F8FAFC'; }
  });
  btnCommentsList.addEventListener('mouseleave', function () {
    if (!commentsPanelOpen) { btnCommentsList.style.background = 'transparent'; btnCommentsList.style.color = '#CBD5E1'; }
  });
  var cmtBadgeEl = btnCommentsList.querySelector('#ds-btn-cmt-badge');

  var btnCopyPrompt = mkBtn('ds-btn-copy-prompt', '', 'primary');
  btnCopyPrompt.innerHTML = STUDIO_SVG + '<span>AI 스튜디오</span>';
  btnCopyPrompt.title = 'AI 수정 지시 스튜디오 열기 / 닫기';
  btnCopyPrompt.style.background = 'linear-gradient(135deg,#0284C7,#1D4FBF)';
  btnCopyPrompt.style.borderColor = '#38BDF8';
  btnCopyPrompt.style.color = '#FFFFFF';
  btnCopyPrompt.style.padding = '5px 12px';
  btnCopyPrompt.style.fontWeight = '700';
  btnCopyPrompt.style.boxShadow = '0 2px 10px rgba(2,132,199,0.28)';

  [btnComment, btnCommentsList, btnCopyPrompt].forEach(function (b) {
    aiGroup.appendChild(b);
  });

  var barSep = document.createElement('span');
  barSep.style.cssText = 'width:1px;height:20px;background:#1E293B;margin:0 2px;flex-shrink:0;';

  // Right Group 2: Present · Export · More
  var btnPresent = mkBtn('ds-btn-present', '');
  btnPresent.innerHTML = PLAY_SVG + '<span>발표</span>';
  btnPresent.style.background = '#172033';
  btnPresent.style.borderColor = '#273549';
  btnPresent.style.color = '#E2E8F0';
  btnPresent.style.padding = '6px 10px';
  btnPresent.title = '발표 미리보기 모드';

  var btnBuild = mkBtn('ds-btn-build', '');
  btnBuild.innerHTML = SAVE_SVG + '<span>HTML 저장</span>';
  btnBuild.style.background = '#0F2942';
  btnBuild.style.borderColor = '#1D4FBF';
  btnBuild.style.color = '#E0F2FE';
  btnBuild.style.padding = '6px 11px';
  btnBuild.title = '오프라인 단일 HTML 파일(dist/deck.html)로 저장';

  var btnMore = mkBtn('ds-btn-more', '');
  btnMore.innerHTML = MORE_SVG;
  btnMore.style.background = 'transparent';
  btnMore.style.borderColor = '#273549';
  btnMore.style.color = '#CBD5E1';
  btnMore.style.padding = '6px 8px';
  btnMore.title = '더보기 (설정 · 에셋 · 히스토리 · 점검)';
  btnMore.addEventListener('mouseenter', function () {
    btnMore.style.background = '#1E293B';
    btnMore.style.color = '#F8FAFC';
  });
  btnMore.addEventListener('mouseleave', function () {
    if (!moreOpen) {
      btnMore.style.background = 'transparent';
      btnMore.style.color = '#CBD5E1';
    }
  });

  barRight.appendChild(aiGroup);
  barRight.appendChild(barSep);
  barRight.appendChild(btnPresent);
  barRight.appendChild(btnBuild);
  barRight.appendChild(btnMore);

  // Return-to-edit pill shown only in Present Preview mode
  var btnEditMode = mkBtn('ds-btn-edit', '편집으로 돌아가기');
  btnEditMode.style.cssText =
    'position:fixed;top:12px;right:14px;z-index:9945;background:rgba(15,23,42,0.85);' +
    'color:#F8FAFC;border:1px solid #475569;border-radius:999px;padding:6px 12px;' +
    'font-size:12px;font-weight:600;cursor:pointer;display:none;';
  rootUi.appendChild(btnEditMode);

  // Grouped More dropdown menu
  var moreMenu = document.createElement('div');
  moreMenu.id = 'ds-more-menu';
  moreMenu.style.cssText =
    'position:absolute;top:44px;right:0;width:224px;background:#0F172A;border:1px solid #334155;' +
    'border-radius:11px;padding:6px;display:none;flex-direction:column;gap:2px;' +
    'box-shadow:0 16px 38px rgba(0,0,0,0.55);z-index:9950;';
  barRight.appendChild(moreMenu);

  var moreOpen = false;
  function setMoreOpen(on) {
    moreOpen = on;
    moreMenu.style.display = on ? 'flex' : 'none';
    if (!on) {
      btnMore.style.background = 'transparent';
      btnMore.style.color = '#CBD5E1';
    } else {
      btnMore.style.background = '#1E293B';
      btnMore.style.color = '#F8FAFC';
    }
  }

  function addMoreSection(label, addDivider) {
    if (addDivider) {
      var div = document.createElement('div');
      div.style.cssText = 'height:1px;background:#1E293B;margin:4px 4px;';
      moreMenu.appendChild(div);
    }
    var secLbl = document.createElement('div');
    secLbl.textContent = label;
    secLbl.style.cssText =
      'padding:4px 10px 2px;font-size:10px;font-weight:700;letter-spacing:.04em;color:#64748B;';
    moreMenu.appendChild(secLbl);
  }

  function addMoreItem(id, label, onClick) {
    var item = document.createElement('button');
    item.type = 'button';
    item.id = id;
    item.textContent = label;
    item.style.cssText =
      'background:transparent;color:#E2E8F0;border:none;border-radius:6px;padding:7px 10px;' +
      'text-align:left;font-size:12.5px;cursor:pointer;';
    item.addEventListener('mouseenter', function () { item.style.background = '#1E293B'; });
    item.addEventListener('mouseleave', function () { item.style.background = 'transparent'; });
    item.addEventListener('click', function () {
      setMoreOpen(false);
      onClick();
    });
    moreMenu.appendChild(item);
    return item;
  }

  addMoreSection('덱 관리', false);
  addMoreItem('ds-more-settings', '덱 설정 (헤더 · 테마 · 폰트)', function () { toggleSettingsPanel(); });
  addMoreItem('ds-more-assets', '이미지 에셋 업로드', function () { toggleAssetsPanel(); });
  addMoreItem('ds-more-history', '버전 복원 (히스토리)', function () { toggleHistoryPanel(); });

  addMoreSection('발표 보기', true);
  addMoreItem('ds-more-grid', '슬라이드 그리드 (G)', function () {
    if (window.Deck && window.Deck.toggleGrid) window.Deck.toggleGrid(true);
  });
  addMoreItem('ds-more-presenter', '발표자 창 (P)', function () {
    if (window.Deck && window.Deck.openPresenter) window.Deck.openPresenter();
  });
  addMoreItem('ds-more-notes', '발표자 노트 (N)', function () {
    if (window.Deck && window.Deck.toggleNotes) window.Deck.toggleNotes();
  });
  addMoreItem('ds-more-pdf', 'PDF 인쇄', function () { window.print(); });

  addMoreSection('점검 · 도구', true);
  addMoreItem('ds-more-validate', '문법·에셋 검사', function () { runValidate(); });
  addMoreItem('ds-more-capture', '화면 캡처 (PNG)', function () {
    var active = getActiveSlideInfo();
    showToast('슬라이드 캡처 중...');
    fetch('/__api/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slide: active.slideId || null, allSteps: true }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          showToast(
            res.data.playwrightMissing
              ? 'Playwright 미설치: npm i -D playwright && npx playwright install chromium'
              : res.data.error || '캡처 실패'
          );
          return;
        }
        var files = res.data.files || [];
        if (files.length > 0) {
          copyText(files.join('\n'));
          showToast('캡처 완료 (' + files.length + '장) · 경로 복사됨');
        } else {
          showToast('캡처 완료 (이슈 ' + (res.data.totalIssues || 0) + '건)');
        }
      })
      .catch(function () {
        showToast('캡처 요청 실패');
      });
  });
  var moreOverflowBtn = addMoreItem('ds-more-overflow', '오버플로 표시 (O)', function () {
    overflowActive = !overflowActive;
    moreOverflowBtn.textContent = overflowActive ? '✓ 오버플로 표시 (O)' : '오버플로 표시 (O)';
    updateModeBadge();
    renderOverflowMarkers();
  });
  addMoreItem('ds-more-folder', '폴더 열기', function () {
    fetch('/__api/open-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: 'root' }),
    });
  });

  btnMore.addEventListener('click', function (e) {
    e.stopPropagation();
    setMoreOpen(!moreOpen);
  });

  // 2. Left Slide Thumbnail Rail (#deck-slide-rail)
  var slideRail = document.createElement('aside');
  slideRail.id = 'deck-slide-rail';
  slideRail.style.cssText =
    'position:fixed;top:' +
    BAR_HEIGHT +
    'px;left:0;bottom:0;width:' +
    RAIL_WIDTH +
    'px;z-index:9910;' +
    'background:#0B1222;border-right:1px solid #1E293B;display:flex;flex-direction:column;' +
    'font-family:"Pretendard","Noto Sans KR",sans-serif;box-sizing:border-box;';

  var railHead = document.createElement('div');
  railHead.id = 'ds-rail-head';
  railHead.style.cssText =
    'padding:8px 12px;border-bottom:1px solid #1E293B;background:#0F172A;' +
    'display:flex;align-items:center;justify-content:space-between;font-size:12px;';
  railHead.innerHTML =
    '<span style="color:#94A3B8;font-weight:700;">슬라이드</span>' +
    '<div style="display:flex;align-items:center;gap:6px;">' +
    '  <span id="ds-rail-counter" style="background:#1E293B;color:#38BDF8;border:1px solid #334155;border-radius:999px;padding:1px 9px;font-family:ui-monospace,Consolas,monospace;font-weight:700;">1 / 1</span>' +
    '  <button type="button" id="ds-btn-grid" title="전체 슬라이드 그리드 보기 (G)" style="background:#1E293B;color:#E2E8F0;border:1px solid #334155;border-radius:6px;padding:2px 7px;font-size:11px;font-weight:700;cursor:pointer;">전체</button>' +
    '</div>';

  var railList = document.createElement('div');
  railList.id = 'ds-rail-list';
  railList.style.cssText =
    'flex:1;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;padding:10px;display:flex;flex-direction:column;gap:10px;';

  var railFoot = document.createElement('div');
  railFoot.style.cssText = 'padding:10px;border-top:1px solid #1E293B;background:#0F172A;';
  railFoot.innerHTML =
    '<button type="button" id="ds-btn-add-slide" style="width:100%;background:#1E293B;color:#E2E8F0;border:1px solid #334155;border-radius:8px;padding:8px;font-size:12px;font-weight:700;cursor:pointer;">+ 페이지 추가</button>' +
    '<form id="ds-add-slide-form" style="display:none;flex-direction:column;gap:6px;">' +
    '  <input id="ds-add-title" type="text" placeholder="새 페이지 제목 입력..." required style="width:100%;box-sizing:border-box;background:#1E293B;color:#F8FAFC;border:1px solid #38BDF8;border-radius:6px;padding:7px 8px;font-size:12px;" />' +
    '  <div style="display:flex;gap:6px;">' +
    '    <button type="submit" style="flex:1;background:#1D4FBF;color:#FFF;border:none;border-radius:6px;padding:6px;font-size:12px;font-weight:700;cursor:pointer;">추가</button>' +
    '    <button type="button" id="ds-add-cancel" style="background:#334155;color:#E2E8F0;border:none;border-radius:6px;padding:6px 10px;font-size:12px;cursor:pointer;">취소</button>' +
    '  </div>' +
    '</form>';

  slideRail.appendChild(railHead);
  slideRail.appendChild(railList);
  slideRail.appendChild(railFoot);
  rootUi.appendChild(slideRail);
  var railCounterEl = document.getElementById('ds-rail-counter');
  var btnGridEl = document.getElementById('ds-btn-grid');
  if (btnGridEl) {
    btnGridEl.addEventListener('click', function (e) {
      e.stopPropagation();
      if (window.Deck && window.Deck.toggleGrid) window.Deck.toggleGrid(true);
    });
  }

  var btnAddSlide = document.getElementById('ds-btn-add-slide');
  var addSlideForm = document.getElementById('ds-add-slide-form');
  var addTitleInput = document.getElementById('ds-add-title');

  btnAddSlide.addEventListener('click', function () {
    btnAddSlide.style.display = 'none';
    addSlideForm.style.display = 'flex';
    addTitleInput.value = '';
    addTitleInput.focus();
  });
  document.getElementById('ds-add-cancel').addEventListener('click', function () {
    addSlideForm.style.display = 'none';
    btnAddSlide.style.display = 'block';
  });
  addSlideForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var title = addTitleInput.value.trim();
    if (!title) return;
    var active = getActiveSlideInfo();
    fetch('/__api/slides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title, chapter: '본론', layout: 'standard', after: active.slideId || null }),
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res.no) window.location.hash = '#' + res.no;
        window.location.reload();
      });
  });

  function fitRailThumbs() {
    var boxes = railList.querySelectorAll('.ds-rail-thumb-box');
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      var clone = box.querySelector('.ds-rail-thumb-clone');
      if (!clone) continue;
      var w = box.clientWidth || 168;
      clone.style.transform = 'scale(' + (w / 1920).toFixed(6) + ')';
    }
  }

  function renderRail() {
    var meta = window.Deck && window.Deck.meta ? window.Deck.meta() : { title: '', slides: [] };
    deckTitleEl.textContent = meta.title || document.title || 'deck-studio';
    var st = window.Deck && window.Deck.state ? window.Deck.state() : { index: 0 };
    var slides = meta.slides || [];
    var activeSlide = slides[st.index] || {};
    slideFilePill.textContent = activeSlide.file || '';
    if (railCounterEl) {
      railCounterEl.textContent = (slides.length ? st.index + 1 : 0) + ' / ' + slides.length;
    }

    railList.innerHTML = '';
    var dragFromIdx = -1;
    function clearDragIndicators() {
      var allCards = railList.querySelectorAll('.ds-rail-card');
      for (var ci = 0; ci < allCards.length; ci++) {
        allCards[ci].style.boxShadow = 'none';
      }
    }
    slides.forEach(function (s, idx) {
      var isCurrent = idx === st.index;
      var card = document.createElement('div');
      card.className = 'ds-rail-card';
      card.dataset.slideIndex = String(idx);
      card.draggable = true;
      card.style.cssText =
        'position:relative;width:100%;flex-shrink:0;box-sizing:border-box;overflow:hidden;background:' +
        (isCurrent ? '#172554' : '#111827') +
        ';border:2px solid ' +
        (isCurrent ? '#38BDF8' : '#1E293B') +
        ';border-radius:8px;padding:6px;cursor:pointer;transition:border-color .15s ease;';

      var thumbBox = document.createElement('div');
      thumbBox.className = 'ds-rail-thumb-box';
      thumbBox.style.cssText =
        'position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:4px;' +
        'background:var(--canvas);margin:0 auto;';

      var thumbClone = window.Deck && window.Deck.cloneSlideThumb ? window.Deck.cloneSlideThumb(idx) : null;
      if (thumbClone) {
        thumbClone.classList.add('ds-rail-thumb-clone');
        thumbClone.style.cssText =
          'position:absolute;left:0;top:0;width:1920px;height:1080px;box-sizing:border-box;' +
          'word-break:keep-all;font-synthesis:none;overflow:hidden;' +
          'transform:scale(0.0875);transform-origin:0 0;opacity:1;visibility:visible;pointer-events:none;' +
          'background:var(--canvas);color:var(--ink);font-family:var(--font);';
        thumbBox.appendChild(thumbClone);
      }

      var thumbBadge = document.createElement('span');
      thumbBadge.className = 'ds-rail-badge';
      thumbBadge.textContent = String(idx + 1);
      thumbBadge.style.cssText =
        'position:absolute;top:5px;left:5px;z-index:2;min-width:20px;height:20px;padding:0 6px;' +
        'border-radius:999px;display:inline-flex;align-items:center;justify-content:center;' +
        'font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:800;' +
        'background:' + (isCurrent ? '#0284C7' : 'rgba(15,23,42,0.88)') +
        ';color:#F8FAFC;border:1px solid ' + (isCurrent ? '#38BDF8' : '#475569') + ';';
      thumbBox.appendChild(thumbBadge);

      var caption = document.createElement('div');
      caption.style.cssText =
        'margin-top:6px;font-size:12px;color:#E2E8F0;display:flex;align-items:center;gap:6px;';
      var noEl = document.createElement('span');
      noEl.style.cssText = 'color:#38BDF8;font-family:ui-monospace,Consolas,monospace;font-weight:700;';
      noEl.textContent = String(idx + 1);
      var titleEl = document.createElement('span');
      titleEl.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;';
      titleEl.textContent = s.title || s.id;
      caption.appendChild(noEl);
      caption.appendChild(titleEl);

      // Small reorder arrows shown on hover
      var moveBox = document.createElement('div');
      moveBox.style.cssText =
        'position:absolute;top:8px;right:8px;display:none;gap:2px;z-index:3;' +
        'background:rgba(9,16,30,0.92);border:1px solid #334155;border-radius:6px;padding:2px;' +
        'box-shadow:0 4px 12px rgba(0,0,0,0.5);';
      function mkMove(txt, dir, disabled) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = txt;
        b.disabled = disabled;
        b.style.cssText =
          'background:transparent;color:#F8FAFC;border:none;' +
          'border-radius:4px;padding:2px 5px;font-size:11px;font-weight:700;cursor:pointer;opacity:' +
          (disabled ? '0.35' : '1') +
          ';';
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var ids = slides.map(function (x) { return x.id; });
          var swap = idx + dir;
          if (swap < 0 || swap >= ids.length) return;
          var tmp = ids[swap];
          ids[swap] = ids[idx];
          ids[idx] = tmp;
          fetch('/__api/slides/reorder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ order: ids }),
          }).then(function () {
            if (window.Deck && window.Deck.saveState) window.Deck.saveState();
            window.location.reload();
          });
        });
        return b;
      }
      moveBox.appendChild(mkMove('↑', -1, idx === 0));
      moveBox.appendChild(mkMove('↓', 1, idx === slides.length - 1));

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.textContent = '✎';
      editBtn.title = '제목 · 챕터 수정';
      editBtn.style.cssText =
        'background:rgba(15,23,42,0.88);color:#FDE68A;border:1px solid #475569;' +
        'border-radius:4px;padding:1px 5px;font-size:11px;cursor:pointer;';
      editBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        openSlideMetaModal(s, idx);
      });
      moveBox.appendChild(editBtn);

      var dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.textContent = '⧉';
      dupBtn.title = '슬라이드 복제';
      dupBtn.style.cssText =
        'background:rgba(15,23,42,0.88);color:#38BDF8;border:1px solid #475569;' +
        'border-radius:4px;padding:1px 5px;font-size:11px;cursor:pointer;';
      dupBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        fetch('/__api/slides/duplicate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: s.id }),
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              showToast(res.data.error || '슬라이드 복제 실패');
              return;
            }
            if (res.data.no) window.location.hash = '#' + res.data.no;
            window.location.reload();
          });
      });
      moveBox.appendChild(dupBtn);

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '×';
      delBtn.title = '슬라이드 삭제';
      var delDisabled = slides.length <= 1;
      delBtn.disabled = delDisabled;
      delBtn.style.cssText =
        'background:rgba(127,29,29,0.9);color:#FEE2E2;border:1px solid #991B1B;' +
        'border-radius:4px;padding:1px 6px;font-size:11px;cursor:pointer;opacity:' +
        (delDisabled ? '0.35' : '1') +
        ';';
      delBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (delDisabled) return;
        if (!window.confirm('"' + (s.title || s.id) + '" 슬라이드를 삭제할까요?')) return;
        fetch('/__api/slides/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: s.id }),
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              showToast(res.data.error || '슬라이드 삭제 실패');
              return;
            }
            var cur = (window.Deck && window.Deck.state ? window.Deck.state().index : 0) + 1;
            var rem = res.data.remaining || 1;
            window.location.hash = '#' + Math.min(cur, rem);
            window.location.reload();
          });
      });
      moveBox.appendChild(delBtn);

      card.addEventListener('mouseenter', function () { moveBox.style.display = 'flex'; });
      card.addEventListener('mouseleave', function () { moveBox.style.display = 'none'; });
      card.addEventListener('dragstart', function (e) {
        dragFromIdx = idx;
        card.style.opacity = '0.45';
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(idx));
        }
      });
      card.addEventListener('dragend', function () {
        card.style.opacity = '1';
        dragFromIdx = -1;
        clearDragIndicators();
      });
      card.addEventListener('dragover', function (e) {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        clearDragIndicators();
        if (dragFromIdx !== -1 && dragFromIdx !== idx) {
          card.style.boxShadow = dragFromIdx > idx ? '0 -3px 0 #38BDF8' : '0 3px 0 #38BDF8';
        }
      });
      card.addEventListener('dragleave', function () {
        card.style.boxShadow = 'none';
      });
      card.addEventListener('drop', function (e) {
        e.preventDefault();
        e.stopPropagation();
        clearDragIndicators();
        var rawIdx = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        var fromIdx = dragFromIdx >= 0 ? dragFromIdx : parseInt(rawIdx || '-1', 10);
        dragFromIdx = -1;
        if (isNaN(fromIdx) || fromIdx < 0 || fromIdx === idx || fromIdx >= slides.length) return;
        var ids = slides.map(function (x) { return x.id; });
        var moved = ids.splice(fromIdx, 1)[0];
        ids.splice(idx, 0, moved);
        fetch('/__api/slides/reorder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: ids }),
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              showToast(res.data.error || '순서 변경 실패');
              return;
            }
            window.location.hash = '#' + (idx + 1);
            showToast('슬라이드 순서가 변경되었습니다');
            window.location.reload();
          })
          .catch(function () {
            showToast('순서 변경 요청 실패');
          });
      });
      card.addEventListener('click', function () {
        if (window.Deck) window.Deck.go(idx, 0, { animate: false });
      });

      card.appendChild(thumbBox);
      card.appendChild(caption);
      card.appendChild(moveBox);
      railList.appendChild(card);
    });
    requestAnimationFrame(fitRailThumbs);
  }

  function updateRailSelection() {
    var meta = window.Deck && window.Deck.meta ? window.Deck.meta() : { slides: [] };
    var st = window.Deck && window.Deck.state ? window.Deck.state() : { index: 0 };
    var activeSlide = (meta.slides && meta.slides[st.index]) || {};
    slideFilePill.textContent = activeSlide.file || '';
    var total = (meta.slides && meta.slides.length) || 0;
    if (railCounterEl) {
      railCounterEl.textContent = (total ? st.index + 1 : 0) + ' / ' + total;
    }
    var cards = railList.querySelectorAll('.ds-rail-card');
    for (var i = 0; i < cards.length; i++) {
      var isCur = i === st.index;
      cards[i].style.background = isCur ? '#172554' : '#111827';
      cards[i].style.borderColor = isCur ? '#38BDF8' : '#1E293B';
      var badge = cards[i].querySelector('.ds-rail-badge');
      if (badge) {
        badge.style.background = isCur ? '#0284C7' : 'rgba(15,23,42,0.88)';
        badge.style.borderColor = isCur ? '#38BDF8' : '#475569';
      }
    }
  }

  // Present preview mode toggle
  var presentMode = false;
  function setPresentPreview(on) {
    presentMode = on;
    studioBar.style.display = on ? 'none' : 'flex';
    slideRail.style.display = on ? 'none' : 'flex';
    btnEditMode.style.display = on ? 'block' : 'none';
    if (on) {
      closeSidePanels();
      closeSlideMetaModal();
      setMoreOpen(false);
    }
    if (window.Deck && window.Deck.setInsets) {
      var rightInset = 0;
      if (!on) {
        if (window.DeckPromptStudio && window.DeckPromptStudio.isOpen && window.DeckPromptStudio.isOpen()) {
          rightInset = 468;
        } else if (commentsPanelOpen || settingsPanelOpen || assetsPanelOpen || historyPanelOpen || validatePanel.style.display === 'flex') {
          rightInset = 414;
        }
      }
      window.Deck.setInsets(on ? { left: 0, top: 0, right: 0, bottom: 0 } : { left: RAIL_WIDTH, top: BAR_HEIGHT, right: rightInset, bottom: 0 });
    }
    modeBadge.style.left = on ? '16px' : RAIL_WIDTH + 16 + 'px';
  }

  btnPresent.addEventListener('click', function () { setPresentPreview(true); });
  btnEditMode.addEventListener('click', function () { setPresentPreview(false); });

  var RIGHT_DRAWER_CSS =
    'position:fixed;top:56px;right:12px;bottom:16px;width:396px;max-width:calc(100vw - 24px);z-index:9924;' +
    'background:rgba(11,18,32,0.98);color:#F1F5F9;border:1px solid #24324D;' +
    'border-radius:14px;padding:14px;display:none;flex-direction:column;gap:10px;' +
    'box-shadow:0 22px 52px rgba(0,0,0,0.55);font-size:13px;box-sizing:border-box;';

  function syncDrawerInset(widthPx) {
    if (!presentMode && window.Deck && window.Deck.setInsets) {
      window.Deck.setInsets({ left: RAIL_WIDTH, top: BAR_HEIGHT, right: widthPx || 0, bottom: 0 });
    }
  }

  // Right Drawers (only one open at a time)
  var validatePanel = document.createElement('aside');
  validatePanel.id = 'deck-validate-panel';
  validatePanel.style.cssText = RIGHT_DRAWER_CSS;
  validatePanel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1E293B;padding-bottom:8px;">' +
    '  <strong id="ds-val-summary" style="color:#38BDF8;">검사 결과</strong>' +
    '  <div style="display:flex;gap:6px;">' +
    '    <button type="button" id="ds-val-copy" style="background:#1D4FBF;color:#FFF;border:none;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:12px;font-weight:700;">수정 지시 복사</button>' +
    '    <button type="button" id="ds-val-close" style="background:transparent;color:#94A3B8;border:1px solid #2B394F;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:12px;">닫기</button>' +
    '  </div>' +
    '</div>' +
    '<div id="ds-val-list" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;"></div>';
  rootUi.appendChild(validatePanel);

  var commentsPanel = document.createElement('aside');
  commentsPanel.id = 'deck-comments-panel';
  commentsPanel.style.cssText = RIGHT_DRAWER_CSS;
  commentsPanel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1E293B;padding-bottom:8px;gap:6px;">' +
    '  <strong style="color:#F8FAFC;font-size:13.5px;">코멘트</strong>' +
    '  <div style="display:flex;gap:6px;">' +
    '    <button type="button" id="deck-cp-add" style="background:#0F2942;color:#7DD3FC;border:1px solid #0284C7;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:12px;font-weight:700;">+ 핀 찍기</button>' +
    '    <button type="button" id="deck-cp-close" style="background:transparent;color:#94A3B8;border:1px solid #2B394F;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:12px;">닫기</button>' +
    '  </div>' +
    '</div>' +
    '<div style="display:flex;gap:4px;background:#09101E;border:1px solid #1E293B;padding:3px;border-radius:8px;">' +
    '  <button type="button" id="ds-cp-flt-slide" style="flex:1;background:#16335B;color:#E0F2FE;border:none;border-radius:6px;padding:5px 8px;font-size:11.5px;font-weight:700;cursor:pointer;">현재 페이지</button>' +
    '  <button type="button" id="ds-cp-flt-all" style="flex:1;background:transparent;color:#94A3B8;border:none;border-radius:6px;padding:5px 8px;font-size:11.5px;font-weight:700;cursor:pointer;">전체 덱</button>' +
    '</div>' +
    '<div id="deck-cp-list" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;"></div>' +
    '<div style="border-top:1px solid #1E293B;padding-top:10px;">' +
    '  <button type="button" id="ds-cp-apply-cmd" style="width:100%;background:linear-gradient(135deg,#0284C7,#1D4FBF);color:#FFF;border:1px solid #38BDF8;border-radius:8px;padding:9px 12px;cursor:pointer;font-size:12.5px;font-weight:700;">AI에게 코멘트 일괄 반영 복사</button>' +
    '</div>';
  rootUi.appendChild(commentsPanel);

  var cpList = document.getElementById('deck-cp-list');
  var cpFilterSlideBtn = document.getElementById('ds-cp-flt-slide');
  var cpFilterAllBtn = document.getElementById('ds-cp-flt-all');
  var commentsScopeFilter = 'slide';
  var lastValidation = { errors: [], warnings: [] };
  var commentsPanelOpen = false;
  var settingsPanelOpen = false;
  var assetsPanelOpen = false;
  var historyPanelOpen = false;
  var currentThemeMode = 'light';

  function updateCommentsFilterButtons() {
    if (!cpFilterSlideBtn || !cpFilterAllBtn) return;
    cpFilterSlideBtn.style.background = commentsScopeFilter === 'slide' ? '#16335B' : 'transparent';
    cpFilterSlideBtn.style.color = commentsScopeFilter === 'slide' ? '#E0F2FE' : '#94A3B8';
    cpFilterAllBtn.style.background = commentsScopeFilter === 'all' ? '#16335B' : 'transparent';
    cpFilterAllBtn.style.color = commentsScopeFilter === 'all' ? '#E0F2FE' : '#94A3B8';
  }
  cpFilterSlideBtn.addEventListener('click', function () {
    commentsScopeFilter = 'slide';
    updateCommentsFilterButtons();
    renderCommentPinsAndList();
  });
  cpFilterAllBtn.addEventListener('click', function () {
    commentsScopeFilter = 'all';
    updateCommentsFilterButtons();
    renderCommentPinsAndList();
  });

  // In-viewer Deck Settings drawer
  var settingsPanel = document.createElement('aside');
  settingsPanel.id = 'deck-settings-panel';
  settingsPanel.style.cssText = RIGHT_DRAWER_CSS;
  settingsPanel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;">' +
    '  <strong style="color:#38BDF8;font-size:13px;">덱 설정</strong>' +
    '  <button type="button" id="ds-cfg-close" style="background:#1E293B;color:#E2E8F0;border:1px solid #475569;border-radius:6px;padding:3px 9px;cursor:pointer;font-size:12px;">닫기</button>' +
    '</div>' +
    '<div style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:14px;">' +
    '  <form id="ds-cfg-form" style="display:flex;flex-direction:column;gap:10px;">' +
    '    <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#CBD5E1;">' +
    '      <span>덱 제목</span>' +
    '      <input id="ds-cfg-title" type="text" required style="background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:7px 9px;font-size:13px;" />' +
    '    </label>' +
    '    <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#CBD5E1;">' +
    '      <span>헤더 스타일 (chrome.headerStyle)</span>' +
    '      <select id="ds-cfg-header-style" style="background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:7px 9px;font-size:13px;">' +
    '        <option value="band">band — 기본 상단 바</option>' +
    '        <option value="minimal">minimal — 미니멀 타이포 헤더</option>' +
    '        <option value="floating">floating — 플로팅 캡슐 헤더</option>' +
    '        <option value="canvas">canvas — 전면 자유 캔버스</option>' +
    '      </select>' +
    '    </label>' +
    '    <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#CBD5E1;">' +
    '      <span>아트 디렉션 (AI 프롬프트 기준)</span>' +
    '      <textarea id="ds-cfg-art-dir" rows="3" placeholder="예: 스위스 에디토리얼 톤, 넓은 여백, 굵은 대비 타이포..." style="background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:7px 9px;font-size:12px;resize:vertical;font-family:inherit;"></textarea>' +
    '    </label>' +
    '    <div style="display:flex;gap:8px;">' +
    '      <label style="width:120px;display:flex;flex-direction:column;gap:4px;font-size:12px;color:#CBD5E1;">' +
    '        <span>발표 시간(분)</span>' +
    '        <input id="ds-cfg-timer" type="number" min="1" max="240" required style="background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:7px 9px;font-size:13px;" />' +
    '      </label>' +
    '      <label style="flex:1;display:flex;flex-direction:column;gap:4px;font-size:12px;color:#CBD5E1;">' +
    '        <span>하단 왼쪽 문구</span>' +
    '        <input id="ds-cfg-footer-left" type="text" placeholder="예: Confidential · 2026" style="background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:7px 9px;font-size:13px;" />' +
    '      </label>' +
    '    </div>' +
    '    <button type="submit" id="ds-cfg-save" style="background:#1D4FBF;color:#FFFFFF;border:none;border-radius:8px;padding:8px 12px;font-size:13px;font-weight:700;cursor:pointer;">설정 저장 및 적용</button>' +
    '  </form>' +
    '  <div style="border-top:1px solid #334155;padding-top:12px;display:flex;flex-direction:column;gap:8px;">' +
    '    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
    '      <strong style="color:#E2E8F0;font-size:12px;">테마 · 배색 즉시 전환</strong>' +
    '      <div id="ds-cfg-theme-swatches" style="display:flex;gap:4px;"></div>' +
    '    </div>' +
    '    <div style="display:flex;gap:6px;">' +
    '      <select id="ds-cfg-theme-preset" style="flex:1;background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:6px 8px;font-size:12px;">' +
    '        <option value="executive-cool-corporate">Executive Cool (라이트)</option>' +
    '        <option value="swiss-editorial">Swiss Editorial (라이트)</option>' +
    '        <option value="warm-consulting">Warm Consulting (라이트)</option>' +
    '        <option value="data-first-minimal">Data-First Minimal (라이트)</option>' +
    '        <option value="technical-blueprint">Technical Blueprint (다크)</option>' +
    '        <option value="product-keynote">Product Keynote (다크)</option>' +
    '        <option value="industrial-hmi">Industrial HMI (다크)</option>' +
    '      </select>' +
    '      <button type="button" id="ds-cfg-theme-apply" style="background:#0F2942;color:#38BDF8;border:1px solid #0284C7;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">적용</button>' +
    '    </div>' +
    '    <div style="display:flex;gap:6px;">' +
    '      <input id="ds-cfg-palette-input" type="text" placeholder="Coolors / Color Hunt URL 또는 #HEX..." style="flex:1;min-width:0;background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:6px 8px;font-size:12px;" />' +
    '      <button type="button" id="ds-cfg-palette-apply" style="background:#1E293B;color:#E2E8F0;border:1px solid #475569;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">팔레트</button>' +
    '    </div>' +
    '    <div style="display:flex;gap:6px;">' +
    '      <button type="button" id="ds-cfg-theme-toggle-mode" style="flex:1;background:#1E293B;color:#E2E8F0;border:1px solid #475569;border-radius:6px;padding:6px 8px;font-size:12px;cursor:pointer;">라이트 ↔ 다크</button>' +
    '      <button type="button" id="ds-cfg-theme-random" style="flex:1;background:#1E293B;color:#38BDF8;border:1px solid #334155;border-radius:6px;padding:6px 8px;font-size:12px;cursor:pointer;">랜덤 팔레트</button>' +
    '    </div>' +
    '  </div>' +
    '  <div style="border-top:1px solid #334155;padding-top:12px;display:flex;flex-direction:column;gap:8px;">' +
    '    <strong style="color:#E2E8F0;font-size:12px;">로컬 폰트 번들 설치</strong>' +
    '    <div id="ds-cfg-fonts-status" style="font-size:12px;color:#94A3B8;">설치 상태를 불러오는 중...</div>' +
    '    <div style="display:flex;gap:6px;">' +
    '      <select id="ds-cfg-font-preset" style="flex:1;background:#1E293B;color:#F8FAFC;border:1px solid #334155;border-radius:6px;padding:6px 8px;font-size:12px;"></select>' +
    '      <button type="button" id="ds-cfg-font-install" style="background:#0F2942;color:#38BDF8;border:1px solid #0284C7;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">폰트 설치</button>' +
    '    </div>' +
    '  </div>' +
    '</div>';
  rootUi.appendChild(settingsPanel);

  // In-viewer Image Asset Uploader drawer
  var assetsPanel = document.createElement('aside');
  assetsPanel.id = 'deck-assets-panel';
  assetsPanel.style.cssText = RIGHT_DRAWER_CSS;
  assetsPanel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1E293B;padding-bottom:8px;">' +
    '  <strong style="color:#F8FAFC;font-size:13.5px;">이미지 에셋 (assets/images)</strong>' +
    '  <button type="button" id="ds-assets-close" style="background:transparent;color:#94A3B8;border:1px solid #2B394F;border-radius:6px;padding:4px 9px;cursor:pointer;font-size:12px;">닫기</button>' +
    '</div>' +
    '<div id="ds-asset-drop" style="border:1px dashed #3B4F6B;border-radius:8px;padding:14px 12px;text-align:center;color:#CBD5E1;font-size:12px;background:#09101E;cursor:pointer;word-break:keep-all;line-height:1.45;">' +
    '  클릭·드래그·Ctrl+V로 이미지 업로드<br/><span style="color:#7C8EA8;font-size:11px;">PNG · JPG · WebP · GIF · SVG (최대 8MB)</span>' +
    '</div>' +
    '<input id="ds-asset-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple style="display:none;" />' +
    '<div id="ds-asset-list" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;"></div>';
  rootUi.appendChild(assetsPanel);

  // Slide Version History drawer
  var historyPanel = document.createElement('aside');
  historyPanel.id = 'deck-history-panel';
  historyPanel.style.cssText = RIGHT_DRAWER_CSS;
  historyPanel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;gap:6px;">' +
    '  <div style="display:flex;align-items:center;gap:6px;min-width:0;">' +
    '    <strong style="color:#38BDF8;font-size:13px;white-space:nowrap;">버전 복원</strong>' +
    '    <span id="ds-hist-slide" style="font-size:11px;color:#94A3B8;font-family:ui-monospace,Consolas,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>' +
    '  </div>' +
    '  <div style="display:flex;gap:6px;flex-shrink:0;">' +
    '    <button type="button" id="ds-hist-snap" style="background:#0F2942;color:#38BDF8;border:1px solid #0284C7;border-radius:6px;padding:3px 8px;cursor:pointer;font-size:12px;font-weight:700;">+ 지금 백업</button>' +
    '    <button type="button" id="ds-hist-close" style="background:#1E293B;color:#E2E8F0;border:1px solid #475569;border-radius:6px;padding:3px 9px;cursor:pointer;font-size:12px;">닫기</button>' +
    '  </div>' +
    '</div>' +
    '<div style="font-size:11px;color:#94A3B8;">복원 전 현재 버전도 자동 백업되므로 언제든 되돌릴 수 있습니다. (슬라이드당 최대 15개)</div>' +
    '<div id="ds-hist-list" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;"></div>';
  rootUi.appendChild(historyPanel);

  // Left-rail inline slide meta modal (Title & Chapter)
  var metaModalBackdrop = document.createElement('div');
  metaModalBackdrop.id = 'ds-slide-meta-modal';
  metaModalBackdrop.style.cssText =
    'position:fixed;inset:0;z-index:9960;background:rgba(2,6,23,0.65);' +
    'display:none;align-items:center;justify-content:center;font-family:"Pretendard","Noto Sans KR",sans-serif;';
  metaModalBackdrop.innerHTML =
    '<form id="ds-meta-form" style="width:360px;max-width:92vw;background:#0F172A;border:1px solid #334155;' +
    'border-radius:12px;padding:18px;box-shadow:0 22px 48px rgba(0,0,0,0.55);display:flex;flex-direction:column;gap:12px;color:#F1F5F9;">' +
    '  <div style="display:flex;justify-content:space-between;align-items:center;">' +
    '    <strong style="color:#38BDF8;font-size:14px;">슬라이드 제목 · 챕터 수정</strong>' +
    '    <span id="ds-meta-slide-id" style="font-size:11px;color:#94A3B8;font-family:ui-monospace,Consolas,monospace;"></span>' +
    '  </div>' +
    '  <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#CBD5E1;">' +
    '    <span>제목</span>' +
    '    <input id="ds-meta-title" type="text" required style="background:#1E293B;color:#F8FAFC;border:1px solid #475569;border-radius:6px;padding:8px 10px;font-size:13px;" />' +
    '  </label>' +
    '  <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:#CBD5E1;">' +
    '    <span>챕터</span>' +
    '    <input id="ds-meta-chapter" type="text" placeholder="예: 시작, 본론, 결론" style="background:#1E293B;color:#F8FAFC;border:1px solid #475569;border-radius:6px;padding:8px 10px;font-size:13px;" />' +
    '  </label>' +
    '  <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">' +
    '    <button type="button" id="ds-meta-cancel" style="background:#1E293B;color:#E2E8F0;border:1px solid #475569;border-radius:6px;padding:6px 12px;font-size:12px;cursor:pointer;">취소</button>' +
    '    <button type="submit" id="ds-meta-save" style="background:#1D4FBF;color:#FFFFFF;border:none;border-radius:6px;padding:6px 14px;font-size:12px;font-weight:700;cursor:pointer;">저장</button>' +
    '  </div>' +
    '</form>';
  rootUi.appendChild(metaModalBackdrop);

  var metaEditingSlide = null;
  var metaEditingIdx = 0;

  function openSlideMetaModal(slide, idx) {
    metaEditingSlide = slide;
    metaEditingIdx = typeof idx === 'number' ? idx : 0;
    document.getElementById('ds-meta-slide-id').textContent = slide.id || '';
    document.getElementById('ds-meta-title').value = slide.title || slide.id || '';
    document.getElementById('ds-meta-chapter').value = slide.chapter || '';
    metaModalBackdrop.style.display = 'flex';
    setTimeout(function () {
      var titleInput = document.getElementById('ds-meta-title');
      if (titleInput) {
        titleInput.focus();
        titleInput.select();
      }
    }, 0);
  }

  function closeSlideMetaModal() {
    metaModalBackdrop.style.display = 'none';
    metaEditingSlide = null;
  }

  document.getElementById('ds-meta-cancel').addEventListener('click', closeSlideMetaModal);
  metaModalBackdrop.addEventListener('click', function (e) {
    if (e.target === metaModalBackdrop) closeSlideMetaModal();
  });
  document.getElementById('ds-meta-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!metaEditingSlide || !metaEditingSlide.id) return;
    var nextTitle = document.getElementById('ds-meta-title').value.trim();
    var nextChapter = document.getElementById('ds-meta-chapter').value.trim();
    if (!nextTitle) {
      showToast('제목을 입력하세요');
      return;
    }
    var saveBtn = document.getElementById('ds-meta-save');
    saveBtn.disabled = true;
    fetch('/__api/slides', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: metaEditingSlide.id, title: nextTitle, chapter: nextChapter }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        saveBtn.disabled = false;
        if (!res.ok) {
          showToast(res.data.error || '슬라이드 정보 수정 실패');
          return;
        }
        window.location.hash = '#' + (metaEditingIdx + 1);
        closeSlideMetaModal();
        showToast('슬라이드 정보가 수정되었습니다');
        window.location.reload();
      })
      .catch(function () {
        saveBtn.disabled = false;
        showToast('슬라이드 정보 수정 요청 실패');
      });
  });

  function closeSidePanels(keepPromptStudio) {
    validatePanel.style.display = 'none';
    commentsPanelOpen = false;
    commentsPanel.style.display = 'none';
    setBtnActive(btnCommentsList, false);
    settingsPanelOpen = false;
    settingsPanel.style.display = 'none';
    assetsPanelOpen = false;
    assetsPanel.style.display = 'none';
    historyPanelOpen = false;
    historyPanel.style.display = 'none';
    if (!keepPromptStudio) {
      if (window.DeckPromptStudio && window.DeckPromptStudio.close) {
        window.DeckPromptStudio.close();
      }
      syncDrawerInset(0);
    }
  }

  function renderThemeSwatches(theme) {
    var box = document.getElementById('ds-cfg-theme-swatches');
    if (!box) return;
    box.innerHTML = '';
    if (!theme) return;
    ['headerBg', 'canvasBg', 'accent', 'accentBright'].forEach(function (k) {
      if (!theme[k]) return;
      var dot = document.createElement('span');
      dot.title = k + ': ' + theme[k];
      dot.style.cssText =
        'display:inline-block;width:14px;height:14px;border-radius:50%;' +
        'border:1px solid rgba(255,255,255,0.28);background:' + theme[k] + ';';
      box.appendChild(dot);
    });
  }

  function applyDeckTheme(payload) {
    fetch('/__api/theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          showToast(res.data.error || '테마 적용 실패');
          return;
        }
        showToast('테마가 적용되었습니다');
        window.location.reload();
      })
      .catch(function () {
        showToast('테마 적용 요청 실패');
      });
  }

  function loadDeckSettings() {
    fetch('/__api/deck-config')
      .then(function (r) { return r.json(); })
      .then(function (cfg) {
        document.getElementById('ds-cfg-title').value = cfg.title || '';
        document.getElementById('ds-cfg-header-style').value = cfg.headerStyle || 'band';
        document.getElementById('ds-cfg-art-dir').value = cfg.artDirection || '';
        document.getElementById('ds-cfg-timer').value = String(cfg.timerMinutes || 20);
        document.getElementById('ds-cfg-footer-left').value = cfg.footerLeft || '';

        if (cfg.theme) {
          currentThemeMode = cfg.theme.mode === 'dark' ? 'dark' : 'light';
          var themeSel = document.getElementById('ds-cfg-theme-preset');
          if (themeSel && cfg.theme.visualLanguage) {
            var hasOpt = false;
            for (var ti = 0; ti < themeSel.options.length; ti++) {
              if (themeSel.options[ti].value === cfg.theme.visualLanguage) {
                hasOpt = true;
                break;
              }
            }
            if (hasOpt) themeSel.value = cfg.theme.visualLanguage;
          }
          renderThemeSwatches(cfg.theme);
        }

        var fonts = Array.isArray(cfg.fonts) ? cfg.fonts : [];
        var statusEl = document.getElementById('ds-cfg-fonts-status');
        if (fonts.length > 0) {
          statusEl.textContent = '로컬 번들 폰트 ' + fonts.length + '종 설치됨';
          statusEl.style.color = '#86EFAC';
        } else {
          statusEl.textContent = '미설치 (현재 시스템 기본 폰트 사용 중)';
          statusEl.style.color = '#FCD34D';
        }

        var presetSel = document.getElementById('ds-cfg-font-preset');
        var presets = Array.isArray(cfg.fontPresets) ? cfg.fontPresets : [];
        presetSel.innerHTML = '';
        presets.forEach(function (p) {
          var opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = p.label + (p.note ? ' — ' + p.note : '');
          presetSel.appendChild(opt);
        });
      })
      .catch(function () {
        showToast('덱 설정을 불러오지 못했습니다');
      });
  }

  function toggleSettingsPanel(force) {
    var next = typeof force === 'boolean' ? force : !settingsPanelOpen;
    if (!next) {
      settingsPanelOpen = false;
      settingsPanel.style.display = 'none';
      syncDrawerInset(0);
      return;
    }
    closeSidePanels();
    settingsPanelOpen = true;
    settingsPanel.style.display = 'flex';
    syncDrawerInset(414);
    loadDeckSettings();
  }

  document.getElementById('ds-cfg-close').addEventListener('click', function () {
    toggleSettingsPanel(false);
  });

  document.getElementById('ds-cfg-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var payload = {
      title: document.getElementById('ds-cfg-title').value.trim(),
      headerStyle: document.getElementById('ds-cfg-header-style').value,
      artDirection: document.getElementById('ds-cfg-art-dir').value.trim() || null,
      timerMinutes: parseInt(document.getElementById('ds-cfg-timer').value, 10),
      footerLeft: document.getElementById('ds-cfg-footer-left').value.trim(),
    };
    var btn = document.getElementById('ds-cfg-save');
    btn.disabled = true;
    fetch('/__api/deck-config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok) {
          showToast(res.data.error || '덱 설정 저장 실패');
          return;
        }
        showToast('덱 설정이 저장되었습니다');
        window.location.reload();
      })
      .catch(function () {
        btn.disabled = false;
        showToast('덱 설정 저장 요청 실패');
      });
  });

  document.getElementById('ds-cfg-theme-apply').addEventListener('click', function () {
    var vl = document.getElementById('ds-cfg-theme-preset').value;
    if (!vl) return;
    applyDeckTheme({ visualLanguage: vl });
  });

  document.getElementById('ds-cfg-palette-apply').addEventListener('click', function () {
    var txt = document.getElementById('ds-cfg-palette-input').value.trim();
    if (!txt) {
      showToast('팔레트 URL 또는 HEX 코드를 입력하세요');
      return;
    }
    applyDeckTheme({ paletteText: txt, mode: currentThemeMode });
  });

  document.getElementById('ds-cfg-theme-toggle-mode').addEventListener('click', function () {
    var nextMode = currentThemeMode === 'dark' ? 'light' : 'dark';
    applyDeckTheme({ mode: nextMode });
  });

  document.getElementById('ds-cfg-theme-random').addEventListener('click', function () {
    applyDeckTheme({ random: true, mode: currentThemeMode });
  });

  document.getElementById('ds-cfg-font-install').addEventListener('click', function () {
    var preset = document.getElementById('ds-cfg-font-preset').value;
    if (!preset) return;
    var btn = document.getElementById('ds-cfg-font-install');
    var origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '설치 중...';
    fetch('/__api/fonts/install', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preset: preset }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        btn.textContent = origText;
        if (!res.ok) {
          showToast(res.data.error || '폰트 설치 실패');
          return;
        }
        showToast('폰트 설치 완료! 화면을 새로고침합니다');
        window.location.reload();
      })
      .catch(function () {
        btn.disabled = false;
        btn.textContent = origText;
        showToast('폰트 설치 요청 실패');
      });
  });

  function renderAssetsList(assets) {
    var listEl = document.getElementById('ds-asset-list');
    listEl.innerHTML = '';
    if (!assets || assets.length === 0) {
      var empty = document.createElement('div');
      empty.style.cssText = 'color:#94A3B8;font-size:12px;padding:12px;border:1px dashed #334155;border-radius:8px;text-align:center;';
      empty.textContent = '등록된 이미지 에셋이 없습니다.';
      listEl.appendChild(empty);
      return;
    }
    assets.forEach(function (a) {
      var row = document.createElement('div');
      row.style.cssText =
        'background:#111827;border:1px solid #1E293B;border-radius:8px;padding:8px;' +
        'display:flex;align-items:center;gap:8px;';

      var thumb = document.createElement('img');
      thumb.src = a.url;
      thumb.alt = a.name;
      thumb.className = 'ds-checker-bg';
      thumb.style.cssText =
        'width:52px;height:36px;object-fit:contain;padding:2px;box-sizing:border-box;border:1px solid #475569;' +
        'border-radius:5px;flex-shrink:0;';

      var meta = document.createElement('div');
      meta.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;';
      var nameEl = document.createElement('div');
      nameEl.textContent = a.name;
      nameEl.title = a.relPath;
      nameEl.style.cssText = 'font-size:12px;color:#F1F5F9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      var sizeEl = document.createElement('div');
      sizeEl.textContent = formatBytes(a.bytes);
      sizeEl.style.cssText = 'font-size:10px;color:#94A3B8;font-family:ui-monospace,Consolas,monospace;';
      meta.appendChild(nameEl);
      meta.appendChild(sizeEl);

      var btns = document.createElement('div');
      btns.style.cssText = 'display:flex;gap:4px;flex-shrink:0;';

      var copyPathBtn = document.createElement('button');
      copyPathBtn.type = 'button';
      copyPathBtn.textContent = '경로';
      copyPathBtn.title = '상대 경로 복사';
      copyPathBtn.style.cssText =
        'background:#1E293B;color:#E2E8F0;border:1px solid #475569;border-radius:5px;padding:3px 6px;font-size:11px;cursor:pointer;';
      copyPathBtn.addEventListener('click', function () {
        copyText(a.relPath);
        showToast('경로 복사됨: ' + a.relPath);
      });

      var copyTagBtn = document.createElement('button');
      copyTagBtn.type = 'button';
      copyTagBtn.textContent = '<img>';
      copyTagBtn.title = 'HTML img 태그 복사';
      copyTagBtn.style.cssText =
        'background:#0F2942;color:#38BDF8;border:1px solid #0284C7;border-radius:5px;padding:3px 6px;font-size:11px;cursor:pointer;';
      copyTagBtn.addEventListener('click', function () {
        var tag = '<img src="' + a.relPath + '" alt="' + a.name.replace(/"/g, '&quot;') + '" />';
        copyText(tag);
        showToast('<img> 태그 복사됨');
      });

      var delAssetBtn = document.createElement('button');
      delAssetBtn.type = 'button';
      delAssetBtn.textContent = '×';
      delAssetBtn.title = '이미지 삭제';
      delAssetBtn.style.cssText =
        'background:#7F1D1D;color:#FEE2E2;border:1px solid #991B1B;border-radius:5px;padding:3px 7px;font-size:11px;cursor:pointer;';
      delAssetBtn.addEventListener('click', function () {
        if (!window.confirm('"' + a.name + '" 에셋을 삭제할까요?')) return;
        fetch('/__api/assets', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: a.name }),
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              showToast(res.data.error || '삭제 실패');
              return;
            }
            renderAssetsList(res.data.assets || []);
            showToast('에셋이 삭제되었습니다');
          })
          .catch(function () {
            showToast('삭제 요청 실패');
          });
      });

      btns.appendChild(copyPathBtn);
      btns.appendChild(copyTagBtn);
      btns.appendChild(delAssetBtn);

      row.appendChild(thumb);
      row.appendChild(meta);
      row.appendChild(btns);
      listEl.appendChild(row);
    });
  }

  function loadAssetsList() {
    fetch('/__api/assets')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        renderAssetsList(data.assets || []);
      })
      .catch(function () {
        showToast('에셋 목록을 불러오지 못했습니다');
      });
  }

  function uploadAssetFiles(fileList) {
    if (!fileList || fileList.length === 0) return;
    var files = [];
    for (var i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      if (f && /^image\/(png|jpeg|webp|gif|svg\+xml)$/i.test(f.type || '')) {
        files.push(f);
      }
    }
    if (files.length === 0) {
      showToast('PNG/JPG/WebP/GIF/SVG 이미지 파일만 업로드 가능합니다');
      return;
    }
    var single = files.length === 1;
    files.forEach(function (file) {
      var reader = new FileReader();
      reader.onload = function () {
        fetch('/__api/assets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: file.name || 'image.png', dataUrl: String(reader.result || '') }),
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              showToast(res.data.error || '업로드 실패');
              return;
            }
            renderAssetsList(res.data.assets || []);
            if (single && res.data.asset && res.data.asset.relPath) {
              copyText(res.data.asset.relPath);
              showToast('이미지 업로드 완료 · 경로 복사됨');
            } else {
              showToast('이미지 업로드 완료');
            }
          })
          .catch(function () {
            showToast('업로드 요청 실패');
          });
      };
      reader.readAsDataURL(file);
    });
  }

  function toggleAssetsPanel(force) {
    var next = typeof force === 'boolean' ? force : !assetsPanelOpen;
    if (!next) {
      assetsPanelOpen = false;
      assetsPanel.style.display = 'none';
      syncDrawerInset(0);
      return;
    }
    closeSidePanels();
    assetsPanelOpen = true;
    assetsPanel.style.display = 'flex';
    syncDrawerInset(414);
    loadAssetsList();
  }

  document.getElementById('ds-assets-close').addEventListener('click', function () {
    toggleAssetsPanel(false);
  });

  var assetDrop = document.getElementById('ds-asset-drop');
  var assetFileInput = document.getElementById('ds-asset-file');
  assetDrop.addEventListener('click', function () {
    assetFileInput.click();
  });
  assetFileInput.addEventListener('change', function () {
    uploadAssetFiles(assetFileInput.files);
    assetFileInput.value = '';
  });
  assetDrop.addEventListener('dragover', function (e) {
    e.preventDefault();
    assetDrop.style.borderColor = '#38BDF8';
    assetDrop.style.color = '#F8FAFC';
  });
  assetDrop.addEventListener('dragleave', function () {
    assetDrop.style.borderColor = '#475569';
    assetDrop.style.color = '#CBD5E1';
  });
  assetDrop.addEventListener('drop', function (e) {
    e.preventDefault();
    assetDrop.style.borderColor = '#475569';
    assetDrop.style.color = '#CBD5E1';
    if (e.dataTransfer && e.dataTransfer.files) {
      uploadAssetFiles(e.dataTransfer.files);
    }
  });
  window.addEventListener('paste', function (e) {
    if (!assetsPanelOpen) return;
    var target = e.target;
    if (target && target.closest && target.closest('#ds-prompt-drawer')) return;
    var items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    var imgs = [];
    for (var pi = 0; pi < items.length; pi++) {
      if (items[pi].kind === 'file' && /^image\//i.test(items[pi].type || '')) {
        var f = items[pi].getAsFile();
        if (f) imgs.push(f);
      }
    }
    if (imgs.length > 0) {
      e.preventDefault();
      uploadAssetFiles(imgs);
    }
  });

  function formatHistTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function formatBytes(n) {
    var bytes = Number(n || 0);
    if (bytes < 1024) return bytes + 'B';
    return (bytes / 1024).toFixed(1) + 'KB';
  }

  function reasonLabel(reason) {
    if (reason === 'initial') return { text: '초기', bg: '#1E293B', color: '#94A3B8', border: '#475569' };
    if (reason === 'auto') return { text: '자동', bg: '#0F2942', color: '#38BDF8', border: '#0284C7' };
    if (reason === 'manual') return { text: '수동', bg: '#14532D', color: '#86EFAC', border: '#16A34A' };
    if (reason === 'before-restore') return { text: '복원전', bg: '#451A03', color: '#FCD34D', border: '#D97706' };
    return { text: reason || '백업', bg: '#1E293B', color: '#CBD5E1', border: '#475569' };
  }

  function renderHistoryList(slideId, snapshots) {
    var listEl = document.getElementById('ds-hist-list');
    var labelEl = document.getElementById('ds-hist-slide');
    labelEl.textContent = slideId ? '(' + slideId + ')' : '';
    listEl.innerHTML = '';

    if (!snapshots || snapshots.length === 0) {
      var empty = document.createElement('div');
      empty.style.cssText = 'color:#94A3B8;font-size:12px;padding:12px;border:1px dashed #334155;border-radius:8px;text-align:center;';
      empty.textContent = '아직 저장된 백업이 없습니다. [+ 지금 백업]을 눌러 스냅샷을 남기세요.';
      listEl.appendChild(empty);
      return;
    }

    snapshots.forEach(function (snap, idx) {
      var row = document.createElement('div');
      row.style.cssText =
        'background:#111827;border:1px solid ' + (idx === 0 ? '#0284C7' : '#1E293B') +
        ';border-radius:8px;padding:9px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;';

      var left = document.createElement('div');
      left.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0;';

      var topLine = document.createElement('div');
      topLine.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
      var rInfo = reasonLabel(snap.reason);
      var badge = document.createElement('span');
      badge.textContent = rInfo.text;
      badge.style.cssText =
        'font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;' +
        'background:' + rInfo.bg + ';color:' + rInfo.color + ';border:1px solid ' + rInfo.border + ';';
      topLine.appendChild(badge);

      var timeEl = document.createElement('span');
      timeEl.textContent = formatHistTime(snap.savedAt);
      timeEl.style.cssText = 'font-size:12px;color:#F1F5F9;font-family:ui-monospace,Consolas,monospace;';
      topLine.appendChild(timeEl);

      if (snap.hasJs) {
        var jsBadge = document.createElement('span');
        jsBadge.textContent = 'JS 포함';
        jsBadge.style.cssText =
          'font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;' +
          'background:#1E1B4B;color:#C4B5FD;border:1px solid #6D28D9;';
        topLine.appendChild(jsBadge);
      }

      var subLine = document.createElement('div');
      subLine.style.cssText = 'font-size:11px;color:#94A3B8;font-family:ui-monospace,Consolas,monospace;';
      subLine.textContent = formatBytes(snap.bytes) + (idx === 0 ? ' · 최신 백업' : '');

      left.appendChild(topLine);
      left.appendChild(subLine);

      var restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.textContent = '복원';
      restoreBtn.style.cssText =
        'background:#1D4FBF;color:#FFFFFF;border:none;border-radius:6px;padding:5px 10px;' +
        'font-size:12px;font-weight:700;cursor:pointer;flex-shrink:0;';
      restoreBtn.addEventListener('click', function () {
        if (!window.confirm(formatHistTime(snap.savedAt) + ' 버전으로 복원할까요?\n현재 버전은 복원전 백업으로 자동 저장됩니다.')) {
          return;
        }
        restoreBtn.disabled = true;
        fetch('/__api/history/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slideId: slideId, snapshotId: snap.id }),
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            restoreBtn.disabled = false;
            if (!res.ok) {
              showToast(res.data.error || '복원 실패');
              return;
            }
            var active = getActiveSlideInfo();
            if (active.no) window.location.hash = '#' + active.no;
            showToast('이전 버전으로 복원되었습니다');
            window.location.reload();
          })
          .catch(function () {
            restoreBtn.disabled = false;
            showToast('복원 요청 실패');
          });
      });

      row.appendChild(left);
      row.appendChild(restoreBtn);
      listEl.appendChild(row);
    });
  }

  function loadHistoryForActiveSlide() {
    var active = getActiveSlideInfo();
    var slideId = active.slideId || '';
    if (!slideId) {
      renderHistoryList('', []);
      return;
    }
    fetch('/__api/history?slide=' + encodeURIComponent(slideId))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        renderHistoryList(slideId, data.snapshots || []);
      })
      .catch(function () {
        showToast('히스토리를 불러오지 못했습니다');
      });
  }

  function toggleHistoryPanel(force) {
    var next = typeof force === 'boolean' ? force : !historyPanelOpen;
    if (!next) {
      historyPanelOpen = false;
      historyPanel.style.display = 'none';
      syncDrawerInset(0);
      return;
    }
    closeSidePanels();
    historyPanelOpen = true;
    historyPanel.style.display = 'flex';
    syncDrawerInset(414);
    loadHistoryForActiveSlide();
  }

  document.getElementById('ds-hist-close').addEventListener('click', function () {
    toggleHistoryPanel(false);
  });

  document.getElementById('ds-hist-snap').addEventListener('click', function () {
    var active = getActiveSlideInfo();
    if (!active.slideId) return;
    fetch('/__api/history/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slideId: active.slideId, reason: 'manual' }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          showToast(res.data.error || '백업 생성 실패');
          return;
        }
        renderHistoryList(active.slideId, res.data.snapshots || []);
        showToast(res.data.skipped ? '이미 최신 백업과 동일합니다' : '현재 버전이 백업되었습니다');
      })
      .catch(function () {
        showToast('백업 요청 실패');
      });
  });

  document.getElementById('ds-val-close').addEventListener('click', function () {
    validatePanel.style.display = 'none';
    syncDrawerInset(0);
  });
  document.getElementById('deck-cp-close').addEventListener('click', function () {
    toggleCommentsPanel(false);
  });
  document.getElementById('deck-cp-add').addEventListener('click', function () {
    toggleCommentsPanel(false);
    commentMode = true;
    updateModeBadge();
    showToast('슬라이드 위 수정할 위치를 클릭해 핀 코멘트를 남기세요');
  });

  document.getElementById('ds-val-copy').addEventListener('click', function () {
    var all = lastValidation.errors.concat(lastValidation.warnings);
    if (all.length === 0) {
      showToast('복사할 오류/경고가 없습니다.');
      return;
    }
    var lines = ['다음 deck validate 진단 항목을 수정해 주세요:'].concat(
      all.map(function (d) {
        return '- [' + d.severity + '] ' + (d.file || 'deck.json') + ':' + d.line + ':' + d.col + ' ' + d.code + ' ' + d.message;
      })
    );
    copyText(lines.join('\n'));
    showToast('수정 지시 복사됨');
  });

  function showValidateResults(data) {
    closeSidePanels();
    lastValidation = { errors: data.errors || [], warnings: data.warnings || [] };
    var summaryEl = document.getElementById('ds-val-summary');
    var listEl = document.getElementById('ds-val-list');
    summaryEl.textContent =
      '검사 결과 · 오류 ' + lastValidation.errors.length + '건, 경고 ' + lastValidation.warnings.length + '건';
    listEl.innerHTML = '';

    if (lastValidation.errors.length === 0 && lastValidation.warnings.length === 0) {
      var okBox = document.createElement('div');
      okBox.style.cssText = 'background:#14532D;border:1px solid #22C55E;color:#DCFCE7;padding:12px;border-radius:8px;';
      okBox.textContent = '오류 및 경고가 0건입니다.';
      listEl.appendChild(okBox);
    } else {
      lastValidation.errors.concat(lastValidation.warnings).forEach(function (d) {
        var box = document.createElement('div');
        var isErr = d.severity === 'error';
        box.style.cssText =
          'background:#1E293B;border:1px solid ' +
          (isErr ? '#EF4444' : '#F59E0B') +
          ';border-radius:8px;padding:9px;cursor:pointer;';
        box.innerHTML =
          '<div style="font-size:11px;color:' +
          (isErr ? '#FCA5A5' : '#FDE68A') +
          ';font-weight:700;">' +
          d.code +
          ' · ' +
          (d.file || 'deck.json') +
          ':' +
          d.line +
          ':' +
          d.col +
          '</div><div style="margin-top:4px;color:#F8FAFC;">' +
          String(d.message).replace(/</g, '&lt;') +
          '</div>';
        box.addEventListener('click', function () {
          var meta = window.Deck && window.Deck.meta ? window.Deck.meta() : { slides: [] };
          for (var i = 0; i < meta.slides.length; i++) {
            if (meta.slides[i].file === d.file) {
              window.Deck.go(i, 0, { animate: false });
              break;
            }
          }
        });
        listEl.appendChild(box);
      });
    }
    validatePanel.style.display = 'flex';
    syncDrawerInset(414);
  }

  function runValidate() {
    fetch('/__api/validate', { method: 'POST' })
      .then(function (r) { return r.json(); })
      .then(showValidateResults)
      .catch(function () { showToast('검사 요청 실패'); });
  }

  function copyAgentPrompt() {
    var openList = commentsData.filter(function (c) { return c.status === 'open'; });
    if (openList.length === 0) {
      var info = getActiveSlideInfo();
      var basePrompt = (info.file || 'slides/') + ' 이 페이지를 수정해줘: ';
      copyText(basePrompt);
      showToast('현재 페이지 수정 지시문 복사됨');
      return;
    }
    var lines = ['다음 브라우저 코멘트를 해당 슬라이드 파일(slides/*.html)에 반영하고 validate 후 해결 처리해 주세요:'];
    openList.forEach(function (c) {
      var r = c.rect || { x: 0, y: 0, w: 0, h: 0 };
      var loc = c.label ? '위치: ' + c.label + ' | ' : '';
      var selPart = isMeaningfulSelector(c.selector) ? ' | selector: ' + c.selector : '';
      lines.push(
        '- [' + c.id + '] ' + c.file + ' (step ' + c.step + ') | ' + loc +
          'rect: x=' + r.x + ', y=' + r.y + ', w=' + r.w + ', h=' + r.h + selPart +
          '\n  요청: ' + c.note
      );
    });
    copyText(lines.join('\n'));
    showToast('수정 지시문 복사됨 (' + openList.length + '건)');
  }

  btnCommentsList.addEventListener('click', function () {
    toggleCommentsPanel();
  });
  btnCopyPrompt.addEventListener('click', function () {
    if (window.DeckPromptStudio && window.DeckPromptStudio.toggle) {
      window.DeckPromptStudio.toggle();
      return;
    }
    copyAgentPrompt();
  });
  document.getElementById('ds-cp-apply-cmd').addEventListener('click', function () {
    var rootDir = studioCtx && studioCtx.root ? studioCtx.root : '';
    var cmdText =
      (rootDir ? '발표자료 폴더(' + rootDir + ')의 ' : '') +
      '미해결 코멘트(node cli/deck.mjs comments)를 조회해 지정된 슬라이드만 수정하고, node cli/deck.mjs validate 오류 0건 확인 후 resolve 처리해 주세요.';
    copyText(cmdText);
    showToast('AI 코멘트 일괄 반영 명령 복사됨');
  });

  btnBuild.addEventListener('click', function () {
    showToast('HTML 빌드 중...');
    fetch('/__api/build', { method: 'POST' })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          showValidateResults(res.data);
          showToast('빌드 실패: 검사 오류를 확인하세요');
          return;
        }
        var kb = (res.data.bytes / 1024).toFixed(1);
        showToast(res.data.output + ' 저장됨 (' + kb + ' KB)');
        var a = document.createElement('a');
        a.href = '/__api/download-build';
        a.download = 'deck.html';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      })
      .catch(function () { showToast('HTML 빌드 요청 실패'); });
  });

  var toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    toastEl.style.visibility = 'visible';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.style.opacity = '0';
      toastEl.style.visibility = 'hidden';
    }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        fallbackCopy(text);
      });
    }
    fallbackCopy(text);
    return Promise.resolve();
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (_) {}
    document.body.removeChild(ta);
  }

  function syncOverlayTransform() {
    var rect = stage.getBoundingClientRect();
    var k = rect.width / 1920 || 1;
    stageOverlay.style.transform = 'translate(' + rect.left + 'px,' + rect.top + 'px) scale(' + k + ')';
  }

  function getScaleAndRect() {
    var rect = stage.getBoundingClientRect();
    var k = rect.width / 1920 || 1;
    return { rect: rect, k: k };
  }

  function toStageCoords(clientX, clientY) {
    var sr = getScaleAndRect();
    return {
      x: Math.round((clientX - sr.rect.left) / sr.k),
      y: Math.round((clientY - sr.rect.top) / sr.k),
    };
  }

  function toStageRect(domRect) {
    var sr = getScaleAndRect();
    return {
      x: Math.round((domRect.left - sr.rect.left) / sr.k),
      y: Math.round((domRect.top - sr.rect.top) / sr.k),
      w: Math.round(domRect.width / sr.k),
      h: Math.round(domRect.height / sr.k),
    };
  }

  function getActiveSlideInfo() {
    var sec =
      window.Deck && window.Deck.activeSection
        ? window.Deck.activeSection()
        : stage.querySelector(':scope > section.active');
    var st = window.Deck && window.Deck.state ? window.Deck.state() : { index: 0, step: 0 };
    var meta = window.Deck && window.Deck.meta ? window.Deck.meta() : { slides: [] };
    var info = (meta.slides && meta.slides[st.index]) || {};
    return {
      sec: sec,
      no: (st.index || 0) + 1,
      slideId: (sec && sec.getAttribute('data-slide-id')) || info.id || '',
      file: info.file || '',
      step: st.step || 0,
    };
  }

  function buildSelector(el, section) {
    if (!el || !section) return '';
    if (el === section) return 'section';
    var slideId = section.getAttribute('data-slide-id') || '';
    if (el.id) {
      var prefix = 's_' + slideId + '__';
      var origId = el.id.indexOf(prefix) === 0 ? el.id.slice(prefix.length) : el.id;
      return '#' + origId;
    }

    var classes = [];
    if (el.classList) {
      for (var i = 0; i < el.classList.length; i++) {
        var c = el.classList[i];
        if (!RUNTIME_CLASSES[c]) classes.push(c);
      }
    }
    if (classes.length > 0) {
      var clsSel = '.' + classes.join('.');
      try {
        if (section.querySelectorAll(clsSel).length === 1) {
          return clsSel;
        }
      } catch (_) {}
    }

    var parts = [];
    var cur = el;
    while (cur && cur !== section && parts.length < 4) {
      var tag = cur.tagName.toLowerCase();
      var sibs = cur.parentElement ? cur.parentElement.children : [];
      var nth = 0;
      var totalSame = 0;
      for (var j = 0; j < sibs.length; j++) {
        if (sibs[j].tagName === cur.tagName) {
          totalSame++;
          if (sibs[j] === cur) nth = totalSame;
        }
      }
      parts.unshift(totalSame > 1 ? tag + ':nth-of-type(' + nth + ')' : tag);
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  }

  function isMeaningfulSelector(sel) {
    if (!sel || typeof sel !== 'string') return false;
    if (sel.indexOf(':nth-of-type') !== -1) return false;
    return (
      sel.charAt(0) === '#' ||
      sel.charAt(0) === '.' ||
      /^(section|header|footer|h[1-6]|svg|table|img|video|pre|code|ul|ol|p|button)$/i.test(sel)
    );
  }

  function describeElement(el, section, rect) {
    if (!el) return '선택 영역';
    if (el === section) return '슬라이드 전체';
    var r = rect || { x: 0, y: 0, w: 0, h: 0 };
    var cx = r.x + r.w / 2;
    var cy = r.y + r.h / 2;
    var hPos = cx < 640 ? '좌측' : cx > 1280 ? '우측' : '중앙';
    var vPos = cy < 360 ? '상단' : cy > 720 ? '하단' : '중단';
    var region = '중앙';
    if (hPos === '중앙' && vPos !== '중단') region = vPos;
    else if (vPos === '중단' && hPos !== '중앙') region = hPos;
    else if (hPos !== '중앙' && vPos !== '중단') region = hPos + ' ' + vPos;

    var tag = el.tagName ? el.tagName.toLowerCase() : '';
    var cls = typeof el.className === 'string' ? el.className : (el.getAttribute ? el.getAttribute('class') || '' : '');
    var role = '영역';
    if (tag === 'h1' || (el.closest && el.closest('.deck-header'))) role = '상단 제목';
    else if ((el.closest && el.closest('.deck-footer')) || tag === 'footer') role = '하단 출처';
    else if (tag === 'h2' || tag === 'h3' || tag === 'h4') role = '소제목';
    else if (tag === 'svg' || (el.closest && el.closest('svg'))) role = '도식·차트';
    else if (tag === 'img' || tag === 'picture' || tag === 'video' || tag === 'canvas') role = '이미지·미디어';
    else if (tag === 'table' || tag === 'thead' || tag === 'tbody' || tag === 'tr' || tag === 'td' || tag === 'th') role = '표';
    else if (tag === 'ul' || tag === 'ol' || tag === 'li') role = '목록';
    else if (tag === 'pre' || tag === 'code') role = '코드 블록';
    else if (tag === 'button' || tag === 'input' || tag === 'select' || tag === 'a') role = '버튼·컨트롤';
    else if (/card|panel|box|tile|kpi|callout|banner|tier|item/i.test(cls)) role = '카드';
    else if (tag === 'p' || tag === 'span' || tag === 'strong' || tag === 'em' || tag === 'blockquote') role = '텍스트';

    var base = role === '상단 제목' || role === '하단 출처' ? role : region + ' ' + role;
    if (role !== '도식·차트' && role !== '이미지·미디어') {
      var rawTxt = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (rawTxt) {
        var snippet = rawTxt.length > 18 ? rawTxt.slice(0, 18) + '…' : rawTxt;
        return base + ' "' + snippet + '"';
      }
    }
    return base;
  }

  function pickTargetElement(clientX, clientY) {
    var el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    if (rootUi.contains(el)) return null;
    var info = getActiveSlideInfo();
    if (!info.sec || !info.sec.contains(el)) return null;
    return el;
  }

  var hiBox = null;
  function flashHighlight(rect) {
    if (hiBox && hiBox.parentNode) hiBox.parentNode.removeChild(hiBox);
    hiBox = document.createElement('div');
    hiBox.style.cssText =
      'position:absolute;left:' +
      rect.x +
      'px;top:' +
      rect.y +
      'px;width:' +
      rect.w +
      'px;height:' +
      rect.h +
      'px;border:2px solid #38BDF8;background:rgba(56,189,248,0.12);pointer-events:none;box-sizing:border-box;';
    stageOverlay.appendChild(hiBox);
    setTimeout(function () {
      if (hiBox && hiBox.parentNode) hiBox.parentNode.removeChild(hiBox);
    }, 1500);
  }

  function copyElementSpec(el) {
    var info = getActiveSlideInfo();
    var sel = buildSelector(el, info.sec);
    var r = toStageRect(el.getBoundingClientRect());
    var label = describeElement(el, info.sec, r);
    var text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    var selPart = isMeaningfulSelector(sel) ? ' | selector: ' + sel : '';
    var out =
      'file: ' +
      info.file +
      ' | 위치: ' +
      label +
      selPart +
      ' | rect(1920x1080): x=' +
      r.x +
      ', y=' +
      r.y +
      ', w=' +
      r.w +
      ', h=' +
      r.h +
      (text ? ' | text: "' + text + '"' : '');
    flashHighlight(r);
    if (window.DeckPromptStudio && window.DeckPromptStudio.setPickedElement) {
      window.DeckPromptStudio.setPickedElement({ file: info.file, selector: sel, label: label, rect: r, text: text });
    }
    copyText(out);
    showToast('요소 선택됨: ' + label);
  }

  // Alt+Click & Alt+Drag
  var dragState = null;
  var lastDragged = null;

  document.addEventListener(
    'pointerdown',
    function (e) {
      if (!e.altKey || e.button !== 0) return;
      var el = pickTargetElement(e.clientX, e.clientY);
      if (!el) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      syncOverlayTransform();
      var sr = getScaleAndRect();
      dragState = {
        el: el,
        startX: e.clientX,
        startY: e.clientY,
        k: sr.k,
        origInlineTransform: el.style.transform || '',
        startRect: toStageRect(el.getBoundingClientRect()),
        moved: false,
      };
    },
    true
  );

  document.addEventListener(
    'pointermove',
    function (e) {
      if (!dragState) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var dxScreen = e.clientX - dragState.startX;
      var dyScreen = e.clientY - dragState.startY;
      if (!dragState.moved && Math.hypot(dxScreen, dyScreen) >= 4) {
        dragState.moved = true;
      }
      if (dragState.moved) {
        var dx = Math.round(dxScreen / dragState.k);
        var dy = Math.round(dyScreen / dragState.k);
        var base = dragState.origInlineTransform ? dragState.origInlineTransform + ' ' : '';
        dragState.el.style.transform = base + 'translate(' + dx + 'px, ' + dy + 'px)';
      }
    },
    true
  );

  document.addEventListener(
    'pointerup',
    function (e) {
      if (!dragState) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var ds = dragState;
      dragState = null;

      if (!ds.moved) {
        copyElementSpec(ds.el);
      } else {
        var dx = Math.round((e.clientX - ds.startX) / ds.k);
        var dy = Math.round((e.clientY - ds.startY) / ds.k);
        var nx = ds.startRect.x + dx;
        var ny = ds.startRect.y + dy;
        lastDragged = { el: ds.el, origTransform: ds.origInlineTransform };
        var fmtDx = (dx >= 0 ? '+' : '') + dx + 'px';
        var fmtDy = (dy >= 0 ? '+' : '') + dy + 'px';
        var outDrag = 'dx: ' + fmtDx + ', dy: ' + fmtDy + ' (new x=' + nx + ', y=' + ny + ')';
        copyText(outDrag);
        showToast('이동 델타 복사됨 (' + outDrag + ', Esc 원복)');
      }
    },
    true
  );

  document.addEventListener(
    'click',
    function (e) {
      if (e.altKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  // Overflow Detector (O)
  var overflowActive = false;
  var overflowLayer = document.createElement('div');
  overflowLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  stageOverlay.appendChild(overflowLayer);

  function hasDirectTextNode(el) {
    for (var i = 0; i < el.childNodes.length; i++) {
      if (el.childNodes[i].nodeType === 3 && el.childNodes[i].nodeValue.trim()) {
        return true;
      }
    }
    return false;
  }

  function renderOverflowMarkers() {
    overflowLayer.innerHTML = '';
    if (!overflowActive) return;
    syncOverlayTransform();
    var info = getActiveSlideInfo();
    if (!info.sec) return;
    var isBleed = info.sec.getAttribute('data-layout') === 'bleed';
    var children = info.sec.querySelectorAll('*');
    for (var i = 0; i < children.length; i++) {
      var el = children[i];
      if (el.closest && el.closest('svg')) continue;
      var cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.opacity === '0') continue;

      var r = toStageRect(el.getBoundingClientRect());
      if (r.w === 0 && r.h === 0) continue;

      var msgs = [];
      var skipBoundary =
        el.hasAttribute('data-allow-overflow') ||
        (isBleed && (el.tagName === 'IMG' || el.tagName === 'VIDEO'));

      if (!skipBoundary) {
        if (r.x < 0) msgs.push(r.x + 'px left');
        if (r.y < 0) msgs.push(r.y + 'px top');
        if (r.x + r.w > 1920) msgs.push('+' + (r.x + r.w - 1920) + 'px right');
        if (r.y + r.h > 1080) msgs.push('+' + (r.y + r.h - 1080) + 'px bottom');
      }

      if (hasDirectTextNode(el) && cs.overflow !== 'visible') {
        if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
          msgs.push('clipped');
        }
      }

      if (msgs.length > 0) {
        var box = document.createElement('div');
        box.style.cssText =
          'position:absolute;left:' +
          r.x +
          'px;top:' +
          r.y +
          'px;width:' +
          r.w +
          'px;height:' +
          r.h +
          'px;border:2px dashed #EF4444;box-sizing:border-box;';
        var badge = document.createElement('span');
        badge.style.cssText =
          'position:absolute;top:-22px;left:0;background:#DC2626;color:#FFF;' +
          'font-size:12px;font-family:monospace;padding:2px 6px;border-radius:4px;white-space:nowrap;';
        badge.textContent = msgs.join(', ');
        box.appendChild(badge);
        overflowLayer.appendChild(box);
      }
    }

    // SVG label overlap & stroke-over-text check inside the same <svg>
    var svgs = info.sec.querySelectorAll('svg');
    for (var sIdx = 0; sIdx < svgs.length; sIdx++) {
      var svgEl = svgs[sIdx];
      var svgCss = getComputedStyle(svgEl);
      if (svgCss.visibility === 'hidden' || svgCss.opacity === '0') continue;
      var texts = svgEl.querySelectorAll('text');
      var strokes = svgEl.querySelectorAll('path, line, polyline');
      var textEntries = [];
      for (var ti = 0; ti < texts.length; ti++) {
        var tEl = texts[ti];
        var tCs = getComputedStyle(tEl);
        if (tCs.visibility === 'hidden' || tCs.opacity === '0') continue;
        if (!(tEl.textContent || '').trim()) continue;
        var tr = toStageRect(tEl.getBoundingClientRect());
        if (tr.w <= 0 || tr.h <= 0) continue;
        textEntries.push({ el: tEl, rect: tr });
      }
      for (var a = 0; a < textEntries.length; a++) {
        var ta = textEntries[a];
        var svgMsgs = [];
        for (var b = a + 1; b < textEntries.length; b++) {
          var tb = textEntries[b].rect;
          if (
            ta.rect.x < tb.x + tb.w - 4 &&
            ta.rect.x + ta.rect.w > tb.x + 4 &&
            ta.rect.y < tb.y + tb.h - 4 &&
            ta.rect.y + ta.rect.h > tb.y + 4
          ) {
            svgMsgs.push('svg text overlap');
            break;
          }
        }
        for (var si = 0; si < strokes.length; si++) {
          var stEl = strokes[si];
          var sCs = getComputedStyle(stEl);
          if (sCs.visibility === 'hidden' || sCs.opacity === '0' || sCs.stroke === 'none') continue;
          // Stroked shape painted AFTER <text> in DOM covers the label
          if (!(ta.el.compareDocumentPosition(stEl) & 4)) continue;
          var sr = toStageRect(stEl.getBoundingClientRect());
          if (sr.w <= 0 && sr.h <= 0) continue;
          var pad = Math.max(2, parseFloat(sCs.strokeWidth || '2') / 2);
          if (
            ta.rect.x < sr.x + sr.w + pad &&
            ta.rect.x + ta.rect.w > sr.x - pad &&
            ta.rect.y < sr.y + sr.h + pad &&
            ta.rect.y + ta.rect.h > sr.y - pad
          ) {
            svgMsgs.push('svg line covers text');
            break;
          }
        }
        if (svgMsgs.length > 0) {
          var sbox = document.createElement('div');
          sbox.style.cssText =
            'position:absolute;left:' +
            ta.rect.x +
            'px;top:' +
            ta.rect.y +
            'px;width:' +
            ta.rect.w +
            'px;height:' +
            ta.rect.h +
            'px;border:2px dashed #F59E0B;box-sizing:border-box;';
          var sbadge = document.createElement('span');
          sbadge.style.cssText =
            'position:absolute;top:-22px;left:0;background:#D97706;color:#FFF;' +
            'font-size:12px;font-family:monospace;padding:2px 6px;border-radius:4px;white-space:nowrap;';
          sbadge.textContent = svgMsgs.join(', ');
          sbox.appendChild(sbadge);
          overflowLayer.appendChild(sbox);
        }
      }
    }
  }

  // SVG Path Picker (K or ?pick)
  var pickerActive = false;
  var pickerPoints = [];
  var pickerSvg = null;
  var pickerLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  pickerLayer.setAttribute('viewBox', '0 0 1920 1080');
  pickerLayer.style.cssText = 'position:absolute;inset:0;width:1920px;height:1080px;pointer-events:none;display:none;';
  stageOverlay.appendChild(pickerLayer);

  function renderPickerPreview() {
    pickerLayer.innerHTML = '';
    if (!pickerActive || pickerPoints.length === 0) return;
    var pts = pickerPoints.map(function (p) { return p.stageX + ',' + p.stageY; }).join(' ');
    var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', pts);
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#38BDF8');
    poly.setAttribute('stroke-width', '3');
    pickerLayer.appendChild(poly);
    for (var i = 0; i < pickerPoints.length; i++) {
      var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', String(pickerPoints[i].stageX));
      c.setAttribute('cy', String(pickerPoints[i].stageY));
      c.setAttribute('r', '5');
      c.setAttribute('fill', '#FACC15');
      pickerLayer.appendChild(c);
    }
  }

  function setPickerActive(on) {
    pickerActive = on;
    pickerPoints = [];
    pickerSvg = null;
    pickerLayer.style.display = on ? 'block' : 'none';
    renderPickerPreview();
    updateModeBadge();
  }

  // Comment Mode
  var commentMode = false;
  var commentsData = [];
  var pinsLayer = document.createElement('div');
  pinsLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  stageOverlay.appendChild(pinsLayer);

  var previewPinTarget = null;
  var lastActiveSlideId = '';
  var previewPinLayer = document.createElement('div');
  previewPinLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  stageOverlay.appendChild(previewPinLayer);

  function setPreviewPin(targetInfo) {
    previewPinTarget = targetInfo || null;
    previewPinLayer.innerHTML = '';
    if (!previewPinTarget || !previewPinTarget.rect) return;
    var active = getActiveSlideInfo();
    if (previewPinTarget.slideId && active.slideId && previewPinTarget.slideId !== active.slideId) {
      previewPinTarget = null;
      return;
    }
    if (active.slideId) lastActiveSlideId = active.slideId;
    syncOverlayTransform();
    var r = previewPinTarget.rect;
    var box = document.createElement('div');
    box.style.cssText =
      'position:absolute;left:' +
      r.x +
      'px;top:' +
      r.y +
      'px;width:' +
      Math.max(16, r.w) +
      'px;height:' +
      Math.max(16, r.h) +
      'px;border:3px dashed #38BDF8;background:rgba(56,189,248,0.12);border-radius:6px;box-sizing:border-box;';
    var pin = document.createElement('div');
    pin.innerHTML = PIN_BADGE_SVG;
    pin.style.cssText =
      'position:absolute;left:' +
      r.x +
      'px;top:' +
      r.y +
      'px;width:30px;height:30px;border-radius:50%;background:#0284C7;color:#FFF;' +
      'border:2px solid #FFF;display:flex;align-items:center;justify-content:center;' +
      'transform:translate(-50%,-50%);box-shadow:0 4px 12px rgba(0,0,0,0.45);';
    previewPinLayer.appendChild(box);
    previewPinLayer.appendChild(pin);
  }

  var commentPopup = null;
  function closeCommentPopup() {
    if (commentPopup && commentPopup.parentNode) {
      commentPopup.parentNode.removeChild(commentPopup);
    }
    commentPopup = null;
  }

  function openCommentPopup(clientX, clientY, targetInfo) {
    closeCommentPopup();
    var pop = document.createElement('div');
    pop.style.cssText =
      'position:fixed;z-index:9960;width:340px;background:#0F172A;color:#F8FAFC;' +
      'border:1px solid #38BDF8;border-radius:10px;padding:12px;box-shadow:0 16px 36px rgba(0,0,0,0.5);' +
      'font-size:13px;';
    var left = Math.min(window.innerWidth - 360, Math.max(12, clientX + 8));
    var top = Math.min(window.innerHeight - 230, Math.max(60, clientY + 8));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    var titleLabel = (targetInfo.label || '선택 영역').replace(/</g, '&lt;');
    pop.innerHTML =
      '<div style="color:#38BDF8;font-weight:700;margin-bottom:6px;line-height:1.35;display:flex;align-items:center;gap:5px;">' +
      PIN_SVG +
      '<span>핀 코멘트 · ' +
      titleLabel +
      '</span></div>' +
      '<textarea id="deck-comment-input" rows="3" placeholder="메모를 입력하거나, 아래 버튼으로 스튜디오 표현을 바로 골라 붙이세요..." ' +
      'style="width:100%;box-sizing:border-box;background:#1E293B;color:#F8FAFC;border:1px solid #475569;border-radius:6px;padding:8px;font-size:13px;resize:vertical;"></textarea>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap;">' +
      '  <button type="button" id="deck-comment-studio" style="background:#0F2942;color:#38BDF8;border:1px solid #0284C7;border-radius:6px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer;">스튜디오에서 표현 고르기 →</button>' +
      '  <div style="display:flex;gap:6px;">' +
      '    <button type="button" id="deck-comment-cancel" style="background:#334155;color:#E2E8F0;border:none;border-radius:6px;padding:5px 10px;cursor:pointer;">취소</button>' +
      '    <button type="button" id="deck-comment-save" style="background:#1D4FBF;color:#FFFFFF;border:none;border-radius:6px;padding:5px 12px;font-weight:700;cursor:pointer;">저장</button>' +
      '  </div>' +
      '</div>';
    rootUi.appendChild(pop);
    commentPopup = pop;
    var input = document.getElementById('deck-comment-input');
    input.focus();

    document.getElementById('deck-comment-studio').addEventListener('click', function () {
      var draft = input.value.trim();
      closeCommentPopup();
      if (window.DeckPromptStudio && window.DeckPromptStudio.openForPin) {
        window.DeckPromptStudio.openForPin(targetInfo, draft);
      }
    });
    document.getElementById('deck-comment-cancel').addEventListener('click', closeCommentPopup);
    document.getElementById('deck-comment-save').addEventListener('click', function () {
      var note = input.value.trim();
      if (!note) return;
      fetch('/__api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slideId: targetInfo.slideId,
          file: targetInfo.file,
          step: targetInfo.step,
          selector: targetInfo.selector,
          label: targetInfo.label || '',
          rect: targetInfo.rect,
          text: targetInfo.text,
          note: note,
        }),
      })
        .then(function (r) { return r.json(); })
        .then(function () {
          closeCommentPopup();
          showToast('코멘트 저장됨');
          return fetchComments();
        })
        .catch(function () {
          showToast('코멘트 저장 실패');
        });
    });
  }

  function renderCommentPinsAndList() {
    syncOverlayTransform();
    pinsLayer.innerHTML = '';
    var info = getActiveSlideInfo();
    var openCount = commentsData.filter(function (c) { return c.status === 'open'; }).length;
    if (cmtBadgeEl) {
      cmtBadgeEl.textContent = openCount > 0 ? String(openCount) : '';
      cmtBadgeEl.style.display = openCount > 0 ? 'inline-block' : 'none';
    }
    if (btnCommentsList) {
      setBtnActive(btnCommentsList, commentsPanelOpen);
      if (!commentsPanelOpen && openCount > 0) {
        btnCommentsList.style.color = '#E0F2FE';
      }
    }

    var slideOpen = commentsData.filter(function (c) {
      return c.slideId === info.slideId && c.status === 'open';
    });

    for (var i = 0; i < slideOpen.length; i++) {
      (function (c, num) {
        var pin = document.createElement('button');
        pin.type = 'button';
        pin.textContent = String(num);
        pin.title = (c.label ? c.label + ' — ' : '') + c.note;
        pin.style.cssText =
          'position:absolute;left:' +
          ((c.rect && c.rect.x) || 20) +
          'px;top:' +
          ((c.rect && c.rect.y) || 20) +
          'px;width:28px;height:28px;border-radius:50%;background:#E8590C;color:#FFF;' +
          'border:2px solid #FFF;font-weight:700;font-size:14px;cursor:pointer;pointer-events:auto;' +
          'transform:translate(-50%,-50%);box-shadow:0 4px 10px rgba(0,0,0,0.4);';
        pin.addEventListener('click', function (e) {
          e.stopPropagation();
          toggleCommentsPanel(true, c.id);
        });
        pinsLayer.appendChild(pin);
      })(slideOpen[i], i + 1);
    }

    if (commentsPanelOpen) {
      cpList.innerHTML = '';
      var filteredComments =
        commentsScopeFilter === 'all'
          ? commentsData
          : commentsData.filter(function (c) { return c.slideId === info.slideId; });
      if (filteredComments.length === 0) {
        var emptyCmt = document.createElement('div');
        emptyCmt.style.cssText = 'color:#94A3B8;font-size:12px;padding:18px 12px;text-align:center;border:1px dashed #24324D;border-radius:9px;line-height:1.5;word-break:keep-all;';
        emptyCmt.textContent =
          commentsScopeFilter === 'slide'
            ? '이 페이지에 코멘트가 없습니다. [+ 핀 찍기]로 위치별 수정 요청을 남기세요.'
            : '등록된 코멘트가 없습니다. [+ 핀 찍기]로 위치별 수정 요청을 남기세요.';
        cpList.appendChild(emptyCmt);
        return;
      }
      for (var j = 0; j < filteredComments.length; j++) {
        (function (c) {
          var item = document.createElement('div');
          item.dataset.commentId = c.id;
          item.style.cssText =
            'background:#1E293B;border:1px solid ' +
            (c.status === 'open' ? '#38BDF8' : '#334155') +
            ';border-radius:8px;padding:10px;opacity:' +
            (c.status === 'resolved' ? '0.6' : '1') +
            ';';
          var head = document.createElement('div');
          head.style.cssText = 'display:flex;justify-content:space-between;font-size:12px;color:#94A3B8;margin-bottom:4px;gap:6px;';
          head.textContent =
            c.id +
            ' · ' +
            (c.label || c.slideId) +
            ' (step ' +
            c.step +
            ') · ' +
            c.status;

          var body = document.createElement('div');
          body.style.cssText = 'color:#F8FAFC;margin-bottom:8px;white-space:pre-wrap;';
          body.textContent = c.note;

          var actions = document.createElement('div');
          actions.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';

          var goBtn = document.createElement('button');
          goBtn.type = 'button';
          goBtn.textContent = '이동';
          goBtn.style.cssText = 'background:#334155;color:#E2E8F0;border:none;border-radius:5px;padding:4px 8px;cursor:pointer;font-size:12px;';
          goBtn.addEventListener('click', function () {
            var meta = window.Deck && window.Deck.meta ? window.Deck.meta() : { slides: [] };
            var idx = -1;
            for (var k = 0; k < meta.slides.length; k++) {
              if (meta.slides[k].id === c.slideId) idx = k;
            }
            if (idx !== -1 && window.Deck) window.Deck.go(idx, c.step || 0, { animate: false });
          });

          var studioBtn = document.createElement('button');
          studioBtn.type = 'button';
          studioBtn.textContent = '스튜디오 지시';
          studioBtn.style.cssText = 'background:#0F2942;color:#38BDF8;border:1px solid #0284C7;border-radius:5px;padding:4px 8px;cursor:pointer;font-size:12px;font-weight:700;';
          studioBtn.addEventListener('click', function () {
            var meta = window.Deck && window.Deck.meta ? window.Deck.meta() : { slides: [] };
            var idx = -1;
            for (var k = 0; k < meta.slides.length; k++) {
              if (meta.slides[k].id === c.slideId) idx = k;
            }
            if (idx !== -1 && window.Deck) window.Deck.go(idx, c.step || 0, { animate: false });
            if (window.DeckPromptStudio && window.DeckPromptStudio.openWithComment) {
              window.DeckPromptStudio.openWithComment(c);
            }
          });

          var toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.textContent = c.status === 'open' ? '해결' : '다시 열기';
          toggleBtn.style.cssText = 'background:#1D4FBF;color:#FFF;border:none;border-radius:5px;padding:4px 8px;cursor:pointer;font-size:12px;';
          toggleBtn.addEventListener('click', function () {
            var nextStatus = c.status === 'open' ? 'resolved' : 'open';
            fetch('/__api/comments', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: c.id, status: nextStatus }),
            }).then(fetchComments);
          });

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.textContent = '삭제';
          delBtn.style.cssText = 'background:#7F1D1D;color:#FEE2E2;border:none;border-radius:5px;padding:4px 8px;cursor:pointer;font-size:12px;margin-left:auto;';
          delBtn.addEventListener('click', function () {
            fetch('/__api/comments', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: c.id }),
            })
              .then(function (r) {
                if (!r.ok) throw new Error('삭제 실패');
                showToast('코멘트 삭제됨');
                return fetchComments();
              })
              .catch(function () { showToast('코멘트 삭제 실패'); });
          });

          actions.appendChild(goBtn);
          actions.appendChild(studioBtn);
          actions.appendChild(toggleBtn);
          actions.appendChild(delBtn);
          item.appendChild(head);
          item.appendChild(body);
          item.appendChild(actions);
          cpList.appendChild(item);
        })(filteredComments[j]);
      }
    }
  }

  function fetchComments() {
    return fetch('/__api/comments')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        commentsData = Array.isArray(data.comments) ? data.comments : [];
        renderCommentPinsAndList();
        if (window.DeckPromptStudio && window.DeckPromptStudio.syncContext) {
          window.DeckPromptStudio.syncContext();
        }
      })
      .catch(function () {});
  }

  function toggleCommentsPanel(force, highlightId) {
    var nextOpen = typeof force === 'boolean' ? force : !commentsPanelOpen;
    if (!nextOpen) {
      commentsPanelOpen = false;
      commentsPanel.style.display = 'none';
      setBtnActive(btnCommentsList, false);
      syncDrawerInset(0);
      return;
    }
    closeSidePanels();
    commentsPanelOpen = true;
    if (highlightId) {
      commentsScopeFilter = 'all';
    } else {
      var curInfo = getActiveSlideInfo();
      var hasOnCur = commentsData.some(function (c) { return c.slideId === curInfo.slideId; });
      commentsScopeFilter = hasOnCur || commentsData.length === 0 ? 'slide' : 'all';
    }
    updateCommentsFilterButtons();
    commentsPanel.style.display = 'flex';
    setBtnActive(btnCommentsList, true);
    syncDrawerInset(414);
    renderCommentPinsAndList();
    if (highlightId) {
      var el = cpList.querySelector('[data-comment-id="' + highlightId + '"]');
      if (el) el.scrollIntoView({ block: 'nearest' });
    }
  }

  function updateModeBadge() {
    var labels = [];
    if (commentMode) labels.push('핀 찍기 모드 · 수정할 요소를 클릭하세요 (C 종료)');
    if (pickerActive) labels.push('SVG 피커 (Enter 복사, Esc 취소)');
    if (overflowActive) labels.push('오버플로 표시 중 (O 종료)');
    if (labels.length > 0) {
      modeBadge.textContent = labels.join(' · ');
      modeBadge.style.display = 'block';
    } else {
      modeBadge.style.display = 'none';
    }
    setBtnActive(btnComment, commentMode);
    document.body.style.cursor = commentMode || pickerActive ? 'crosshair' : '';
  }

  btnComment.addEventListener('click', function () {
    commentMode = !commentMode;
    if (!commentMode) closeCommentPopup();
    updateModeBadge();
  });

  // Close More menu when clicking outside
  document.addEventListener('click', function (e) {
    if (moreOpen && !moreMenu.contains(e.target) && e.target !== btnMore) {
      setMoreOpen(false);
    }
  });

  // Capture clicks for Comment Mode & SVG Picker Mode
  document.addEventListener(
    'click',
    function (e) {
      if (e.altKey || e.button !== 0) return;
      if (rootUi.contains(e.target)) return;

      if (pickerActive) {
        var el = pickTargetElement(e.clientX, e.clientY);
        if (!el) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        var stPt = toStageCoords(e.clientX, e.clientY);
        var svg = el.closest ? el.closest('svg') : null;
        if (!pickerSvg && svg) pickerSvg = svg;

        if (e.shiftKey && pickerPoints.length > 0) {
          var prev = pickerPoints[pickerPoints.length - 1];
          var dx = stPt.x - prev.stageX;
          var dy = stPt.y - prev.stageY;
          var ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          var dist = Math.hypot(dx, dy);
          stPt.stageX = Math.round(prev.stageX + Math.cos(ang) * dist);
          stPt.stageY = Math.round(prev.stageY + Math.sin(ang) * dist);
        } else {
          stPt = { stageX: stPt.x, stageY: stPt.y };
        }

        var vx = stPt.stageX;
        var vy = stPt.stageY;
        var targetSvg = pickerSvg || svg;
        if (targetSvg) {
          var vb = targetSvg.viewBox && targetSvg.viewBox.baseVal;
          var svgRect = targetSvg.getBoundingClientRect();
          if (vb && vb.width > 0 && svgRect.width > 0) {
            var sr = getScaleAndRect();
            var screenX = sr.rect.left + stPt.stageX * sr.k;
            var screenY = sr.rect.top + stPt.stageY * sr.k;
            vx = Math.round(vb.x + ((screenX - svgRect.left) / svgRect.width) * vb.width);
            vy = Math.round(vb.y + ((screenY - svgRect.top) / svgRect.height) * vb.height);
          }
        }
        pickerPoints.push({ stageX: stPt.stageX, stageY: stPt.stageY, x: vx, y: vy });
        renderPickerPreview();
        return;
      }

      if (commentMode) {
        var target = pickTargetElement(e.clientX, e.clientY);
        if (!target) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        var info = getActiveSlideInfo();
        var sel = buildSelector(target, info.sec);
        var r = toStageRect(target.getBoundingClientRect());
        var label = describeElement(target, info.sec, r);
        var text = (target.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        var targetInfo = {
          slideId: info.slideId,
          file: info.file,
          step: info.step,
          selector: sel,
          label: label,
          rect: r,
          text: text,
        };
        if (
          window.DeckPromptStudio &&
          window.DeckPromptStudio.isOpen &&
          window.DeckPromptStudio.isOpen() &&
          window.DeckPromptStudio.openForPin
        ) {
          window.DeckPromptStudio.openForPin(targetInfo, '');
          showToast('핀 위치 지정됨: ' + label);
          return;
        }
        openCommentPopup(e.clientX, e.clientY, targetInfo);
      }
    },
    true
  );

  // Capture keyboard shortcuts for Inspector
  window.addEventListener(
    'keydown',
    function (e) {
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
        if (e.key === 'Escape') {
          if (metaModalBackdrop.style.display === 'flex') {
            e.preventDefault();
            e.stopImmediatePropagation();
            closeSlideMetaModal();
            return;
          }
          if (commentPopup) {
            e.preventDefault();
            e.stopImmediatePropagation();
            closeCommentPopup();
            return;
          }
          if (
            window.DeckPromptStudio &&
            window.DeckPromptStudio.isOpen &&
            window.DeckPromptStudio.isOpen() &&
            t.closest &&
            t.closest('#ds-prompt-drawer')
          ) {
            e.preventDefault();
            e.stopImmediatePropagation();
            window.DeckPromptStudio.close();
            return;
          }
        }
        return;
      }

      if (pickerActive) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          e.stopImmediatePropagation();
          pickerPoints.pop();
          renderPickerPreview();
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopImmediatePropagation();
          var ptsAttr = 'points="' + pickerPoints.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '"';
          copyText(ptsAttr);
          showToast('SVG 좌표 복사됨: ' + ptsAttr);
          setPickerActive(false);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          setPickerActive(false);
          return;
        }
      }

      if (e.key === 'Escape') {
        if (window.Deck && window.Deck.state && window.Deck.state().gridOpen) {
          return;
        }
        if (metaModalBackdrop.style.display === 'flex') {
          closeSlideMetaModal();
          return;
        }
        if (settingsPanelOpen || assetsPanelOpen || historyPanelOpen) {
          toggleSettingsPanel(false);
          toggleAssetsPanel(false);
          toggleHistoryPanel(false);
          return;
        }
        if (window.DeckPromptStudio && window.DeckPromptStudio.isOpen && window.DeckPromptStudio.isOpen()) {
          window.DeckPromptStudio.close();
          return;
        }
        if (moreOpen) {
          setMoreOpen(false);
          return;
        }
        if (lastDragged) {
          lastDragged.el.style.transform = lastDragged.origTransform;
          lastDragged = null;
          showToast('임시 이동 원복됨');
          return;
        }
        if (commentPopup) {
          closeCommentPopup();
          return;
        }
        if (commentMode) {
          commentMode = false;
          updateModeBadge();
          return;
        }
        if (presentMode) {
          setPresentPreview(false);
          return;
        }
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        e.stopImmediatePropagation();
        overflowActive = !overflowActive;
        moreOverflowBtn.textContent = overflowActive ? '✓ 오버플로 표시 (O)' : '오버플로 표시 (O)';
        updateModeBadge();
        renderOverflowMarkers();
      } else if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setPickerActive(!pickerActive);
      } else if (e.key === 'C' && e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleCommentsPanel();
      } else if ((e.key === 'c' || e.key === 'C') && !e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        commentMode = !commentMode;
        if (!commentMode) closeCommentPopup();
        updateModeBadge();
      }
    },
    true
  );

  window.addEventListener('resize', function () {
    fitRailThumbs();
    syncOverlayTransform();
    renderOverflowMarkers();
    renderCommentPinsAndList();
  });
  window.addEventListener('deck:fit', function () {
    syncOverlayTransform();
    renderOverflowMarkers();
    renderCommentPinsAndList();
  });
  window.addEventListener('deck:statechange', function () {
    var active = getActiveSlideInfo();
    var curSlideId = active.slideId || '';
    if (lastActiveSlideId && curSlideId !== lastActiveSlideId) {
      closeCommentPopup();
      setPreviewPin(null);
      if (window.DeckPromptStudio && window.DeckPromptStudio.onSlideChange) {
        window.DeckPromptStudio.onSlideChange(curSlideId);
      }
    }
    lastActiveSlideId = curSlideId;
    updateRailSelection();
    renderOverflowMarkers();
    renderCommentPinsAndList();
    if (historyPanelOpen) {
      loadHistoryForActiveSlide();
    }
    if (window.DeckPromptStudio && window.DeckPromptStudio.syncContext) {
      window.DeckPromptStudio.syncContext();
    }
  });
  window.addEventListener('deck:comments-changed', function () {
    fetchComments();
    if (window.DeckPromptStudio && window.DeckPromptStudio.syncContext) {
      window.DeckPromptStudio.syncContext();
    }
  });

  if (window.DeckPromptStudio && window.DeckPromptStudio.mount) {
    window.DeckPromptStudio.mount({
      rootUi: rootUi,
      studioCtx: studioCtx,
      getActiveSlideInfo: getActiveSlideInfo,
      getSlides: function () {
        var meta = window.Deck && window.Deck.meta ? window.Deck.meta() : { slides: [] };
        return meta.slides || [];
      },
      goToSlide: function (idx, step) {
        if (window.Deck && window.Deck.go) {
          window.Deck.go(idx, step || 0, { animate: false });
        }
      },
      setCommentMode: function (on) {
        commentMode = Boolean(on);
        if (!commentMode) closeCommentPopup();
        updateModeBadge();
      },
      isCommentMode: function () {
        return commentMode;
      },
      getOpenComments: function () {
        return commentsData.filter(function (c) {
          return c.status === 'open';
        });
      },
      createComment: function (payload) {
        return fetch('/__api/comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload || {}),
        })
          .then(function (r) {
            return r.json().then(function (d) {
              if (!r.ok) throw new Error(d.error || '코멘트 저장 실패');
              return d;
            });
          })
          .then(function (created) {
            return fetchComments().then(function () {
              return created;
            });
          });
      },
      updateComment: function (payload) {
        return fetch('/__api/comments', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload || {}),
        })
          .then(function (r) {
            return r.json().then(function (d) {
              if (!r.ok) throw new Error(d.error || '코멘트 수정 실패');
              return d;
            });
          })
          .then(function (updated) {
            return fetchComments().then(function () {
              return updated;
            });
          });
      },
      deleteComment: function (id) {
        return fetch('/__api/comments', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: id }),
        })
          .then(function (r) {
            return r.json().then(function (d) {
              if (!r.ok) throw new Error(d.error || '코멘트 삭제 실패');
              return d;
            });
          })
          .then(function (res) {
            return fetchComments().then(function () {
              return res;
            });
          });
      },
      setPreviewPin: setPreviewPin,
      isMeaningfulSelector: isMeaningfulSelector,
      copyText: copyText,
      showToast: showToast,
      onOpen: function () {
        closeSidePanels(true);
        setStudioBtnActive(true);
        if (!presentMode && window.Deck && window.Deck.setInsets) {
          window.Deck.setInsets({ left: RAIL_WIDTH, top: BAR_HEIGHT, right: 468, bottom: 0 });
        }
      },
      onClose: function () {
        setStudioBtnActive(false);
        if (!presentMode && window.Deck && window.Deck.setInsets) {
          window.Deck.setInsets({ left: RAIL_WIDTH, top: BAR_HEIGHT, right: 0, bottom: 0 });
        }
      },
    });
  }

  if (params.has('pick')) {
    setPickerActive(true);
  }

  // Wait until Deck boot finishes to populate thumbnails and apply studio layout insets
  function initStudioLayout() {
    if (document.documentElement.dataset.deckReady === '1') {
      if (window.Deck && window.Deck.setInsets) {
        window.Deck.setInsets({ left: RAIL_WIDTH, top: BAR_HEIGHT, right: 0, bottom: 0 });
      }
      lastActiveSlideId = getActiveSlideInfo().slideId || '';
      renderRail();
      syncOverlayTransform();
      fetchComments();
    } else {
      setTimeout(initStudioLayout, 30);
    }
  }
  initStudioLayout();
})();
