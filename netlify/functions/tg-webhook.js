// Netlify Function: Приём заявок из Telegram-бота прямо в Supabase / воронку CRM
// Настройте в Netlify -> Environment variables:
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (можно список через запятую), SUPABASE_URL, SUPABASE_ANON_KEY

export async function handler(event) {
  if (event.httpMethod === 'GET') {
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ ok: true, service: 'Detailing CRM Telegram Webhook' }),
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
  const allowedChats = (process.env.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const sbUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const sbKey = process.env.SUPABASE_ANON_KEY || '';

  let update;
  try {
    update = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: 'Invalid JSON' };
  }

  const msg = update.message || update.edited_message;
  if (!msg || !msg.text) {
    return { statusCode: 200, body: 'OK' };
  }

  const chatId = String(msg.chat?.id || '');
  const text = msg.text.trim();

  if (allowedChats.length > 0 && !allowedChats.includes(chatId)) {
    await sendTg(botToken, chatId, 'Доступ ограничен. Добавьте ваш Chat ID (' + chatId + ') в настройки CRM.');
    return { statusCode: 200, body: 'Unauthorized chat' };
  }

  if (text === '/start') {
    await sendTg(
      botToken,
      chatId,
      'Detailing CRM на связи.\n\nЧтобы создать заявку в воронке, отправьте сообщение в формате:\nPorsche Taycan, полная оклейка PPF, +79991234567, 240000'
    );
    return { statusCode: 200, body: 'OK' };
  }

  // Парсинг свободного текста мастера/менеджера
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  const phoneMatch = text.match(/(\+?\d[\d\s\-()]{9,16}\d)/);
  const priceMatch = text.match(/(\d{2,3}[\s]?\d{3})\b/);

  const carModel = parts[0] || text.slice(0, 48);
  const serviceText = parts[1] || 'Детейлинг / уточнить';
  const clientPhone = phoneMatch ? phoneMatch[1].trim() : '';
  const price = priceMatch ? Number(priceMatch[1].replace(/\s+/g, '')) : 0;
  const orderId = 'DT-' + String(Math.floor(1000 + Math.random() * 9000));

  const order = {
    id: orderId,
    car_model: carModel,
    car_plate: '',
    car_color: 'Уточнить',
    car_image: 'assets/porsche-cayenne.jpg',
    client_name: msg.from?.first_name ? 'Заявка от ' + msg.from.first_name : 'Заявка из Telegram',
    client_phone: clientPhone,
    services: [serviceText],
    stage: 'new',
    bay_id: null,
    master_name: 'Не назначен',
    price,
    film_meters: /ppf|пл[её]нк|оклейк/i.test(serviceText) ? 14 : 0,
    film_cost_per_m: 4200,
    consumables_cost: 3500,
    master_pct: 30,
    due_date: 'Уточнить',
    source: 'Telegram Bot',
    notes: 'Принято из Telegram: ' + text,
    defects: {},
  };

  let savedToCloud = false;
  if (sbUrl && sbKey) {
    try {
      const resp = await fetch(`${sbUrl}/rest/v1/detailing_orders`, {
        method: 'POST',
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(order),
      });
      savedToCloud = resp.ok;
    } catch {
      savedToCloud = false;
    }
  }

  const reply = [
    `Заявка #${orderId} принята в воронку.`,
    `Авто: ${carModel}`,
    `Услуга: ${serviceText}`,
    clientPhone ? `Телефон: ${clientPhone}` : null,
    price ? `Ориентир: ${price.toLocaleString('ru-RU')} ₽` : null,
    savedToCloud ? 'Синхронизировано с Supabase.' : 'Подключите SUPABASE_URL / SUPABASE_ANON_KEY в Netlify для автосохранения.',
  ]
    .filter(Boolean)
    .join('\n');

  await sendTg(botToken, chatId, reply);
  return { statusCode: 200, body: 'OK' };
}

async function sendTg(token, chatId, text) {
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
  } catch {
    // ignore
  }
}
