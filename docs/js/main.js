/* ============================================================
   mipclocorre — Logica principal (sin type="module" ni import/export)
   ============================================================ */

(function () {

  var cfg = APP_CONFIG;
  var games = cfg.GAMES;

  var CPU_SOURCES = [
    { brand: 'Intel', list: INTEL_PROCESSORS },
    { brand: 'AMD', list: AMD_PROCESSORS }
  ];

  // CPU que se elige por defecto al cargar o al cambiar de marca
  var DEFAULT_CPU = { Intel: 'Core i5-12600K', AMD: 'Ryzen 7 5800X3D' };

  // Año de lanzamiento aproximado por consola (para mostrar solo la más antigua en el badge PORT)
  var CONSOLE_YEARS = {
    'Arcade': 1972,
    'Sega Saturn': 1994,
    'Nintendo 64': 1996,
    'Dreamcast': 1998,
    'PlayStation 2': 2000,
    'Xbox': 2001,
    'GameCube': 2001,
    'Game Boy Advance': 2001,
    'Nintendo DS': 2004,
    'PlayStation Portable': 2004,
    'Xbox 360': 2005,
    'PlayStation 3': 2006,
    'Wii': 2006,
    'Nintendo 3DS': 2011,
    'PlayStation Vita': 2011,
    'Wii U': 2012,
    'Windows Phone': 2010,
    'PlayStation 4': 2013,
    'Xbox One': 2013,
    'Nintendo Switch': 2017,
    'PlayStation 5': 2020,
    'Xbox Series X|S': 2020,
    'Nintendo Switch 2': 2025
  };

  var PLAY_ICON =
    '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">' +
    '<path d="M8 5v14l11-7z" fill="currentColor"/></svg>';

  // -------------------- Elementos del DOM --------------------
  var els = {
    gpuChip: document.getElementById('gpuChip'),
    gpuDot: document.getElementById('gpuDot'),
    gpuName: document.getElementById('gpuName'),
    ramDetectedChip: document.getElementById('ramDetectedChip'),
    ramDetectedText: document.getElementById('ramDetectedText'),
    worldBetter: document.getElementById('worldBetter'),
    worldRank: document.getElementById('worldRank'),
    worldShare: document.getElementById('worldShare'),
    worldShareSub: document.getElementById('worldShareSub'),
    worldMeter: document.getElementById('worldMeter'),
    genreSelect: document.getElementById('genreSelect'),
    sortSelect: document.getElementById('sortSelect'),
    modalFps4k: document.getElementById('modalFps4k'),
    modalActual4k: document.getElementById('modalActual4k'),
    modalUpgradeFps: document.getElementById('modalUpgradeFps'),
    modalUpgradeRes: document.getElementById('modalUpgradeRes'),
    modalBtnUpgradeCalc: document.getElementById('modalBtnUpgradeCalc'),
    modalUpgradeResults: document.getElementById('modalUpgradeResults'),
    navGames: document.getElementById('navGames'),
    searchInput: document.getElementById('searchInput'),
    brandSelect: document.getElementById('brandSelect'),
    brandBadge: document.getElementById('brandBadge'),
    procSelect: document.getElementById('procSelect'),
    tickerTrack: document.getElementById('tickerTrack'),
    ramSelect: document.getElementById('ramSelect'),
    resultCount: document.getElementById('resultCount'),
    clearSearch: document.getElementById('clearSearch'),
    grid: document.getElementById('grid'),
    modal: document.getElementById('modal'),
    modalCard: document.getElementById('modalCard'),
    modalClose: document.getElementById('modalClose'),
    paginationWrap: document.getElementById('paginationWrap'),
    pagination: document.getElementById('pagination'),
    modalCover: document.getElementById('modalCover'),
    modalGame: document.getElementById('modalGame'),
    modalCurrent: document.getElementById('modalCurrent'),
    modalImpact: document.getElementById('modalImpact'),
    modalFps1080: document.getElementById('modalFps1080'),
    modalFps1440: document.getElementById('modalFps1440'),
    modalActual1080: document.getElementById('modalActual1080'),
    modalActual1440: document.getElementById('modalActual1440'),
    modalTag: document.getElementById('modalTag'),
    modalActualTag: document.getElementById('modalActualTag'),
    modalIndex: document.getElementById('modalIndex'),
    modalBottleneck: document.getElementById('modalBottleneck'),
    modalWorldBetter: document.getElementById('modalWorldBetter'),
    modalWorldRank: document.getElementById('modalWorldRank'),
    modalWorldShare: document.getElementById('modalWorldShare'),
    modalWorldShareSub: document.getElementById('modalWorldShareSub'),
    toast: document.getElementById('toast')
  };

  // -------------------- Estado --------------------
  var state = {
    gpu: { name: 'GPU no detectada', score: 40 },
    brand: 'Intel',
    cpu: null,             // { name, score, brand }
    ram: '16',
    ramDetected: null,     // Plan 8: RAM detectada por el navegador
    query: '',
    genreFilter: '',       // Plan 7: filtro por género
    sortOrder: 'name',     // Plan 7: orden de resultados
    modalGameId: null,
    modalDraft: null,       // { cpu: {...}|null, gpu: { name, score }, ram: '16' }
    page: 1,                // Página actual de la cuadrícula
    pageSize: 51,           // Juegos por página
    pagination: null        // { total, page, totalPages }
  };

  var toastTimer = null;

  // -------------------- Utilidades --------------------
  function esc (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast (msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 2600);
  }

  function cpuScoreOf (cpu) {
    return cpu ? cpu.score : 50;
  }

  function copyCpu (cpu) {
    return cpu ? { name: cpu.name, score: cpu.score, brand: cpu.brand } : null;
  }

  // -------------------- 1. Deteccion real de GPU (WebGL) --------------------
  function detectGpu () {
    var raw = '';
    try {
      var canvas = document.createElement('canvas');
      var gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (gl) {
        var debug = gl.getExtension('WEBGL_debug_renderer_info');
        raw = String(debug
          ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER) || '');
      }
    } catch (e) {
      raw = '';
    }

    var cleaned = cleanRenderer(raw);
    var matched = matchGpu(cleaned);
    if (matched) return { name: matched.name, score: matched.score };

    return { name: cleaned || 'GPU no detectada', score: 40, unknown: true };
  }

  function matchGpu (renderer) {
    var r = String(renderer || '').toLowerCase();
    if (!r) return null;
    for (var i = 0; i < cfg.GPU_DB.length; i++) {
      var g = cfg.GPU_DB[i];
      for (var j = 0; j < g.keywords.length; j++) {
        if (r.indexOf(g.keywords[j]) !== -1) return g;
      }
    }
    return null;
  }

  function cleanRenderer (renderer) {
    return String(renderer || '')
      .replace(/^ANGLE\s*\(/i, '')
      .replace(/\)\s*$/, '')
      .replace(/Direct3D\s*\d+/gi, ' ')
      .replace(/\bvs_\d+_\d+\b/gi, ' ')
      .replace(/\bps_\d+_\d+\b/gi, ' ')
      .replace(/\bD3D\d+\b/gi, ' ')
      .replace(/OpenGL\s*ES\s*[\d.]+/gi, ' ')
      .replace(/OpenGL\s*/gi, ' ')
      .replace(/\s*,\s*/g, ', ')
      .replace(/^(NVIDIA|AMD|Intel),\s*\1\s+/i, '$1 ')
      .replace(/,\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // -------------------- 2. Indice de rendimiento y cuello de botella --------------------
  function ratingFor (gpuScoreVal, cpuScoreVal, ram) {
    var ramBonus = (cfg.RAM_MULT[ram] || 1) * 40;
    var total = gpuScoreVal + cpuScoreVal + ramBonus;
    var ref = cfg.INDEX_REFERENCE_SCORE || 350;
    var index = Math.max(1, Math.min(100, Math.round((total / ref) * 100)));
    var tier = cfg.RANKS[cfg.RANKS.length - 1];
    for (var i = 0; i < cfg.RANKS.length; i++) {
      if (index >= cfg.RANKS[i].min) { tier = cfg.RANKS[i]; break; }
    }
    return { index: index, tier: tier };
  }

  function bottleneckFor (gpuScoreVal, cpuScoreVal) {
    if (cpuScoreVal < gpuScoreVal * 0.72) return 'Procesador';
    if (gpuScoreVal < cpuScoreVal * 0.60) return 'Tarjeta gráfica';
    return 'Equilibrado';
  }

  // % acumulado estimado de PCs del mundo con indice <= x (interpolado por tramos)
  function worldCdfAt (x) {
    var bins = cfg.WORLD_DISTRIBUTION || [];
    var val = Math.max(0, Math.min(100, x));
    var prev = 0;
    var acc = 0;
    for (var i = 0; i < bins.length; i++) {
      var b = bins[i];
      if (val <= b.max) return acc + b.share * ((val - prev) / (b.max - prev));
      acc += b.share;
      prev = b.max;
    }
    return acc;
  }

  // Comparacion estimada con el resto del mundo a partir del indice de rendimiento
  function worldFor (gpuScoreVal, cpuScoreVal, ram) {
    var rating = ratingFor(gpuScoreVal, cpuScoreVal, ram);
    var idx = rating.index;
    var margin = cfg.WORLD_MATCH_MARGIN || 5;

    // Mejor que el X% del mundo (limites 1-99 para evitar 0% y 100%)
    var better = Math.round(worldCdfAt(idx - 0.5));
    better = Math.max(1, Math.min(99, better));

    // Gente con un PC de rendimiento similar (indice dentro de +/- margen)
    var share = Math.round(worldCdfAt(idx + margin) - worldCdfAt(idx - margin));
    share = Math.max(1, Math.min(99, share));

    return {
      rating: rating,
      index: idx,
      better: better,
      top: 100 - better,
      share: share,
      tier: rating.tier
    };
  }

  function updateChips () {
    els.gpuName.textContent = state.gpu.name;
    if (state.gpu.unknown || state.gpu.name === 'GPU no detectada') {
      els.gpuChip.classList.add('off');
      els.gpuChip.title = 'No se pudo detectar la GPU via WebGL';
    } else {
      els.gpuChip.classList.remove('off');
      els.gpuChip.title = 'GPU detectada via WebGL: ' + state.gpu.name;
    }

    var w = worldFor(state.gpu.score, cpuScoreOf(state.cpu), state.ram);

    els.worldBetter.textContent = 'Mejor que el ' + w.better + '%';
    els.worldRank.textContent = 'de los PCs del mundo · top ' + w.top + '%';
    els.worldShare.textContent = w.share + '%';
    els.worldShareSub.textContent = 'de la gente del mundo tiene un PC de rendimiento similar';
    els.worldMeter.style.width = w.better + '%';
    els.worldMeter.style.background = w.tier.color;
  }

  // -------------------- 3. Procesadores (marca, familias y filtro) --------------------
  function brandList (brand) {
    for (var i = 0; i < CPU_SOURCES.length; i++) {
      if (CPU_SOURCES[i].brand === brand) return CPU_SOURCES[i].list;
    }
    return [];
  }

  function matchesQuery (name, q) {
    return !q || String(name).toLowerCase().indexOf(q) !== -1;
  }

  function groupByFamily (items) {
    var groups = [];
    var byKey = {};
    for (var i = 0; i < items.length; i++) {
      var fam = items[i].family || 'Otros';
      if (!byKey[fam]) {
        byKey[fam] = { label: fam, items: [] };
        groups.push(byKey[fam]);
      }
      byKey[fam].items.push(items[i]);
    }
    return groups;
  }

  function updateBrandBadge () {
    if (!els.brandBadge) return;
    els.brandBadge.textContent = state.brand.toUpperCase();
    els.brandBadge.className = els.brandBadge.className.replace(/ brand-(intel|amd)/g, '');
    els.brandBadge.classList.add('brand-' + state.brand.toLowerCase());
  }

  function refreshCpuOptions () {
    var items = brandList(state.brand);
    var q = state.query;
    var matches = [];
    for (var i = 0; i < items.length; i++) {
      if (matchesQuery(items[i].name, q)) matches.push(items[i]);
    }

    updateBrandBadge();

    if (!matches.length) {
      els.procSelect.innerHTML = '<option value="">Sin CPUs que coincidan</option>';
      els.procSelect.disabled = true;
      state.cpu = null;
      return;
    }

    els.procSelect.disabled = false;

    // Mantener la CPU actual si sigue disponible; si no, usar la de por defecto
    var prevName = state.cpu && state.cpu.brand === state.brand ? state.cpu.name : '';
    var selected = null;
    for (i = 0; i < matches.length; i++) {
      if (matches[i].name === prevName) { selected = matches[i]; break; }
    }
    if (!selected) {
      var wanted = DEFAULT_CPU[state.brand];
      for (i = 0; i < matches.length; i++) {
        if (matches[i].name === wanted) { selected = matches[i]; break; }
      }
    }
    if (!selected) selected = matches[0];

    var frag = document.createDocumentFragment();
    var groups = groupByFamily(matches);
    for (var g = 0; g < groups.length; g++) {
      var optgroup = document.createElement('optgroup');
      optgroup.label = groups[g].label;
      for (var k = 0; k < groups[g].items.length; k++) {
        var p = groups[g].items[k];
        var o = document.createElement('option');
        o.value = p.name;
        o.textContent = p.name;
        optgroup.appendChild(o);
      }
      frag.appendChild(optgroup);
    }

    els.procSelect.innerHTML = '';
    els.procSelect.appendChild(frag);
    els.procSelect.value = selected.name;

    state.cpu = { name: selected.name, score: selected.score, brand: state.brand };
  }

  // -------------------- 4. Calculo real de FPS --------------------
  // Calcula FPS segun la GPU y CPU del usuario usando puntos de referencia reales:
  // minimo (requisitos oficiales), recomendado (requisitos oficiales) y ultra (hardware moderno alto).
  // Si el juego no tiene datos reales, usa estimacion automatica basada en su fps1080 base.
  function interpFps (score, minScore, recScore, ultraScore, minFps, recFps, ultraFps) {
    if (score <= minScore) return minFps;
    if (score <= recScore) {
      var pct = (score - minScore) / (recScore - minScore);
      return minFps + (recFps - minFps) * pct;
    }
    if (score <= ultraScore) {
      var pct = (score - recScore) / (ultraScore - recScore);
      return recFps + (ultraFps - recFps) * pct;
    }
    // Por encima de ultra, seguir escalando suavemente (rendimiento decreciente)
    var pctUltra = (score - ultraScore) / ultraScore;
    return ultraFps + (ultraFps - recFps) * pctUltra * 0.5;
  }

  function calcFps (game, gpuScoreVal, cpuScoreVal, ram) {
    var ratio1440 = game.res1440 || cfg.RES_1440P_FACTOR;
    var ratio4k = cfg.RES_4K_FACTOR || 0.35;
    var ramMult = cfg.RAM_MULT[ram] || 1.00;

    // Datos reales de requisitos mínimos/recomendados/ultra (verificados en internet)
    if (game.minFps1080 !== undefined && game.recFps1080 !== undefined &&
        game.minGpuScore !== undefined && game.recGpuScore !== undefined &&
        game.ultraFps1080 !== undefined && game.ultraGpuScore !== undefined) {

      var fpsGpu = interpFps(gpuScoreVal,
        game.minGpuScore, game.recGpuScore, game.ultraGpuScore,
        game.minFps1080, game.recFps1080, game.ultraFps1080);

      var fpsCpu = fpsGpu;
      if (game.minCpuScore !== undefined && game.recCpuScore !== undefined &&
          game.ultraCpuScore !== undefined) {
        fpsCpu = interpFps(cpuScoreVal,
          game.minCpuScore, game.recCpuScore, game.ultraCpuScore,
          game.minFps1080, game.recFps1080, game.ultraFps1080);
      }

      // Cuello de botella: el componente mas limitante determina los FPS
      var fpsBase = Math.min(fpsGpu, fpsCpu);

      // Aplicar multiplicador de RAM
      var fps1080 = fpsBase * ramMult;

    } else {
      // Estimacion automatica para juegos sin datos reales verificados
      var estRecFps = game.fps1080 || 60;
      var estMinFps = Math.max(5, Math.round(estRecFps * 0.30));
      var estUltraFps = Math.round(estRecFps * 3.5);

      var estMinGpu = 20;
      var estRecGpu = 100;
      var estUltraGpu = 250;

      var fpsGpu = interpFps(gpuScoreVal, estMinGpu, estRecGpu, estUltraGpu, estMinFps, estRecFps, estUltraFps);

      var estMinCpu = 30;
      var estRecCpu = 100;
      var estUltraCpu = 250;

      var fpsCpu = interpFps(cpuScoreVal, estMinCpu, estRecCpu, estUltraCpu, estMinFps, estRecFps, estUltraFps);

      var fpsBase = Math.min(fpsGpu, fpsCpu);
      var fps1080 = fpsBase * ramMult;
    }

    var fps1440 = fps1080 * ratio1440;
    var fps4k = fps1080 * ratio4k;

    return {
      fps1080: Math.max(5, Math.round(fps1080)),
      fps1440: Math.max(5, Math.round(fps1440)),
      fps4k: Math.max(5, Math.round(fps4k))
    };
  }

  function tagFor (fps) {
    if (fps >= 60) return { label: 'CORRE FLUIDO', cls: 'tag-ok' };
    if (fps >= 30) return { label: 'JUGABLE', cls: 'tag-warn' };
    return { label: 'EXIGENTE', cls: 'tag-bad' };
  }

  function gameHasRealData (game) {
    return game.minFps1080 !== undefined && game.recFps1080 !== undefined &&
      game.minGpuScore !== undefined && game.recGpuScore !== undefined &&
      game.ultraFps1080 !== undefined && game.ultraGpuScore !== undefined;
  }

  // -------------------- 5. Portadas --------------------
  function coverUrl (game) {
    return 'images/covers/' + game.id + '.' + (game.custom ? 'svg' : 'jpg');
  }

  function placeholderCover () {
    return 'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900">' +
        '<rect width="600" height="900" fill="#181b1e"/>' +
        '<rect x="40" y="40" width="520" height="820" rx="24" fill="#101215" stroke="#262a2f" stroke-width="4"/>' +
        '<text x="300" y="450" font-family="Arial,Helvetica,sans-serif" font-size="24" fill="#64748b" text-anchor="middle">Portada no disponible</text>' +
        '</svg>'
      );
  }

  // -------------------- 6. Render de la rejilla --------------------
  function updateResultsMeta (shown, total, page, totalPages) {
    var text = 'Mostrando ' + shown + ' de ' + total + ' juegos';
    if (state.query) {
      text += ' · búsqueda: "' + esc(state.query) + '"';
    }
    if (state.genreFilter) {
      text += ' · género: ' + esc(state.genreFilter);
    }
    if (page && totalPages) {
      text += ' · página ' + page + ' de ' + totalPages;
    }
    els.resultCount.textContent = text;
    els.clearSearch.hidden = !state.query && !state.genreFilter;
  }

  // -------------------- Catálogo de juegos populares (ticker) --------------------
  function renderPopularTicker () {
    var excluidos = ['doometernal', 'forzahorizon5', 'fc25', 'ets2', 'skyrim'];
    var destacados = ['callofdutymodernwarfare42026', 'e-port-manager2026', 'footballmanager2026hypervi-or', 'fifa27ea-port-fc27hypervi-or'];
    var otros = games.slice().filter(function (g) { return excluidos.indexOf(g.id) === -1 && destacados.indexOf(g.id) === -1; }).sort(function (a, b) { return b.fps1080 - a.fps1080; });
    var popular = [];
    for (var d = 0; d < destacados.length; d++) {
      var g = findGame(destacados[d]);
      if (g) popular.push(g);
    }
    for (var o = 0; o < otros.length && popular.length < 8; o++) {
      popular.push(otros[o]);
    }
    if (!els.tickerTrack || !popular.length) return;
    var html = '';
    for (var i = 0; i < popular.length; i++) {
      var g = popular[i];
      html +=
        '<div class="ticker-card" data-id="' + esc(g.id) + '">' +
          '<div class="ticker-cover">' +
            '<img class="cover" src="' + coverUrl(g) + '" alt="' + esc(g.name) + '" loading="lazy" ' +
            'onerror="this.onerror=null;this.src=\'' + placeholderCover() + '\';">' +
          '</div>' +
          '<div class="ticker-name" title="' + esc(g.name) + '">' + esc(g.name) + '</div>' +
        '</div>';
    }
    // Duplicar para bucle infinito sin salto visual
    els.tickerTrack.innerHTML = html + html;
  }

  function renderGrid () {
    var q = state.query;
    var genreFilter = state.genreFilter;
    var sortOrder = state.sortOrder;
    var gpuScoreVal = state.gpu.score;
    var cpuScoreVal = cpuScoreOf(state.cpu);
    var ram = state.ram;

    // Recopilar juegos que coinciden con la búsqueda y el género
    var matched = [];
    for (var i = 0; i < games.length; i++) {
      var game = games[i];
      if (q && game.name.toLowerCase().indexOf(q) === -1) {
        var kwOk = false;
        if (game.keywords) for (var k = 0; k < game.keywords.length; k++) { if (game.keywords[k].indexOf(q) !== -1) { kwOk = true; break; } }
        if (!kwOk) continue;
      }
      if (genreFilter && game.genre !== genreFilter) continue;
      // Cuando hay búsqueda activa, mostrar TODOS los juegos que coincidan (sin filtro de año)
      // Cuando no hay búsqueda, aplicar la lógica de página 1 (2026) / página 2+ (resto)
      if (!q) {
        if (state.page === 1) {
          if (game.year !== 2026) continue;
        } else {
          if (game.year === 2026) continue;
        }
      }
      matched.push(game);
    }

    // Ordenar por nombre A-Z (siempre, independientemente de sortOrder para búsqueda)
    // Los sortOrder de FPS solo aplican cuando no hay búsqueda de texto
    if (q || sortOrder === 'name') {
      matched.sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
    } else {
      matched.sort(function (a, b) {
        if (sortOrder === 'fps1080desc') {
          var fa = calcFps(a, gpuScoreVal, cpuScoreVal, ram).fps1080;
          var fb = calcFps(b, gpuScoreVal, cpuScoreVal, ram).fps1080;
          return fb - fa;
        }
        if (sortOrder === 'fps1080asc') {
          var fa2 = calcFps(a, gpuScoreVal, cpuScoreVal, ram).fps1080;
          var fb2 = calcFps(b, gpuScoreVal, cpuScoreVal, ram).fps1080;
          return fa2 - fb2;
        }
        return a.name.localeCompare(b.name);
      });
    }

    var page = Math.max(1, state.page || 1);
    var pageSize = state.pageSize || 50;

    var totalPages;
    if (q) {
      // Búsqueda activa: todo en una sola página (o paginado normal sobre todos los resultados)
      totalPages = Math.ceil(matched.length / pageSize) || 1;
    } else if (page === 1) {
      // Si hay juegos no recientes, hay página 2; si no, solo hay 1 página
      var totalNonRecent = 0;
      for (var i = 0; i < games.length; i++) {
        var gx = games[i];
        if (genreFilter && gx.genre !== genreFilter) continue;
        if (gx.year !== 2026) totalNonRecent++;
      }
      totalPages = totalNonRecent > 0 ? 2 : 1;
    } else {
      // Contar juegos no recientes para paginación sin búsqueda
      var totalNonRecent = 0;
      for (var i = 0; i < games.length; i++) {
        var gx = games[i];
        if (genreFilter && gx.genre !== genreFilter) continue;
        if (gx.year !== 2026) totalNonRecent++;
      }
      totalPages = Math.ceil(totalNonRecent / pageSize) || 1;
    }
    if (page > totalPages) page = totalPages;
    state.page = page;

    var start = (page - 1) * pageSize;
    var end = start + pageSize;
    var paged = matched.slice(start, end);

    state.pagination = { total: matched.length, page: page, totalPages: totalPages };

    var frag = document.createDocumentFragment();
    var shown = paged.length;

    for (var m = 0; m < paged.length; m++) {
      var game = paged[m];
      var fps = calcFps(game, gpuScoreVal, cpuScoreVal, ram);
      var tag = tagFor(fps.fps1080);

      var portBadge = '';
      if (game.port && !game.hasPc && game.consoles && game.consoles.length) {
        var oldest = game.consoles[0];
        for (var ci = 1; ci < game.consoles.length; ci++) {
          if ((CONSOLE_YEARS[game.consoles[ci]] || 9999) < (CONSOLE_YEARS[oldest] || 9999)) {
            oldest = game.consoles[ci];
          }
        }
        portBadge = '<span class="status-chip tag-warn port-badge" style="margin-left:6px;font-size:10px;padding:2px 8px;">PORT · ' + oldest + '</span>';
      }

      var card = document.createElement('article');
      card.className = 'game-card';
      card.setAttribute('data-id', game.id);

      card.innerHTML =
        '<div class="game-cover">' +
          '<img class="cover" src="' + coverUrl(game) + '" alt="' + esc(game.name) + '" loading="lazy" ' +
          'onerror="this.onerror=null;this.src=\'' + placeholderCover() + '\';">' +
        '</div>' +
        '<div class="game-info">' +
          '<div class="game-title" title="' + esc(game.name) + '">' + esc(game.name) + '</div>' +
          '<span class="status-chip ' + tag.cls + '">' + tag.label + '</span>' + portBadge +
        '</div>' +
        '<button type="button" class="btn-play" data-id="' + esc(game.id) + '" ' +
        'aria-label="Abrir simulador de mejoras para ' + esc(game.name) + '" title="Simulador de mejoras">' +
        PLAY_ICON + '</button>';

      frag.appendChild(card);
    }

    if (paged.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No se encontraron juegos para esa búsqueda. Prueba con otro título o limpia el filtro.';
      frag.appendChild(empty);
    }

    els.grid.innerHTML = '';
    els.grid.appendChild(frag);
    updateResultsMeta(shown, matched.length, page, totalPages);
  }

  function renderAll () {
    refreshCpuOptions();
    updateChips();
    renderGrid();
    renderPagination();
  }

  // -------------------- Paginación de la cuadrícula --------------------
  function renderPagination () {
    if (!els.paginationWrap || !els.pagination) return;
    var pag = state.pagination;
    if (!pag || pag.totalPages <= 1) {
      els.paginationWrap.style.display = 'none';
      return;
    }
    els.paginationWrap.style.display = 'flex';

    var page = pag.page;
    var totalPages = pag.totalPages;

    var html = '';
    html +=
      '<button type="button" class="btn-pagination" data-action="prev"' + (page <= 1 ? ' disabled' : '') + '>Anterior</button>';

    var pages = [];
    var maxVisible = 10; // mostrar hasta 10 páginas numeradas a la vez

    if (totalPages <= maxVisible) {
      for (var i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      // Siempre mostrar primera y última
      pages.push(1);

      // Rango dinámico alrededor de la página actual para completar hasta maxVisible
      var visibleMiddle = maxVisible - 4; // espacio para: 1, '...', '...', total
      var start = Math.max(2, page - Math.floor(visibleMiddle / 2));
      var end = Math.min(totalPages - 1, start + visibleMiddle - 1);

      // Reajustar start si end tocó el límite derecho
      if (end === totalPages - 1 && start > 2) {
        start = Math.max(2, end - visibleMiddle + 1);
      }

      if (start > 2) pages.push('...');
      for (var i = start; i <= end; i++) pages.push(i);
      if (end < totalPages - 1) pages.push('...');
      pages.push(totalPages);
    }

    for (var i = 0; i < pages.length; i++) {
      var p = pages[i];
      if (p === '...') {
        html += '<span class="pagination-ellipsis">…</span>';
      } else {
        html += '<button type="button" class="btn-pagination' + (p === page ? ' active' : '') + '" data-page="' + p + '">' + p + '</button>';
      }
    }

    html +=
      '<button type="button" class="btn-pagination" data-action="next"' + (page >= totalPages ? ' disabled' : '') + '>Siguiente</button>';

    els.pagination.innerHTML = html;
  }

  // -------------------- 7. Modal Simulador de Mejoras --------------------
  function findGame (gameId) {
    for (var i = 0; i < games.length; i++) {
      if (games[i].id === gameId) return games[i];
    }
    return null;
  }

  // -------------------- Plan 7: Select de géneros --------------------
  function fillGenreSelect () {
    var genres = [];
    var seen = {};
    for (var i = 0; i < games.length; i++) {
      var g = games[i].genre || 'Sin clasificar';
      if (!seen[g]) {
        seen[g] = true;
        genres.push(g);
      }
    }
    genres.sort();

    els.genreSelect.innerHTML = '<option value="">Todos los géneros</option>';
    for (var j = 0; j < genres.length; j++) {
      var o = document.createElement('option');
      o.value = genres[j];
      o.textContent = genres[j];
      els.genreSelect.appendChild(o);
    }
  }

  // -------------------- Plan 6: Select de juegos para recomendador --------------------
  function openModal (gameId) {
    var game = findGame(gameId);
    if (!game) return;

    state.modalGameId = gameId;
    state.modalDraft = {
      cpu: copyCpu(state.cpu),
      gpu: { name: state.gpu.name, score: state.gpu.score },
      ram: state.ram
    };

    els.modalGame.textContent = game.name;
    els.modalCover.alt = game.name;
    els.modalCover.onerror = function () {
      this.onerror = null;
      this.src = placeholderCover();
    };
    els.modalCover.src = coverUrl(game);

    recomputeModal();

    // Bloquear controles de marca y CPU mientras el modal está abierto para que no se cambien solos
    if (els.brandSelect) els.brandSelect.disabled = true;
    if (els.procSelect) els.procSelect.disabled = true;

    // Recomendación automática al abrir el modal: 60 FPS en 4K
    if (els.modalUpgradeFps) els.modalUpgradeFps.value = '60';
    if (els.modalUpgradeRes) els.modalUpgradeRes.value = '4k';
    calculateUpgradeModal();

    els.modal.classList.add('open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal () {
    els.modal.classList.remove('open');
    els.modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    state.modalGameId = null;
    state.modalDraft = null;

    // Volver a habilitar controles de marca y CPU al cerrar el modal
    if (els.brandSelect) els.brandSelect.disabled = false;
    if (els.procSelect) els.procSelect.disabled = false;

    // Refrescar opciones de CPU y cuadrícula al cerrar el modal
    refreshCpuOptions();
    renderGrid();
  }

  function pctSpan (value) {
    var cls = value < 0 ? 'neg' : 'pos';
    var sign = value > 0 ? '+' : '';
    return '<span class="pct ' + cls + '">' + sign + value + '%</span>';
  }

  function recomputeModal () {
    if (!state.modalGameId || !state.modalDraft) return;
    var game = findGame(state.modalGameId);
    if (!game) return;

    var draft = state.modalDraft;
    var actualCpuScore = cpuScoreOf(state.cpu);
    var actual = calcFps(game, state.gpu.score, actualCpuScore, state.ram);
    var sim = calcFps(game, draft.gpu.score, cpuScoreOf(draft.cpu), draft.ram);

    var actualTag = tagFor(actual.fps1080);
    var simTag = tagFor(sim.fps1080);

    // Cabecera: hardware detectado (sin selects, ya está configurado en la barra principal)
    els.modalCurrent.innerHTML =
      'GPU: ' + esc(state.gpu.name) + ' · ' +
      'CPU: ' + esc(state.cpu ? state.cpu.name : 'Sin seleccionar') + ' · ' +
      'RAM: ' + esc(state.ram) + ' GB · ' +
      'Actual: <strong>' + actual.fps1080 + ' FPS</strong> en 1080p · ' +
      '<strong>' + actual.fps1440 + ' FPS</strong> en 1440p · ' +
      actualTag.label;

    // Resultados simulados (el "estimado" se muestra aquí, debajo, cuando el juego no tiene datos reales)
    var estBadge = gameHasRealData(game) ? '' : ' <span class="perf-est">· estimado</span>';
    els.modalFps1080.innerHTML = sim.fps1080 + ' FPS' + estBadge;
    els.modalFps1440.innerHTML = sim.fps1440 + ' FPS' + estBadge;
    els.modalFps4k.innerHTML = sim.fps4k + ' FPS' + estBadge;
    els.modalActual1080.textContent = 'Actual: ' + actual.fps1080 + ' FPS';
    els.modalActual1440.textContent = 'Actual: ' + actual.fps1440 + ' FPS';
    els.modalActual4k.textContent = 'Actual: ' + actual.fps4k + ' FPS';

    els.modalTag.textContent = simTag.label;
    els.modalTag.className = 'status-chip ' + simTag.cls;
    els.modalActualTag.textContent = 'Actual: ' + actualTag.label;

    var simRating = ratingFor(draft.gpu.score, cpuScoreOf(draft.cpu), draft.ram);
    var simWorld = worldFor(draft.gpu.score, cpuScoreOf(draft.cpu), draft.ram);
    els.modalIndex.innerHTML = simRating.index;
    els.modalBottleneck.textContent =
      'Cuello de botella: ' + bottleneckFor(draft.gpu.score, cpuScoreOf(draft.cpu));

    els.modalWorldBetter.textContent = 'Mejor que el ' + simWorld.better + '%';
    els.modalWorldRank.textContent = 'de los PCs del mundo (top ' + simWorld.top + '%)';
    els.modalWorldShare.textContent = simWorld.share + '%';
    els.modalWorldShareSub.textContent =
      'de la gente del mundo tiene un PC de rendimiento similar';

    // Impacto frente a la configuracion actual
    var cpuChanged = (draft.cpu ? draft.cpu.name : '') !== (state.cpu ? state.cpu.name : '');
    var gpuChanged = draft.gpu.score !== state.gpu.score;
    var ramChanged = String(draft.ram) !== String(state.ram);

    if (!cpuChanged && !gpuChanged && !ramChanged) {
      els.modalImpact.textContent = 'Configuración actual detectada. Los FPS se calculan con tu hardware real.';
    } else {
      var d1080 = Math.round(((sim.fps1080 - actual.fps1080) / actual.fps1080) * 100);
      var d1440 = Math.round(((sim.fps1440 - actual.fps1440) / actual.fps1440) * 100);
      els.modalImpact.innerHTML =
        'Impacto estimado frente a tu configuración actual: 1080p ' + pctSpan(d1080) +
        ' · 1440p ' + pctSpan(d1440) + '.';
    }
  }

  // -------------------- Recomendador de upgrades dentro del modal --------------------
  function calculateUpgradeModal () {
    var game = findGame(state.modalGameId);
    if (!game) return;

    var targetFps = parseInt(els.modalUpgradeFps.value, 10) || 60;
    var resolution = els.modalUpgradeRes.value; // '1080', '1440' o '4k'

    var cpuScoreVal = cpuScoreOf(state.cpu);
    var ram = state.ram;

    var cpuMult = Math.max(0.6, Math.min(1.5, 0.65 + cpuScoreVal / 900));
    var ramMult = cfg.RAM_MULT[ram] || 1.00;

    // FPS base a 1080p con GPU de referencia (score 100), CPU y RAM actuales
    var baseFps = game.fps1080 * cpuMult * ramMult;

    // Factor de resolución para ajustar el objetivo efectivo
    var resFactor = 1.0;
    if (resolution === '1440') resFactor = game.res1440 || cfg.RES_1440P_FACTOR;
    if (resolution === '4k') resFactor = cfg.RES_4K_FACTOR || 0.35;

    var effectiveTarget = targetFps / resFactor;

    var gpuMultNeeded = effectiveTarget / baseFps;
    var gpuScoreNeeded = Math.max(0.3, gpuMultNeeded) * cfg.REFERENCE_GPU_SCORE;

    // Buscar GPUs que cumplan o superen el score necesario, ordenadas de menor a mayor
    var recommendations = [];
    for (var i = 0; i < cfg.GPU_DB.length; i++) {
      var g = cfg.GPU_DB[i];
      if (g.score >= gpuScoreNeeded) {
        recommendations.push(g);
      }
    }
    recommendations.sort(function (a, b) { return a.score - b.score; });

    renderUpgradeResultsInModal(game, targetFps, resolution, recommendations, gpuScoreNeeded, cpuScoreVal);
  }

  function renderUpgradeResultsInModal (game, targetFps, resolution, recommendations, gpuScoreNeeded, cpuScoreVal) {
    els.modalUpgradeResults.innerHTML = '';

    if (!recommendations.length) {
      var msg = document.createElement('div');
      msg.className = 'upgrade-empty';
      msg.textContent = 'Ninguna GPU alcanza ' + targetFps + ' FPS en ' + (resolution === '1440' ? '1440p' : resolution === '4k' ? '4K' : '1080p') + ' con tu CPU/RAM actuales.';
      els.modalUpgradeResults.appendChild(msg);

      var nota = document.createElement('div');
      nota.className = 'upgrade-empty';
      nota.textContent = 'Opciones más cercanas (aún por debajo del objetivo):';
      els.modalUpgradeResults.appendChild(nota);

      // Mostrar solo las 3 GPUs más potentes que tengan sentido (evitar recomendaciones absurdas)
      var todas = [];
      for (var i = 0; i < cfg.GPU_DB.length; i++) {
        todas.push(cfg.GPU_DB[i]);
      }
      todas.sort(function (a, b) { return b.score - a.score; });
      var top = todas.slice(0, 3);

      for (var t = 0; t < top.length; t++) {
        var g = top[t];
        var item = document.createElement('div');
        item.className = 'upgrade-result';

        var gpuMult = Math.max(0.3, Math.min(3.0, g.score / cfg.REFERENCE_GPU_SCORE));
        var cpuMult = Math.max(0.6, Math.min(1.5, 0.65 + cpuScoreVal / 900));
        var ramMult = cfg.RAM_MULT[state.ram] || 1.00;
        var fps1080 = Math.max(5, Math.round(game.fps1080 * gpuMult * cpuMult * ramMult));
        var fps1440 = Math.max(5, Math.round(fps1080 * (game.res1440 || cfg.RES_1440P_FACTOR)));
        var fps4k = Math.max(5, Math.round(fps1080 * (cfg.RES_4K_FACTOR || 0.35)));

        var displayFps = fps1080;
        var resLabel = '1080p';
        if (resolution === '1440') { displayFps = fps1440; resLabel = '1440p'; }
        if (resolution === '4k') { displayFps = fps4k; resLabel = '4K'; }

        var price = cfg.GPU_PRICES && cfg.GPU_PRICES[g.name] !== undefined ? cfg.GPU_PRICES[g.name] : null;
        var priceHtml = price ? '<span class="price-tag">· ' + price + ' €</span>' : '<span class="price-tag">· precio n/d</span>';

        item.innerHTML =
          '<div>' +
            '<span class="component">' + esc(g.name) + '</span>' +
            '<span class="score">score ' + Math.round(g.score) + '</span>' +
          '</div>' +
          '<div>' +
            '<span class="price">' + displayFps + ' FPS (' + resLabel + ')</span>' +
            priceHtml +
            '<span class="verify">· objetivo ≥ ' + targetFps + ' FPS</span>' +
          '</div>';

        els.modalUpgradeResults.appendChild(item);
      }
      return;
    }

    var showCount = Math.min(3, recommendations.length);
    for (var i = 0; i < showCount; i++) {
      var g = recommendations[i];
      var item = document.createElement('div');
      item.className = 'upgrade-result';

      var gpuMult = Math.max(0.3, Math.min(3.0, g.score / cfg.REFERENCE_GPU_SCORE));
      var cpuMult = Math.max(0.6, Math.min(1.5, 0.65 + cpuScoreVal / 900));
      var ramMult = cfg.RAM_MULT[state.ram] || 1.00;
      var fps1080 = Math.max(5, Math.round(game.fps1080 * gpuMult * cpuMult * ramMult));
      var fps1440 = Math.max(5, Math.round(fps1080 * (game.res1440 || cfg.RES_1440P_FACTOR)));
      var fps4k = Math.max(5, Math.round(fps1080 * (cfg.RES_4K_FACTOR || 0.35)));

      var displayFps = fps1080;
      var resLabel = '1080p';
      if (resolution === '1440') { displayFps = fps1440; resLabel = '1440p'; }
      if (resolution === '4k') { displayFps = fps4k; resLabel = '4K'; }

      var price = cfg.GPU_PRICES && cfg.GPU_PRICES[g.name] !== undefined ? cfg.GPU_PRICES[g.name] : null;
      var priceHtml = price ? '<span class="price-tag">· ' + price + ' €</span>' : '<span class="price-tag">· precio n/d</span>';

      item.innerHTML =
        '<div>' +
          '<span class="component">' + esc(g.name) + '</span>' +
          '<span class="score">score ' + Math.round(g.score) + '</span>' +
        '</div>' +
        '<div>' +
          '<span class="price">' + displayFps + ' FPS (' + resLabel + ')</span>' +
          priceHtml +
          '<span class="verify">· estima cumplir ≥ ' + targetFps + ' FPS</span>' +
        '</div>';

      els.modalUpgradeResults.appendChild(item);
    }
  }

  // -------------------- 8. Eventos --------------------
  function onGridClick (e) {
    var node = e.target;
    while (node && node !== els.grid && node.nodeType === 1) {
      if (node.className && String(node.className).indexOf('btn-play') !== -1) {
        var id = node.getAttribute('data-id');
        if (id) openModal(id);
        return;
      }
      node = node.parentNode;
    }
  }

  function bindEvents () {
    els.brandSelect.addEventListener('change', function () {
      state.brand = this.value;
      state.page = 1;
      updateBrandBadge();
      renderAll();
    });

    els.brandBadge.addEventListener('click', function () {
      els.brandSelect.focus();
      els.brandSelect.click();
    });

    els.procSelect.addEventListener('change', function () {
      var name = this.value;
      var items = brandList(state.brand);
      for (var i = 0; i < items.length; i++) {
        if (items[i].name === name) {
          state.cpu = { name: items[i].name, score: items[i].score, brand: state.brand };
          break;
        }
      }
      updateChips();
      renderGrid();
    });

    els.ramSelect.addEventListener('change', function () {
      state.ram = this.value;
      state.page = 1;
      updateChips();
      renderGrid();
      renderPagination();
    });

    els.searchInput.addEventListener('input', function () {
      state.query = this.value.trim().toLowerCase();
      state.page = 1;
      renderAll();
    });

    els.clearSearch.addEventListener('click', function () {
      state.query = '';
      state.genreFilter = '';
      state.page = 1;
      els.searchInput.value = '';
      els.genreSelect.value = '';
      renderAll();
      els.searchInput.focus();
    });

    els.genreSelect.addEventListener('change', function () {
      state.genreFilter = this.value;
      state.page = 1;
      renderAll();
    });

    els.sortSelect.addEventListener('change', function () {
      state.sortOrder = this.value;
      state.page = 1;
      renderAll();
    });

    els.grid.addEventListener('click', onGridClick);

    // Ticker: abrir modal al hacer clic en una tarjeta popular
    els.tickerTrack.addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== els.tickerTrack) {
        if (node.getAttribute && node.getAttribute('data-id')) {
          openModal(node.getAttribute('data-id'));
          return;
        }
        node = node.parentNode;
      }
    });

    // Pestañas
    els.navGames.addEventListener('click', function () {
      if (state.modalGameId) closeModal();
    });

    // Modal
    els.modalClose.addEventListener('click', closeModal);
    els.modal.addEventListener('click', function (e) {
      if (e.target === els.modal) closeModal();
    });

    // Recomendador dentro del modal
    els.modalBtnUpgradeCalc.addEventListener('click', function () {
      calculateUpgradeModal();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.modalGameId) closeModal();
    });

    els.pagination.addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== els.pagination) {
        if (node.className && String(node.className).indexOf('btn-pagination') !== -1) {
          if (node.disabled) return;
          var action = node.getAttribute('data-action');
          var page = node.getAttribute('data-page');
          if (action === 'prev') {
            if (state.page > 1) state.page--;
          } else if (action === 'next') {
            if (state.page < state.pagination.totalPages) state.page++;
          } else if (page !== null) {
            state.page = parseInt(page, 10);
          }
          renderAll();
          return;
        }
        node = node.parentNode;
      }
    });
  }

  // -------------------- 9. Inicializacion --------------------
  function init () {
    state.gpu = detectGpu();
    state.brand = 'Intel';
    state.ram = '16';
    els.ramSelect.value = state.ram;

    // Plan 8: Detectar RAM real del dispositivo
    detectRam();

    // Plan 7: Llenar select de géneros
    fillGenreSelect();

    // Catálogo de juegos populares (ticker)
    renderPopularTicker();

    bindEvents();
    renderAll();
  }

  // -------------------- Plan 8: Detección de RAM real --------------------
  function detectRam () {
    var ramGB = null;
    try {
      if (navigator && navigator.deviceMemory) {
        ramGB = navigator.deviceMemory; // devuelve GB aproximado: 2, 4, 8, 16, 32...
      }
    } catch (e) {
      ramGB = null;
    }

    if (ramGB) {
      state.ramDetected = String(ramGB);

      if (els.ramDetectedChip && els.ramDetectedText) {
        els.ramDetectedChip.style.display = 'inline-flex';
        els.ramDetectedText.textContent = 'RAM detectada: ' + ramGB + ' GB';
      }

      // Preseleccionar en el select de RAM si la opción existe
      if (els.ramSelect) {
        for (var i = 0; i < els.ramSelect.options.length; i++) {
          if (els.ramSelect.options[i].value === state.ramDetected) {
            els.ramSelect.selectedIndex = i;
            state.ram = state.ramDetected;
            break;
          }
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
