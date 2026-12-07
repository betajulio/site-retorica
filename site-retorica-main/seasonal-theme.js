/* ==========================================================================
   Retórica — Motor de Temas Sazonais, Gorros de Natal & Efeito de Neve
   Carrega config/seasonalTheme do Firestore (com cache local) e aplica
   automaticamente o tema comemorativo ativo (padrão: 20 dias antes e depois).
   ========================================================================== */
(function () {
  if (window.__retoricaSeasonalInit) return;
  window.__retoricaSeasonalInit = true;

  const STORAGE_KEY = 'retorica_seasonal_cfg_v1';
  const FIRESTORE_URL = 'https://firestore.googleapis.com/v1/projects/retorica-b05b3/databases/(default)/documents/config/seasonalTheme';

  const EASTER_SUNDAYS = {
    2025: '2025-04-20',
    2026: '2026-04-05',
    2027: '2027-03-28',
    2028: '2028-04-16',
    2029: '2029-04-01',
    2030: '2030-04-21',
    2031: '2031-04-13',
    2032: '2032-03-28'
  };

  const DEFAULT_DAYS_BEFORE = 20;
  const DEFAULT_DAYS_AFTER = 20;

  const THEME_MAP = {
    natal: { key: 'natal', label: 'Natal', image: 'imagens/natal.png' },
    'ano-novo': { key: 'ano-novo', label: 'Ano Novo', image: 'imagens/anonovo.png' },
    anonovo: { key: 'ano-novo', label: 'Ano Novo', image: 'imagens/anonovo.png' },
    pascoa: { key: 'pascoa', label: 'Páscoa', image: 'imagens/pacoa.png' },
    junina: { key: 'junina', label: 'Festa Junina', image: 'imagens/festajunina.png' },
    festajunina: { key: 'junina', label: 'Festa Junina', image: 'imagens/festajunina.png' },
    independencia: { key: 'independencia', label: 'Independência', image: 'imagens/independencia.png' },
    halloween: { key: 'halloween', label: 'Halloween', image: 'imagens/halloween.png' },
    default: { key: 'none', label: 'Padrão', image: 'imagens/inst.png' },
    none: { key: 'none', label: 'Padrão', image: 'imagens/inst.png' }
  };

  let seasonalConfig = {
    daysBefore: DEFAULT_DAYS_BEFORE,
    daysAfter: DEFAULT_DAYS_AFTER,
    theme: 'auto',
    snowEnabled: true
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.daysBefore === 'number' && parsed.daysBefore >= 0 && parsed.daysBefore <= 60) {
          seasonalConfig.daysBefore = parsed.daysBefore;
        }
        if (typeof parsed.daysAfter === 'number' && parsed.daysAfter >= 0 && parsed.daysAfter <= 60) {
          seasonalConfig.daysAfter = parsed.daysAfter;
        }
        if (typeof parsed.theme === 'string' && parsed.theme) {
          seasonalConfig.theme = parsed.theme;
        }
        if (typeof parsed.snowEnabled === 'boolean') {
          seasonalConfig.snowEnabled = parsed.snowEnabled;
        }
      }
    }
  } catch (e) {}

  function dateKeyBR(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function inRange(date, start, end) {
    const key = dateKeyBR(date);
    return key >= start && key <= end;
  }

  function rangeAround(dateLike, daysBefore = seasonalConfig.daysBefore, daysAfter = seasonalConfig.daysAfter) {
    const center = new Date(`${dateLike}T12:00:00`);
    const start = new Date(center);
    const end = new Date(center);
    start.setDate(start.getDate() - Math.max(0, Number(daysBefore) || 0));
    end.setDate(end.getDate() + Math.max(0, Number(daysAfter) || 0));
    return { start: dateKeyBR(start), end: dateKeyBR(end) };
  }

  function resolveSeasonalTheme(date = new Date()) {
    const urlParams = new URLSearchParams(window.location.search);
    const urlForced = (urlParams.get('seasonalPreview') || '').trim().toLowerCase();
    if (urlForced && THEME_MAP[urlForced]) {
      return { ...THEME_MAP[urlForced], source: 'url' };
    }

    const cfgForced = (seasonalConfig.theme || 'auto').trim().toLowerCase();
    if (cfgForced && cfgForced !== 'auto' && THEME_MAP[cfgForced]) {
      return { ...THEME_MAP[cfgForced], source: 'config' };
    }

    const dbBefore = Math.max(0, Number(seasonalConfig.daysBefore ?? DEFAULT_DAYS_BEFORE));
    const dbAfter = Math.max(0, Number(seasonalConfig.daysAfter ?? DEFAULT_DAYS_AFTER));
    const year = date.getFullYear();

    // Natal (25/12): inicia daysBefore antes (padrão 05/12) e vai até 28/12 (cedendo para Ano Novo em 29/12)
    const christmasAfter = Math.min(dbAfter, 3);
    const christmasRange = rangeAround(`${year}-12-25`, dbBefore, christmasAfter);
    if (inRange(date, christmasRange.start, christmasRange.end)) {
      return { ...THEME_MAP.natal, source: 'calendar' };
    }

    // Ano Novo (01/01): inicia em 29/12 (até 3 dias antes) e vai até daysAfter depois (padrão 21/01)
    const newYearBefore = Math.min(dbBefore, 3);
    const newYearCurrent = rangeAround(`${year}-01-01`, newYearBefore, dbAfter);
    const newYearNext = rangeAround(`${year + 1}-01-01`, newYearBefore, dbAfter);
    if (inRange(date, newYearCurrent.start, newYearCurrent.end) || inRange(date, newYearNext.start, newYearNext.end)) {
      return { ...THEME_MAP.anonovo, source: 'calendar' };
    }

    // Páscoa
    const easter = EASTER_SUNDAYS[year];
    if (easter) {
      const easterRange = rangeAround(easter, dbBefore, dbAfter);
      if (inRange(date, easterRange.start, easterRange.end)) {
        return { ...THEME_MAP.pascoa, source: 'calendar' };
      }
    }

    // Festa Junina (24/06)
    const juninaRange = rangeAround(`${year}-06-24`, dbBefore, dbAfter);
    if (inRange(date, juninaRange.start, juninaRange.end)) {
      return { ...THEME_MAP.junina, source: 'calendar' };
    }

    // Independência (07/09)
    const indepRange = rangeAround(`${year}-09-07`, dbBefore, dbAfter);
    if (inRange(date, indepRange.start, indepRange.end)) {
      return { ...THEME_MAP.independencia, source: 'calendar' };
    }

    // Halloween (31/10)
    const halloweenRange = rangeAround(`${year}-10-31`, dbBefore, dbAfter);
    if (inRange(date, halloweenRange.start, halloweenRange.end)) {
      return { ...THEME_MAP.halloween, source: 'calendar' };
    }

    return { ...THEME_MAP.default, source: 'calendar' };
  }

  // ── CSS Sazonal (Gorro no Logo, Gorro nos Membros & Brilho Natalino) ──────
  function injectSeasonalStyles() {
    if (document.getElementById('retoricaSeasonalStyles')) return;
    const style = document.createElement('style');
    style.id = 'retoricaSeasonalStyles';
    style.textContent = `
      html.season-natal .nav-logo,
      body.season-natal .nav-logo {
        position: relative !important;
        display: inline-flex;
        align-items: center;
        text-shadow: 0 0 12px rgba(239, 68, 68, 0.35), 0 0 22px rgba(232, 168, 32, 0.35);
      }
      .retorica-logo-santa-hat {
        position: absolute;
        top: -12px;
        left: -13px;
        width: 28px;
        height: auto;
        transform: rotate(-16deg);
        pointer-events: none;
        user-select: none;
        filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.65));
        z-index: 5;
        transition: transform 0.25s ease;
      }
      .nav-logo:hover .retorica-logo-santa-hat {
        transform: rotate(-8deg) scale(1.08);
      }
      @media (max-width: 760px) {
        .retorica-logo-santa-hat {
          width: 21px;
          top: -9px;
          left: -9px;
        }
      }

      /* Gorro de Natal nos cards/avatares de integrantes */
      body.season-natal .member-photo-wrap,
      body.season-natal .member-avatar-wrap,
      body.season-natal .member-card {
        position: relative;
      }
      .retorica-member-santa-hat {
        position: absolute;
        top: -16px;
        right: -10px;
        width: 48px;
        height: auto;
        transform: rotate(12deg);
        pointer-events: none;
        user-select: none;
        z-index: 12;
        filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.65));
      }
      .retorica-hero-band-hat {
        position: absolute;
        top: -18px;
        right: 12%;
        width: 72px;
        height: auto;
        transform: rotate(10deg);
        pointer-events: none;
        user-select: none;
        z-index: 15;
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.7));
      }
      @media (max-width: 600px) {
        .retorica-member-santa-hat { width: 38px; top: -13px; right: -8px; }
        .retorica-hero-band-hat { width: 52px; top: -12px; right: 8%; }
      }

      /* Luzinhas sutis natalinas abaixo da barra de navegação */
      body.season-natal nav::after {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        bottom: -2px;
        height: 2px;
        background: linear-gradient(90deg, #dc2626 0%, #f59e0b 20%, #16a34a 40%, #dc2626 60%, #fef08a 80%, #16a34a 100%);
        opacity: 0.75;
        pointer-events: none;
      }

      #retoricaSnowCanvas {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
        z-index: 9998;
      }
    `;
    document.head.appendChild(style);
  }

  // ── Efeito de Neve Caindo (Canvas leve e responsivo) ─────────────────────
  let snowRafId = null;
  let snowResizeHandler = null;

  function stopSnowfall() {
    if (snowRafId) {
      cancelAnimationFrame(snowRafId);
      snowRafId = null;
    }
    if (snowResizeHandler) {
      window.removeEventListener('resize', snowResizeHandler);
      snowResizeHandler = null;
    }
    const existing = document.getElementById('retoricaSnowCanvas');
    if (existing) existing.remove();
  }

  function startSnowfall() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.getElementById('retoricaSnowCanvas')) return;
    if (!document.body) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'retoricaSnowCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    }
    resize();
    snowResizeHandler = resize;
    window.addEventListener('resize', snowResizeHandler);

    const isMobile = width < 768;
    const flakeCount = isMobile ? 34 : 62;
    const flakes = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.3 + Math.random() * 2.8,
      speedY: 0.45 + Math.random() * 1.15,
      swayAmp: 0.35 + Math.random() * 0.85,
      swayFreq: 0.006 + Math.random() * 0.012,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.35 + Math.random() * 0.55
    }));

    let tick = 0;
    function frame() {
      snowRafId = requestAnimationFrame(frame);
      if (document.hidden) return;
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY;
        f.x += Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 250, 240, ${f.opacity.toFixed(2)})`;
        ctx.fill();
      }
    }
    frame();
  }

  // ── Decoração Natalina no Logo e nos Cards de Membros ────────────────────
  function decorateLogoWithSantaHat(enable) {
    const logos = document.querySelectorAll('.nav-logo');
    logos.forEach(logo => {
      const existing = logo.querySelector('.retorica-logo-santa-hat');
      if (enable) {
        if (!existing) {
          const hat = document.createElement('img');
          hat.src = 'imagens/natal/santa_hat.png';
          hat.alt = '';
          hat.className = 'retorica-logo-santa-hat';
          hat.setAttribute('aria-hidden', 'true');
          logo.prepend(hat);
        }
      } else if (existing) {
        existing.remove();
      }
    });
  }

  function decorateMemberCardsWithSantaHat(enable) {
    const cards = document.querySelectorAll('#membersGrid .member-card, .member-card');
    cards.forEach(card => {
      const target = card.querySelector('.member-photo-wrap, .member-avatar-wrap') || card;
      const existing = target.querySelector('.retorica-member-santa-hat');
      if (enable) {
        if (!existing) {
          const hat = document.createElement('img');
          hat.src = 'imagens/natal/santa_hat.png';
          hat.alt = '';
          hat.className = 'retorica-member-santa-hat';
          hat.setAttribute('aria-hidden', 'true');
          target.appendChild(hat);
        }
      } else if (existing) {
        existing.remove();
      }
    });
  }

  let memberObserver = null;
  function ensureMemberObserver(enable) {
    if (memberObserver) {
      memberObserver.disconnect();
      memberObserver = null;
    }
    if (!enable) return;
    const grid = document.getElementById('membersGrid');
    if (!grid || typeof MutationObserver === 'undefined') return;
    memberObserver = new MutationObserver(() => {
      decorateMemberCardsWithSantaHat(true);
    });
    memberObserver.observe(grid, { childList: true, subtree: true });
  }

  function applyGlobalSeasonalDecorations() {
    injectSeasonalStyles();
    const active = resolveSeasonalTheme();
    const isNatal = active.key === 'natal';

    document.documentElement.classList.toggle('season-natal', isNatal);
    if (document.body) {
      document.body.classList.toggle('season-natal', isNatal);
      document.body.dataset.seasonalTheme = active.key;
    }

    decorateLogoWithSantaHat(isNatal);
    decorateMemberCardsWithSantaHat(isNatal);
    ensureMemberObserver(isNatal);

    if (isNatal && seasonalConfig.snowEnabled !== false) {
      startSnowfall();
    } else {
      stopSnowfall();
    }

    window.dispatchEvent(new CustomEvent('retorica:seasonal-updated', {
      detail: { active, config: { ...seasonalConfig } }
    }));
    return active;
  }

  function parseFirestoreDocFields(fields) {
    if (!fields || typeof fields !== 'object') return {};
    const out = {};
    if (fields.daysBefore) {
      const v = Number(fields.daysBefore.integerValue ?? fields.daysBefore.doubleValue);
      if (!isNaN(v) && v >= 0 && v <= 60) out.daysBefore = v;
    }
    if (fields.daysAfter) {
      const v = Number(fields.daysAfter.integerValue ?? fields.daysAfter.doubleValue);
      if (!isNaN(v) && v >= 0 && v <= 60) out.daysAfter = v;
    }
    if (fields.theme && typeof fields.theme.stringValue === 'string') {
      out.theme = fields.theme.stringValue.trim() || 'auto';
    }
    if (fields.snowEnabled && typeof fields.snowEnabled.booleanValue === 'boolean') {
      out.snowEnabled = fields.snowEnabled.booleanValue;
    }
    return out;
  }

  async function refreshConfigFromFirestore() {
    try {
      const resp = await fetch(FIRESTORE_URL);
      if (!resp.ok) return;
      const data = await resp.json().catch(() => null);
      if (!data || !data.fields) return;
      const parsed = parseFirestoreDocFields(data.fields);
      const changed =
        (parsed.daysBefore !== undefined && parsed.daysBefore !== seasonalConfig.daysBefore) ||
        (parsed.daysAfter !== undefined && parsed.daysAfter !== seasonalConfig.daysAfter) ||
        (parsed.theme !== undefined && parsed.theme !== seasonalConfig.theme) ||
        (parsed.snowEnabled !== undefined && parsed.snowEnabled !== seasonalConfig.snowEnabled);

      seasonalConfig = { ...seasonalConfig, ...parsed };
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seasonalConfig)); } catch (e) {}
      if (changed) {
        applyGlobalSeasonalDecorations();
      }
    } catch (e) {
      // Fallback silencioso para cache local / padrões
    }
  }

  window.RetoricaSeasonal = {
    getConfig: () => ({ ...seasonalConfig }),
    getActiveTheme: (date) => resolveSeasonalTheme(date),
    isChristmasActive: (date) => resolveSeasonalTheme(date).key === 'natal',
    apply: applyGlobalSeasonalDecorations,
    refresh: refreshConfigFromFirestore,
    getMemberImageForSeason: (baseImagePath) => {
      if (!baseImagePath) return baseImagePath;
      if (resolveSeasonalTheme().key === 'natal' && baseImagePath.startsWith('imagens/members/') && !baseImagePath.includes('/natal/')) {
        return baseImagePath.replace('imagens/members/', 'imagens/members/natal/');
      }
      return baseImagePath;
    }
  };

  function boot() {
    applyGlobalSeasonalDecorations();
    refreshConfigFromFirestore();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
