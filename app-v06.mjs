import {
  modes, bands, defaults, positions, start, grade, labels, overall, schoolOptions, chooseSchool,
  chooseJob, jobOptions, jobs, abilityCeiling, abilityCap
} from './engine.mjs?v=06';
import { experimentFor, experimentKind, formExperimentCount, maxExperiments, playDevelopmentSeason, playProSeason, resolveExperiment } from './career-events.mjs?v=06';
import { schoolGroups } from './schools.mjs';
import { resultData, drawCard, cardSizeFor } from './life-card.mjs?v=06';
import { animationDelay, effectModes, photoAsset, presentationSettings, seasonMoment } from './cinema.mjs?v=06';
import { enableSound, muteSound, playCue } from './sound.mjs?v=06';

import { careerId, readRoom, recordLabels, saveCareerCard, trackCareer } from './record-room.mjs?v=06';

const $ = id => document.getElementById(id);
const app = $('app');
const room = $('record-room');
const recordOpen = $('record-open');
// Use the original key so V01 careers can resume after the PWA updates.
const key = 'baseball-life-chronicle-v01';
const escape = value => String(value ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const option = (value, label, selected = false) =>
  `<option value="${escape(value)}" ${selected ? 'selected' : ''}>${escape(label)}</option>`;
const effectOptions = current => effectModes.map(([value, name]) => option(value, name, value === current)).join('');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

let g = null;
let last = null;
let prefs = presentationSettings();
let pending = null;
let roomMode = 'real';
let playScroll = 0;

function save() {
  try { localStorage.setItem(key, JSON.stringify({ g, prefs, last })); }
  catch { /* Play still works in restricted browser sessions. */ }
}

function restore() {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    if (!stored) return;
    prefs = presentationSettings(stored.prefs);
    g = stored.g || null;
    last = stored.last || null;
  } catch { /* A missing or invalid session starts at registration. */ }
}

function updateSetupSummary(effects) {
  $('setup-effect-label').textContent = effectModes.find(([value]) => value === effects)[1];
}

function setup() {
  app.replaceChildren($('setup').content.cloneNode(true));
  const form = $('config');
  $('positions').innerHTML = Object.entries(positions).map(([value, label]) => option(value, label)).join('');
  form.elements.position.value = 'SS';
  form.elements.effects.innerHTML = effectOptions(prefs.effects);
  form.elements.sound.checked = prefs.sound;
  form.elements.humor.checked = prefs.humor;
  updateSetupSummary(prefs.effects);
  $('weights').innerHTML = bands.map(([label, weight], i) =>
    `<label>${label}<input name="w${i}" type="number" min="0" max="100" step="0.1" value="${weight}" required disabled></label>`).join('');
  form.addEventListener('input', () => form.elements.w0.setCustomValidity(''));
  form.addEventListener('change', event => {
    if (event.target.name === 'mode') {
      const enabled = form.elements.mode.value === 'custom';
      $('custom').hidden = !enabled;
      $('custom').querySelectorAll('input').forEach(input => { input.disabled = !enabled; });
    }
    updateSetupSummary(form.elements.effects.value);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(form);
    const mode = values.get('mode');
    let settings = defaults;
    if (mode === 'custom') {
      const weights = bands.map((_, i) => Number(values.get(`w${i}`)));
      if (!weights.some(weight => weight > 0)) {
        form.elements.w0.setCustomValidity('合計が0より大きくなるように設定してください。');
        form.elements.w0.reportValidity();
        return;
      }
      settings = { minTalent: Number(values.get('talent')), onset: Number(values.get('onset')), streak: Number(values.get('streak')), weights };
    }
    const [seed, first, given] = crypto.getRandomValues(new Uint32Array(3));
    const names = ['桐島', '藤野', '小谷', '川瀬', '西原', '篠宮'];
    const givenNames = ['湊', '悠真', '蓮', '颯太', '直樹', '陸'];
    const name = values.get('name').trim() || `${names[first % names.length]} ${givenNames[given % givenNames.length]}`;
    g = start({ seed, name, position: values.get('position'), mode, settings });
    g.careerId = [seed, first, given].map(part => part.toString(16).padStart(8, '0')).join('');
    prefs = { effects: values.get('effects'), sound: values.has('sound'), humor: values.has('humor') };
    last = null;
    if (soundOn()) enableSound();
    save();
    render(true, prefs.effects !== 'off');
  });
}

const soundOn = () => prefs.sound && prefs.effects !== 'off' && !document.hidden;

function momentMarkup(moment, reveal = false, period = '') {
  const frame = photoAsset(moment.photo);
  return `<div id="live" role="status" class="moment${reveal ? ' moment-reveal' : ''}" data-kind="${moment.kind}" data-impact="${moment.impact}">
    <img class="moment-image" src="${frame.src}" style="object-position:${frame.x * 100}% ${frame.y * 100}%" alt="" decoding="async">
    <div class="moment-tint" aria-hidden="true"></div>
    <div class="moment-sweep" aria-hidden="true"></div>
    <div class="moment-copy">${period ? `<span class="moment-period">${escape(period)}</span>` : ''}
      <strong>${escape(moment.title)}</strong><small>${escape(moment.detail)}</small>
    </div></div>`;
}

function openCutscene(moment, period, duration) {
  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') return null;
  const frame = photoAsset(moment.photo);
  const sparks = Array.from({ length: moment.kind === 'experiment-suspense' ? 0 : 25 }, (_, i) =>
    `<i style="--x:${(i * 41 + 7) % 100}%;--drift:${(i % 7 - 3) * 22}px;--lag:${i * 29 % 440}ms"></i>`).join('');
  dialog.className = 'career-cutscene';
  dialog.dataset.kind = moment.kind;
  dialog.style.setProperty('--cutscene-duration', `${duration}ms`);
  dialog.setAttribute('aria-labelledby', 'cutscene-title');
  dialog.innerHTML = `<img class="cutscene-image" src="${frame.src}" alt="" style="object-position:${frame.x * 100}% ${frame.y * 100}%">
    <div class="cutscene-streaks" aria-hidden="true"></div>
    <div class="cutscene-sparks" aria-hidden="true">${sparks}</div>
    <div class="cutscene-copy">
      ${period ? `<span>${escape(period)}</span>` : ''}
      <h2 id="cutscene-title">${escape(moment.title)}</h2>
      <p>${escape(moment.detail)}</p>
    </div>
    <button type="button" class="cutscene-skip">演出をスキップ</button>
    <div class="cutscene-timer" aria-hidden="true"></div>`;
  dialog.querySelector('button').onclick = () => finishPresentation(true);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    finishPresentation(true);
  });
  app.append(dialog);
  dialog.showModal();
  return dialog;
}

function finishPresentation(skipped = false) {
  if (!pending) return;
  const { timer, moment, focus, dialog, after } = pending;
  pending = null;
  clearTimeout(timer);
  dialog?.close();
  dialog?.remove();
  if (skipped) muteSound();
  if (after) return after(skipped);
  if (!skipped && !dialog && moment.kind !== 'retirement' && soundOn()) playCue(moment.kind, prefs.effects);
  render(focus || g.phase === 'done', !skipped);
}

function advance(action, period = '') {
  if (pending) return;
  const update = action();
  if (!update) return;
  last = { ...update, period };
  save();
  const moment = seasonMoment(g, last);
  const delay = animationDelay(prefs.effects, moment, reduceMotion.matches);
  const audible = soundOn();
  if (audible) enableSound();

  if (!delay) {
    if (audible) playCue(moment.kind, prefs.effects);
    render(true);
    return;
  }
  const focus = $('controls').contains(document.activeElement);
  if (prefs.effects === 'intense' && moment.impact === 3) {
    const duration = moment.kind === 'experiment-offer' || moment.kind === 'mirai-offer' ? 1450 : 1800;
    const dialog = openCutscene(moment, period, duration);
    if (dialog) {
      if (audible) playCue(moment.kind, prefs.effects);
      pending = { focus, moment, dialog, timer: setTimeout(finishPresentation, duration) };
      return;
    }
  }
  if (moment.kind === 'retirement') {
    $('live').outerHTML = momentMarkup(moment, true);
    if (audible) playCue('retirement', prefs.effects);
  } else {
    const live = $('live');
    live.classList.remove('moment-reveal');
    live.classList.add('moment-rolling');
    live.dataset.kind = 'rolling';
    live.querySelector('.moment-copy').innerHTML =
      `<strong>${last.arrival ? '新しいシーズンへ' : '今季の記録を集計中'}</strong>
      ${last.arrival ? '' : '<div class="rolling-track" aria-hidden="true"></div>'}`;
    if (audible) playCue('roll', prefs.effects);
  }

  $('controls').innerHTML = '<button id="skip" class="secondary skip" type="button">演出をスキップ</button>';
  $('skip').onclick = () => finishPresentation(true);
  if (focus) $('skip').focus({ preventScroll: true });

  pending = { focus, moment, timer: setTimeout(finishPresentation, delay) };
}

function highlights() {
  if (!g.highlights.length) return '';
  return `<details class="summary"><summary>選手年表</summary>${g.highlights.slice().reverse().map(event =>
    `<div class="result-row"><strong>${escape(event.title)}</strong><span>${escape(event.detail)}</span></div>`).join('')}</details>`;
}

function updateSchoolSelector() {
  const region = $('region');
  const school = $('school-name');
  const previous = school.value;
  school.innerHTML = option('', '架空校名（校種のみ）') + schoolGroups[Number(region.value)].slice(1).map(name => option(name, name)).join('');
  if ([...school.options].some(item => item.value === previous)) school.value = previous;
}

function renderSchoolChoices(box) {
  const high = g.phase === 'high';
  box.innerHTML = `<h3>${high ? '高校の進学先を選ぶ' : '中学の所属先を選ぶ'}</h3>
  ${high ? `<details class="preferences"><summary>実名高校を使う（任意）</summary><div class="split">
    <label>都道府県<select id="region">${schoolGroups.map(([region], i) => option(i, region)).join('')}</select></label>
    <label>学校名<select id="school-name"></select></label></div>
    <p class="notice">校種は下から選びます。実名は表示に使用し、能力や結果はゲーム内の演算で決まります。</p></details>` : ''}
  ${schoolOptions(g).map(c => `<button class="choice" data-tier="${c.tier}" ${c.eligible ? '' : 'disabled'}>${c.name}<small>${c.eligible ? c.description : '現在の能力では選べません'}</small></button>`).join('')}`;
  if (high) {
    $('region').onchange = updateSchoolSelector;
    updateSchoolSelector();
  }
  box.querySelectorAll('[data-tier]').forEach(button => { button.onclick = () => advance(() => {
    if (!chooseSchool(g, Number(button.dataset.tier), $('school-name')?.value || '')) return null;
    return { arrival: high ? '高校野球、始動' : '中学野球、始動' };
  }); });
}

function renderJobChoices(box) {
  box.innerHTML = '<h3>高校卒業後の進路</h3>' + jobOptions(g).map(job =>
    `<button class="choice" data-job="${job.id}" ${job.eligible ? '' : 'disabled'}>${job.label}<small>${job.eligible ? job.description : '進路条件に届きませんでした'}</small></button>`).join('');
  box.querySelectorAll('[data-job]').forEach(button => { button.onclick = () => advance(() => {
    if (!chooseJob(g, button.dataset.job)) return null;
    return { arrival: '次の舞台へ' };
  }); });
}

function finishTrial(skipped = false) {
  const update = resolveExperiment(g, true);
  if (!update) return;
  last = update;
  save();
  const moment = seasonMoment(g, last);
  const animate = !skipped && prefs.effects !== 'off' && !reduceMotion.matches;
  if (animate && soundOn()) playCue(moment.kind, prefs.effects);
  if (animate && prefs.effects === 'intense' && moment.kind === 'experiment-success') {
    const duration = 1650;
    const dialog = openCutscene(moment, '', duration);
    if (dialog) {
      pending = { focus: true, moment, dialog, timer: setTimeout(finishPresentation, duration) };
      return;
    }
  }
  render(true, animate && moment.kind === 'experiment-success');
}

function presentTrial() {
  if (prefs.effects === 'off' || reduceMotion.matches) return finishTrial(true);
  const doctor = experimentKind(g) === 'doctor';
  const moment = { kind: 'experiment-suspense', photo: doctor ? 'dr-mirai' : 'continuation',
    title: '計測中…', detail: '新しいフォームの動きを測定しています。', impact: 2 };
  const duration = prefs.effects === 'intense' ? 1450 : 950;
  const dialog = prefs.effects === 'intense' ? openCutscene(moment, '', duration) : null;
  pending = { focus: true, moment, dialog, after: finishTrial, timer: setTimeout(finishPresentation, duration) };
  if (soundOn()) {
    enableSound();
    playCue('suspense', prefs.effects);
  }
  if (!dialog) {
    $('live').outerHTML = momentMarkup(moment, true);
    $('controls').innerHTML = '<button id="skip" class="secondary skip" type="button">演出をスキップ</button>';
    $('skip').onclick = () => finishPresentation(true);
    $('skip').focus({ preventScroll: true });
  }
}

function renderExperimentChoice(box) {
  const doctor = experimentKind(g) === 'doctor';
  const experiment = experimentFor(g);
  const chance = Math.round(experiment.successChance * 100);
  const limit = maxExperiments(g);
  box.innerHTML = `<div class="experiment-choice">
    <h3>${doctor ? 'ミライ博士の改造を受ける？' : '新フォームを試す？'}
      <small>${doctor ? '一生に一度' : `${formExperimentCount(g) + 1}回目 / 最大${limit}回`}</small></h3>
    <p>${doctor ? '博士が、投げ方や打ち方を作り直す極秘プログラムを提案した。' : 'フォーム研究室から、思い切ったフォーム改造を持ちかけられた。'}</p>
    <p>成功${chance}%で各能力 +${experiment.gain.join('〜')}、失敗${100 - chance}%で各能力 −${experiment.loss.join('〜')}（項目ごとに抽選、伸ばせる範囲内）</p>
    ${limit > 1 ? '<p>改造の成功が重なると、到達できる能力の上限が広がります。</p>' : ''}
    <button id="try-experiment" class="primary">${doctor ? '改造を受ける' : '実験を受ける'}</button>
    <button id="pass-experiment" class="secondary">見送る</button>
  </div>`;
  $('try-experiment').onclick = () => {
    if (pending || g.careerEvents.pending.started) return;
    g.careerEvents.pending.started = true;
    save();
    presentTrial();
  };
  $('pass-experiment').onclick = () => advance(() => resolveExperiment(g, false));
}

function choices() {
  const box = $('controls');
  if (g.careerEvents?.pending) return renderExperimentChoice(box);
  if (g.phase === 'middle' || g.phase === 'high') return renderSchoolChoices(box);
  if (g.phase === 'graduate') return renderJobChoices(box);

  let period, action;
  if (g.phase === 'school') {
    period = grade(g.year);
    action = () => playDevelopmentSeason(g);
  } else if (g.phase === 'post') {
    period = `${jobs[g.path]} ${g.postYear + 1}年目`;
    action = () => playDevelopmentSeason(g);
  } else {
    period = `プロ${(g.pro?.years || 0) + 1}年目`;
    action = () => playProSeason(g);
  }
  box.innerHTML = `<button id="advance" class="primary">${period}を抽選</button>
    ${g.phase === 'pro' && g.pro ? '<button id="finish-career" class="secondary">まとめて進む（イベント・引退まで）</button>' : ''}`;
  $('advance').onclick = () => advance(action, period);
  if ($('finish-career')) $('finish-career').onclick = () => advance(() => {
    let season;
    while (g.phase === 'pro') {
      season = playProSeason(g);
      if (season.breakthrough || g.careerEvents?.pending) break;
    }
    return season;
  });
}

function bindPlaySettings() {
  const effectSelect = $('play-effects');
  const soundButton = $('play-sound');
  const update = () => {
    app.dataset.effects = prefs.effects;
    soundButton.disabled = prefs.effects === 'off';
    soundButton.textContent = `効果音 ${prefs.sound && !soundButton.disabled ? 'ON' : 'OFF'}`;
    soundButton.setAttribute('aria-pressed', String(prefs.sound && !soundButton.disabled));
  };
  update();
  effectSelect.onchange = () => {
    prefs.effects = effectSelect.value;
    if (prefs.effects === 'off') muteSound();
    save();
    if (pending) finishPresentation(true);
    else update();
  };
  soundButton.onclick = () => {
    prefs.sound = !prefs.sound;
    if (soundOn()) enableSound();
    else muteSound();
    update();
    save();
  };
}

function render(focus = false, reveal = false) {
  app.dataset.effects = prefs.effects;
  if (!g) return setup();
  if (g.phase === 'done') return result(focus, reveal);
  const phases = { pro: 'プロ野球', post: jobs[g.path], middle: '中学進学', high: '高校進学', graduate: '高校卒業' };
  const title = phases[g.phase] || grade(g.year);
  const team = g.phase === 'pro' ? g.draft.team : g.phase === 'post' ? jobs[g.path] : g.schoolName || '少年野球チーム';
  const moment = seasonMoment(g, last);
  app.innerHTML = `<section class="scoreboard"><div class="strip"><span>${title}</span><span>${modes[g.mode].label}</span></div>
    <h1 id="player" tabindex="-1">${escape(g.name)}</h1><p>${positions[g.position]} · ${escape(team)}</p>
    <div class="innings" role="img" aria-label="高校卒業まで12年中${g.year}年終了">${Array.from({ length: 12 }, (_, i) =>
      `<i class="${i < g.year ? 'filled' : ''}"></i>`).join('')}</div></section>
    ${momentMarkup(moment, reveal, last?.period)}
    <section class="paper season">
      <h3>能力指数 <strong>${overall(g.stats)}</strong> <small>/ ${abilityCeiling(g).toLocaleString('ja-JP')}</small></h3>
      <div class="ability${reveal ? ' ability-reveal' : ''}">${labels(g).map((name, i) =>
        `<div class="skill" style="--row:${i}"><span>${name}</span><div class="meter" aria-hidden="true"><i style="width:${100 * g.stats[i] / abilityCap(g, i)}%"></i></div>
        <strong>${g.stats[i]}</strong><span class="stat-delta" data-band="${last?.statBands?.[i] ?? ''}"
          title="${last?.statBands ? bands[last.statBands[i]][0] + 'の抽選' : ''}">${last?.deltas ? (last.deltas[i] >= 0 ? `+${last.deltas[i]}` : String(last.deltas[i])) : '—'}</span></div>`).join('')}</div>
      <div id="controls"></div>
      <div class="play-settings">
        <label for="play-effects">演出</label><select id="play-effects">${effectOptions(prefs.effects)}</select>
        <button id="play-sound" class="secondary" type="button" aria-pressed="false"></button>
      </div>
      ${highlights()}
    </section>`;
  choices();
  bindPlaySettings();
  if (focus) ($('advance') || $('controls').querySelector('button:not([disabled])') || $('player')).focus({ preventScroll: true });
}

function showRoom() {
  let stored;
  let error = '';
  try { stored = readRoom(localStorage); }
  catch { error = 'このブラウザーでは記録を読み込めませんでした。'; }
  const records = stored?.records[roomMode] || {};
  const cards = stored?.cards.filter(card => card.mode === roomMode) || [];
  room.innerHTML = `<section class="record-room">
    <button id="record-back" class="secondary" type="button">ゲームに戻る</button>
    <h1 id="record-title" tabindex="-1">記録室</h1>
    <label class="record-filter">モード <select id="record-mode">${Object.entries(modes).map(([key, mode]) =>
      option(key, mode.label, key === roomMode)).join('')}</select></label>
    ${error ? `<p role="status">${error}</p>` : `
    <section class="paper"><h2>歴代最高記録</h2>
      ${Object.entries(recordLabels).map(([key, label]) => {
        const record = records[key];
        const cardIndex = record ? cards.findIndex(card => card.id === record.id) : -1;
        return `<div class="record-row"><span>${label}</span>
          <strong>${record ? record.value.toLocaleString('ja-JP') : '—'}</strong>
          ${record ? `<small>${escape(record.name)} · ${escape(record.position)}</small>` : ''}
          ${cardIndex >= 0 ? `<button class="secondary" data-card-index="${cardIndex}" type="button">カードを開く</button>` : ''}</div>`;
      }).join('')}
      <p class="notice">引退した選手の最高記録を自動で残します。</p>
    </section>
    <section class="paper"><h2>保存した選手カード</h2>
      ${cards.length ? cards.map(({ data }, index) => `<button class="choice" data-card-index="${index}" type="button">
        ${escape(data.name)}<small>${escape(data.title)} · ${escape(data.position)} · 能力指数 ${escape(data.score)}</small></button>`).join('') :
        '<p>引退後に「記録室にカードを保存」を押すと、ここで見返せます。</p>'}
      <p class="notice">保存先はこのブラウザーです。</p>
    </section>`}
  </section>`;
  $('record-back').onclick = closeRoom;
  $('record-mode').onchange = event => {
    roomMode = event.target.value;
    showRoom();
    $('record-mode').focus();
  };
  room.querySelectorAll('[data-card-index]').forEach(button => {
    button.onclick = () => showArchivedCard(cards[Number(button.dataset.cardIndex)].data);
  });
}

function showArchivedCard(data) {
  const size = cardSizeFor(data);
  room.innerHTML = `<section class="result record-room">
    <button id="archive-back" class="secondary" type="button">記録室に戻る</button>
    <h1 id="archive-title" tabindex="-1">${escape(data.name)}の選手カード</h1>
    <canvas id="archive-card" width="${size.width}" height="${size.height}" role="img"
      aria-label="${escape(`${data.name} · ${data.title} · ${data.position} · 能力指数${data.score}`)}"></canvas>
    <div class="actions"><button class="secondary" id="archive-png" disabled>PNGを保存</button>
      <button class="secondary" id="archive-share" hidden disabled>画像を共有</button></div>
    <p id="archive-feedback" class="notice" role="status"></p>
  </section>`;
  $('archive-back').onclick = () => {
    showRoom();
    $('record-title').focus();
  };
  bindCardExport($('archive-card'), $('archive-png'), $('archive-share'), $('archive-feedback'), data);
  scrollTo(0, 0);
  $('archive-title').focus({ preventScroll: true });
}

function closeRoom() {
  room.hidden = true;
  room.replaceChildren();
  app.hidden = false;
  recordOpen.setAttribute('aria-expanded', 'false');
  scrollTo(0, playScroll);
  recordOpen.focus({ preventScroll: true });
}

recordOpen.onclick = () => {
  if (!room.hidden) return closeRoom();
  if (pending) return;
  playScroll = scrollY;
  roomMode = g?.mode || roomMode;
  app.hidden = true;
  room.hidden = false;
  recordOpen.setAttribute('aria-expanded', 'true');
  showRoom();
  scrollTo(0, 0);
  $('record-title').focus({ preventScroll: true });
};

function result(focus, reveal) {
  const data = resultData(g, prefs.humor);
  const cardSize = cardSizeFor(data);
  let stored;
  try { stored = trackCareer(localStorage, g, data); }
  catch { /* Show the storage error below while keeping PNG export available. */ }
  app.innerHTML = `<section class="result">
    <h1 id="finished" tabindex="-1">引退 · 選手人生カード</h1>
    <canvas id="card" width="${cardSize.width}" height="${cardSize.height}" class="${reveal ? 'card-reveal' : ''}" role="img"
      aria-label="${escape(`${data.name} · ${data.title} · ${data.position} · 能力指数${data.score}`)}"></canvas>
    <div class="actions"><button class="secondary" id="save-card" disabled>PNGを保存</button><button class="secondary" id="share-card" hidden disabled>画像を共有</button></div>
    <p id="feedback" class="notice" role="status"></p>
    <button class="secondary" id="keep-card" type="button">記録室にカードを保存</button>
    <p id="record-feedback" class="notice" role="status"></p>
    <button class="primary" id="again">新しい選手をつくる</button>
    <div class="paper"><h2>${escape(data.title)}</h2>
      <div class="result-row"><strong>${escape(data.name)} · ${data.position} · ${data.mode}</strong>
      <span>${data.peak ? 'ピーク' : '最終'}能力指数 ${data.score} / ${data.ceiling.toLocaleString('ja-JP')}</span>
      ${data.pro && data.peakRank !== null ? `<span>プロ内ピーク順位 ${data.peakRank.toLocaleString('ja-JP')}位 / 同モードのプロ入り ${data.peakCohort.toLocaleString('ja-JP')}人</span>` : ''}
      <span>高3時点の能力指数 ${data.high} · 同世代順位 ${data.rank}${data.legacy ? '（旧ルール換算）' : ''}</span>
      <span>${data.statLabels.map((name, i) => `${name} ${data.stats[i]}`).join(' / ')}</span></div>
      ${data.rows.map(([label, line, extra]) => `<div class="result-row"><strong>${label}</strong><span>${escape(line)}</span>${extra ? `<span>${escape(extra)}</span>` : ''}</div>`).join('')}
      ${highlights()}
    </div></section>`;
  bindCardExport($('card'), $('save-card'), $('share-card'), $('feedback'), data);
  const keep = $('keep-card');
  const feedback = $('record-feedback');
  const updateSaved = record => {
    if (!record?.cards.some(card => card.id === careerId(g))) return;
    keep.textContent = '記録室に保存済み';
    keep.disabled = true;
  };
  updateSaved(stored);
  if (!stored) feedback.textContent = '歴代記録を保存できませんでした。このブラウザーの保存設定を確認してください。';
  keep.onclick = () => {
    try {
      trackCareer(localStorage, g, data);
      updateSaved(saveCareerCard(localStorage, g, data));
      feedback.textContent = '選手カードを保存しました。';
    } catch {
      feedback.textContent = 'カードを保存できませんでした。PNGとして保存できます。';
    }
  };
  $('again').onclick = () => {
    g = null;
    last = null;
    muteSound();
    save();
    setup();
    scrollTo(0, 0);
  };
  if (focus) {
    scrollTo(0, 0);
    $('finished').focus({ preventScroll: true });
  }
}

function bindCardExport(canvas, saveButton, shareButton, feedback, data) {
  let cardFile;
  const failCard = () => {
    if (canvas.isConnected) feedback.textContent = '画像の作成に失敗しました。ページを開き直して再試行できます。';
  };
  drawCard(canvas, data).then(() => {
    if (!canvas.isConnected) return;
    canvas.toBlob(blob => {
      if (!canvas.isConnected) return;
      if (!blob) return failCard();
      cardFile = new File([blob], 'BaseballLifeChronicle-card.png', { type: 'image/png' });
      saveButton.disabled = false;
      if (navigator.canShare?.({ files: [cardFile] })) {
        shareButton.hidden = false;
        shareButton.disabled = false;
      }
    }, 'image/png');
  }).catch(failCard);
  saveButton.onclick = () => {
    if (!cardFile) return;
    const url = URL.createObjectURL(cardFile);
    const link = document.createElement('a');
    link.href = url;
    link.download = cardFile.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  shareButton.onclick = async () => {
    if (!cardFile) return;
    try { await navigator.share({ files: [cardFile] }); }
    catch (error) {
      if (error.name !== 'AbortError' && canvas.isConnected) {
        feedback.textContent = 'PNGを保存して、LINEなどに添付できます。';
      }
    }
  };
}

reduceMotion.addEventListener('change', () => {
  if (reduceMotion.matches && pending) finishPresentation(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) muteSound();
});

restore();
render();
if (g?.careerEvents?.pending?.started) presentTrial();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
