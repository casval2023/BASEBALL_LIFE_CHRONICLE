import fs from 'node:fs';
import { start, schoolYear, schoolOptions, chooseSchool, chooseJob, jobOptions, postYear, proYear, random } from './engine.mjs';

const total = Number(process.argv[2] || 500000);
const distribution = {};
const reports = {};
for (const [mode, offset] of [['real', 0], ['dream', 0x521978ac]]) {
  const hist = Array(1001).fill(0);
  const career = { college: 0, company: 0, independent: 0, retiredAfterHigh: 0, koshienBench: 0,
    districtRegular: [0, 0, 0], districtTotal: [0, 0, 0], pro: 0, draft: {}, noTop: 0, regular: 0,
    award: 0, lateDraft: 0, yearsPro: 0, agePro: 0, gamesPro: 0, hitsBatters: 0, proBatters: 0,
    winsPitchers: 0, proPitchers: 0, retirement: {}, highScoreSum: 0 };
  for (let i = 0; i < total; i++) {
    const policy = { rng: (i ^ offset ^ 0xa110bb93) >>> 0 };
    const g = start({ seed: (i ^ offset) >>> 0, mode, position: random(policy) < 0.28 ? 'P' : 'SS', log: false });
    while (g.phase !== 'done') {
      if (g.phase === 'school') schoolYear(g);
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
      } else if (g.phase === 'post') postYear(g);
      else if (g.phase === 'pro') proYear(g);
      if (g.age > 43) throw Error('Unexpected retirement age');
    }
    if (g.records.length !== 3 || g.hsScore < 0 || g.hsScore > 1000) throw Error('Invalid school career');
    if (g.stats.some(s => s < 0 || s > 100)) throw Error('Invalid ability');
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
  let higher = 0;
  distribution[mode] = hist.map(() => 0);
  for (let score = 1000; score >= 0; score--) {
    distribution[mode][score] = higher;
    higher += hist[score];
  }
  reports[mode] = career;
}
console.log(JSON.stringify({ total, ...reports }, null, 2));
if (process.argv.includes('--write')) {
  fs.writeFileSync('ranking.mjs', `export const cohortSize = ${total};\nexport const higherScores = ${JSON.stringify(distribution)};\n`);
  fs.writeFileSync('simulation-results.json', JSON.stringify({ total, ...reports }, null, 2) + '\n');
}
