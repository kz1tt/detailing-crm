(() => {
  'use strict';

  const STORAGE_KEY = 'detailing_crm_state_v1';
  const CFG_KEY = 'detailing_crm_cfg_v1';

  const BAYS = [
    { id: 1, name: 'Бокс 1', spec: 'PPF / Плёнка' },
    { id: 2, name: 'Бокс 2', spec: 'Полировка' },
    { id: 3, name: 'Бокс 3', spec: 'Керамика' },
    { id: 4, name: 'Бокс 4', spec: 'Химчистка' },
  ];

  const STAGES = [
    { id: 'new', label: 'Новые заявки', color: '#60a5fa', pct: 15 },
    { id: 'inspect', label: 'Приёмка и осмотр', color: '#f59e0b', pct: 35 },
    { id: 'work', label: 'В боксе (работа)', color: '#34d399', pct: 68 },
    { id: 'qc', label: 'Контроль качества', color: '#d4a15e', pct: 88 },
    { id: 'ready', label: 'Готово к выдаче', color: '#a7f3d0', pct: 100 },
  ];

  const BODY_ZONES = [
    { id: 'front_bumper', label: 'Передний бампер' },
    { id: 'hood', label: 'Капот' },
    { id: 'windshield', label: 'Лобовое стекло' },
    { id: 'left_fender', label: 'Левое крыло' },
    { id: 'right_fender', label: 'Правое крыло' },
    { id: 'left_doors', label: 'Левые двери' },
    { id: 'right_doors', label: 'Правые двери' },
    { id: 'roof', label: 'Крыша' },
    { id: 'trunk', label: 'Багажник / зад. дверь' },
    { id: 'rear_bumper', label: 'Задний бампер' },
  ];

  const MARK_CYCLE = ['', 'ppf', 'chip', 'scratch', 'polish'];
  const MARK_LABELS = {
    '': 'Без замечаний',
    ppf: 'Оклейка PPF',
    chip: 'Скол ЛКП',
    scratch: 'Царапина',
    polish: 'Полировка',
  };

  const SQL_SCHEMA = `-- Безопасная SQL-схема Detailing CRM (Supabase -> SQL Editor -> Run)
create table if not exists public.detailing_orders (
  id text primary key,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  studio_brand text default 'APEX Detailing',
  car_model text not null,
  car_plate text default '',
  car_vin text default '',
  car_color text default '',
  car_image text default '',
  client_name text not null,
  client_phone text default '',
  services jsonb default '[]'::jsonb,
  stage text not null default 'new',
  bay_id integer,
  master_name text default '',
  price numeric default 0,
  film_meters numeric default 0,
  film_cost_per_m numeric default 4200,
  consumables_cost numeric default 0,
  master_pct numeric default 30,
  due_date text default '',
  source text default 'CRM',
  notes text default '',
  defects jsonb default '{}'::jsonb,
  checklist jsonb default '[]'::jsonb,
  photos jsonb default '[]'::jsonb
);

create table if not exists public.detailing_clients (
  id text primary key,
  created_at timestamptz default now(),
  name text not null,
  phone text default '',
  car text not null,
  plate text default '',
  ltv numeric default 0,
  visits integer default 1,
  last_service text default '',
  last_visit_date text default '',
  next_touch_days integer default 14,
  vip boolean default false
);

grant usage on schema public to anon, authenticated;
grant all on table public.detailing_orders to anon, authenticated;
grant all on table public.detailing_clients to anon, authenticated;

alter table public.detailing_orders enable row level security;
alter table public.detailing_clients enable row level security;

do $$ begin
  create policy "allow_all_orders" on public.detailing_orders for all using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "allow_all_clients" on public.detailing_clients for all using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.detailing_orders;
exception when duplicate_object then null; end $$;`;

  const DEFAULT_CHECKLIST = [
    { text: 'Двухфазная мойка и очистка от битума/металлических вкраплений', done: true },
    { text: 'Осмотр ЛКП под толщиномером и заполнение карты кузова', done: true },
    { text: 'Выполнение основных работ в боксе (PPF / полировка / керамика)', done: false },
    { text: 'Контроль кромок и глянца под лампой Scangrip', done: false },
    { text: 'Фото «после» и отправка отчёта клиенту', done: false },
  ];

  const UPSELL_CATALOG = [
    { key: 'лобов', title: 'Бронирование лобового стекла', price: 24000, desc: 'Защита от сколов на трассе в 1 визит — пока авто уже в боксе' },
    { key: 'антидожд', title: 'Антидождь на все стёкла', price: 9500, desc: 'Наносится за 40 минут, маржа студии выше 80%' },
    { key: 'кож', title: 'Керамическая защита кожи и экранов', price: 18000, desc: 'Защита от окрашивания джинсами и царапин глянца в салоне' },
    { key: 'диск', title: 'Керамика на диски и суппорты', price: 16000, desc: 'Облегчает мойку тормозной пыли на 12 месяцев' },
  ];

  const DEFAULT_ORDERS = [
    {
      id: 'DT-2418',
      carModel: 'BMW M4 Competition',
      carPlate: 'М 004 МР 97',
      carVin: 'WBS43AZ090CK84122',
      carColor: 'Isle of Man Green',
      carImage: 'assets/bmw-m4.jpg',
      clientName: 'Михаил Орлов',
      clientPhone: '+7 926 418-22-10',
      services: ['Полировка кузова', 'Керамика 2 слоя', 'Антидождь'],
      stage: 'work',
      bayId: 2,
      masterName: 'Артём Громов',
      price: 92000,
      filmMeters: 0,
      filmCostPerM: 4200,
      consumablesCost: 11500,
      masterPct: 30,
      dueDate: 'Завтра, 18:00',
      source: 'CRM',
      notes: 'Убрать зимнюю паутинку на капоте и стойках, усилить глубину глянца.',
      defects: { hood: 'polish', left_doors: 'scratch', front_bumper: 'chip' },
    },
    {
      id: 'DT-2419',
      carModel: 'Porsche Cayenne Coupe',
      carPlate: 'О 711 ХК 799',
      carVin: 'WP1ZZZ9YZPDA40219',
      carColor: 'Chalk Grey',
      carImage: 'assets/porsche-cayenne.jpg',
      clientName: 'Елена Волкова',
      clientPhone: '+7 985 771-40-90',
      services: ['Полная оклейка PPF (SunTek)', 'Бронирование лобового'],
      stage: 'work',
      bayId: 1,
      masterName: 'Денис Кравцов',
      price: 295000,
      filmMeters: 18.5,
      filmCostPerM: 4600,
      consumablesCost: 8400,
      masterPct: 28,
      dueDate: 'Через 2 дня, 19:00',
      source: 'Telegram Bot',
      notes: 'Подвороты по всем элементам, без стыков на переднем бампере.',
      defects: { front_bumper: 'ppf', hood: 'ppf', left_fender: 'ppf', right_fender: 'ppf', windshield: 'ppf' },
    },
    {
      id: 'DT-2420',
      carModel: 'Mercedes-AMG G63',
      carPlate: 'А 063 АА 77',
      carVin: 'W1N4632761X421908',
      carColor: 'Obsidian Matte Black',
      carImage: 'assets/merc-g63.jpg',
      clientName: 'Игорь Савельев',
      clientPhone: '+7 903 512-09-63',
      services: ['Матовый полиуретан', 'Керамика на матовую плёнку', 'Антихром'],
      stage: 'qc',
      bayId: 3,
      masterName: 'Денис Кравцов',
      price: 360000,
      filmMeters: 22,
      filmCostPerM: 4900,
      consumablesCost: 12000,
      masterPct: 28,
      dueDate: 'Сегодня, 20:00',
      source: 'Повторный VIP',
      notes: 'Финальный контроль под лампой Scangrip после просушки краёв.',
      defects: { hood: 'ppf', roof: 'ppf', left_doors: 'ppf', right_doors: 'ppf' },
    },
    {
      id: 'DT-2421',
      carModel: 'Audi RS6 Avant',
      carPlate: 'К 888 РС 797',
      carVin: 'WAUZZZF28PN019844',
      carColor: 'Nardo Grey',
      carImage: 'assets/audi-rs6.jpg',
      clientName: 'Сергей Тихонов',
      clientPhone: '+7 916 309-88-11',
      services: ['Зоны риска PPF', 'Керамика 9H', 'Химчистка салона'],
      stage: 'ready',
      bayId: null,
      masterName: 'Максим Лебедев',
      price: 148000,
      filmMeters: 7.5,
      filmCostPerM: 4300,
      consumablesCost: 9200,
      masterPct: 30,
      dueDate: 'Готово к выдаче',
      source: 'CRM',
      notes: 'Клиент забирает в 19:30. Положить в багажник памятку по первой мойке.',
      defects: { front_bumper: 'ppf', hood: 'ppf', left_fender: 'ppf', right_fender: 'ppf' },
    },
    {
      id: 'DT-2422',
      carModel: 'Li Auto L9 Max',
      carPlate: 'Т 490 ВН 799',
      carVin: 'HLX33B12XPA712041',
      carColor: 'Серебристый металлик',
      carImage: 'assets/porsche-cayenne.jpg',
      clientName: 'Антон Белов',
      clientPhone: '+7 999 450-17-20',
      services: ['Зоны риска PPF', 'Защита экранов салона', 'Антихром'],
      stage: 'inspect',
      bayId: null,
      masterName: 'Артём Громов',
      price: 118000,
      filmMeters: 6.5,
      filmCostPerM: 4200,
      consumablesCost: 5000,
      masterPct: 30,
      dueDate: 'Через 1 день',
      source: 'Telegram Bot',
      notes: 'Новая машина из салона, осмотр ЛКП под толщиномером перед боксом.',
      defects: { front_bumper: 'ppf', hood: 'ppf' },
    },
    {
      id: 'DT-2423',
      carModel: 'Zeekr 001 FR',
      carPlate: 'Без номеров',
      carVin: 'L6T79T2E0PZ004198',
      carColor: 'Графит',
      carImage: 'assets/audi-rs6.jpg',
      clientName: 'Роман Ковалёв',
      clientPhone: '+7 925 811-33-04',
      services: ['Полная оклейка PPF (уточнить)', 'Тонировка полусферы'],
      stage: 'new',
      bayId: null,
      masterName: 'Не назначен',
      price: 255000,
      filmMeters: 17,
      filmCostPerM: 4400,
      consumablesCost: 6500,
      masterPct: 28,
      dueDate: 'Согласовать дату',
      source: 'Telegram Bot',
      notes: 'Пришло из Telegram-бота: спрашивал расчёт на глянец и матовый полиуретан.',
      defects: {},
    },
  ];

  const DEFAULT_CLIENTS = [
    {
      id: 'CL-1',
      name: 'Елена Волкова',
      phone: '+7 985 771-40-90',
      car: 'Porsche Cayenne Coupe',
      plate: 'О 711 ХК 799',
      ltv: 415000,
      visits: 3,
      lastService: 'Полная оклейка PPF',
      lastVisitDate: '195 дней назад',
      nextTouchDays: -15,
      touchReason: 'Прошло 6+ мес — пора на обслуживание гидрофоба и коррекцию швов PPF',
      vip: true,
    },
    {
      id: 'CL-2',
      name: 'Игорь Савельев',
      phone: '+7 903 512-09-63',
      car: 'Mercedes-AMG G63',
      plate: 'А 063 АА 77',
      ltv: 680000,
      visits: 4,
      lastService: 'Матовый PPF + керамика',
      lastVisitDate: '210 дней назад',
      nextTouchDays: -30,
      touchReason: 'Спящий VIP (7 мес) — пригласить на сезонную химчистку кожи и обновление топа',
      vip: true,
    },
    {
      id: 'CL-3',
      name: 'Михаил Орлов',
      phone: '+7 926 418-22-10',
      car: 'BMW M4 Competition',
      plate: 'М 004 МР 97',
      ltv: 184000,
      visits: 2,
      lastService: 'Полировка + Керамика 2 слоя',
      lastVisitDate: '12 дней назад',
      nextTouchDays: 2,
      touchReason: 'Через 2 дня — контрольная мойка через 14 дней после керамики',
      vip: true,
    },
    {
      id: 'CL-4',
      name: 'Дмитрий Соколов',
      phone: '+7 916 802-11-45',
      car: 'Range Rover Autobiography',
      plate: 'Е 500 КХ 777',
      ltv: 520000,
      visits: 3,
      lastService: 'Полный PPF + защита кожи',
      lastVisitDate: '188 дней назад',
      nextTouchDays: -8,
      touchReason: 'Прошло 6 мес — сезонное обновление керамики и антидождя перед трассой',
      vip: true,
    },
  ];

  const CALC_CLASSES = [
    { id: 'sedan', label: 'Седан / Купе', sub: 'BMW 3/4, C-Class', mult: 1.0 },
    { id: 'suv', label: 'Кроссовер', sub: 'X5, Cayenne, Q7', mult: 1.18 },
    { id: 'big', label: 'Внедорожник', sub: 'G63, Li L9, RR', mult: 1.32 },
    { id: 'sport', label: 'Премиум / Спорт', sub: '911, AMG GT, M4', mult: 1.25 },
  ];

  const CALC_SERVICES = [
    { id: 'ppf_risk', title: 'Зоны риска (PPF)', meta: 'Бампер, капот, крылья, фары, стойки', base: 85000, meters: 6.5, days: 1 },
    { id: 'ppf_full', title: 'Полная оклейка PPF', meta: 'Весь кузов в полиуретан с подворотами', base: 235000, meters: 17.5, days: 4 },
    { id: 'polish', title: 'Восстановительная полировка', meta: 'Устранение паутинки и глубокого глянца', base: 34000, meters: 0, days: 1 },
    { id: 'ceramic', title: 'Керамика 9H (2 слоя)', meta: 'Гидрофоб + защита от реагентов и УФ', base: 38000, meters: 0, days: 1 },
    { id: 'windshield', title: 'Броня лобового стекла', meta: 'Прозрачная защитная плёнка от сколов', base: 22000, meters: 1.8, days: 0.5 },
    { id: 'antichrome', title: 'Антихром молдингов', meta: 'Оклейка в чёрный глянец / покраска', base: 26000, meters: 1.2, days: 1 },
    { id: 'interior', title: 'Детейлинг-химчистка салона', meta: 'Кожа, алькантара, озонация, консервация', base: 24000, meters: 0, days: 1 },
    { id: 'screens', title: 'Защита глянца и экранов', meta: 'Лекала на центральную консоль и мониторы', base: 14000, meters: 0.6, days: 0.5 },
  ];

  // State & Config
  let cfg = loadCfg();
  let state = loadState();
  let activeView = 'pipeline';
  let activeOrderId = null;
  let calcClassId = 'suv';
  let calcSelected = new Set(['ppf_risk', 'ceramic']);
  let currentRole = 'owner'; // 'owner' | 'master'
  let activeMasterName = 'Артём Громов';
  let draggedOrderId = null;

  function loadCfg() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch {}
    const params = new URLSearchParams(window.location.search);
    const urlBrand = (params.get('brand') || '').trim();
    const urlCity = (params.get('city') || '').trim();
    return {
      brand: urlBrand || saved.brand || 'APEX Detailing',
      city: urlCity || saved.city || 'Москва',
      sbUrl: saved.sbUrl || '',
      sbKey: saved.sbKey || '',
      sbConnected: Boolean(saved.sbConnected && saved.sbUrl && saved.sbKey),
      tgToken: saved.tgToken || '',
      tgChat: saved.tgChat || '',
      tgConnected: Boolean(saved.tgConnected && saved.tgToken && saved.tgChat),
      aiKey: saved.aiKey || '',
      aiModel: saved.aiModel || 'gemini-2.5-flash',
      aiConnected: Boolean(saved.aiConnected && saved.aiKey),
    };
  }

  function saveCfg() {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {}
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && Array.isArray(raw.orders) && Array.isArray(raw.clients)) {
        return raw;
      }
    } catch {}
    return {
      orders: structuredClone(DEFAULT_ORDERS),
      clients: structuredClone(DEFAULT_CLIENTS),
    };
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  function rub(n) {
    return Math.round(Number(n) || 0).toLocaleString('ru-RU') + ' ₽';
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function calcOrderEcon(o) {
    const price = Number(o.price) || 0;
    const filmCost = (Number(o.filmMeters) || 0) * (Number(o.filmCostPerM) || 4200);
    const cons = Number(o.consumablesCost) || 0;
    const masterPay = Math.round(price * ((Number(o.masterPct) || 0) / 100));
    const profit = price - filmCost - cons - masterPay;
    const marginPct = price > 0 ? Math.round((profit / price) * 100) : 0;
    return { price, filmCost, cons, masterPay, profit, marginPct };
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(window.__t);
    window.__t = setTimeout(() => el.classList.remove('show'), 2500);
  }

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
  }

  // ── Supabase REST Helpers ────────────────────────────────────────────────
  function orderToRow(o) {
    return {
      id: o.id,
      studio_brand: cfg.brand,
      car_model: o.carModel,
      car_plate: o.carPlate || '',
      car_vin: o.carVin || '',
      car_color: o.carColor || '',
      car_image: o.carImage || '',
      client_name: o.clientName,
      client_phone: o.clientPhone || '',
      services: o.services || [],
      stage: o.stage,
      bay_id: o.bayId || null,
      master_name: o.masterName || '',
      price: Number(o.price) || 0,
      film_meters: Number(o.filmMeters) || 0,
      film_cost_per_m: Number(o.filmCostPerM) || 4200,
      consumables_cost: Number(o.consumablesCost) || 0,
      master_pct: Number(o.masterPct) || 30,
      due_date: o.dueDate || '',
      source: o.source || 'CRM',
      notes: o.notes || '',
      defects: o.defects || {},
      checklist: o.checklist || [],
      photos: o.photos || [],
      updated_at: new Date().toISOString(),
    };
  }

  function rowToOrder(r) {
    return {
      id: r.id,
      carModel: r.car_model,
      carPlate: r.car_plate || '',
      carVin: r.car_vin || '',
      carColor: r.car_color || '',
      carImage: r.car_image || 'assets/porsche-cayenne.jpg',
      clientName: r.client_name,
      clientPhone: r.client_phone || '',
      services: Array.isArray(r.services) ? r.services : [],
      stage: r.stage || 'new',
      bayId: r.bay_id || null,
      masterName: r.master_name || 'Не назначен',
      price: Number(r.price) || 0,
      filmMeters: Number(r.film_meters) || 0,
      filmCostPerM: Number(r.film_cost_per_m) || 4200,
      consumablesCost: Number(r.consumables_cost) || 0,
      masterPct: Number(r.master_pct) || 30,
      dueDate: r.due_date || '',
      source: r.source || 'CRM',
      notes: r.notes || '',
      defects: r.defects || {},
      checklist: Array.isArray(r.checklist) ? r.checklist : [],
      photos: Array.isArray(r.photos) ? r.photos : [],
    };
  }

  async function sbUpsertOrder(order) {
    if (!cfg.sbConnected || !cfg.sbUrl || !cfg.sbKey) return;
    try {
      await fetch(`${cfg.sbUrl.replace(/\/$/, '')}/rest/v1/detailing_orders`, {
        method: 'POST',
        headers: {
          apikey: cfg.sbKey,
          Authorization: `Bearer ${cfg.sbKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify(orderToRow(order)),
      });
    } catch {}
  }

  function cleanEnvPaste(val) {
    return String(val || '')
      .trim()
      .replace(/^VITE_SUPABASE_(URL|ANON_KEY)\s*=\s*/i, '')
      .replace(/^["']|["']$/g, '')
      .trim();
  }

  async function sbConnectAndSync() {
    const url = cleanEnvPaste(document.getElementById('sb-url').value).replace(/\/$/, '');
    const key = cleanEnvPaste(document.getElementById('sb-key').value);
    document.getElementById('sb-url').value = url;
    document.getElementById('sb-key').value = key;
    if (!url || !key) {
      toast('Укажите Supabase URL и Anon Key');
      return;
    }
    try {
      const resp = await fetch(`${url}/rest/v1/detailing_orders?select=*&order=updated_at.desc`, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
      });
      if (!resp.ok) {
        const err = await resp.text();
        toast('Ошибка Supabase (' + resp.status + '): проверьте SQL-схему и ключи');
        console.error(err);
        return;
      }
      const rows = await resp.json();
      cfg.sbUrl = url;
      cfg.sbKey = key;
      cfg.sbConnected = true;
      saveCfg();

      if (rows.length > 0) {
        state.orders = rows.map(rowToOrder);
        saveState();
      } else if (state.orders.length > 0) {
        // Upload current orders to fresh cloud table
        await fetch(`${url}/rest/v1/detailing_orders`, {
          method: 'POST',
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates',
          },
          body: JSON.stringify(state.orders.map(orderToRow)),
        });
      }
      renderAll();
      toast('Supabase подключён — Cloud Live активен');
    } catch (e) {
      toast('Не удалось подключиться к Supabase: ' + e.message);
    }
  }

  // ── Telegram Bot Helpers ─────────────────────────────────────────────────
  async function sendTelegram(text) {
    if (!cfg.tgToken || !cfg.tgChat) {
      return { ok: false, demo: true };
    }
    try {
      const resp = await fetch(`https://api.telegram.org/bot${cfg.tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: cfg.tgChat, text }),
      });
      const data = await resp.json();
      return { ok: Boolean(data.ok), desc: data.description || '' };
    } catch (e) {
      return { ok: false, desc: e.message };
    }
  }

  function buildDailyReportText() {
    const totalRev = state.orders.reduce((s, o) => s + (Number(o.price) || 0), 0);
    const totalProfit = state.orders.reduce((s, o) => s + calcOrderEcon(o).profit, 0);
    const busyBays = BAYS.filter((b) => state.orders.some((o) => o.bayId === b.id && o.stage !== 'ready')).length;
    const readyCount = state.orders.filter((o) => o.stage === 'ready').length;
    const vipDue = state.clients.filter((c) => c.nextTouchDays <= 0).length;
    return [
      `Отчёт дня — ${cfg.brand} (${cfg.city})`,
      `Заказов в воронке: ${state.orders.length}`,
      `Занято боксов: ${busyBays} из ${BAYS.length}`,
      `Готово к выдаче: ${readyCount}`,
      `Касса в работе: ${rub(totalRev)}`,
      `Расчётная чистая маржа: ${rub(totalProfit)}`,
      `Спящих VIP на возврат: ${vipDue}`,
    ].join('\n');
  }

  async function triggerDailyReport() {
    const report = buildDailyReportText();
    if (cfg.tgToken && cfg.tgChat) {
      const r = await sendTelegram(report);
      if (r.ok) {
        toast('Отчёт дня отправлен в Telegram');
        return;
      }
      toast('Ошибка Telegram: ' + (r.desc || 'проверьте токен'));
    } else {
      await copyToClipboard(report);
      toast('Отчёт дня скопирован (подключите TG-бот в Интеграциях для автоотправки)');
    }
  }

  // ── Gemini AI Helpers ────────────────────────────────────────────────────
  async function callGemini(prompt, fallbackText) {
    if (!cfg.aiKey) {
      return fallbackText;
    }
    try {
      const model = cfg.aiModel || 'gemini-2.5-flash';
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.aiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      const data = await resp.json();
      const out = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (out) return out.trim();
      toast('Gemini вернул ошибку: ' + (data?.error?.message || 'проверьте ключ'));
      return fallbackText;
    } catch {
      return fallbackText;
    }
  }

  // ── Brand & Header Rendering ─────────────────────────────────────────────
  function renderBrand() {
    document.getElementById('brand-name').textContent = cfg.brand;
    document.getElementById('brand-city').textContent = `${cfg.city} · Операционная CRM`;
    const initials = cfg.brand
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
    document.getElementById('brand-initials').textContent = initials || 'DT';
    document.title = `${cfg.brand} — Операционная CRM детейлинг-студии`;

    const pill = document.getElementById('cloud-pill');
    const txt = document.getElementById('cloud-status-text');
    if (cfg.sbConnected) {
      pill.classList.add('is-live');
      txt.textContent = 'Cloud Live';
    } else {
      pill.classList.remove('is-live');
      txt.textContent = 'Демо-режим';
    }

    const activeInts = [cfg.sbConnected, cfg.tgConnected, cfg.aiConnected].filter(Boolean).length;
    document.getElementById('nav-int-badge').textContent = `${activeInts}/3`;
  }

  function renderBayStrip() {
    const strip = document.getElementById('bay-strip');
    strip.innerHTML = '';
    BAYS.forEach((bay) => {
      const order = state.orders.find((o) => Number(o.bayId) === bay.id && o.stage !== 'ready');
      const stageObj = order ? STAGES.find((s) => s.id === order.stage) : null;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bay-capsule' + (order ? ' is-busy' : '');
      btn.innerHTML = `
        <span class="bay-dot"></span>
        <div class="bay-info">
          <div class="bay-top">
            <span>${esc(bay.name)} · ${esc(bay.spec)}</span>
            ${order ? `<span class="mono">${stageObj ? stageObj.pct : 50}%</span>` : '<span>Свободен</span>'}
          </div>
          <div class="bay-car">${order ? esc(order.carModel) : 'Готов принять авто'}</div>
        </div>
        ${order ? `<span class="bay-progress" style="width:${stageObj ? stageObj.pct : 50}%"></span>` : ''}
      `;
      btn.onclick = () => {
        if (order) {
          openOrderDrawer(order.id);
        } else {
          openNewOrderModal(bay.id);
        }
      };
      strip.appendChild(btn);
    });
  }

  function isMasterMode() {
    return currentRole === 'master';
  }

  function getVisibleOrders() {
    if (!isMasterMode()) return state.orders;
    return state.orders.filter((o) => o.masterName === activeMasterName);
  }

  function ensureChecklist(o) {
    if (!Array.isArray(o.checklist) || !o.checklist.length) {
      o.checklist = DEFAULT_CHECKLIST.map((item) => ({ ...item }));
    }
    return o.checklist;
  }

  function renderRoleUi() {
    const masterMode = isMasterMode();
    document.getElementById('role-owner').classList.toggle('active', !masterMode);
    document.getElementById('role-master').classList.toggle('active', masterMode);
    document.getElementById('role-master-pick').classList.toggle('hidden-role', !masterMode);
    document.querySelectorAll('[data-owner-only]').forEach((el) => {
      el.classList.toggle('hidden-role', masterMode);
    });
    const topTg = document.getElementById('btn-daily-tg-top');
    const simTg = document.getElementById('btn-sim-tg-lead');
    if (topTg) topTg.classList.toggle('hidden-role', masterMode);
    if (simTg) simTg.classList.toggle('hidden-role', masterMode);
    if (masterMode && ['clients', 'analytics', 'integrations'].includes(activeView)) {
      switchView('pipeline');
    }
  }

  function renderKpis() {
    const visible = getVisibleOrders();
    const totalRev = visible.reduce((s, o) => s + (Number(o.price) || 0), 0);
    const totalProfit = visible.reduce((s, o) => s + calcOrderEcon(o).profit, 0);
    const totalMasterPay = visible.reduce((s, o) => s + calcOrderEcon(o).masterPay, 0);
    const avgMargin = totalRev > 0 ? Math.round((totalProfit / totalRev) * 100) : 0;
    const busyBays = BAYS.filter((b) => state.orders.some((o) => Number(o.bayId) === b.id && o.stage !== 'ready')).length;
    const vipDue = state.clients.filter((c) => c.nextTouchDays <= 0).length;

    document.getElementById('nav-count-orders').textContent = visible.length;
    document.getElementById('nav-count-vip').textContent = vipDue;
    document.getElementById('side-kpi-label').textContent = isMasterMode() ? `Начислено (${activeMasterName.split(' ')[0]})` : 'Чистая маржа по активным';
    document.getElementById('side-margin').textContent = isMasterMode() ? rub(totalMasterPay) : rub(totalProfit);

    if (isMasterMode()) {
      const doneSteps = visible.reduce((sum, o) => sum + ensureChecklist(o).filter((x) => x.done).length, 0);
      const totalSteps = visible.reduce((sum, o) => sum + ensureChecklist(o).length, 0);
      document.getElementById('kpi-grid').innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Мои машины в работе</div>
          <div class="kpi-value">${visible.length} авто</div>
          <div class="kpi-foot">Режим мастера: ${esc(activeMasterName)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Моё начисление по активным</div>
          <div class="kpi-value" style="color:var(--live)">${rub(totalMasterPay)}</div>
          <div class="kpi-foot good">Ставка мастера по наряду</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Загрузка боксов</div>
          <div class="kpi-value">${busyBays} / ${BAYS.length}</div>
          <div class="kpi-foot warn">Телефоны клиентов и маржа скрыты</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Чек-лист по моим авто</div>
          <div class="kpi-value">${doneSteps} / ${totalSteps}</div>
          <div class="kpi-foot">Отмечайте пункты в карточке машины</div>
        </div>
      `;
      return;
    }

    document.getElementById('kpi-grid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Касса по активным заказам</div>
        <div class="kpi-value">${rub(totalRev)}</div>
        <div class="kpi-foot">${state.orders.length} авто в воронке</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Чистая маржа студии</div>
        <div class="kpi-value" style="color:var(--live)">${rub(totalProfit)}</div>
        <div class="kpi-foot good">После плёнки и % мастерам (${avgMargin}%)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Загрузка боксов сейчас</div>
        <div class="kpi-value">${busyBays} / ${BAYS.length}</div>
        <div class="kpi-foot warn">${BAYS.length - busyBays > 0 ? 'Есть свободное окно под запись' : 'Все боксы загружены'}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Спящие VIP на возврат</div>
        <div class="kpi-value">${vipDue} авто</div>
        <div class="kpi-foot alert">Пора звать на обновление керамики/PPF</div>
      </div>
    `;
  }

  function renderMasterFilter() {
    const sel = document.getElementById('master-filter');
    const cur = sel.value || 'all';
    const masters = [...new Set(state.orders.map((o) => o.masterName).filter(Boolean))];
    sel.innerHTML = '<option value="all">Все мастера</option>' + masters.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    if (masters.includes(cur)) sel.value = cur;
  }

  function renderKanban() {
    const q = (document.getElementById('order-search').value || '').trim().toLowerCase();
    const master = isMasterMode() ? activeMasterName : (document.getElementById('master-filter').value || 'all');
    const board = document.getElementById('kanban-board');
    board.innerHTML = '';

    STAGES.forEach((st) => {
      const colOrders = state.orders.filter((o) => {
        if (o.stage !== st.id) return false;
        if (master !== 'all' && o.masterName !== master) return false;
        if (q) {
          const hay = [o.id, o.carModel, o.carPlate, o.clientName, o.masterName, ...(o.services || [])].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const colSum = colOrders.reduce((s, o) => s + (isMasterMode() ? calcOrderEcon(o).masterPay : (Number(o.price) || 0)), 0);

      const col = document.createElement('div');
      col.className = 'col';
      col.dataset.stage = st.id;
      col.innerHTML = `
        <div class="col-head">
          <div class="col-title">
            <span class="col-dot" style="background:${st.color}"></span>
            <span>${esc(st.label)}</span>
          </div>
          <div class="col-meta">${colOrders.length} · ${Math.round(colSum / 1000)}к</div>
        </div>
      `;

      // HTML5 Drag & Drop target
      col.ondragover = (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      };
      col.ondragleave = () => col.classList.remove('drag-over');
      col.ondrop = (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const id = e.dataTransfer.getData('text/plain') || draggedOrderId;
        if (!id) return;
        const target = state.orders.find((x) => x.id === id);
        if (!target || target.stage === st.id) return;
        target.stage = st.id;
        saveState();
        sbUpsertOrder(target);
        renderBayStrip();
        renderKpis();
        renderKanban();
        toast(`${target.carModel} → ${st.label}`);
        if (cfg.tgToken && cfg.tgChat) {
          sendTelegram(`Статус обновлён: ${target.carModel} (#${target.id}) -> ${st.label}`);
        }
      };

      colOrders.forEach((o) => {
        const econ = calcOrderEcon(o);
        const bayObj = BAYS.find((b) => b.id === Number(o.bayId));
        const card = document.createElement('article');
        card.className = 'order-card';
        card.draggable = true;
        card.ondragstart = (e) => {
          draggedOrderId = o.id;
          card.classList.add('dragging');
          e.dataTransfer.setData('text/plain', o.id);
        };
        card.ondragend = () => {
          draggedOrderId = null;
          card.classList.remove('dragging');
        };
        card.innerHTML = `
          <div class="order-thumb">
            <img src="${esc(o.carImage || 'assets/porsche-cayenne.jpg')}" alt="${esc(o.carModel)}" loading="lazy" />
            <div class="order-thumb-grad"></div>
            <span class="order-plate">${esc(o.carPlate || o.id)}</span>
            <span class="order-source ${o.source === 'Telegram Bot' ? 'tg' : ''}">${esc(o.source || 'CRM')}</span>
          </div>
          <div class="order-body">
            <div class="order-car">${esc(o.carModel)}</div>
            <div class="order-client">${esc(isMasterMode() ? o.clientName.split(' ')[0] : o.clientName)} · ${esc(o.masterName || 'Без мастера')}</div>
            <div class="tag-row">
              ${bayObj ? `<span class="tag bay">${esc(bayObj.name)}</span>` : ''}
              ${(o.services || []).slice(0, 2).map((s) => `<span class="tag">${esc(s)}</span>`).join('')}
            </div>
            <div class="order-foot">
              ${isMasterMode()
                ? `<span class="order-price" style="font-size:12px;color:var(--muted);">Выплата</span><span class="order-margin">+${rub(econ.masterPay)}</span>`
                : `<span class="order-price">${rub(o.price)}</span><span class="order-margin">+${rub(econ.profit)} (${econ.marginPct}%)</span>`}
            </div>
          </div>
        `;
        card.onclick = () => openOrderDrawer(o.id);
        col.appendChild(card);
      });

      board.appendChild(col);
    });
  }

  // ── Vehicle Order Drawer (Interactive Body Map + Margin + AI Report) ─────
  function openOrderDrawer(orderId) {
    activeOrderId = orderId;
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) return;
    renderOrderDrawer(o);
    document.getElementById('order-drawer-backdrop').classList.add('open');
  }

  function closeOrderDrawer() {
    activeOrderId = null;
    document.getElementById('order-drawer-backdrop').classList.remove('open');
  }

  function renderOrderDrawer(o) {
    const econ = calcOrderEcon(o);
    const drawer = document.getElementById('order-drawer');
    const defects = o.defects || {};
    const markedZones = BODY_ZONES.filter((z) => defects[z.id]);
    const checklist = ensureChecklist(o);
    const photos = Array.isArray(o.photos) ? o.photos : [];
    const masterMode = isMasterMode();

    const svcJoined = (o.services || []).join(' ').toLowerCase();
    const upsells = UPSELL_CATALOG.filter((u) => !svcJoined.includes(u.key)).slice(0, 2);

    drawer.innerHTML = `
      <div class="drawer-head">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="mono" style="color:var(--accent);font-weight:700;">#${esc(o.id)}</span>
            <span class="pill pill-ok">${esc(o.dueDate || 'В работе')}</span>
            ${masterMode ? '<span class="pill pill-vip">Режим мастера</span>' : ''}
          </div>
          <h2 class="page-title" style="font-size:20px;margin-top:4px;">${esc(o.carModel)}</h2>
          <p class="page-sub">${esc(o.carColor || 'Цвет не указан')} · <span class="mono">${esc(o.carPlate || 'Без госномера')}</span>${o.carVin ? ` · VIN <span class="mono">${esc(o.carVin)}</span>` : ''}</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-close-drawer">Закрыть</button>
      </div>

      <div class="drawer-hero">
        <img src="${esc(o.carImage || 'assets/porsche-cayenne.jpg')}" alt="${esc(o.carModel)}" />
      </div>

      <div class="drawer-section">
        <div class="section-title">Статус, бокс и клиент</div>
        <div class="field-row">
          <div class="field">
            <label>Этап воронки</label>
            <select id="dr-stage" class="input">
              ${STAGES.map((s) => `<option value="${s.id}" ${s.id === o.stage ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Рабочий бокс</label>
            <select id="dr-bay" class="input">
              <option value="">Без бокса</option>
              ${BAYS.map((b) => `<option value="${b.id}" ${Number(o.bayId) === b.id ? 'selected' : ''}>${esc(b.name)} · ${esc(b.spec)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>Клиент</label>
            <input id="dr-client" class="input" value="${esc(masterMode ? o.clientName.split(' ')[0] : o.clientName)}" ${masterMode ? 'disabled' : ''} />
          </div>
          <div class="field">
            <label>Телефон</label>
            <input id="dr-phone" class="input mono" value="${esc(masterMode ? 'Скрыто (режим мастера)' : o.clientPhone)}" ${masterMode ? 'disabled' : ''} />
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-ghost btn-sm" id="btn-open-tracker">Трекер статуса для клиента</button>
          ${masterMode ? '' : '<button type="button" class="btn btn-ghost btn-sm" id="btn-print-act">Печать / PDF Акт приёмки</button>'}
        </div>
      </div>

      <div class="drawer-section">
        <div class="section-title">
          <span>Чек-лист работ мастера</span>
          <span class="page-sub" style="margin:0;">${checklist.filter((x) => x.done).length} / ${checklist.length}</span>
        </div>
        <div class="checklist-list">
          ${checklist.map((item, idx) => `
            <label class="check-row ${item.done ? 'done' : ''}">
              <input type="checkbox" data-check-idx="${idx}" ${item.done ? 'checked' : ''} />
              <span>${esc(item.text)}</span>
            </label>
          `).join('')}
        </div>
      </div>

      <div class="drawer-section">
        <div class="section-title">
          <span>Фото «до / после» (${photos.length})</span>
          <div style="display:flex;gap:6px;">
            <label class="btn btn-ghost btn-sm" style="cursor:pointer;">+ Фото «До»<input type="file" accept="image/*" id="inp-photo-before" style="display:none;" /></label>
            <label class="btn btn-live btn-sm" style="cursor:pointer;">+ Фото «После»<input type="file" accept="image/*" id="inp-photo-after" style="display:none;" /></label>
          </div>
        </div>
        ${photos.length
          ? `<div class="photo-grid">${photos.map((p, i) => `
              <div class="photo-tile">
                <img src="${esc(p.src)}" alt="${esc(p.tag)}" />
                <span class="photo-tag">${esc(p.tag)}</span>
                <button type="button" class="photo-del" data-del-photo="${i}" title="Удалить">×</button>
              </div>
            `).join('')}</div>`
          : '<div class="page-sub">Загрузите фото до/после прямо с телефона мастера — они привяжутся к карточке автомобиля.</div>'}
      </div>

      <div class="drawer-section">
        <div class="section-title">
          <span>Карта кузова приёмки (нажмите на элемент)</span>
          <span class="page-sub" style="margin:0;">Отмечено зон: ${markedZones.length}</span>
        </div>
        <div class="zone-legend">
          <span class="pill" style="background:rgba(52,211,153,0.2);color:#34d399;">PPF</span>
          <span class="pill" style="background:rgba(245,158,11,0.22);color:#f59e0b;">Скол</span>
          <span class="pill" style="background:rgba(224,108,84,0.25);color:#e06c54;">Царапина</span>
          <span class="pill" style="background:rgba(96,165,250,0.22);color:#60a5fa;">Полировка</span>
        </div>
        <div class="body-map-wrap">
          <svg class="car-svg" viewBox="0 0 220 400" aria-label="Схема кузова спорткупе сверху">
            <!-- Внешний силуэт кузова и зеркала -->
            <path d="M52,34 Q110,8 168,34 C186,44 192,70 192,108 L192,292 C192,334 184,364 166,374 Q110,390 54,374 C36,364 28,334 28,292 L28,108 C28,70 34,44 52,34 Z" fill="#161a22" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
            <!-- Боковые зеркала -->
            <path d="M28,130 L12,138 C9,140 10,147 15,148 L28,144 Z" fill="#232a36" stroke="rgba(255,255,255,0.22)" stroke-width="1" />
            <path d="M192,130 L208,138 C211,140 210,147 205,148 L192,144 Z" fill="#232a36" stroke="rgba(255,255,255,0.22)" stroke-width="1" />
            <!-- Передние фары (декор) -->
            <path d="M44,44 Q55,34 68,34 L62,48 Q50,50 42,56 Z" fill="rgba(212,161,94,0.35)" />
            <path d="M176,44 Q165,34 152,34 L158,48 Q170,50 178,56 Z" fill="rgba(212,161,94,0.35)" />
            <!-- Передний бампер -->
            <path class="car-zone" data-zone="front_bumper" data-mark="${esc(defects.front_bumper || '')}" d="M52,30 Q110,12 168,30 L162,54 Q110,42 58,54 Z" />
            <!-- Капот -->
            <path class="car-zone" data-zone="hood" data-mark="${esc(defects.hood || '')}" d="M58,58 Q110,46 162,58 C164,86 160,114 155,134 L65,134 C60,114 56,86 58,58 Z" />
            <!-- Лобовое стекло -->
            <path class="car-zone" data-zone="windshield" data-mark="${esc(defects.windshield || '')}" d="M66,138 Q110,132 154,138 L146,184 Q110,179 74,184 Z" />
            <!-- Левое крыло -->
            <path class="car-zone" data-zone="left_fender" data-mark="${esc(defects.left_fender || '')}" d="M35,58 C42,52 50,56 54,60 L60,136 L33,136 C32,106 32,76 35,58 Z" />
            <!-- Правое крыло -->
            <path class="car-zone" data-zone="right_fender" data-mark="${esc(defects.right_fender || '')}" d="M185,58 C178,52 170,56 166,60 L160,136 L187,136 C188,106 188,76 185,58 Z" />
            <!-- Левые двери -->
            <path class="car-zone" data-zone="left_doors" data-mark="${esc(defects.left_doors || '')}" d="M33,142 L62,142 L64,282 L34,282 C32,235 32,188 33,142 Z" />
            <!-- Правые двери -->
            <path class="car-zone" data-zone="right_doors" data-mark="${esc(defects.right_doors || '')}" d="M187,142 L158,142 L156,282 L186,282 C188,235 188,188 187,142 Z" />
            <!-- Крыша -->
            <path class="car-zone" data-zone="roof" data-mark="${esc(defects.roof || '')}" d="M74,189 Q110,184 146,189 L144,274 Q110,280 76,274 Z" />
            <!-- Заднее стекло и багажник -->
            <path class="car-zone" data-zone="trunk" data-mark="${esc(defects.trunk || '')}" d="M66,284 Q110,290 154,284 L166,342 Q110,352 54,342 Z" />
            <!-- Задний бампер -->
            <path class="car-zone" data-zone="rear_bumper" data-mark="${esc(defects.rear_bumper || '')}" d="M50,348 Q110,358 170,348 L164,372 Q110,384 56,372 Z" />
            <!-- Задние фонари (декор) -->
            <path d="M50,352 L78,356 L76,363 L52,360 Z" fill="rgba(224,108,84,0.45)" />
            <path d="M170,352 L142,356 L144,363 L168,360 Z" fill="rgba(224,108,84,0.45)" />
          </svg>
          <div class="zone-list">
            ${markedZones.length
              ? markedZones.map((z) => `<div class="zone-row"><span>${esc(z.label)}</span><strong>${esc(MARK_LABELS[defects[z.id]])}</strong></div>`).join('')
              : '<div class="page-sub">Нажмите на капот, бампер, крылья или двери слева, чтобы отметить оклейку PPF, скол или царапину в акте приёмки.</div>'}
          </div>
        </div>
      </div>

      ${masterMode ? `
        <div class="drawer-section">
          <div class="section-title">Начисление мастеру</div>
          <div class="econ-summary">
            <div>
              <div style="font-size:12.5px;color:var(--ink-2);">Исполнитель: <strong>${esc(o.masterName)}</strong></div>
              <div style="font-size:12px;color:var(--muted);">Финансы студии и маржа скрыты в режиме мастера</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:11.5px;color:var(--live);">Ваша выплата</div>
              <div class="mono" style="font-size:18px;font-weight:800;color:var(--live);">${rub(econ.masterPay)}</div>
            </div>
          </div>
        </div>
      ` : `
        <div class="drawer-section">
          <div class="section-title">Экономика заказа (плёнка + % мастеру = маржа)</div>
          <div class="econ-grid">
            <div class="field" style="margin:0;">
              <label>Сумма (₽)</label>
              <input id="ec-price" class="input mono" type="number" value="${o.price}" />
            </div>
            <div class="field" style="margin:0;">
              <label>Плёнка (м)</label>
              <input id="ec-meters" class="input mono" type="number" step="0.5" value="${o.filmMeters}" />
            </div>
            <div class="field" style="margin:0;">
              <label>Расходники (₽)</label>
              <input id="ec-cons" class="input mono" type="number" value="${o.consumablesCost}" />
            </div>
            <div class="field" style="margin:0;">
              <label>Мастер (%)</label>
              <input id="ec-pct" class="input mono" type="number" value="${o.masterPct}" />
            </div>
          </div>
          <div class="econ-summary">
            <div>
              <div style="font-size:12px;color:var(--ink-2);">Плёнка: <strong class="mono">${rub(econ.filmCost)}</strong> · Мастеру: <strong class="mono">${rub(econ.masterPay)}</strong></div>
              <div style="font-size:12px;color:var(--muted);">Рентабельность заказа: ${econ.marginPct}%</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:11.5px;color:var(--live);">Чистая прибыль</div>
              <div class="mono" style="font-size:18px;font-weight:800;color:var(--live);">${rub(econ.profit)}</div>
            </div>
          </div>
        </div>

        ${upsells.length ? `
          <div class="drawer-section">
            <div class="section-title">
              <span>Умная допродажа к этому авто</span>
              <span class="pill pill-vip">Нет в текущем заказе</span>
            </div>
            ${upsells.map((u, idx) => `
              <div class="upsell-card">
                <div>
                  <div style="font-weight:700;font-size:13px;">${esc(u.title)} · <span class="mono" style="color:var(--accent);">+${rub(u.price)}</span></div>
                  <div class="page-sub" style="margin:2px 0 0;">${esc(u.desc)}</div>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-add-upsell="${idx}">+ Добавить</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="drawer-section">
          <div class="section-title">
            <span>ИИ-ассистент: отчёт или допродажа клиенту</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-ai-upsell">Текст допродажи</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-ai-order-report">Отчёт «до / после»</button>
            </div>
          </div>
          <div class="ai-box" id="dr-ai-output">${esc(o.lastAiReport || 'Нажмите «Отчёт «до / после»» или «Текст допродажи», чтобы за 2 секунды подготовить готовое сообщение клиенту.')}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <button type="button" class="btn btn-ghost btn-sm" id="btn-copy-ai-report">Скопировать текст</button>
            <button type="button" class="btn btn-live btn-sm" id="btn-tg-ai-report">Отправить черновик в TG</button>
          </div>
        </div>
      `}
    `;

    drawer.querySelector('#btn-close-drawer').onclick = closeOrderDrawer;

    const persistChange = () => {
      o.stage = drawer.querySelector('#dr-stage').value;
      const bayVal = drawer.querySelector('#dr-bay').value;
      o.bayId = bayVal ? Number(bayVal) : null;
      if (!masterMode) {
        o.clientName = drawer.querySelector('#dr-client').value.trim() || o.clientName;
        o.clientPhone = drawer.querySelector('#dr-phone').value.trim();
        o.price = Number(drawer.querySelector('#ec-price').value) || 0;
        o.filmMeters = Number(drawer.querySelector('#ec-meters').value) || 0;
        o.consumablesCost = Number(drawer.querySelector('#ec-cons').value) || 0;
        o.masterPct = Number(drawer.querySelector('#ec-pct').value) || 0;
      }
      saveState();
      sbUpsertOrder(o);
      renderBayStrip();
      renderKpis();
      renderKanban();
      renderOrderDrawer(o);
    };

    ['#dr-stage', '#dr-bay', '#ec-price', '#ec-meters', '#ec-cons', '#ec-pct', '#dr-client', '#dr-phone'].forEach((sel) => {
      const el = drawer.querySelector(sel);
      if (el) el.onchange = persistChange;
    });

    // Checklist checkboxes
    drawer.querySelectorAll('[data-check-idx]').forEach((cb) => {
      cb.onchange = () => {
        const i = Number(cb.dataset.checkIdx);
        checklist[i].done = cb.checked;
        o.checklist = checklist;
        saveState();
        sbUpsertOrder(o);
        renderKpis();
        renderOrderDrawer(o);
      };
    });

    // Photo upload (Before / After) with canvas resize for lightweight localStorage persistence
    const handlePhotoUpload = (file, tag) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 640;
          const scale = Math.min(1, maxW / img.width);
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          const dataUrl = c.toDataURL('image/jpeg', 0.78);
          o.photos = Array.isArray(o.photos) ? o.photos : [];
          o.photos.push({ tag, src: dataUrl });
          saveState();
          sbUpsertOrder(o);
          renderOrderDrawer(o);
          toast(`Фото «${tag}» добавлено к заказу`);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    };
    const inpBefore = drawer.querySelector('#inp-photo-before');
    const inpAfter = drawer.querySelector('#inp-photo-after');
    if (inpBefore) inpBefore.onchange = (e) => handlePhotoUpload(e.target.files?.[0], 'До');
    if (inpAfter) inpAfter.onchange = (e) => handlePhotoUpload(e.target.files?.[0], 'После');

    drawer.querySelectorAll('[data-del-photo]').forEach((btn) => {
      btn.onclick = () => {
        o.photos.splice(Number(btn.dataset.delPhoto), 1);
        saveState();
        sbUpsertOrder(o);
        renderOrderDrawer(o);
      };
    });

    // Upsell "+ Добавить" buttons
    drawer.querySelectorAll('[data-add-upsell]').forEach((btn) => {
      btn.onclick = () => {
        const u = upsells[Number(btn.dataset.addUpsell)];
        if (!u) return;
        o.services = [...(o.services || []), u.title];
        o.price = (Number(o.price) || 0) + u.price;
        saveState();
        sbUpsertOrder(o);
        renderAll();
        renderOrderDrawer(o);
        toast(`Добавлено в заказ: ${u.title} (+${rub(u.price)})`);
      };
    });

    drawer.querySelectorAll('.car-zone').forEach((zoneEl) => {
      zoneEl.onclick = () => {
        const zId = zoneEl.dataset.zone;
        o.defects = o.defects || {};
        const cur = o.defects[zId] || '';
        const next = MARK_CYCLE[(MARK_CYCLE.indexOf(cur) + 1) % MARK_CYCLE.length];
        if (next) o.defects[zId] = next;
        else delete o.defects[zId];
        saveState();
        sbUpsertOrder(o);
        renderOrderDrawer(o);
      };
    });

    const aiBtn = drawer.querySelector('#btn-ai-order-report');
    if (aiBtn) {
      aiBtn.onclick = async () => {
        const box = drawer.querySelector('#dr-ai-output');
        box.textContent = 'Генерируем живой отчёт по автомобилю...';
        const fallback = `${o.clientName.split(' ')[0]}, добрый день! На связи ${cfg.brand}.\n\nПо вашему ${o.carModel} (${o.carColor || 'кузов'}) работы идут по графику: сейчас завершаем этап «${(STAGES.find((s) => s.id === o.stage) || STAGES[0]).label}» (${(o.services || []).join(', ')}). ${o.notes ? o.notes + ' ' : ''}Сделали фото под студийным светом — оттенок и глянец выглядят идеально.\n\nОриентир по выдаче: ${o.dueDate || 'завтра вечером'}. Как закончим финальный контроль, сразу напишем!`;
        const prompt = `Напиши короткое, вежливое, живое сообщение от управляющего премиальной детейлинг-студии "${cfg.brand}" клиенту ${o.clientName} о ходе работ с его автомобилем ${o.carModel} (${o.carColor}). Услуги: ${(o.services || []).join(', ')}. Текущий этап: ${(STAGES.find((s) => s.id === o.stage) || STAGES[0]).label}. Заметка мастера: ${o.notes}. Срок выдачи: ${o.dueDate}. Без канцелярита и лишних смайлов, 3-4 предложения.`;
        const text = await callGemini(prompt, fallback);
        o.lastAiReport = text;
        saveState();
        box.textContent = text;
        toast(cfg.aiKey ? 'Отчёт сгенерирован через Gemini' : 'Отчёт готов (демо-генератор)');
      };
    }

    const aiUpBtn = drawer.querySelector('#btn-ai-upsell');
    if (aiUpBtn) {
      aiUpBtn.onclick = async () => {
        const box = drawer.querySelector('#dr-ai-output');
        const targetUp = upsells[0] || UPSELL_CATALOG[0];
        box.textContent = 'Подбираем деликатную допродажу...';
        const fallback = `${o.clientName.split(' ')[0]}, добрый день! Пока ваш ${o.carModel} стоит у нас в боксе и кузов идеально очищен, можем заодно сделать «${targetUp.title}» (${rub(targetUp.price)}). ${targetUp.desc}, и вам не придётся отдельно загонять машину второй раз. Добавить к текущему наряду?`;
        const prompt = `Напиши короткое ненавязчивое сообщение допродажи от управляющего детейлинг-студии "${cfg.brand}" клиенту ${o.clientName} (авто ${o.carModel}, сейчас в работе). Предложи добавить услугу "${targetUp.title}" за ${rub(targetUp.price)}, пока машина уже в чистом боксе. 2-3 живых предложения.`;
        const text = await callGemini(prompt, fallback);
        o.lastAiReport = text;
        saveState();
        box.textContent = text;
        toast('Текст допродажи готов');
      };
    }

    const cpAi = drawer.querySelector('#btn-copy-ai-report');
    if (cpAi) {
      cpAi.onclick = async () => {
        await copyToClipboard(drawer.querySelector('#dr-ai-output').textContent);
        toast('Текст скопирован');
      };
    }

    const tgAi = drawer.querySelector('#btn-tg-ai-report');
    if (tgAi) {
      tgAi.onclick = async () => {
        const txt = `Черновик для ${o.clientName} (${o.carModel}):\n\n` + drawer.querySelector('#dr-ai-output').textContent;
        if (cfg.tgToken && cfg.tgChat) {
          const r = await sendTelegram(txt);
          toast(r.ok ? 'Черновик отправлен в Telegram' : 'Ошибка Telegram: ' + r.desc);
        } else {
          await copyToClipboard(txt);
          toast('Черновик скопирован (подключите TG-бот для отправки в 1 клик)');
        }
      };
    }

    drawer.querySelector('#btn-open-tracker').onclick = () => openTrackerModal(o);
    const printBtn = drawer.querySelector('#btn-print-act');
    if (printBtn) printBtn.onclick = () => printAcceptanceAct(o);
  }

  function openTrackerModal(o) {
    const idx = STAGES.findIndex((s) => s.id === o.stage);
    const body = document.getElementById('tracker-modal-body');
    const url = new URL(window.location.href);
    url.searchParams.set('brand', cfg.brand);
    url.searchParams.set('city', cfg.city);
    url.searchParams.set('track', o.id);

    body.innerHTML = `
      <div class="drawer-head" style="margin-bottom:12px;">
        <div>
          <div class="page-sub" style="margin:0;">Так клиент видит статус своей машины с телефона</div>
          <h2 class="page-title" style="font-size:18px;margin-top:3px;">${esc(cfg.brand)} · Трекер #${esc(o.id)}</h2>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-close-tracker">Закрыть</button>
      </div>
      <div class="tracker-card">
        <img src="${esc(o.carImage || 'assets/porsche-cayenne.jpg')}" alt="${esc(o.carModel)}" style="width:100%;height:170px;object-fit:cover;" />
        <div style="padding:14px;">
          <div style="font-size:16px;font-weight:700;">${esc(o.carModel)}</div>
          <div class="page-sub">${esc(o.carPlate || '')} · ${(o.services || []).map(esc).join(', ')}</div>
          <div class="tracker-steps">
            ${STAGES.map((s, i) => `
              <div class="tracker-step ${i < idx ? 'done' : i === idx ? 'current' : ''}">
                <span class="mono">${i < idx ? '✓' : i === idx ? '●' : '○'}</span>
                <span>${esc(s.label)}</span>
              </div>
            `).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--border);">
            <span class="page-sub" style="margin:0;">Ориентир выдачи: <strong style="color:var(--ink);">${esc(o.dueDate || 'Уточняется')}</strong></span>
            <button type="button" class="btn btn-primary btn-sm" id="btn-copy-tracker-link">Скопировать ссылку клиенту</button>
          </div>
        </div>
      </div>
    `;
    body.querySelector('#btn-close-tracker').onclick = () => document.getElementById('tracker-modal').classList.remove('open');
    body.querySelector('#btn-copy-tracker-link').onclick = async () => {
      await copyToClipboard(url.toString());
      toast('Ссылка трекера для клиента скопирована');
    };
    document.getElementById('tracker-modal').classList.add('open');
  }

  function printAcceptanceAct(o) {
    const defects = o.defects || {};
    const rows = BODY_ZONES.filter((z) => defects[z.id])
      .map((z) => `<tr><td style="border:1px solid #bbb;padding:6px;">${esc(z.label)}</td><td style="border:1px solid #bbb;padding:6px;">${esc(MARK_LABELS[defects[z.id]])}</td></tr>`)
      .join('');
    document.getElementById('print-act').innerHTML = `
      <h2 style="margin:0 0 6px;">АКТ ПРИЁМКИ-ПЕРЕДАЧИ АВТОМОБИЛЯ #${esc(o.id)}</h2>
      <p style="margin:0 0 14px;color:#444;">Студия: <strong>${esc(cfg.brand)}</strong> (${esc(cfg.city)}) · Дата: ${new Date().toLocaleDateString('ru-RU')}</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
        <tr><td style="border:1px solid #bbb;padding:6px;"><strong>Автомобиль</strong></td><td style="border:1px solid #bbb;padding:6px;">${esc(o.carModel)} (${esc(o.carColor)})</td></tr>
        <tr><td style="border:1px solid #bbb;padding:6px;"><strong>Госномер / VIN</strong></td><td style="border:1px solid #bbb;padding:6px;">${esc(o.carPlate)} / ${esc(o.carVin || '—')}</td></tr>
        <tr><td style="border:1px solid #bbb;padding:6px;"><strong>Клиент</strong></td><td style="border:1px solid #bbb;padding:6px;">${esc(o.clientName)}, ${esc(o.clientPhone)}</td></tr>
        <tr><td style="border:1px solid #bbb;padding:6px;"><strong>Согласованные работы</strong></td><td style="border:1px solid #bbb;padding:6px;">${esc((o.services || []).join(', '))}</td></tr>
        <tr><td style="border:1px solid #bbb;padding:6px;"><strong>Стоимость</strong></td><td style="border:1px solid #bbb;padding:6px;"><strong>${rub(o.price)}</strong></td></tr>
      </table>
      <h3 style="margin:12px 0 6px;">Осмотр кузова при приёмке</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
        <tr><th style="border:1px solid #bbb;padding:6px;text-align:left;">Элемент</th><th style="border:1px solid #bbb;padding:6px;text-align:left;">Отметка</th></tr>
        ${rows || '<tr><td colspan="2" style="border:1px solid #bbb;padding:6px;">Видимых повреждений ЛКП при приёмке не зафиксировано</td></tr>'}
      </table>
      <div style="display:flex;justify-content:space-between;margin-top:36px;">
        <div>Сдал (Клиент): _______________________</div>
        <div>Принял (Мастер ${esc(o.masterName)}): _______________________</div>
      </div>
    `;
    window.print();
  }

  // ── Clients & VIP View ───────────────────────────────────────────────────
  function renderClients() {
    const grid = document.getElementById('vip-grid');
    grid.innerHTML = '';
    state.clients.forEach((c) => {
      const isDue = c.nextTouchDays <= 0;
      const card = document.createElement('article');
      card.className = 'panel client-card';
      card.innerHTML = `
        <div class="client-top">
          <div>
            <div class="client-name">${esc(c.name)}</div>
            <div class="client-car">${esc(c.car)} · <span class="mono">${esc(c.plate)}</span></div>
          </div>
          <span class="pill ${isDue ? 'pill-due' : 'pill-ok'}">${isDue ? 'Пора вернуть' : 'Через ' + c.nextTouchDays + ' дн.'}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--ink-2);">
          <span>LTV: <strong class="mono" style="color:var(--ink);">${rub(c.ltv)}</strong> (${c.visits} виз.)</span>
          <span class="mono">${esc(c.lastVisitDate)}</span>
        </div>
        <div style="font-size:12.5px;color:var(--muted);background:var(--surface-2);padding:8px 10px;border-radius:8px;border:1px solid var(--border);">
          ${esc(c.touchReason)}
        </div>
        <div class="ai-box" id="vip-msg-${esc(c.id)}" style="${c.lastMsg ? '' : 'display:none;'}">${esc(c.lastMsg || '')}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
          <button type="button" class="btn btn-primary btn-sm" data-gen="${esc(c.id)}">Сообщение возврата (AI)</button>
          <button type="button" class="btn btn-live btn-sm" data-tg="${esc(c.id)}">Черновик в TG</button>
          <button type="button" class="btn btn-ghost btn-sm" data-wa="${esc(c.id)}">WhatsApp</button>
        </div>
      `;

      card.querySelector('[data-gen]').onclick = async () => {
        const box = card.querySelector(`#vip-msg-${c.id}`);
        box.style.display = 'block';
        box.textContent = 'Подбираем деликатное сообщение для VIP-клиента...';
        const fallback = `${c.name.split(' ')[0]}, добрый день! С вами управляющий ${cfg.brand}.\n\nПосмотрели по истории обслуживания: на вашем ${c.car} делали «${c.lastService}» уже ${c.lastVisitDate}. Чтобы покрытие дальше держало сильный гидрофоб и не забивалось реагентами, рекомендуем заехать на плановую профилактику — для постоянных клиентов делаем комплексную мойку и обновление верхнего слоя за 3 часа.\n\nПодсказать свободное окно на этой неделе?`;
        const prompt = `Напиши деликатное короткое сообщение от управляющего премиальной детейлинг-студии "${cfg.brand}" постоянному VIP-клиенту ${c.name} (авто: ${c.car}). Последняя услуга: ${c.lastService} (${c.lastVisitDate}). Повод: ${c.touchReason}. Без навязчивости, 3 предложения.`;
        const msg = await callGemini(prompt, fallback);
        c.lastMsg = msg;
        saveState();
        box.textContent = msg;
        toast('Сообщение возврата готово');
      };

      card.querySelector('[data-tg]').onclick = async () => {
        const txt = c.lastMsg || `Напоминание по VIP: ${c.name} (${c.car}) — ${c.touchReason}`;
        if (cfg.tgToken && cfg.tgChat) {
          const r = await sendTelegram(`Возврат VIP (${c.name}, ${c.phone}):\n\n${txt}`);
          toast(r.ok ? 'Отправлено в Telegram' : 'Ошибка Telegram: ' + r.desc);
        } else {
          await copyToClipboard(txt);
          toast('Текст скопирован (подключите TG-бот для отправки)');
        }
      };

      card.querySelector('[data-wa]').onclick = () => {
        const digits = (c.phone || '').replace(/\D/g, '');
        const txt = c.lastMsg || `Добрый день, ${c.name.split(' ')[0]}! На связи ${cfg.brand}.`;
        window.open(`https://wa.me/${digits}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
      };

      grid.appendChild(card);
    });
  }

  // ── Calculator & 30s KP View ─────────────────────────────────────────────
  function renderCalculator() {
    const clsWrap = document.getElementById('calc-class-tabs');
    clsWrap.innerHTML = '';
    CALC_CLASSES.forEach((cl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'class-btn' + (cl.id === calcClassId ? ' active' : '');
      btn.innerHTML = `<div class="class-btn-title">${esc(cl.label)}</div><div class="class-btn-sub">${esc(cl.sub)}</div>`;
      btn.onclick = () => {
        calcClassId = cl.id;
        renderCalculator();
      };
      clsWrap.appendChild(btn);
    });

    const cl = CALC_CLASSES.find((x) => x.id === calcClassId) || CALC_CLASSES[0];
    const svcWrap = document.getElementById('calc-svc-list');
    svcWrap.innerHTML = '';

    let total = 0;
    let totalMeters = 0;
    let totalDays = 0;
    const picked = [];

    CALC_SERVICES.forEach((s) => {
      const price = Math.round((s.base * cl.mult) / 1000) * 1000;
      const isSel = calcSelected.has(s.id);
      if (isSel) {
        total += price;
        totalMeters += s.meters * (cl.mult > 1.15 ? 1.1 : 1);
        totalDays += s.days;
        picked.push({ ...s, price });
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'svc-item' + (isSel ? ' selected' : '');
      btn.innerHTML = `
        <div>
          <div class="svc-title">${esc(s.title)}</div>
          <div class="svc-meta">${esc(s.meta)}</div>
        </div>
        <div class="svc-price">${rub(price)}</div>
      `;
      btn.onclick = () => {
        if (calcSelected.has(s.id)) calcSelected.delete(s.id);
        else calcSelected.add(s.id);
        renderCalculator();
      };
      svcWrap.appendChild(btn);
    });

    const filmCost = Math.round(totalMeters * 4300);
    const masterPay = Math.round(total * 0.28);
    const margin = Math.max(0, total - filmCost - masterPay - 5000);
    const daysLabel = Math.max(1, Math.ceil(totalDays));

    document.getElementById('calc-total-price').textContent = rub(total);
    document.getElementById('calc-total-margin').textContent = rub(margin);
    document.getElementById('calc-film-info').textContent = `Расход плёнки: ${totalMeters.toFixed(1)} пог. м · Срок работ: ${daysLabel} дн.`;

    const carName = document.getElementById('calc-car-name').value.trim() || 'ваш автомобиль';
    const clientName = document.getElementById('calc-client-name').value.trim() || 'Добрый день';
    const lines = picked.map((p, i) => `${i + 1}. ${p.title} — ${rub(p.price)}`);
    const kp = [
      `${clientName}, подготовили расчёт для ${carName} в ${cfg.brand} (${cfg.city}):`,
      '',
      ...(lines.length ? lines : ['Выберите услуги слева, чтобы сформировать смету.']),
      '',
      `Итого: ${rub(total)}`,
      `Ориентировочный срок: ${daysLabel} дн.`,
      'В стоимость входит приёмка с осмотром ЛКП, фотоотчёт по этапам в мессенджер и контрольный осмотр через 14 дней.',
      '',
      'Подсказать ближайший свободный бокс?',
    ].join('\n');
    document.getElementById('calc-kp-text').textContent = kp;
  }

  // ── Analytics View ───────────────────────────────────────────────────────
  function renderAnalytics() {
    const totalRev = state.orders.reduce((s, o) => s + (Number(o.price) || 0), 0);
    const totalFilm = state.orders.reduce((s, o) => s + calcOrderEcon(o).filmCost, 0);
    const totalMasters = state.orders.reduce((s, o) => s + calcOrderEcon(o).masterPay, 0);
    const totalProfit = state.orders.reduce((s, o) => s + calcOrderEcon(o).profit, 0);

    document.getElementById('fin-kpi-grid').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Общая выручка</div><div class="kpi-value">${rub(totalRev)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Закупка плёнки</div><div class="kpi-value" style="color:var(--accent);">${rub(totalFilm)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Фонд оплаты мастерам</div><div class="kpi-value">${rub(totalMasters)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Чистая прибыль студии</div><div class="kpi-value" style="color:var(--live);">${rub(totalProfit)}</div></div>
    `;

    // By service group
    const groups = { 'Оклейка PPF': 0, 'Полировка': 0, 'Керамика': 0, 'Химчистка / Антихром': 0 };
    state.orders.forEach((o) => {
      const txt = (o.services || []).join(' ').toLowerCase();
      if (txt.includes('ppf') || txt.includes('оклейк') || txt.includes('полиуретан')) groups['Оклейка PPF'] += Number(o.price) || 0;
      else if (txt.includes('полиров')) groups['Полировка'] += Number(o.price) || 0;
      else if (txt.includes('керамик')) groups['Керамика'] += Number(o.price) || 0;
      else groups['Химчистка / Антихром'] += Number(o.price) || 0;
    });
    const maxG = Math.max(1, ...Object.values(groups));
    document.getElementById('fin-services-bars').innerHTML = Object.entries(groups)
      .map(([k, v]) => `
        <div class="bar-row">
          <div class="bar-row-top"><span>${esc(k)}</span><strong class="mono">${rub(v)}</strong></div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((v / maxG) * 100)}%"></div></div>
        </div>
      `).join('');

    // By master
    const byMaster = {};
    state.orders.forEach((o) => {
      const m = o.masterName || 'Не назначен';
      if (!byMaster[m]) byMaster[m] = { rev: 0, pay: 0, cnt: 0 };
      byMaster[m].rev += Number(o.price) || 0;
      byMaster[m].pay += calcOrderEcon(o).masterPay;
      byMaster[m].cnt += 1;
    });
    const maxM = Math.max(1, ...Object.values(byMaster).map((x) => x.rev));
    document.getElementById('fin-masters-bars').innerHTML = Object.entries(byMaster)
      .sort((a, b) => b[1].rev - a[1].rev)
      .map(([m, d]) => `
        <div class="bar-row">
          <div class="bar-row-top">
            <span>${esc(m)} (${d.cnt} авто)</span>
            <span class="mono"><strong>${rub(d.rev)}</strong> · выплата ${rub(d.pay)}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((d.rev / maxM) * 100)}%;background:var(--live);"></div></div>
        </div>
      `).join('');
  }

  // ── Integrations View ────────────────────────────────────────────────────
  function renderIntegrations() {
    document.getElementById('sql-preview').textContent = SQL_SCHEMA;
    document.getElementById('sb-url').value = cfg.sbUrl;
    document.getElementById('sb-key').value = cfg.sbKey;
    document.getElementById('tg-token').value = cfg.tgToken;
    document.getElementById('tg-chat').value = cfg.tgChat;
    document.getElementById('ai-key').value = cfg.aiKey;
    document.getElementById('ai-model').value = cfg.aiModel;
    document.getElementById('cfg-brand').value = cfg.brand;
    document.getElementById('cfg-city').value = cfg.city;

    const sbB = document.getElementById('sb-badge');
    sbB.textContent = cfg.sbConnected ? 'Cloud Live' : 'Локально';
    sbB.className = 'pill ' + (cfg.sbConnected ? 'pill-ok' : 'pill-vip');

    const tgB = document.getElementById('tg-badge');
    tgB.textContent = cfg.tgConnected ? 'Подключён' : 'Не подключён';
    tgB.className = 'pill ' + (cfg.tgConnected ? 'pill-ok' : 'pill-vip');

    const aiB = document.getElementById('ai-badge');
    aiB.textContent = cfg.aiConnected ? cfg.aiModel : 'Демо-генератор';
    aiB.className = 'pill ' + (cfg.aiConnected ? 'pill-ok' : 'pill-vip');
  }

  // ── Modals & Actions ─────────────────────────────────────────────────────
  function openNewOrderModal(preselectBay) {
    const form = document.getElementById('new-order-form');
    form.reset();
    if (preselectBay) form.elements.bayId.value = String(preselectBay);
    document.getElementById('new-order-modal').classList.add('open');
  }

  function closeNewOrderModal() {
    document.getElementById('new-order-modal').classList.remove('open');
  }

  function switchView(viewId) {
    activeView = viewId;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById('view-' + viewId).classList.add('active');
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.view === viewId));
    document.getElementById('sidebar').classList.remove('open');
    if (viewId === 'analytics') renderAnalytics();
    if (viewId === 'calc') renderCalculator();
    if (viewId === 'clients') renderClients();
    if (viewId === 'integrations') renderIntegrations();
  }

  function renderAll() {
    renderBrand();
    renderRoleUi();
    renderBayStrip();
    renderKpis();
    renderMasterFilter();
    renderKanban();
    renderClients();
    renderCalculator();
    renderAnalytics();
    renderIntegrations();
  }

  function init() {
    renderAll();

    // Role switcher (Владелец / Мастер)
    document.getElementById('role-owner').onclick = () => {
      currentRole = 'owner';
      renderAll();
      toast('Режим: Владелец студии (полный доступ)');
    };
    document.getElementById('role-master').onclick = () => {
      currentRole = 'master';
      renderAll();
      toast(`Режим мастера (${activeMasterName}) — маржа и телефоны клиентов скрыты`);
    };
    document.getElementById('active-master-select').onchange = (e) => {
      activeMasterName = e.target.value;
      renderAll();
    };

    // Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.onclick = () => switchView(btn.dataset.view);
    });
    document.getElementById('cloud-pill').onclick = () => switchView('integrations');
    document.getElementById('btn-mobile-menu').onclick = () => {
      document.getElementById('sidebar').classList.toggle('open');
    };

    // Search & filter
    document.getElementById('order-search').oninput = renderKanban;
    document.getElementById('master-filter').onchange = renderKanban;

    // New order modal
    document.getElementById('btn-new-order').onclick = () => openNewOrderModal();
    document.getElementById('btn-close-new-modal').onclick = closeNewOrderModal;
    document.getElementById('btn-cancel-new-modal').onclick = closeNewOrderModal;
    document.getElementById('new-order-form').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const bayId = fd.get('bayId') ? Number(fd.get('bayId')) : null;
      const imgs = ['assets/bmw-m4.jpg', 'assets/porsche-cayenne.jpg', 'assets/merc-g63.jpg', 'assets/audi-rs6.jpg'];
      const newOrder = {
        id: 'DT-' + String(Math.floor(2500 + Math.random() * 7000)),
        carModel: String(fd.get('carModel') || '').trim(),
        carPlate: String(fd.get('carPlate') || '').trim(),
        carColor: 'Уточнить при приёмке',
        carImage: imgs[state.orders.length % imgs.length],
        clientName: String(fd.get('clientName') || '').trim(),
        clientPhone: String(fd.get('clientPhone') || '').trim(),
        services: String(fd.get('services') || 'Детейлинг').split(',').map((s) => s.trim()).filter(Boolean),
        stage: bayId ? 'work' : 'new',
        bayId,
        masterName: String(fd.get('masterName') || 'Не назначен').trim(),
        price: Number(fd.get('price')) || 0,
        filmMeters: Number(fd.get('filmMeters')) || 0,
        filmCostPerM: 4300,
        consumablesCost: 6000,
        masterPct: 30,
        dueDate: 'Уточнить',
        source: 'CRM',
        notes: '',
        defects: {},
      };
      state.orders.unshift(newOrder);
      saveState();
      sbUpsertOrder(newOrder);
      closeNewOrderModal();
      renderAll();
      toast(`Авто ${newOrder.carModel} добавлено в воронку`);
    };

    // Simulate incoming Telegram Bot Lead
    document.getElementById('btn-sim-tg-lead').onclick = () => {
      const sample = {
        id: 'DT-' + String(Math.floor(2500 + Math.random() * 7000)),
        carModel: 'Porsche 911 Carrera S',
        carPlate: 'Новая заявка',
        carColor: 'GT Silver',
        carImage: 'assets/porsche-cayenne.jpg',
        clientName: 'Заявка из TG-бота',
        clientPhone: '+7 916 555-91-10',
        services: ['Полная оклейка PPF', 'Керамика'],
        stage: 'new',
        bayId: null,
        masterName: 'Не назначен',
        price: 280000,
        filmMeters: 16.5,
        filmCostPerM: 4600,
        consumablesCost: 8000,
        masterPct: 28,
        dueDate: 'Согласовать',
        source: 'Telegram Bot',
        notes: 'Пришло из Telegram: «Porsche 911, полная оклейка PPF + керамика, +79165559110»',
        defects: {},
      };
      state.orders.unshift(sample);
      saveState();
      sbUpsertOrder(sample);
      renderAll();
      toast('Прилетела новая заявка из Telegram-бота: Porsche 911');
    };

    // Daily report buttons
    ['btn-daily-tg-top', 'btn-daily-tg-side', 'btn-daily-tg-fin', 'btn-tg-report'].forEach((id) => {
      document.getElementById(id).onclick = triggerDailyReport;
    });

    // Calculator inputs & buttons
    ['calc-car-name', 'calc-client-name'].forEach((id) => {
      document.getElementById(id).oninput = renderCalculator;
    });
    document.getElementById('btn-calc-copy').onclick = async () => {
      await copyToClipboard(document.getElementById('calc-kp-text').textContent);
      toast('Готовое КП скопировано в буфер');
    };
    document.getElementById('btn-calc-to-order').onclick = () => {
      const cl = CALC_CLASSES.find((x) => x.id === calcClassId) || CALC_CLASSES[0];
      const picked = CALC_SERVICES.filter((s) => calcSelected.has(s.id));
      const total = picked.reduce((sum, s) => sum + Math.round((s.base * cl.mult) / 1000) * 1000, 0);
      const meters = picked.reduce((sum, s) => sum + s.meters * (cl.mult > 1.15 ? 1.1 : 1), 0);
      const order = {
        id: 'DT-' + String(Math.floor(2500 + Math.random() * 7000)),
        carModel: document.getElementById('calc-car-name').value.trim() || 'Авто из калькулятора',
        carPlate: 'Расчёт КП',
        carColor: cl.label,
        carImage: 'assets/bmw-m4.jpg',
        clientName: document.getElementById('calc-client-name').value.trim() || 'Клиент',
        clientPhone: '',
        services: picked.map((p) => p.title),
        stage: 'new',
        bayId: null,
        masterName: 'Не назначен',
        price: total,
        filmMeters: Number(meters.toFixed(1)),
        filmCostPerM: 4300,
        consumablesCost: 5000,
        masterPct: 28,
        dueDate: 'Ждёт подтверждения',
        source: 'Калькулятор КП',
        notes: 'Создано из быстрого калькулятора КП',
        defects: {},
      };
      state.orders.unshift(order);
      saveState();
      sbUpsertOrder(order);
      renderAll();
      switchView('pipeline');
      toast('Заявка из калькулятора добавлена в воронку');
    };

    // Integrations buttons
    document.getElementById('btn-copy-sql').onclick = async () => {
      await copyToClipboard(SQL_SCHEMA);
      toast('SQL-схема скопирована — вставьте в Supabase SQL Editor');
    };
    document.getElementById('btn-sb-connect').onclick = sbConnectAndSync;
    document.getElementById('btn-sb-disconnect').onclick = () => {
      cfg.sbConnected = false;
      saveCfg();
      renderAll();
      toast('Переключено на локальный режим');
    };

    document.getElementById('btn-tg-test').onclick = async () => {
      cfg.tgToken = document.getElementById('tg-token').value.trim();
      cfg.tgChat = document.getElementById('tg-chat').value.trim();
      if (!cfg.tgToken || !cfg.tgChat) {
        toast('Введите Bot Token и Chat ID');
        return;
      }
      const r = await sendTelegram(`${cfg.brand}: проверка связи Telegram-бота прошла успешно.`);
      if (r.ok) {
        cfg.tgConnected = true;
        saveCfg();
        renderAll();
        toast('Telegram-бот подключён — сообщение пришло в чат');
      } else {
        toast('Ошибка Telegram: ' + (r.desc || 'проверьте токен и нажмите /start в боте'));
      }
    };

    document.getElementById('btn-tg-webhook').onclick = async () => {
      const token = document.getElementById('tg-token').value.trim() || '<BOT_TOKEN>';
      const origin = window.location.origin.startsWith('http') ? window.location.origin : 'https://ВАШ-САЙТ.netlify.app';
      const setUrl = `https://api.telegram.org/bot${token}/setWebhook?url=${encodeURIComponent(origin + '/api/tg-webhook')}`;
      await copyToClipboard(setUrl);
      toast('Ссылка setWebhook скопирована — откройте её в новой вкладке');
    };

    document.getElementById('btn-ai-test').onclick = async () => {
      cfg.aiKey = document.getElementById('ai-key').value.trim();
      cfg.aiModel = document.getElementById('ai-model').value;
      if (!cfg.aiKey) {
        toast('Введите Gemini API Key');
        return;
      }
      const out = document.getElementById('ai-test-out');
      out.style.display = 'block';
      out.textContent = 'Проверяем подключение к ' + cfg.aiModel + '...';
      const txt = await callGemini(
        `Поздоровайся в 1 предложении как AI-ассистент детейлинг-студии "${cfg.brand}" и подтверди готовность генерировать отчёты клиентам и возвращать VIP.`,
        ''
      );
      if (txt) {
        cfg.aiConnected = true;
        saveCfg();
        out.textContent = txt;
        renderAll();
        toast('Gemini AI успешно подключён');
      } else {
        out.textContent = 'Не удалось получить ответ. Проверьте ключ или лимиты AI Studio.';
      }
    };

    // White-label brand & copy personalized demo URL
    const copyBrandUrl = async () => {
      const u = new URL(window.location.href);
      u.searchParams.delete('track');
      u.searchParams.set('brand', cfg.brand);
      u.searchParams.set('city', cfg.city);
      await copyToClipboard(u.toString());
      toast(`Ссылка для «${cfg.brand}» скопирована`);
    };

    document.getElementById('btn-save-brand').onclick = () => {
      cfg.brand = document.getElementById('cfg-brand').value.trim() || 'APEX Detailing';
      cfg.city = document.getElementById('cfg-city').value.trim() || 'Москва';
      saveCfg();
      renderAll();
      toast(`Бренд обновлён: ${cfg.brand}`);
    };
    document.getElementById('btn-copy-brand-url').onclick = copyBrandUrl;
    document.getElementById('btn-share-brand').onclick = copyBrandUrl;

    document.getElementById('btn-clear-demo').onclick = () => {
      state.orders = [];
      state.clients = [];
      saveState();
      renderAll();
      toast('Демо-данные очищены — можно начинать с нуля');
    };
    document.getElementById('btn-restore-demo').onclick = () => {
      state = {
        orders: structuredClone(DEFAULT_ORDERS),
        clients: structuredClone(DEFAULT_CLIENTS),
      };
      saveState();
      renderAll();
      toast('Демо-данные восстановлены');
    };

    // Backdrop close handlers
    document.getElementById('order-drawer-backdrop').onclick = (e) => {
      if (e.target.id === 'order-drawer-backdrop') closeOrderDrawer();
    };
    document.getElementById('new-order-modal').onclick = (e) => {
      if (e.target.id === 'new-order-modal') closeNewOrderModal();
    };
    document.getElementById('tracker-modal').onclick = (e) => {
      if (e.target.id === 'tracker-modal') document.getElementById('tracker-modal').classList.remove('open');
    };

    // Deep link to client car tracker (?track=DT-2418)
    const trackId = new URLSearchParams(window.location.search).get('track');
    if (trackId) {
      const target = state.orders.find((o) => o.id === trackId);
      if (target) openTrackerModal(target);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
