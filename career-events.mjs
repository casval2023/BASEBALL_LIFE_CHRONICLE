import { experimentLimit, highlight, labels, overall, postYear, progressAbility, proYear, random, schoolYear } from './engine.mjs?v=06';

const experiments = {
  form: { title: '新フォーム実験', successChance: 0.45, gain: [3, 12], loss: [2, 10] },
  doctor: { title: 'ミライ博士の改造', successChance: 0.35, gain: [12, 22], loss: [8, 17] }
};
export const experimentKind = g => g.careerEvents?.pending?.kind === 'doctor' ? 'doctor' : 'form';
export const experimentFor = g => experiments[experimentKind(g)];
const training = [
  { title: '先輩との居残り練習', field: [0, 4], pitch: [1, 2] },
  { title: '合同練習に呼ばれた', field: [1, 2], pitch: [0, 3] }
];

export function experimentHistory(g) {
  const events = g.careerEvents;
  return events?.experiments || (events?.experiment ? [events.experiment] : []);
}

export const formExperimentCount = g => experimentHistory(g).filter(record => record.kind !== 'doctor').length;
export const maxExperiments = g => g.balanceVersion === 5 ? experimentLimit : 1;

function adjust(g, indices, amount) {
  const deltas = g.stats.map((stat, index) => indices.includes(index)
    ? progressAbility(g, index, amount) - stat : 0);
  g.stats = g.stats.map((stat, index) => stat + deltas[index]);
  return deltas;
}

function eventDraw(g, chance, doctorChance = 0) {
  // Event draws are independent of the career RNG and are serialized with the save.
  g.careerEvents ??= { rng: (g.rng ^ 0x49a61bc3) >>> 0, trainingCount: 0 };
  const events = g.careerEvents;
  const draw = random(events);
  if (draw < doctorChance && !experimentHistory(g).some(record => record.kind === 'doctor')) {
    events.pending = { age: g.age, kind: 'doctor' };
  } else if (draw >= doctorChance && draw < doctorChance + chance && formExperimentCount(g) < maxExperiments(g)) {
    events.pending = { age: g.age, kind: 'form' };
  }
  return draw;
}

export function playDevelopmentSeason(g) {
  if (g.careerEvents?.pending || (g.phase !== 'school' && g.phase !== 'post')) return null;
  const growth = g.phase === 'school' ? schoolYear(g) : postYear(g);
  const newRules = g.balanceVersion === 5;
  const eligible = (g.phase === 'school' && [7, 8, 10, 11].includes(g.year))
    || (g.phase === 'post' && g.postYear <= 2);
  if (!eligible || (!newRules && (growth.streak || growth.band >= 5))) return growth;
  const chance = newRules ? 0.12 : 0.10;
  const doctorChance = newRules && g.age >= 17 ? 0.018 : 0;
  const draw = eventDraw(g, chance, doctorChance) - doctorChance;
  const events = g.careerEvents;
  if (events.pending || events.trainingCount >= 2 || draw < chance || draw >= chance + 0.12) return growth;

  const type = training[draw < chance + 0.06 ? 0 : 1];
  const indices = g.position === 'P' ? type.pitch : type.field;
  const deltas = adjust(g, indices, 3);
  if (!deltas.some(Boolean)) return growth;
  events.trainingCount++;
  const detail = indices.filter(index => deltas[index]).map(index => `${labels(g)[index]} +${deltas[index]}`).join(' / ');
  highlight(g, type.title, `${g.age}歳 · ${detail}`);
  return { ...growth, deltas: growth.deltas.map((delta, index) => delta + deltas[index]),
    careerEvent: { kind: 'training-event', title: type.title, detail } };
}

export function playProSeason(g) {
  if (g.careerEvents?.pending) return null;
  const season = proYear(g);
  if (g.balanceVersion === 5 && g.phase === 'pro' && g.pro.years >= 2 && g.age <= 34
    && g.pro.topYears && !season.breakthrough && !season.award) eventDraw(g, 0.24, g.age <= 31 ? 0.026 : 0);
  return season;
}

export function resolveExperiment(g, accept) {
  const events = g.careerEvents;
  if (!events?.pending || typeof accept !== 'boolean') return null;
  const { age } = events.pending;
  const kind = experimentKind(g);
  const experiment = experimentFor(g);
  delete events.pending;
  events.experiments ??= experimentHistory(g);

  if (!accept) {
    events.experiments.push({ age, kind, outcome: 'pass' });
    highlight(g, `${experiment.title}を見送り`, `${age}歳`);
    return { careerEvent: { kind: 'experiment-pass', title: '今のフォームで続ける', detail: `${experiment.title}を見送った`, experiment: kind } };
  }

  const success = random(events) < experiment.successChance;
  if (success) events.successes = Math.min(experimentLimit, (events.successes || 0) + 1);
  const [min, max] = success ? experiment.gain : experiment.loss;
  const before = overall(g.stats);
  const deltas = g.stats.map((stat, i) => {
    const amount = min + Math.floor(random(events) * (max - min + 1));
    return progressAbility(g, i, success ? amount : -amount) - stat;
  });
  g.stats = g.stats.map((stat, index) => stat + deltas[index]);
  const title = `${kind === 'doctor' ? 'ミライ式改造' : 'フォーム実験'}、${success ? '大成功！' : '失敗'}`;
  const change = overall(g.stats) - before;
  const detail = `能力指数 ${change > 0 ? '+' : ''}${change}`;
  events.experiments.push({ age, kind, outcome: success ? 'success' : 'failure', detail });
  if (g.phase === 'pro' && g.prime && overall(g.stats) > overall(g.prime)) g.prime = [...g.stats];
  highlight(g, title, `${age}歳 · ${detail}`);
  return { deltas, careerEvent: { kind: success ? 'experiment-success' : 'experiment-failure', title, detail, experiment: kind } };
}
