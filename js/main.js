(function () {
  'use strict';

  var D = window.LANDING_DATA;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var later = function (fn, ms) { if (reduce || !ms) fn(); else setTimeout(fn, ms); };

  /* ---------- Toast ---------- */
  var toastTimer;
  function showToast(msg) {
    var wrap = $('toast');
    wrap.innerHTML = '<div class="toast fade">' + esc(msg) + '</div>';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { wrap.innerHTML = ''; }, 3500);
  }

  /* ---------- Header: shrink on scroll + mobile menu ---------- */
  var header = $('header');
  var onScroll = function () { header.classList.toggle('is-scrolled', (window.scrollY || 0) > 80); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var menuBtn = $('menu-btn');
  var menu = $('menu-mob');
  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? '전체 메뉴 닫기' : '전체 메뉴 열기');
  }
  menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });

  /* ---------- S1 Hero: scenes + worry check-out ticket ---------- */
  // 장면마다 레이어(흐린 배경 + 선명한 사진)를 겹쳐 두고 새 장면을 위에서 페이드인.
  // 이전 장면은 아래에 그대로 남아 있어서 전환 중간에 화면이 어두워지지 않음.
  var hero = $('top');
  var media = $('hero-media');
  var layers = [media.firstElementChild];
  D.scenes.slice(1).forEach(function (s) {
    var l = document.createElement('div');
    l.className = 'hero__layer';
    l.setAttribute('aria-hidden', 'true');
    l.innerHTML = '<img class="hero__bg" alt="" aria-hidden="true" decoding="async">' +
      '<img class="hero__img" alt="' + esc(s.alt) + '" decoding="async" style="object-position:' + esc(s.pos) + '">';
    media.appendChild(l);
    layers.push(l);
  });
  // 첫 화면 로딩을 방해하지 않도록 나머지 장면 사진은 페이지 로드 뒤에 불러옴
  function loadRest() {
    layers.forEach(function (l, i) {
      l.querySelectorAll('img').forEach(function (img) { if (!img.getAttribute('src')) img.src = D.scenes[i].src; });
    });
  }
  if (document.readyState === 'complete') loadRest(); else window.addEventListener('load', loadRest);
  media.addEventListener('error', function (e) { if (e.target.classList.contains('hero__img')) e.target.classList.add('is-missing'); }, true);
  media.addEventListener('load', function (e) { if (e.target.classList.contains('hero__img')) e.target.classList.remove('is-missing'); }, true);

  var bars = $('scene-bars');
  bars.innerHTML = D.scenes.map(function () { return '<span></span>'; }).join('');
  var caption = $('hero-caption');
  var scene = 0;
  var paused = reduce;
  var capTimer;
  function renderScene(prev) {
    loadRest();
    layers.forEach(function (l, i) {
      l.classList.toggle('is-on', i === scene);
      l.classList.toggle('is-prev', i === prev);
      if (i === scene) l.removeAttribute('aria-hidden'); else l.setAttribute('aria-hidden', 'true');
    });
    // 캡션: 살짝 내려가며 사라졌다가 새 문구로 올라옴
    clearTimeout(capTimer);
    if (reduce || prev < 0) {
      caption.textContent = D.scenes[scene].caption;
    } else {
      caption.classList.add('is-out');
      capTimer = setTimeout(function () {
        caption.textContent = D.scenes[scene].caption;
        caption.classList.remove('is-out');
      }, 260);
    }
    // 진행 막대: 현재 칸이 5초 동안 차오르고, 다 차면 다음 장면으로
    Array.prototype.forEach.call(bars.children, function (b, i) {
      b.classList.remove('is-on');
      b.classList.toggle('is-done', i < scene);
    });
    void bars.offsetWidth; // 같은 칸이어도 애니메이션을 처음부터 다시 시작
    bars.children[scene].classList.add('is-on');
    remain = SCENE_MS;
    schedule();
  }
  // 자동 넘김 타이머: 일시정지하면 남은 시간을 기억했다가 이어서 진행 (막대 애니메이션과 같은 5초)
  var SCENE_MS = 5000, remain = SCENE_MS, startedAt = 0, autoTimer;
  function schedule() {
    clearTimeout(autoTimer);
    if (reduce || paused) return;
    startedAt = Date.now();
    autoTimer = setTimeout(function () { goScene(1); }, remain);
  }

  var pauseBtn = $('pause-btn');
  function renderPause() {
    pauseBtn.classList.toggle('is-paused', paused);
    hero.classList.toggle('is-paused', paused);
    pauseBtn.setAttribute('aria-label', paused ? '배경 장면 재생' : '배경 장면 일시정지');
  }
  renderPause();
  pauseBtn.addEventListener('click', function () {
    paused = !paused;
    if (paused) { clearTimeout(autoTimer); remain = Math.max(0, remain - (Date.now() - startedAt)); }
    renderPause();
    schedule();
  });
  // 이전/다음 버튼·스와이프·자동 넘김이 모두 여기로 모임
  function goScene(dir) {
    var n = D.scenes.length;
    var prev = scene;
    scene = (scene + dir + n) % n;
    renderScene(prev);
  }
  renderScene(-1);
  hero.addEventListener('click', function (e) {
    var b = e.target.closest('[data-scene]');
    if (b) goScene(Number(b.dataset.scene));
  });
  var touchX = null, touchY = null;
  hero.addEventListener('touchstart', function (e) {
    if (e.target.closest('a, button')) { touchX = null; return; }
    touchX = e.touches[0].clientX; touchY = e.touches[0].clientY;
  }, { passive: true });
  hero.addEventListener('touchend', function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    var dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) goScene(dx < 0 ? 1 : -1);
  }, { passive: true });

  var worriesEl = $('worries');
  worriesEl.innerHTML = D.worries.map(function (t) {
    return '<span class="strike">' + esc(t) + '<span class="sr-only"></span></span>';
  }).join('');
  function strike(i) {
    var w = worriesEl.children[i];
    w.classList.add('on');
    w.querySelector('.sr-only').textContent = ' (해결됨)';
  }
  if (reduce) {
    D.worries.forEach(function (_, i) { strike(i); });
    $('worry-ok').classList.add('is-on');
  } else {
    D.worries.forEach(function (_, i) { setTimeout(function () { strike(i); }, 800 + i * 900); });
    setTimeout(function () { $('worry-ok').classList.add('is-on'); }, 800 + D.worries.length * 900);
  }

  /* ---------- S2 ONE-AI: 대륙 → 관광지 → 동행별로 미리 만든 일정 (직접 적은 질문은 단어로 관광지·대륙·동행을 찾아 연결) ---------- */
  var aiBody = $('ai-body');
  var askInput = $('one-ai-input');
  var contEl = $('ai-continents');
  var placeEl = $('ai-places');
  var whoEl = $('ai-who');
  var products = {};
  D.styles.forEach(function (s) { s.products.forEach(function (k) { products[k.name] = k; }); });
  var placeIndex = {}; // 관광지 id → { place, cont }
  D.aiContinents.forEach(function (c) { c.places.forEach(function (p) { placeIndex[p.id] = { place: p, cont: c }; }); });
  var place = D.aiStart.place;
  var who = D.aiStart.who;
  var day = 0;
  var asked = '';
  var notice = ''; // 준비된 여행지를 못 찾았을 때 답 앞에 붙이는 안내
  var askSeq = 0;

  function cur() { return placeIndex[place]; }
  function whoItem() {
    for (var i = 0; i < D.aiWho.length; i++) if (D.aiWho[i].id === who) return D.aiWho[i];
    return null;
  }
  // 동행별로 다르면 { parents, solo, friends } 객체, 같으면 값 하나
  function forWho(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v[who] : v; }
  // 글에서 가장 앞에 나온 단어의 항목을 고름
  function findInText(list, text) {
    var best = null;
    var at = Infinity;
    list.forEach(function (it) {
      it.keys.forEach(function (k) {
        var i = text.indexOf(k.toLowerCase());
        if (i !== -1 && i < at) { at = i; best = it; }
      });
    });
    return best;
  }
  function question() {
    var p = cur().place;
    return p.name + (p.trip ? ' ' + p.trip : '') + ' 3일, ' + whoItem().say + ' 갈 일정 짜 줘';
  }
  function pickMeta(k) {
    return (k.date === '매일 출발' ? k.date : k.date + ' 출발') + ' · ★ ' + k.rating.split(' ')[0];
  }

  function bubbleMe() { return '<div class="bubble-me">' + esc(asked) + '</div>'; }
  function renderAiDone() {
    var p = cur().place;
    var days = forWho(p.days);
    var picks = forWho(p.picks) || [];
    // 사진: assets/img/itinerary/<관광지>-<세트>-<1~9>.webp. 동행별 일정이 따로 있으면 세트 1·2·3 = 부모님과·혼자·친구·연인
    var set = Array.isArray(p.days) ? 1 : D.aiWho.indexOf(whoItem()) + 1;
    aiBody.innerHTML = bubbleMe() +
      '<div class="bubble-ai fade"><span class="bubble-ai__av">ONE-AI</span><p>' + esc(notice + p.answers[who]) + '</p></div>' +
      '<div class="ai-done fade">' +
      '<div class="ai-done__head"><strong>' + esc(forWho(p.title)) + '</strong>' +
      '<div class="day-tabs" role="tablist" aria-label="일자">' +
      days.map(function (_, i) {
        return '<button type="button" role="tab" class="day-tab" data-day="' + i + '" aria-selected="' + (i === day) + '">DAY ' + (i + 1) + '</button>';
      }).join('') +
      '</div></div>' +
      '<div class="ai-strip">' +
      days[day].map(function (it, i) {
        return '<figure><img src="assets/img/itinerary/' + p.id + '-' + set + '-' + (day * 3 + i + 1) + '.webp" alt="' +
          esc(it.place + ', ' + it.what) + '" width="506" height="335">' +
          '<figcaption class="caption-chip">' + esc(it.time) + '</figcaption></figure>';
      }).join('') +
      '</div>' +
      '<div class="day-items" role="tabpanel">' +
      days[day].map(function (it) {
        return '<div class="day-item"><span class="day-item__time">' + esc(it.time) + ' · ' + esc(it.place) + '</span>' +
          (it.what ? '<span class="day-item__what">' + esc(it.what) + '</span>' : '') + '</div>';
      }).join('') +
      '</div>' +
      '<strong class="ai-picks__title">이 일정에 맞는 상품</strong>' +
      (picks.length ?
        '<div class="ai-picks">' +
        picks.map(function (name) {
          var k = products[name];
          return '<a href="#" class="mini"><div class="ph ' + k.img + ' mini__img"></div><div class="mini__body">' +
            '<span class="mini__name">' + esc(k.name) + '</span><span class="mini__meta">' + esc(pickMeta(k)) + '</span>' +
            '<span class="mini__price">' + esc(k.price) + '원~</span></div></a>';
        }).join('') +
        '</div>' :
        '<span class="note">' + esc(p.name) + ' 상품은 준비 중이에요. 앱에서 출시 알림을 받아 보세요.</span>') +
      '<span class="note">* AI 생성 예시이며 실제 상품·일정과 다를 수 있어요. 여행지 사진은 AI로 만든 이미지예요.</span>' +
      '<button type="button" class="btn-outline btn-outline--sm" data-act="app">앱에서 일정 완성하기</button>' +
      '</div>';
  }

  // 대륙·테마는 밑줄 탭. 넓은 화면에서는 테마(스키·하이킹·크루즈)가 둘째 줄로 내려감
  function contTabsHtml(list) {
    return list.map(function (it, i) {
      var brk = it.theme && !list[i - 1].theme ? '<span class="cont-tabs__break" aria-hidden="true"></span>' : '';
      return brk + '<button type="button" class="cont-tab' + (it.theme ? ' cont-tab--theme' : '') + '" aria-pressed="false" data-id="' + it.id + '">' + esc(it.name) + '</button>';
    }).join('');
  }
  // 동행은 아이콘이 들어간 3칸 선택 버튼
  var WHO_ICON = {
    parents: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2 21c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><path d="M16.5 15.5c3 0 5.5 1.5 5.5 4.5"/>',
    solo: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    friends: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'
  };
  function whoSegHtml(list) {
    return list.map(function (it) {
      return '<button type="button" class="who-seg__btn" aria-pressed="false" data-id="' + it.id + '">' +
        '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
        (WHO_ICON[it.id] || '') + '</svg>' + esc(it.name) + '</button>';
    }).join('');
  }
  // 관광지는 썸네일(assets/img/thumbs/<id>.webp)이 들어간 카드 버튼
  function placeCardsHtml(list) {
    return list.map(function (it) {
      return '<button type="button" class="place-card" aria-pressed="false" data-id="' + it.id + '">' +
        '<img src="assets/img/thumbs/' + it.id + '.webp" alt="" width="320" height="240" loading="lazy">' +
        '<span class="place-card__name">' + esc(it.name) + '</span>' +
        '<span class="place-card__country">' + esc(it.country) + '</span></button>';
    }).join('');
  }
  function markChips() {
    var c = cur().cont;
    if (placeEl.dataset.cont !== c.id) { // 대륙이 바뀌면 관광지 카드를 다시 그림
      placeEl.innerHTML = placeCardsHtml(c.places);
      placeEl.dataset.cont = c.id;
    }
    [[contEl, c.id], [placeEl, place], [whoEl, who]].forEach(function (g) {
      Array.prototype.forEach.call(g[0].querySelectorAll('[data-id]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === g[1])); });
    });
    // 좁은 화면에서 대륙 탭이 가로로 넘칠 때 선택한 탭이 보이게 옆으로만 스크롤
    var tab = contEl.querySelector('[aria-pressed="true"]');
    if (tab && contEl.scrollWidth > contEl.clientWidth) {
      var left = tab.offsetLeft - contEl.offsetLeft;
      if (left < contEl.scrollLeft || left + tab.offsetWidth > contEl.scrollLeft + contEl.clientWidth) {
        contEl.scrollLeft = left - (contEl.clientWidth - tab.offsetWidth) / 2;
      }
    }
  }
  function ask(text) {
    asked = text;
    day = 0;
    markChips();
    var seq = ++askSeq;
    aiBody.innerHTML = bubbleMe() +
      '<div class="bubble-ai"><span class="bubble-ai__av">ONE-AI</span><p><span class="dots" aria-hidden="true"><span></span><span></span><span></span></span><span class="sr-only">일정을 만드는 중이에요</span></p></div>';
    later(function () { if (seq === askSeq) renderAiDone(); }, 1100);
  }
  function onChip(el, set) {
    el.addEventListener('click', function (e) {
      var c = e.target.closest('[data-id]');
      if (!c || !el.contains(c)) return;
      set(c.dataset.id);
      notice = '';
      ask(question());
    });
  }

  contEl.innerHTML = contTabsHtml(D.aiContinents);
  whoEl.innerHTML = whoSegHtml(D.aiWho);
  asked = question();
  markChips();
  renderAiDone();

  onChip(contEl, function (id) {
    for (var i = 0; i < D.aiContinents.length; i++) if (D.aiContinents[i].id === id) place = D.aiContinents[i].places[0].id;
  });
  onChip(placeEl, function (id) { place = id; });
  onChip(whoEl, function (id) { who = id; });
  $('ask-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = askInput.value.trim();
    if (!text) return;
    var lower = text.toLowerCase();
    // '스키·하이킹·크루즈' 같은 테마 단어가 있으면 그 테마 안에서 먼저 여행지를 찾음
    var theme = findInText(D.aiContinents.filter(function (c) { return c.theme; }), lower);
    var allPlaces = [];
    D.aiContinents.forEach(function (c) { allPlaces = allPlaces.concat(c.places); });
    var p = theme ? findInText(theme.places, lower) : findInText(allPlaces, lower);
    var c = p ? null : theme || findInText(D.aiContinents, lower);
    var w = findInText(D.aiWho, lower);
    if (p) place = p.id;
    else if (c) place = c.places[0].id;
    if (w) who = w.id;
    notice = p || c ? '' : '말씀하신 곳은 아직 준비 중이에요. 위에서 대륙이나 테마, 여행지를 골라 주세요. 지금은 ' + cur().place.name + ' 일정을 보여 드릴게요. ';
    ask(text);
    askInput.value = '';
  });
  aiBody.addEventListener('click', function (e) {
    var tab = e.target.closest('[data-day]');
    if (tab) {
      day = Number(tab.dataset.day);
      renderAiDone();
      aiBody.querySelector('[data-day="' + day + '"]').focus();
      return;
    }
    if (e.target.closest('[data-act="app"]')) showToast('시안: 앱이 있으면 일정이 앱으로, 없으면 스토어로 이동해요.');
  });

  /* ---------- S3 Proof count-up ---------- */
  var nums = document.querySelectorAll('[data-count]');
  function countUp() {
    var start = performance.now();
    var step = function (t) {
      var p = Math.min(1, (t - start) / 1200);
      var k = 1 - Math.pow(1 - p, 3);
      nums.forEach(function (n) { n.textContent = Math.round(Number(n.dataset.count) * k); });
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  if (!reduce && 'IntersectionObserver' in window) {
    nums.forEach(function (n) { n.textContent = '0'; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); countUp(); } });
    }, { threshold: 0.35 });
    io.observe($('proof-grid'));
  }

  /* ---------- S4 Travel styles (tabs) ---------- */
  var tabsEl = $('style-tabs');
  var CHECK_W = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.6"><path d="M4 12l5 5L20 6"/></svg>';
  tabsEl.innerHTML = D.styles.map(function (s, i) {
    return '<button role="tab" id="style-tab-' + i + '" aria-controls="style-panel" aria-selected="false" tabindex="-1" class="style-card card-h" data-i="' + i + '">' +
      '<div class="ph ' + s.img + ' style-card__img"><span class="style-card__check">' + CHECK_W + '</span></div>' +
      '<span class="style-card__name">' + esc(s.name) + '</span>' +
      '<span class="style-card__desc">' + esc(s.desc) + '</span></button>';
  }).join('');

  var curStyle = -1;
  function pickStyle(i, focus) {
    if (i === curStyle) return;
    curStyle = i;
    var s = D.styles[i];
    Array.prototype.forEach.call(tabsEl.children, function (b, j) {
      b.setAttribute('aria-selected', j === i ? 'true' : 'false');
      b.tabIndex = j === i ? 0 : -1;
    });
    if (focus) tabsEl.children[i].focus();
    var panel = $('style-panel');
    panel.setAttribute('aria-labelledby', 'style-tab-' + i);
    panel.setAttribute('aria-label', s.name + ' 대표 상품');
    $('style-title').textContent = s.name + ' 대표 상품';
    $('style-all').textContent = s.name + ' 전체 보기';
    $('products').innerHTML = s.products.map(function (p) {
      return '<a href="#" class="product card-h fade">' +
        '<div class="ph ' + p.img + ' product__img"><span class="caption-chip">' + esc(p.caption) + '</span></div>' +
        '<div class="product__body">' +
        '<span class="product__name">' + esc(p.name) + '</span>' +
        '<span class="product__meta">' + esc(p.date) + ' 출발 · ★ ' + esc(p.rating) + '</span>' +
        '<span class="product__price">' + esc(p.price) + '원~</span>' +
        '</div></a>';
    }).join('');
  }
  pickStyle(0);
  tabsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[role="tab"]');
    if (b) pickStyle(Number(b.dataset.i));
  });
  tabsEl.addEventListener('keydown', function (e) {
    var n = D.styles.length;
    var map = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (e.key in map) { e.preventDefault(); pickStyle((curStyle + map[e.key] + n) % n, true); }
    else if (e.key === 'Home') { e.preventDefault(); pickStyle(0, true); }
    else if (e.key === 'End') { e.preventDefault(); pickStyle(n - 1, true); }
  });

  /* ---------- S5 Quiz ---------- */
  var answers = [];
  var locked = false;
  var quizBox = $('quiz-box');
  var total = D.questions.length;

  function resultType() {
    var tally = D.types.map(function () { return 0; });
    answers.forEach(function (a) { tally[a]++; });
    var best = 0;
    tally.forEach(function (v, i) { if (v > tally[best]) best = i; });
    return D.types[best];
  }

  function renderQuiz(focusTarget) {
    var done = answers.length >= total;
    var n = Math.min(answers.length, total);
    $('q-fill').style.width = (n / total * 100) + '%';
    $('q-bar').setAttribute('aria-valuenow', n);
    $('q-count').textContent = n + ' / ' + total;

    if (!done) {
      var q = D.questions[answers.length];
      quizBox.innerHTML =
        '<fieldset class="quiz-q fade"><legend>Q' + (answers.length + 1) + '. ' + esc(q.q) + '</legend>' +
        q.opts.map(function (t, i) {
          return '<label class="quiz-opt"><input type="radio" name="quiz-q" value="' + i + '">' + esc(t) + '</label>';
        }).join('') +
        (answers.length > 0 ? '<button type="button" class="btn-text quiz-back" data-act="back">이전 문항</button>' : '') +
        '</fieldset>';
      if (focusTarget === 'q') { var first = quizBox.querySelector('input'); if (first) first.focus(); }
    } else {
      var r = resultType();
      quizBox.innerHTML =
        '<div class="result fade">' +
        '<div class="result__card">' +
        '<div class="result__media">' +
        '<div class="ph ' + r.img + ' result__blur" aria-hidden="true"></div>' +
        '<div class="ph ' + r.img + ' result__img" role="img" aria-label="' + esc(r.name) + ' 대표 장면"></div>' +
        '</div>' +
        '<div class="result__body">' +
        '<div class="mono-row"><span>MY TRAVEL TYPE</span><span>ALL-IN-ONE TOUR</span></div>' +
        '<div class="dash"></div>' +
        '<h3 tabindex="-1">' + esc(r.name) + '</h3>' +
        '<p class="body">' + esc(r.desc) + '</p>' +
        '<span class="result__style">추천 여행 방식 · ' + esc(r.style) + '</span>' +
        '</div></div>' +
        '<div class="result__btns">' +
        '<button type="button" data-act="save">이미지 저장</button>' +
        '<button type="button" data-act="kakao">카카오톡 공유</button>' +
        '</div>' +
        '<div class="result__foot">' +
        '<a href="#styles" data-act="go-style">' + esc(r.style) + ' 상품 보기</a>' +
        '<button type="button" class="btn-text" data-act="reset">다시 하기</button>' +
        '</div></div>';
      quizBox.querySelector('h3').focus();
    }
  }
  renderQuiz();

  quizBox.addEventListener('change', function (e) {
    if (e.target.name !== 'quiz-q' || locked) return;
    locked = true;
    var i = Number(e.target.value);
    e.target.closest('.quiz-opt').classList.add('is-on');
    later(function () {
      answers.push(i);
      locked = false;
      renderQuiz('q');
    }, 300);
  });
  quizBox.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.dataset.act;
    if (act === 'back') { answers.pop(); renderQuiz('q'); }
    else if (act === 'reset') { answers = []; renderQuiz('q'); }
    else if (act === 'save') showToast('시안: 결과 카드를 1080×1350 이미지로 저장하는 자리예요.');
    else if (act === 'kakao') showToast('시안: 카카오톡 공유 창이 열리는 자리예요.');
    else if (act === 'go-style') pickStyle(resultType().styleIdx);
  });

  /* ---------- S6 Reviews ---------- */
  var revList = $('reviews-list');
  revList.innerHTML = D.reviews.map(function (r) {
    return '<article class="review">' +
      '<div class="ph ' + r.img + ' review__img" role="img" aria-label="' + esc(r.alt) + '"><span class="caption-chip">' + esc(r.caption) + '</span></div>' +
      '<div class="review__body">' +
      '<span class="review__head">' + esc(r.head) + '</span>' +
      '<p class="review__text">' + esc(r.text) + '</p>' +
      '<span class="note">' + esc(r.by) + '</span>' +
      '</div></article>';
  }).join('');
  var scrollRev = function (dir) { revList.scrollBy({ left: dir * 300, behavior: reduce ? 'auto' : 'smooth' }); };
  $('rev-prev').addEventListener('click', function () { scrollRev(-1); });
  $('rev-next').addEventListener('click', function () { scrollRev(1); });

  /* ---------- S7 Coupon + QR ---------- */
  var couponDone = false;
  $('coupon-btn').addEventListener('click', function () {
    if (couponDone) { showToast('시안: 내 쿠폰함으로 이동하는 자리예요.'); return; }
    couponDone = true;
    $('coupon-stamp').hidden = false;
    this.textContent = '받은 쿠폰 보기';
    showToast('50,000원 쿠폰이 발급됐어요. (시안: 실제로는 로그인 후 발급)');
  });

  var qrHtml = '';
  for (var i = 0; i < 49; i++) qrHtml += '<span' + (D.qrPattern[i] === '1' ? ' class="on"' : '') + '></span>';
  $('qr').innerHTML = qrHtml;
})();
