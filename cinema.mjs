import { bands, jobs, labels, stageAt } from './engine.mjs?v=06';

export const effectModes = [
  ['intense', 'ドパガキモード'],
  ['standard', '標準'],
  ['off', 'OFF']
];

export function presentationSettings(saved) {
  return {
    effects: effectModes.some(([id]) => id === saved?.effects) ? saved.effects : 'intense',
    sound: saved?.sound === undefined ? true : Boolean(saved.sound),
    humor: saved?.humor === undefined ? true : Boolean(saved.humor)
  };
}

const photoFocus = {
  sandlot: [0.65, 0.50],
  junior: [0.64, 0.48],
  summer: [0.67, 0.53],
  ballpark: [0.55, 0.53],
  'dr-mirai': [0.73, 0.42],
  continuation: [0.71, 0.49],
  'late-season': [0.65, 0.51],
  draft: [0.66, 0.42],
  'pro-batter': [0.65, 0.42],
  'pro-pitcher': [0.65, 0.42],
  farewell: [0.62, 0.55]
};

export function photoAsset(key) {
  const [x, y] = photoFocus[key];
  return { src: new URL(`./photo-${key}.webp`, import.meta.url).href, x, y };
}

export function careerPhoto(g) {
  if (g.draft) return g.position === 'P' ? 'pro-pitcher' : 'pro-batter';
  if (g.records[2]?.national && g.records[2]?.number) return 'ballpark';
  if (g.path && g.path !== 'retire') return 'late-season';
  return 'farewell';
}

function schoolPhoto(stage) {
  return ['sandlot', 'junior', 'summer'][stage];
}

function stagePhoto(g) {
  if (g.phase === 'pro') return careerPhoto(g);
  if (g.phase === 'post') return 'late-season';
  return schoolPhoto(stageAt(Math.min(11, g.year)));
}

function growthNotes(g, last) {
  const streak = last.streak === 1 ? '成長期突入' : last.streak > 1 ? `成長期継続 · ${last.streak}年目` : '';
  const band = `${bands[last.band][0]}の成長`;
  const maxDelta = Math.max(...last.deltas);
  const boost = maxDelta > 0 ? `${labels(g)[last.deltas.indexOf(maxDelta)]} +${maxDelta}` : '能力の上昇なし';
  return { streak, band, boost };
}

function meetNotes(meet) {
  return meet ? [meet.tournament, `${meet.status}${meet.number ? ` #${meet.number}` : ''}`] : [];
}

const join = (...items) => items.filter(Boolean).join(' / ');

export function seasonMoment(g, last) {
  if (g.phase === 'done') {
    const summary = [
      `${g.age}歳で競技生活に幕`,
      g.pro?.title ? `タイトル ${g.pro.title}回` : '',
      g.pro?.topYears ? `一軍出場 ${g.pro.topYears}年` : '',
      g.retirementReason
    ];
    if (last?.band !== undefined) {
      const { streak, band } = growthNotes(g, last);
      summary.push(streak || band);
    }
    return { kind: 'retirement', photo: 'farewell', title: '最後のユニフォーム', detail: join(...summary), impact: 2 };
  }
  if (g.phase === 'pro' && !g.pro) {
    const growth = last?.band === undefined ? {} : growthNotes(g, last);
    return { kind: 'draft', photo: 'draft', title: `ドラフト ${g.draft.round}`,
      detail: join(g.draft.team, last?.meet?.tournament, growth.streak, last?.band >= 5 ? growth.band : ''), impact: 3 };
  }
  if (g.careerEvents?.pending) {
    const doctor = g.careerEvents.pending.kind === 'doctor';
    return { kind: doctor ? 'mirai-offer' : 'experiment-offer', photo: doctor ? 'dr-mirai' : 'continuation',
      title: doctor ? 'ミライ博士の改造' : '新フォーム実験',
      detail: join(doctor ? '「キミの可能性、ワシに預けてみないか？」' : 'フォーム研究室からの提案',
        last?.band >= 5 ? `${bands[last.band][0]}の成長` : '', last?.streak ? '成長期' : ''), impact: 3 };
  }
  if (last?.careerEvent) {
    const event = last.careerEvent;
    return { ...event, photo: event.kind === 'training-event' ? stagePhoto(g) : event.experiment === 'doctor' ? 'dr-mirai' : 'continuation',
      impact: event.kind === 'experiment-success' || event.kind === 'experiment-failure' ? 3 : 1 };
  }
  if (last?.arrival) {
    return { kind: 'arrival', photo: stagePhoto(g), title: last.arrival,
      detail: g.phase === 'post' ? jobs[g.path] : g.schoolName, impact: 1 };
  }
  if (last?.band !== undefined) {
    const { streak, band, boost } = growthNotes(g, last);
    const meet = last.meet;
    const basePhoto = meet ? schoolPhoto(meet.stage) : stagePhoto(g);
    if (meet?.national) {
      return { kind: 'tournament', photo: 'ballpark', title: meet.tournament,
        detail: join(meetNotes(meet)[1], streak, last.band >= 5 ? band : '', boost), impact: 3 };
    }
    if (last.band >= 5) {
      return { kind: last.band === 6 ? 'rainbow' : 'gold', photo: 'continuation', title: band,
        detail: join(streak, boost, ...meetNotes(meet)), impact: 3 };
    }
    if (streak) {
      return { kind: 'streak', photo: 'continuation', title: streak,
        detail: join(band, boost, ...meetNotes(meet)), impact: last.streak > 1 ? 3 : 2 };
    }
    if (meet) {
      return { kind: 'summer', photo: basePhoto, title: meet.tournament,
        detail: join(meetNotes(meet)[1], band, boost), impact: 2 };
    }
    return { kind: last.previous ? 'streak-end' : 'growth', photo: basePhoto, title: band,
      detail: join(last.previous ? '成長期終了' : '', boost, g.starter ? 'レギュラー' : '出場争い'), impact: 0 };
  }
  if (last?.breakthrough) {
    const { axes, age } = last.breakthrough;
    return { kind: 'breakthrough', photo: careerPhoto(g), title: '限界突破',
      detail: `${age}歳 · ${axes.map(index => labels(g)[index]).join('・')}の上限が110に`, impact: 3 };
  }
  if (last?.games !== undefined) {
    const debut = last.firstTeam && g.pro.topYears === 1;
    const title = last.award ? 'タイトル獲得' : debut ? '一軍デビュー' : last.regular ? '一軍レギュラー'
      : last.firstTeam ? '一軍で出場' : '二軍で研鑽';
    const games = last.games ? `${last.games}${g.position === 'P' ? '登板' : '試合'}` : '一軍出場なし';
    return { kind: last.award ? 'award' : 'pro', photo: careerPhoto(g), title,
      detail: join(`プロ${g.pro.years}年目`, games), impact: last.award ? 3 : debut ? 2 : 1 };
  }
  return { kind: 'opening', photo: stagePhoto(g), title: '野球人生、開幕', detail: '小学1年', impact: 0 };
}

export function animationDelay(effects, moment, reducedMotion) {
  if (effects === 'off' || reducedMotion) return 0;
  if (moment.kind === 'retirement') return effects === 'intense' ? 1350 : 680;
  if (effects === 'standard') return moment.impact > 1 ? 360 : 180;
  return [315, 420, 630, 860][moment.impact];
}
