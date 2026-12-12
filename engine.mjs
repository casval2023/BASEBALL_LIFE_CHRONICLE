export const modes = {
  real: { label: 'リアル', draft: 1.79 },
  dream: { label: 'ドリーム', draft: 31.6 },
  custom: { label: 'カスタム', draft: 1.53 }
};
export const bands = [
  ['灰', 10, 0, 0], ['白', 42, 1, 2], ['青', 28, 3, 4],
  ['緑', 13, 5, 6], ['赤', 5, 7, 9], ['金', 1.7, 10, 13], ['虹', 0.3, 15, 20]
];
export const experimentLimit = 5;
const growthCeilings = [87, 90, 93, 96, 98, 100];
export const defaults = { minTalent: 1, onset: 12, streak: 60, weights: bands.map(band => band[1]) };
export const positions = {
  P: '投手', C: '捕手', '1B': '一塁手', '2B': '二塁手', '3B': '三塁手',
  SS: '遊撃手', LF: '左翼手', CF: '中堅手', RF: '右翼手'
};
export const fieldLabels = ['ミート', 'パワー', '走力', '肩力', '守備', '捕球', '選球眼'];
export const pitchLabels = ['球速', '制球', 'スタミナ', '変化球', '投球術'];
export const stageLabels = ['小学校', '中学校', '高校'];
export const jobs = { college: '大学', company: '社会人', independent: '独立リーグ', retire: '競技終了' };
export const teams = [
  { name: '地元', growth: 0, barrier: 0, tournament: 0.11 },
  { name: '中堅', growth: 0.35, barrier: 10, tournament: 0.23 },
  { name: '強豪', growth: 0.75, barrier: 22, tournament: 0.42 }
];
const talentWeights = [25, 30, 25, 13, 5, 2];
const types = ['早熟', '普通', '晩成'];
const proTeams = ['北浜フェニックス', '東央スカイラークス', '南都フォージ', '汐見ウェーブス',
  '西原ランナーズ', '青森ノーザンライツ', '京南スワローズ', '瀬戸ブルーフィンズ'];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export function random(g) {
  g.rng = (g.rng + 0x6D2B79F5) >>> 0;
  let t = Math.imul(g.rng ^ (g.rng >>> 15), g.rng | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (g, min, max) => min + Math.floor(random(g) * (max - min + 1));
function weighted(g, weights) {
  let n = random(g) * weights.reduce((sum, weight) => sum + weight, 0);
  for (let i = 0; i < weights.length; i++) {
    if ((n -= weights[i]) < 0) return i;
  }
  return weights.length - 1;
}
export const overall = stats => Math.round(10 * stats.reduce((a, b) => a + b, 0) / stats.length);
export const grade = year => year < 6 ? `小学${year + 1}年` : year < 9 ? `中学${year - 5}年` : `高校${year - 8}年`;
export const stageAt = year => year < 6 ? 0 : year < 9 ? 1 : 2;
export const labels = g => g.position === 'P' ? pitchLabels : fieldLabels;

export function start({ seed, name = '新人選手', position = 'SS', mode = 'real', settings = defaults, log = true }) {
  const g = {
    rng: seed >>> 0, balanceVersion: 5, name, position, mode, settings, log, year: 0, phase: 'school', tier: 0,
    schoolName: '', streak: 0, longest: 0, highlights: [], records: [], starter: false,
    hsStarts: 0, postYear: 0, age: 6, prime: null
  };
  g.talent = weighted(g, talentWeights.map((weight, i) => i + 1 < settings.minTalent ? 0 : weight)) + 1;
  g.type = weighted(g, [25, 50, 25]);
  g.stats = labels(g).map(() => between(g, 5, 13));
  g.aptitude = labels(g).map(() => between(g, -2, 2));
  return g;
}
export function highlight(g, title, detail) {
  if (g.log) g.highlights.push({ title, detail });
}
function pickGrowthBand(g, weights, tilt) {
  // A positive form or environment shifts the color odds separately for each ability.
  const adjusted = weights.map((weight, i) => weight * Math.max(0.20, 1 + tilt * (i - 2) / 2.4) * (i === 6 ? 1.32 : 1));
  return weighted(g, adjusted);
}

function grow(g, year, environment) {
  const cfg = g.settings;
  const growthCenter = [5, 8, 12][g.type];
  const nearPeak = Math.abs(year - growthCenter) <= 2;
  const previous = g.streak;
  g.streak = previous > 0
    ? (previous < 4 && random(g) < cfg.streak / 100 ? previous + 1 : 0)
    : (random(g) < Math.min(1, cfg.onset / 100 * (nearPeak ? 1.65 : 0.72)) ? 1 : 0);
  g.longest = Math.max(g.longest, g.streak);
  if (g.balanceVersion === 5) {
    const tilt = (g.talent - 2.5) * 0.10 + (nearPeak ? 0.12 : 0)
      + environment * 0.36 + g.streak * 0.09;
    const statBands = g.stats.map((_, i) => pickGrowthBand(g, cfg.weights, tilt + g.aptitude[i] * 0.06));
    const deltas = g.stats.map((stat, i) => {
      const [, , min, max] = bands[statBands[i]];
      const adjustment = (g.talent - 2.5) * 0.24 + (nearPeak ? 0.45 : 0)
        + environment + (g.streak ? 1.8 + g.streak * 0.45 : 0);
      const amount = between(g, min, max) + Math.floor(adjustment + random(g));
      return progressAbility(g, i, Math.max(0, amount), true) - stat;
    });
    g.stats = g.stats.map((stat, i) => stat + deltas[i]);
    return { band: Math.max(...statBands), statBands, deltas, streak: g.streak, previous };
  }
  const band = weighted(g, cfg.weights);
  const [, , min, max] = bands[band];
  const base = between(g, min, max);
  const deltas = g.stats.map((stat, i) => {
    const boost = (g.talent - 2.5) * 0.31 + (nearPeak ? 0.65 : 0)
      + environment + (g.streak ? 2 + 0.6 * g.streak : 0) + g.aptitude[i] * 0.33;
    return clamp(base + Math.floor(boost + random(g)) + between(g, -1, 1), 0, 100 - stat);
  });
  g.stats = g.stats.map((stat, i) => stat + deltas[i]);
  return { band, deltas, streak: g.streak, previous };
}
export function schoolOptions(g) {
  const score = overall(g.stats);
  const middle = g.phase === 'middle';
  const names = middle ? ['学校の野球部', '地域クラブ', '強豪クラブ'] : ['地元校', '中堅校', '強豪校'];
  const descriptions = ['出場機会をつかみやすい', '育成と出場機会のバランス', '育成に有利。レギュラー争いは厳しい'];
  return names.map((name, tier) => ({ tier, name, description: descriptions[tier],
    eligible: tier === 0 || score >= (middle ? [0, 255, 335] : [0, 370, 485])[tier] }));
}
export function chooseSchool(g, tier, name = '') {
  if (!['middle', 'high'].includes(g.phase) || !schoolOptions(g)[tier]?.eligible) return false;
  const choice = schoolOptions(g)[tier];
  g.tier = tier;
  g.schoolName = name || choice.name;
  highlight(g, g.phase === 'middle' ? '中学進学' : '高校進学', g.schoolName);
  g.phase = 'school';
  return true;
}
function summer(g, stage) {
  const score = overall(g.stats) / 10;
  const strong = teams[g.tier].tournament;
  const district = random(g) < clamp(strong + (score - [29, 43, 59][stage]) * 0.012, 0.04, 0.77);
  const national = district && random(g) < (stage === 2 ? [0.05, 0.09, 0.19][g.tier] : 0.09);
  const member = g.starter || random(g) < (g.tier === 2 ? 0.28 : 0.53);
  const advanced = national && random(g) < 0.28;
  const tournament = national ? (stage === 2 ? (advanced ? '甲子園8強' : '甲子園出場') : '全国大会出場')
    : district ? (random(g) < 0.25 ? '地区準優勝' : '地区大会8強') : '地区大会敗退';
  const status = g.starter ? 'レギュラー' : member ? '控え' : 'ベンチ外';
  const number = g.starter ? 1 + Object.keys(positions).indexOf(g.position) : member ? between(g, 10, 20) : null;
  const result = { stage, name: g.schoolName || '少年野球チーム', tournament, status, number, national };
  g.records.push(result);
  highlight(g, stage === 2 && national ? '甲子園' : '最後の夏', `${result.name} · ${tournament} · ${status}`);
  return result;
}
function draft(g, source) {
  const ability = overall(g.stats) / 10;
  const eligibility = clamp(Math.exp((ability - (source === '高校' ? 62 : 72)) / 13), 0.04, 6);
  const visibility = source === '高校'
    ? (g.starter ? 1.28 : g.hsStarts > 0 ? 0.74 : 0.38) * (g.records[2]?.national ? 1.6 : 1)
    : (g.starter ? 1.25 : 0.53);
  const base = source === '高校' ? 0.00076 : 0.00115;
  const balanceFactor = g.balanceVersion === 5 ? 1.37 : 1;
  if (random(g) >= Math.min(0.34, base * modes[g.mode].draft * visibility * eligibility * balanceFactor)) return false;
  const grade = random(g) + (ability - 70) / 90;
  g.draft = { source, year: g.age, round: grade > 0.97 ? '1位' : grade > 0.45 ? `${between(g, 2, 6)}位` : '育成指名',
    team: proTeams[between(g, 0, proTeams.length - 1)] };
  g.phase = 'pro';
  g.streak = 0;
  g.prime = [...g.stats];
  highlight(g, `ドラフト ${g.draft.round}`, g.draft.team);
  return true;
}
export function schoolYear(g) {
  if (g.phase !== 'school') return null;
  const year = g.year++;
  const stage = stageAt(year);
  g.age = 7 + year;
  const growth = grow(g, year, teams[g.tier].growth);
  const competition = [6, 26, 44][stage] + teams[g.tier].barrier + (stage === 2 ? [0, 3, 10][g.tier] : 0) + between(g, -12, 18);
  const score = overall(g.stats) / 10;
  g.starter = score >= competition;
  if (stage === 2 && g.starter) g.hsStarts++;
  if (growth.streak || growth.band >= 5) highlight(g, grade(year),
    growth.streak ? `成長期${growth.streak === 1 ? '突入' : ` ${growth.streak}年目`}` : `${bands[growth.band][0]}の成長`);
  const meet = [5, 8, 11].includes(year) ? summer(g, stage) : null;
  if (year === 5) g.phase = 'middle';
  if (year === 8) g.phase = 'high';
  if (year === 11) {
    g.hsScore = overall(g.stats);
    g.phase = 'graduate';
    draft(g, '高校');
  }
  return { ...growth, meet };
}
export function jobOptions(g) {
  const score = g.hsScore / 10;
  return [
    { id: 'college', label: jobs.college, description: '4年間。成長の時間を確保', eligible: score >= 48 },
    { id: 'company', label: jobs.company, description: '3年間。強い選手との競争', eligible: score >= 55 && g.hsStarts > 0 },
    { id: 'independent', label: jobs.independent, description: '3年間。実戦機会を得やすい', eligible: score >= 43 },
    { id: 'retire', label: jobs.retire, description: 'ここで競技生活を終える', eligible: true }
  ];
}
export function chooseJob(g, id) {
  if (g.phase !== 'graduate' || !jobOptions(g).some(job => job.id === id && job.eligible)) return false;
  g.path = id;
  g.phase = id === 'retire' ? 'done' : 'post';
  highlight(g, '高校卒業', jobs[id]);
  return true;
}
export function postYear(g) {
  if (g.phase !== 'post') return null;
  g.postYear++;
  g.age++;
  const growth = grow(g, g.age - 7, g.path === 'college' ? 0.35 : 0.1);
  const score = overall(g.stats) / 10;
  g.starter = score >= (g.path === 'independent' ? 54 : 64) + g.postYear * 2 + between(g, -9, 15);
  g.postStarts = (g.postStarts || 0) + Number(g.starter);
  const final = g.postYear >= (g.path === 'college' ? 4 : 3);
  if ((g.path !== 'college' && g.postYear >= 2) || final) draft(g, jobs[g.path]);
  if (final && g.phase === 'post') g.phase = 'done';
  return growth;
}
export function abilityCap(g, index) {
  return g.breakthrough?.axes.includes(index) ? 110 : 100;
}

export function progressAbility(g, index, amount, regularTraining = false) {
  const current = g.stats[index];
  const hardCap = abilityCap(g, index);
  if (g.balanceVersion !== 5 || amount <= 0) return clamp(current + amount, 0, hardCap);
  const successes = Math.min(experimentLimit, g.careerEvents?.successes || 0);
  const ceiling = hardCap - (100 - growthCeilings[successes]);
  const proportion = Math.max(0.35, 1 - Math.max(0, current - 71) * 0.037);
  const growth = regularTraining ? Math.max(1, Math.round(amount * proportion)) : amount;
  return Math.min(ceiling, current + growth);
}

export const abilityCeiling = g => 1000 + Math.round(100 * (g.breakthrough?.axes.length || 0) / g.stats.length);

function tryBreakthrough(g) {
  const p = g.pro;
  if (g.breakthrough || g.age > 32 || p.years < 2 || p.topYears === 0 || overall(g.stats) < (g.balanceVersion === 5 ? 815 : 865)) return null;
  const axes = g.stats.map((value, index) => ({ value, index }))
    .filter(stat => stat.value >= (g.balanceVersion === 5 ? 85 : 92))
    .sort((a, b) => b.value - a.value || g.aptitude[b.index] - g.aptitude[a.index])
    .slice(0, 2).map(stat => stat.index);
  if (!axes.length || random(g) >= 0.034 + g.talent * 0.007 + (g.type === 2 ? 0.017 : 0)) return null;
  g.breakthrough = { age: g.age, axes };
  for (const index of axes) g.stats[index] = progressAbility(g, index, between(g, 8, 12));
  highlight(g, '限界突破', `${g.age}歳 · ${axes.map(index => labels(g)[index]).join('・')}の上限が110に`);
  return g.breakthrough;
}

function retirement(g, ability, regular) {
  const p = g.pro;
  if (p.years < 2) return '';
  if (g.age >= 45) return 'ベテランとして現役を全う';
  const ageRisk = g.age < 30 ? 0 : g.age < 35 ? 0.045 : g.age < 38 ? 0.13 : 0.23;
  const lossOfRole = p.topYears === 0 ? 0.30 : 0.09 + Math.min(3, p.yearsWithoutTop) * 0.082;
  const skillProtection = clamp((ability - 70) / 25, 0, 1);
  const performanceRisk = (regular ? 0.017 : lossOfRole) * (1 - skillProtection * 0.87);
  if (random(g) >= ageRisk + performanceRisk) return '';
  if (g.age >= 35 && (regular || ability >= 80)) return 'キャリアに区切り';
  if (p.yearsWithoutTop >= 2 || !p.topYears) return '一軍での出場機会が限られた';
  if (!regular && ability < 85) return '出場機会の減少';
  return '本人の決断';
}

export function proYear(g) {
  if (g.phase !== 'pro') return null;
  g.age++;
  if (!g.pro) g.pro = { years: 0, topYears: 0, regularYears: 0, games: 0, hits: 0, hr: 0, wins: 0, strikeouts: 0, title: 0, bestYear: 0 };
  const p = g.pro;
  p.years++;
  const aging = g.age <= 26 ? 2 : g.age <= 31 ? 0 : g.age <= 35 ? -1 : g.age <= 39 ? -2 : -4;
  const lateGrowth = g.type === 2 && g.age >= 24 && g.age <= 29 ? 1 : 0;
  g.stats = g.stats.map((_, i) => progressAbility(g, i, aging + lateGrowth + between(g, -3, 3), true));
  const breakthrough = tryBreakthrough(g);
  if (!g.prime || overall(g.stats) > overall(g.prime)) g.prime = [...g.stats];
  const ability = overall(g.stats) / 10;
  const merit = ability + between(g, -11, 12) + Math.min(6, p.years)
    + (p.regularYears >= 2 ? 7 : p.topYears > 0 ? 3 : 0)
    - (g.draft.round === '育成指名' && !p.topYears ? 4 : 0);
  const firstTeam = merit >= (g.balanceVersion === 5 ? 76 : 81);
  const regular = firstTeam && (merit >= (g.balanceVersion === 5 ? 94 : 100)
    || (ability >= (g.balanceVersion === 5 ? 86 : 92) && p.regularYears > 0));
  const pitcher = g.position === 'P';
  const games = firstTeam ? (regular
    ? (pitcher ? between(g, 23, 33) : between(g, ability >= 92 ? 118 : 90, 143))
    : (pitcher ? between(g, 2, 19) : between(g, 7, 82))) : 0;
  p.topYears += Number(firstTeam);
  p.regularYears += Number(regular);
  p.yearsWithoutTop = firstTeam ? 0 : (p.yearsWithoutTop || 0) + 1;
  p.games += games;
  if (pitcher) {
    p.wins += Math.round(games * (regular ? clamp((ability - 48) / 93, 0.3, 0.66) : 0.24) * (0.80 + random(g) * 0.42));
    p.strikeouts += Math.round(games * (regular ? (3.5 + g.stats[0] / 34 + g.stats[3] / 57) : 2.6) * (0.81 + random(g) * 0.4));
  } else {
    const hitsPerGame = regular ? clamp(0.8 + (g.stats[0] - 60) / 54, 0.8, 1.56) : 0.34 + g.stats[0] / 255;
    const homeRunsPerGame = 0.045 + Math.max(0, g.stats[1] - 60) / 135;
    p.hits += Math.round(games * hitsPerGame * (0.85 + random(g) * 0.31));
    p.hr += Math.round(games * homeRunsPerGame * (regular ? 1 : 0.72) * (0.70 + random(g) * 0.60));
  }
  p.bestYear = Math.max(p.bestYear, games);
  const award = regular && merit >= (g.balanceVersion === 5 ? 105 : 108) && random(g) < clamp((merit - 101) / 125, 0.04, 0.31);
  if (award) p.title++;
  if (firstTeam && p.topYears === 1) highlight(g, '一軍デビュー', `${g.age}歳`);
  if (regular && p.regularYears === 1) highlight(g, '一軍レギュラー', `${g.age}歳 · ${games}${pitcher ? '登板' : '試合'}`);
  if (award) highlight(g, 'タイトル獲得', `${g.age}歳`);
  const reason = breakthrough ? '' : retirement(g, ability, regular);
  if (reason) {
    g.phase = 'done';
    g.retirementReason = reason;
  }
  return { firstTeam, regular, award, games, age: g.age, breakthrough };
}
export function titleOf(g, humor = true) {
  if (g.pro?.title >= 3) return '球界の至宝';
  if (g.pro?.title) return 'タイトルホルダー';
  if (g.pro?.regularYears >= 3) return '一軍の屋台骨';
  if (g.draft && !g.hsStarts && g.path) return '遅れてきた天才';
  if (g.pro?.topYears) return g.draft.round === '育成指名' ? '育成の星' : '夢をつかんだ選手';
  if (g.draft) return humor && g.position === 'P' ? 'ブルペンのエース' : 'プロの扉を開いた選手';
  if (g.records[2]?.national && g.records[2]?.number) return '甲子園の夏を知る選手';
  if (!g.hsStarts && g.postStarts) return '遅咲きのレギュラー';
  if (humor && g.talent >= 5 && !g.hsStarts) return '素質だけは一流';
  if (humor && g.longest >= 3 && !g.hsStarts) return '練習場の怪物';
  if (humor && g.records[2]?.status === '控え') return '永遠の二番手';
  if (g.hsStarts >= 2) return '地元の英雄';
  return '野球を愛した選手';
}
export const talentType = g => types[g.type];
