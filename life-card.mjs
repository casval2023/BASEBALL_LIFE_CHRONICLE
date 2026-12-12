import { careerPhoto, photoAsset } from './cinema.mjs?v=06';
import { experimentHistory } from './career-events.mjs?v=06';
import { cohortSize, higherScores, proCohort, higherProPeaks, legacyRanking } from './ranking.mjs?v=06';
import { labels, overall, positions, modes, jobs, talentType, titleOf, stageLabels, abilityCeiling } from './engine.mjs?v=06';

const format = value => value.toLocaleString('ja-JP');
export function resultData(g, humor) {
  const stats = g.prime || g.stats;
  const legacy = g.balanceVersion !== 5;
  const benchmark = legacy && legacyRanking ? legacyRanking : { higherScores, higherProPeaks, proCohort };
  const rank = benchmark.higherScores[g.mode]?.[g.hsScore];
  const rankNumber = rank === undefined ? null : Math.min(cohortSize, rank + 1);
  const p = g.pro;
  const score = overall(stats);
  const proRank = benchmark.higherProPeaks[g.mode]?.[score];
  const peakRank = proRank === undefined ? null : Math.min(benchmark.proCohort[g.mode], proRank + 1);
  const breakthrough = g.breakthrough
    ? `限界突破 ${g.breakthrough.age}歳 · ${g.breakthrough.axes.map(index => labels(g)[index]).join('・')}` : '';
  const careerNotes = [breakthrough, g.longest ? `成長期 最長${g.longest}年` : ''].filter(Boolean).join(' / ');
  const amateur = g.path && g.path !== 'retire'
    ? `${jobs[g.path]}${g.postYear}年 · レギュラー${g.postStarts || 0}年`
    : (g.draft ? '高校から直接プロへ' : '高校で競技終了');
  const proStats = p ? (g.position === 'P'
    ? `${p.games}登板 / ${p.wins}勝 / ${p.strikeouts}奪三振`
    : `${p.games}試合 / ${p.hits}安打 / ${p.hr}本塁打`) : '—';
  const forms = experimentHistory(g);
  const form = forms.filter(item => item.kind !== 'doctor').at(-1);
  const doctor = forms.find(item => item.kind === 'doctor');
  const outcomes = { success: '成功', failure: '失敗', pass: '見送り' };
  const formSummary = Object.entries(outcomes).map(([value, label]) =>
    `${label}${forms.filter(item => item.kind !== 'doctor' && item.outcome === value).length}回`).join(' / ');
  const rows = [
    ...g.records.map(r => [stageLabels[r.stage], `${r.name} · ${r.tournament}`, `${r.status}${r.number ? ` / 背番号 ${r.number}` : ''}`]),
    ['卒業後', amateur],
    ['ドラフト', g.draft ? `${g.draft.year}歳・${g.draft.source}から${g.draft.round} / ${g.draft.team}` : '指名なし'],
    ['プロ通算', proStats, p ? `在籍 ${p.years}年 / 一軍 ${p.topYears}年（レギュラー ${p.regularYears}年） / タイトル ${p.title}回` : ''],
    ...(form ? [['フォーム実験', `${formSummary}`, `最後は${form.age}歳で${outcomes[form.outcome]}${form.detail ? ' · ' + form.detail : ''}`]] : []),
    ...(doctor ? [['ミライ博士', `${doctor.age}歳で${outcomes[doctor.outcome]}`, doctor.detail]] : []),
    ['競技引退', [`${g.age}歳 / 素質 ${g.talent} / ${talentType(g)}`, g.retirementReason].filter(Boolean).join(' / '), careerNotes]
  ];
  return {
    name: g.name, title: titleOf(g, humor), position: positions[g.position], mode: modes[g.mode].label,
    stats, statLabels: labels(g), score, ceiling: abilityCeiling(g), radarMax: g.breakthrough ? 110 : 100, peak: Boolean(g.prime), pro: Boolean(g.draft),
    high: g.hsScore, rank: rank === undefined ? 'カスタムは順位集計対象外' : `${format(cohortSize)}人中 ${format(rankNumber)}位`,
    peakRank, peakCohort: benchmark.proCohort[g.mode], legacy,
    rankNumber,
    career: g.draft ? g.draft.team : g.path && g.path !== 'retire' ? jobs[g.path] : g.records[2]?.name,
    age: g.age, photo: careerPhoto(g),
    rows
  };
}

export const cardSizeFor = data => ({ width: 720, height: 1250 + (data.rows.length - 7) * 62 });

const font = '"Noto Sans CJK JP","Hiragino Sans","Yu Gothic",sans-serif';
const colors = {
  dark: '#21182b', paper: '#fcf7ef', line: '#ddd1d5', ink: '#32253a', soft: '#65596d'
};

function loadPhoto(src) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function coverPhoto(ctx, photo, frame, width, height) {
  const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const photoWidth = photo.naturalWidth * scale;
  const photoHeight = photo.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.drawImage(photo, (width - photoWidth) * frame.x, (height - photoHeight) * frame.y, photoWidth, photoHeight);
  ctx.restore();
}

function print(ctx, value, x, y, size, color, weight = 600, width) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  if (width) ctx.fillText(value, x, y, width);
  else ctx.fillText(value, x, y);
}

function drawBanner(ctx, data, photo, frame, width, accent) {
  const height = 314;
  ctx.fillStyle = colors.dark;
  ctx.fillRect(0, 0, width, height);
  if (photo) coverPhoto(ctx, photo, frame, width, height);
  const shade = ctx.createLinearGradient(0, 0, width, 0);
  shade.addColorStop(0, '#1d1526f5');
  shade.addColorStop(0.48, '#1d1526ba');
  shade.addColorStop(0.81, '#1d152623');
  shade.addColorStop(1, '#1d152644');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  const fade = ctx.createLinearGradient(0, height - 105, 0, height);
  fade.addColorStop(0, '#1d152600');
  fade.addColorStop(1, '#1d1526d9');
  ctx.fillStyle = fade;
  ctx.fillRect(0, height - 105, width, 105);
  ctx.fillStyle = accent;
  ctx.fillRect(0, height - 6, width, 6);

  print(ctx, '野球人生 CHRONICLE', 34, 44, 23, '#fff3e0', 900);
  print(ctx, data.title, 34, 147, 49, accent, 900, 442);
  print(ctx, data.name, 37, 205, 38, '#fff8ed', 800, 405);
  print(ctx, `${data.position}  /  ${data.career || '少年野球'}`, 38, 244, 22, '#fffaf2', 750, 405);
  print(ctx, `${data.mode}　${data.age}歳で引退${data.legacy ? ' · 旧ルール換算' : ''}`, 38, 279, 20, '#f1deed', 700, 405);
}

function drawMetrics(ctx, data, accent) {
  ctx.fillStyle = colors.dark;
  ctx.fillRect(28, 334, 664, 151);
  ctx.fillStyle = '#624f6d';
  ctx.fillRect(343, 352, 1, 110);
  print(ctx, data.peak ? 'ピーク能力指数' : '最終能力指数', 48, 370, 22, '#eee1ed', 700);
  print(ctx, String(data.score), 47, 433, 64, accent, 900, 169);
  const scoreWidth = Math.min(169, ctx.measureText(String(data.score)).width);
  print(ctx, ` / ${format(data.ceiling)}`, 49 + scoreWidth, 431, 21, '#eee1ed', 700, 100);
  const highLine = data.rankNumber === null ? `高3時点 ${data.high}`
    : `高3 ${data.high} · ${format(data.rankNumber)}位 / ${format(cohortSize)}人`;
  print(ctx, highLine, 48, 464, 18, '#eee1ed', 700, 277);
  const rank = data.pro ? data.peakRank : data.rankNumber;
  print(ctx, data.pro ? 'プロ内ピーク順位' : 'ゲーム内同世代順位（高3）', 365, 370, 20, '#eee1ed', 700, 307);
  if (rank === null) {
    print(ctx, '集計対象外', 365, 429, 38, accent, 900, 307);
    print(ctx, data.mode, 365, 464, 20, '#eee1ed', 700);
  } else {
    print(ctx, `${format(rank)}位`, 365, 433, 58, accent, 900, 300);
    const group = data.pro ? `同モードのプロ入り ${format(data.peakCohort)}人中` : `高3時点・${format(cohortSize)}人のシミュレーション`;
    print(ctx, group, 365, 464, 19, '#eee1ed', 700, 306);
  }
}

function drawRadar(ctx, data) {
  const { stats, statLabels } = data;
  const radius = 85;
  function polygon(values, stroke, fill) {
    ctx.beginPath();
    values.forEach((value, index) => {
      const angle = index * 2 * Math.PI / stats.length - Math.PI / 2;
      const x = 153 + Math.cos(angle) * radius * value / data.radarMax;
      const y = 620 + Math.sin(angle) * radius * value / data.radarMax;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.stroke();
  }

  print(ctx, '能力の内訳', 36, 521, 24, colors.ink, 850);
  if (data.radarMax > 100) print(ctx, '外周110', 172, 520, 16, colors.soft, 700);
  for (const fraction of [.25, .5, .75, 1]) polygon(stats.map(() => data.radarMax * fraction), '#dfd2df');
  polygon(stats, '#734376', '#ad76b48a');
  ctx.fillStyle = '#b387b4';
  ctx.fillRect(143, 618, 20, 3);
  ctx.fillRect(151, 610, 3, 20);

  const offset = stats.length === 5 ? 27 : 0;
  statLabels.forEach((label, index) => {
    const y = 549 + offset + index * 24;
    print(ctx, label, 284, y, 18, colors.ink, 700, 130);
    ctx.fillStyle = '#eadfee';
    ctx.fillRect(425, y - 9, 199, 6);
    ctx.fillStyle = '#97659c';
    ctx.fillRect(425, y - 9, 199 * stats[index] / data.radarMax, 6);
    ctx.textAlign = 'right';
    print(ctx, String(stats[index]), 680, y, 20, colors.ink, 850);
    ctx.textAlign = 'left';
  });
}

export async function drawCard(canvas, data) {
  const { width, height } = cardSizeFor(data);
  canvas.width = width;
  canvas.height = height;
  const frame = photoAsset(data.photo);
  const photo = await loadPhoto(frame.src);
  const ctx = canvas.getContext('2d');
  const accent = data.pro ? '#ffdc9a' : data.photo === 'ballpark' ? '#b9e5e0' : '#f1d7fc';
  ctx.fillStyle = colors.paper;
  ctx.fillRect(0, 0, width, height);
  drawBanner(ctx, data, photo, frame, width, accent);
  drawMetrics(ctx, data, accent);
  drawRadar(ctx, data);

  print(ctx, '選手の歩み', 36, 751, 24, colors.ink, 850);
  data.rows.forEach(([label, line, extra], i) => {
    const y = 772 + i * 62;
    ctx.fillStyle = i % 2 ? '#f6eef3' : '#f0e6ee';
    ctx.fillRect(28, y, 664, 60);
    ctx.fillStyle = colors.line;
    ctx.fillRect(28, y, 4, 60);
    print(ctx, label, 44, y + 27, 19, colors.soft, 800, 105);
    print(ctx, line, 153, y + 27, 21, colors.ink, 790, 522);
    if (extra) print(ctx, extra, 153, y + 49, 17, colors.soft, 650, 522);
  });
  print(ctx, '架空のゲーム結果です。名前と実際の能力・才能に関係はありません。', 32, height - 21, 15, colors.soft, 650, 656);
}
