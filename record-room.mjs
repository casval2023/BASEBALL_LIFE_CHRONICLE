const key = 'baseball-life-record-room-v1';

export const recordLabels = {
  high: '高3能力指数', score: 'ピーク・最終能力指数', hits: 'プロ通算安打',
  homeRuns: 'プロ通算本塁打', wins: 'プロ通算勝利', strikeouts: 'プロ通算奪三振', titles: 'プロ獲得タイトル'
};

export function readRoom(storage) {
  const raw = storage.getItem(key);
  if (raw === null) return { records: {}, cards: [] };
  const room = JSON.parse(raw);
  if (!room?.records || Array.isArray(room.records) || typeof room.records !== 'object' || !Array.isArray(room.cards)) {
    throw new Error('Invalid record room data');
  }
  return room;
}

export const careerId = g => g.careerId || JSON.stringify([g.name, g.mode, g.position, g.rng, g.age, g.hsScore, g.stats]);

export function trackCareer(storage, g, data) {
  const room = readRoom(storage);
  const records = room.records[g.mode] ??= {};
  const metrics = { high: data.high, score: data.score };
  if (g.pro) {
    metrics.titles = g.pro.title;
    if (g.position === 'P') Object.assign(metrics, { wins: g.pro.wins, strikeouts: g.pro.strikeouts });
    else Object.assign(metrics, { hits: g.pro.hits, homeRuns: g.pro.hr });
  }
  let changed = false;
  const id = careerId(g);
  for (const [metric, value] of Object.entries(metrics)) {
    if (!Number.isFinite(value) || value < 0 || (g.pro && value === 0 && metric !== 'score' && metric !== 'high')) continue;
    if (records[metric] && records[metric].value >= value) continue;
    records[metric] = { id, name: g.name, position: data.position, value };
    changed = true;
  }
  if (changed) storage.setItem(key, JSON.stringify(room));
  return room;
}

export function saveCareerCard(storage, g, data) {
  const room = readRoom(storage);
  const id = careerId(g);
  if (room.cards.some(card => card.id === id)) return room;
  room.cards.unshift({ id, mode: g.mode, data });
  storage.setItem(key, JSON.stringify(room));
  return room;
}
