import fs from 'node:fs';
import { start, schoolOptions, chooseSchool, chooseJob, jobOptions, random, overall, abilityCap } from './engine.mjs';
import { experimentHistory, playDevelopmentSeason, playProSeason, resolveExperiment } from './career-events.mjs';

const total = Number(process.argv[2] || 40000);
const distribution = {};
const reports = {};
const proDistribution = {};
const proCohortSize = {};

function higherCounts(hist) {
  let cumulative = 0;
  return hist.slice().reverse().map(count => {
    const higher = cumulative;
    cumulative += count;
    return higher;
  }).reverse();
}
for (const [mode, offset] of [['real', 0], ['dream', 0x521978ac]]) {
  const hist = Array(1001).fill(0);
  const peaks = Array(1101).fill(0);
  const career = { college: 0, company: 0, independent: 0, retiredAfterHigh: 0, koshienBench: 0,
    districtRegular: [0, 0, 0], districtTotal: [0, 0, 0], pro: 0, draft: {}, noTop: 0, regular: 0,
    award: 0, lateDraft: 0, yearsPro: 0, agePro: 0, gamesPro: 0, hitsBatters: 0, proBatters: 0,
    winsPitchers: 0, proPitchers: 0, retirement: {}, highScoreSum: 0, peak950: 0, peak950Under30: 0, peak950Age: 0, peak950Years: 0, peak950Games: 0, breakthroughs: 0, over1000: 0, offers: 0, accepted: 0, successful: 0, doctorOffers: 0, doctorAccepted: 0, doctorSuccessful: 0, trainingEvents: 0, fiveSuccesses: 0, capped: 0, maxPeak: 0, goldYears: 0, rainbowYears: 0, goldCareers: 0, rainbowCareers: 0, streakCareers: 0 };
  for (let i = 0; i < total; i++) {
    const policy = { rng: (i ^ offset ^ 0xa110bb93) >>> 0 };
    const g = start({ seed: (i ^ offset) >>> 0, mode, position: random(policy) < 0.28 ? 'P' : 'SS', log: false });
    let gold = 0, rainbow = 0;
    while (g.phase !== 'done') {
      if (g.careerEvents?.pending) resolveExperiment(g, ((i ^ g.age) & 1) === 0);
      else if (g.phase === 'school' || g.phase === 'post') {
        const school = g.phase === 'school';
        const growth = playDevelopmentSeason(g);
        if (school && growth.statBands) {
          gold += Number(growth.statBands.includes(5));
          rainbow += Number(growth.statBands.includes(6));
        }
      }
      else if (g.phase === 'middle' || g.phase === 'high') {
        const options = schoolOptions(g);
        const roll = random(policy);
        const tier = roll < 0.29 && options[2].eligible ? 2 : roll < 0.64 && options[1].eligible ? 1 : 0;
        chooseSchool(g, tier);
      } else if (g.phase === 'graduate') {
        const [college, company, independent] = jobOptions(g);
        const roll = random(policy);
        if (roll < 0.28 && college.eligible) chooseJob(g, 'college');
        else if (roll >= 0.28 && roll < 0.335 && company.eligible) chooseJob(g, 'company');
        else if (roll >= 0.335 && roll < 0.395 && independent.eligible) chooseJob(g, 'independent');
        else chooseJob(g, 'retire');
      } else if (g.phase === 'pro') playProSeason(g);
      if (g.age > 45) throw Error('Unexpected retirement age');
    }
    if (g.records.length !== 3 || g.hsScore < 0 || g.hsScore > 1000) throw Error('Invalid school career');
    if (g.stats.some((s, i) => s < 0 || s > abilityCap(g, i))) throw Error('Invalid ability');
    const forms = experimentHistory(g);
    const doctors = forms.filter(form => form.kind === 'doctor');
    career.doctorOffers += doctors.length;
    career.doctorAccepted += doctors.filter(form => form.outcome !== 'pass').length;
    career.doctorSuccessful += doctors.filter(form => form.outcome === 'success').length;
    career.offers += Number(forms.length > 0);
    career.accepted += forms.filter(form => form.outcome !== 'pass').length;
    career.successful += forms.filter(form => form.outcome === 'success').length;
    const successes = g.careerEvents?.successes || 0;
    career.fiveSuccesses += Number(successes === 5);
    const capped = (g.prime || g.stats).some((stat, index) => stat === abilityCap(g, index));
    career.capped += Number(capped);
    if (forms.length - doctors.length > 5 || doctors.length > 1 || (capped && successes < 5)) throw Error('Unexpected ability ceiling or experiment count');
    career.goldYears += gold;
    career.rainbowYears += rainbow;
    career.goldCareers += Number(gold > 0);
    career.rainbowCareers += Number(rainbow > 0);
    career.streakCareers += Number(g.longest > 0);
    career.trainingEvents += g.careerEvents?.trainingCount || 0;
    hist[g.hsScore]++;
    career.highScoreSum += g.hsScore;
    career.districtTotal[g.tier]++;
    if (g.records[2].status === 'レギュラー') career.districtRegular[g.tier]++;
    if (g.records[2].national && g.records[2].number) career.koshienBench++;
    if (g.path === 'retire') career.retiredAfterHigh++;
    else if (g.path) career[g.path]++;
    career.retirement[g.age] = (career.retirement[g.age] || 0) + 1;
    if (!g.pro) continue;
    const p = g.pro;
    if (!g.draft || p.regularYears > p.topYears || p.topYears > p.years) throw Error('Invalid pro resume');
    career.pro++;
    const peak = overall(g.prime);
    peaks[peak]++;
    career.maxPeak = Math.max(career.maxPeak,peak);
    if (peak >= 950) {
      career.peak950++;
      career.peak950Under30 += Number(g.age < 30);
      career.peak950Age += g.age;
      career.peak950Years += p.years;
      career.peak950Games += p.games;
    }
    if (g.breakthrough) career.breakthroughs++;
    if (peak > 1000) career.over1000++;
    career.draft[g.draft.source] = (career.draft[g.draft.source] || 0) + 1;
    if (!g.hsStarts && g.path) career.lateDraft++;
    if (!p.topYears) career.noTop++;
    if (p.regularYears >= 3) career.regular++;
    if (p.title) career.award++;
    career.yearsPro += p.years;
    career.agePro += g.age;
    career.gamesPro += p.games;
    if (g.position === 'P') {
      career.proPitchers++;
      career.winsPitchers += p.wins;
    } else {
      career.proBatters++;
      career.hitsBatters += p.hits;
    }
  }
  distribution[mode] = higherCounts(hist);
  proDistribution[mode] = higherCounts(peaks);
  proCohortSize[mode] = career.pro;
  reports[mode] = career;
}
console.log(JSON.stringify({ total, ...reports }, null, 2));
if (process.argv.includes('--write')) {
  const previous = await import('./ranking.mjs');
  const legacy = previous.legacyRanking || previous;
  const legacySize = legacy.cohortSize;
  const legacyRanking = { cohortSize: total, higherScores: {}, proCohort: {}, higherProPeaks: {} };
  // Legacy results keep their own percentile reference, normalized to the visible cohort size.
  for (const mode of ['real','dream']) {
    const oldProSize = legacy.proCohort[mode];
    const newProSize = Math.max(1, Math.round(oldProSize * total / legacySize));
    legacyRanking.higherScores[mode] = legacy.higherScores[mode].map(n => Math.round(n * total / legacySize));
    legacyRanking.proCohort[mode] = newProSize;
    legacyRanking.higherProPeaks[mode] = legacy.higherProPeaks[mode].map(n => Math.round(n * newProSize / oldProSize));
  }
  fs.writeFileSync('ranking.mjs', [
    `export const cohortSize = ${total};`,
    `export const higherScores = ${JSON.stringify(distribution)};`,
    `export const proCohort = ${JSON.stringify(proCohortSize)};`,
    `export const higherProPeaks = ${JSON.stringify(proDistribution)};`,
    `export const legacyRanking = ${JSON.stringify(legacyRanking)};`,
    ''
  ].join('\n'));
  fs.writeFileSync('simulation-results.json', JSON.stringify({ total, ...reports }, null, 2) + '\n');
}
