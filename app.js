const SAMPLE_PROFILE = {
  aircraftType: 'C172S',
  name: 'Cessna 172S',
  profileLabel: 'POH Rev 5 (2004) · Reference',
  maxRamp: 2558,
  maxTakeoff: 2550,
  maxLanding: 2550,
  forwardCg: 35,
  forwardCgWeight: 1950,
  forwardCgAtMax: 41,
  aftCg: 47.3,
  utilityForwardCg: 35,
  utilityForwardCgWeight: 1950,
  utilityMaxRamp: 2208,
  utilityMaxTakeoff: 2200,
  utilityMaxLanding: 2200,
  utilityForwardCgAtMax: 37.5,
  utilityAftCg: 40.5,
  utilityNoRearPassengers: true,
  utilityNoBaggage: true,
  bagAMax: 120,
  bagBMax: 50,
  bagCombinedMax: 120,
  fuelArm: 48,
  fuelDensity: 6,
  fuelCapacity: 53,
  lemac: 25.9,
  mac: 58.8,
  emptyWeight: 1642,
  emptyArm: 38.124,
  taxiBurn: 8,
  tripBurn: 0,
  category: 'normal',
  sampleData: true,
  loads: [
    { id: 'fuel', label: 'وقود قابل للاستخدام', en: 'USABLE FUEL', weight: 180, arm: 48, kind: 'fuel' },
    { id: 'front', label: 'الطيار + المقعد الأمامي', en: 'PILOT + FRONT SEAT', weight: 340, arm: 37, kind: 'seat-front' },
    { id: 'rear', label: 'الركاب بالمقعد الخلفي', en: 'REAR SEAT', weight: 340, arm: 73, kind: 'seat-rear' },
    { id: 'bagA', label: 'أمتعة · المنطقة A', en: 'BAGGAGE AREA A', weight: 56, arm: 95, kind: 'bag-a' },
    { id: 'bagB', label: 'أمتعة · المنطقة B', en: 'BAGGAGE AREA B', weight: 0, arm: 123, kind: 'bag-b' }
  ]
};
const STORE_KEY = 'flight-balance-profile-v1';
let state = loadState();
let deferredInstall = null;
let toastTimer = null;
const $ = (id) => document.getElementById(id);
const fmt = (value, digits = 1) => Number.isFinite(value) ? new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value) : '—';
const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && Array.isArray(saved.loads)) return { ...structuredClone(SAMPLE_PROFILE), ...saved, loads: saved.loads };
  } catch (_) { /* use the reference example */ }
  return structuredClone(SAMPLE_PROFILE);
}
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); if(state.aircraftType && state.aircraftType !== 'C172S'){ const all=JSON.parse(localStorage.getItem('flight-balance-aircraft-profiles-v1')||'{}'); all[state.aircraftType]=state; localStorage.setItem('flight-balance-aircraft-profiles-v1',JSON.stringify(all)); } } catch (_) { toast('تعذّر حفظ البيانات على هذا الجهاز.'); }
}
function totalAtPhase(extraBurn = 0) {
  const baseMoment = Number(state.emptyWeight ?? 0) * Number(state.emptyArm ?? 0);
  let weight = Number(state.emptyWeight ?? 0);
  let moment = baseMoment;
  for (const row of state.loads) {
    let rowWeight = Math.max(0, Number(row.weight || 0));
    if (row.kind === 'fuel') rowWeight = Math.max(0, rowWeight - Number(state.taxiBurn ?? 0) - extraBurn);
    const arm = row.kind === 'fuel' ? Number(state.fuelArm || row.arm || 0) : Number(row.arm || 0);
    weight += rowWeight;
    moment += rowWeight * arm;
  }
  return { weight, moment, cg: weight > 0 ? moment / weight : NaN };
}
function takeoff() { return totalAtPhase(0); }
function landing() { return totalAtPhase(Number(state.tripBurn ?? 0)); }
function envelope(category, weight) {
  const utility = category === 'utility';
  const maxWeight = utility ? Number(state.utilityMaxTakeoff ?? 2200) : Number(state.maxTakeoff ?? 2550);
  const maxCg = utility ? Number(state.utilityAftCg ?? 40.5) : Number(state.aftCg ?? 47.3);
  const fwdAtMax = utility ? Number(state.utilityForwardCgAtMax ?? 37.5) : Number(state.forwardCgAtMax ?? 41);
  const fwdWeight = utility ? Number(state.utilityForwardCgWeight ?? 1950) : Number(state.forwardCgWeight ?? 1950);
  const fwdLow = utility ? Number(state.utilityForwardCg ?? 35) : Number(state.forwardCg ?? 35);
  const forward = weight <= fwdWeight ? fwdLow : fwdLow + (fwdAtMax - fwdLow) * ((weight - fwdWeight) / (maxWeight - fwdWeight));
  return { forward, aft: maxCg, maxWeight };
}
function cgOk(result, category, limitWeight) {
  if (!Number.isFinite(result.cg)) return false;
  const limits = envelope(category, result.weight);
  return result.weight <= limitWeight && result.cg >= limits.forward && result.cg <= limits.aft;
}
function renderRows() {
  $('loadRows').innerHTML = state.loads.map((row, index) => {
    const weight = Math.max(0, Number(row.weight || 0));
    const arm = row.kind === 'fuel' ? Number(state.fuelArm || row.arm || 0) : Number(row.arm || 0);
    const moment = weight * arm;
    return `<div class="load-row" data-index="${index}"><div class="station-cell"><span class="station-icon ${row.kind === 'fuel' ? 'fuel-row-icon' : ''}">${row.kind === 'fuel' ? '◉' : row.kind.startsWith('bag') ? '▧' : '✣'}</span><div class="station-name"><strong><input class="row-label" data-index="${index}" value="${safe(row.label)}" aria-label="اسم المحطة"></strong><small>${safe(row.en || 'CUSTOM LOAD')}</small></div></div><label class="compact-input"><input class="row-weight" data-index="${index}" type="number" min="0" step="0.1" value="${safe(row.weight)}" aria-label="وزن الحمولة"></label><label class="compact-input ${row.kind === 'fuel' ? 'locked-arm' : ''}"><input class="row-arm" data-index="${index}" type="number" step="0.1" value="${safe(arm)}" ${row.kind === 'fuel' ? 'readonly title="يُعدّل من ملف الطائرة"' : ''} aria-label="ذراع المحطة"></label><div class="moment-cell"><strong>${fmt(moment, 0)}</strong><small>lb-in</small>${row.kind === 'custom' ? `<button class="remove-row no-print" data-remove="${index}" aria-label="حذف المحطة">×</button>` : ''}</div></div>`;
  }).join('');
  document.querySelectorAll('.row-weight').forEach((input) => input.addEventListener('input', () => updateRow(Number(input.dataset.index), 'weight', input.value)));
  document.querySelectorAll('.row-arm').forEach((input) => input.addEventListener('input', () => updateRow(Number(input.dataset.index), 'arm', input.value)));
  document.querySelectorAll('.row-label').forEach((input) => input.addEventListener('input', () => updateRow(Number(input.dataset.index), 'label', input.value)));
  document.querySelectorAll('[data-remove]').forEach((button) => button.addEventListener('click', () => { state.loads.splice(Number(button.dataset.remove), 1); persist(); render(); }));
}
function updateRow(index, field, value) {
  if (!state.loads[index]) return;
  state.loads[index][field] = field === 'label' ? value : Number(value);
  persist();
  const target = document.querySelector(`.load-row[data-index="${index}"] .moment-cell strong`);
  if (target) target.textContent = fmt(Math.max(0, Number(state.loads[index].weight || 0)) * (state.loads[index].kind === 'fuel' ? Number(state.fuelArm) : Number(state.loads[index].arm || 0)), 0);
  updateResults();
}
function drawChart() {
  const svg = $('envelopeChart');
  const w = 720, h = 370, m = { l: 61, r: 27, t: 24, b: 47 };
  const xMin = 32, xMax = 50, yMin = 1600, yMax = 2700;
  const sx = (x) => m.l + (x - xMin) / (xMax - xMin) * (w - m.l - m.r);
  const sy = (y) => h - m.b - (y - yMin) / (yMax - yMin) * (h - m.t - m.b);
  const cat = state.category;
  const utility = cat === 'utility';
  const maxW = utility ? Number(state.utilityMaxTakeoff ?? 2200) : Number(state.maxTakeoff ?? 2550);
  const aft = utility ? Number(state.utilityAftCg ?? 40.5) : Number(state.aftCg ?? 47.3);
  const fwdAtMax = utility ? Number(state.utilityForwardCgAtMax ?? 37.5) : Number(state.forwardCgAtMax ?? 41);
  const baseWeight = utility ? Number(state.utilityForwardCgWeight ?? 1950) : Number(state.forwardCgWeight ?? 1950);
  const fwd = utility ? Number(state.utilityForwardCg ?? 35) : Number(state.forwardCg ?? 35);
  const envPoints = [[fwd, yMin], [fwd, baseWeight], [fwdAtMax, maxW], [aft, maxW], [aft, yMin]];
  const polygon = envPoints.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ');
  let grid = '';
  for (let x = 32; x <= 50; x += 2) grid += `<line x1="${sx(x)}" y1="${sy(yMin)}" x2="${sx(x)}" y2="${sy(yMax)}" class="chart-grid-line"/><text x="${sx(x)}" y="${h - 18}" class="chart-axis" text-anchor="middle">${x}</text>`;
  for (let y = 1600; y <= 2700; y += 100) grid += `<line x1="${sx(xMin)}" y1="${sy(y)}" x2="${sx(xMax)}" y2="${sy(y)}" class="chart-grid-line"/><text x="${m.l - 11}" y="${sy(y) + 4}" class="chart-axis" text-anchor="end">${(y / 1000).toFixed(1)}</text>`;
  const tk = takeoff(), ld = landing();
  const drawPoint = (p, color, letter, offset = 0) => {
    if (!Number.isFinite(p.cg) || !Number.isFinite(p.weight) || p.weight < yMin || p.weight > yMax || p.cg < xMin || p.cg > xMax) return '';
    return `<circle cx="${sx(p.cg)}" cy="${sy(p.weight)}" r="9" fill="${color}" fill-opacity=".17"/><circle cx="${sx(p.cg)}" cy="${sy(p.weight)}" r="4.5" fill="${color}" stroke="#fff" stroke-width="2"/><text x="${sx(p.cg) + 11}" y="${sy(p.weight) + offset + 4}" class="chart-point-label" fill="${color}">${letter}</text>`;
  };
  svg.innerHTML = `<defs><linearGradient id="safeArea" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2dc6a9" stop-opacity=".08"/><stop offset="1" stop-color="#2dc6a9" stop-opacity=".22"/></linearGradient></defs><rect x="${m.l}" y="${m.t}" width="${w - m.l - m.r}" height="${h - m.t - m.b}" rx="12" class="chart-bg"/>${grid}<polygon points="${polygon}" fill="url(#safeArea)" stroke="#22b995" stroke-width="2.2" stroke-linejoin="round"/><line x1="${sx(fwdAtMax)}" y1="${sy(maxW)}" x2="${sx(fwd)}" y2="${sy(baseWeight)}" stroke="#22b995" stroke-width="2.2"/>${drawPoint(tk, '#2089ee', 'T', -7)}${drawPoint(ld, '#eea63b', 'L', 10)}<text x="16" y="${m.t + 4}" class="chart-unit">WEIGHT</text><text x="${w / 2}" y="${h - 2}" class="chart-unit" text-anchor="middle">CG ARM · INCHES AFT OF DATUM</text>`;
  const activeEnvelope = envelope(cat, Math.max(tk.weight, ld.weight));
  const limits = [
    ['Forward CG', `${fmt(envelope(cat, baseWeight).forward, 1)} → ${fmt(fwdAtMax, 1)} in`, `${fmt(baseWeight, 0)} → ${fmt(maxW, 0)} lb`],
    ['Aft CG', `${fmt(aft, 1)} in`, 'all approved weights'],
    ['Takeoff max', `${fmt(maxW, 0)} lb`, cat === 'utility' ? 'Utility category' : 'Normal category'],
    ['Ramp max', `${fmt(cat === 'utility' ? Number(state.utilityMaxRamp ?? 2208) : Number(state.maxRamp ?? 2558), 0)} lb`, 'taxi / start included']
  ];
  $('limitRows').innerHTML = limits.map(([label, value, note]) => `<div class="limit-row"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join('');
}
function setStatus(id, text, kind) {
  const el = $(id);
  el.textContent = text;
  el.className = `status-text ${kind || ''}`;
}
function renderMetric(prefix, result, phase, limit) {
  const wEl = $(phase === 'takeoff' ? 'takeoffWeight' : 'landingWeight');
  const cgEl = $(phase === 'takeoff' ? 'takeoffCg' : 'landingCg');
  const macEl = $(phase === 'takeoff' ? 'takeoffMac' : 'landingMac');
  const cgStatus = $(phase === 'takeoff' ? 'takeoffCgStatus' : 'landingCgStatus');
  const ok = cgOk(result, state.category, limit);
  wEl.textContent = fmt(result.weight, 0);
  cgEl.textContent = fmt(result.cg, 2);
  $(phase === 'takeoff' ? 'takeoffKg' : 'landingKg').textContent = `${fmt(result.weight * 0.45359237, 0)} kg`;
  const max = Number(limit || 1);
  const bar = $(phase === 'takeoff' ? 'takeoffWeightBar' : 'landingWeightBar');
  bar.style.width = `${Math.max(0, Math.min(100, result.weight / max * 100))}%`;
  const weightStatusId = phase === 'takeoff' ? 'takeoffWeightStatus' : 'landingWeightStatus';
  setStatus(weightStatusId, result.weight > limit ? 'تجاوز حد الوزن' : 'مقارنة بحد الوزن', result.weight > limit ? 'bad' : 'good');
  const weightEl = $(weightStatusId);
  if (result.weight <= limit) weightEl.textContent = `${fmt(limit - result.weight, 0)} lb متاح`;
  cgStatus.textContent = ok ? 'داخل الحدود' : 'راجع الحدود';
  cgStatus.className = `metric-secondary ${ok ? 'good' : 'bad'}`;
  const mac = Number(state.mac), lemac = Number(state.lemac);
  macEl.textContent = mac > 0 ? `${fmt((result.cg - lemac) / mac * 100, 1)} % MAC` : 'أدخل MAC و LEMAC';
  const marker = $(phase === 'takeoff' ? 'takeoffCgMarker' : 'landingCgMarker');
  const scale = marker.closest('.metric-scale');
  const limits = envelope(state.category, result.weight);
  scale.firstElementChild.textContent = fmt(limits.forward, 1);
  scale.lastElementChild.textContent = fmt(limits.aft, 1);
  marker.style.left = `${Math.max(0, Math.min(100, ((result.cg - limits.forward) / (limits.aft - limits.forward)) * 100))}%`;
  marker.classList.toggle('bad-marker', !ok);
}
function buildSuggestions(tk, ld) {
  const title = $('suggestionTitle'), text = $('suggestionText'), actions = $('suggestionActions');
  const cat = state.category;
  const utilityTakeoffLimit = cat === 'utility' ? Number(state.utilityMaxTakeoff ?? 2200) : Number(state.maxTakeoff ?? 2550);
  const tkOk = cgOk(tk, cat, utilityTakeoffLimit);
  const ldOk = cgOk(ld, cat, cat === 'utility' ? Number(state.utilityMaxLanding ?? 2200) : Number(state.maxLanding ?? 2550));
  const dataProblems = [];
  if (!Number.isFinite(Number(state.emptyWeight)) || Number(state.emptyWeight) <= 0) dataProblems.push('أدخل Empty Weight صحيحًا من تقرير الطائرة.');
  if (!Number.isFinite(Number(state.emptyArm))) dataProblems.push('أدخل Empty Weight Arm من تقرير الطائرة.');
  if (!Number.isFinite(Number(state.fuelDensity)) || Number(state.fuelDensity) <= 0) dataProblems.push('أدخل Fuel Density أكبر من صفر.');
  if (!Number.isFinite(Number(state.fuelArm))) dataProblems.push('أدخل Fuel Arm من ملف الطائرة.');
  if (Number(state.taxiBurn) < 0 || Number(state.tripBurn) < 0) dataProblems.push('Fuel Burn لا يمكن أن يكون سالبًا.');
  if (state.loads.some((row) => !Number.isFinite(Number(row.weight)) || Number(row.weight) < 0 || !Number.isFinite(Number(row.arm)))) dataProblems.push('راجع أوزان وأذرع محطات الحمولة.');
  if (dataProblems.length) {
    title.textContent = 'البيانات غير مكتملة';
    text.textContent = 'أكمل المدخلات الصحيحة قبل الاعتماد على الحساب.';
    actions.innerHTML = dataProblems.map((item) => `<span class="suggestion-chip warn-chip">${safe(item)}</span>`).join('');
    return;
  }
  const rampCap = cat === 'utility' ? Number(state.utilityMaxRamp ?? 2208) : Number(state.maxRamp ?? 2558);
  const rampWeight = Number(state.emptyWeight ?? 0) + state.loads.reduce((sum, row) => sum + Math.max(0, Number(row.weight || 0)), 0);
  const problems = [];
  if (rampWeight > rampCap) problems.push(`Ramp weight أعلى من الحد بـ ${fmt(rampWeight - rampCap, 1)} lb.`);
  const tkLimits = envelope(cat, tk.weight), ldLimits = envelope(cat, ld.weight);
  if (tk.weight > utilityTakeoffLimit) problems.push(`Takeoff أعلى من الحد بـ ${fmt(tk.weight - utilityTakeoffLimit, 1)} lb.`);
  if (tk.cg < tkLimits.forward) problems.push(`Takeoff أمامي عن Forward CG limit بـ ${fmt(tkLimits.forward - tk.cg, 2)} in.`);
  if (tk.cg > tkLimits.aft) problems.push(`Takeoff خلفي عن Aft CG limit بـ ${fmt(tk.cg - tkLimits.aft, 2)} in.`);
  const landLimit = cat === 'utility' ? Number(state.utilityMaxLanding ?? 2200) : Number(state.maxLanding ?? 2550);
  if (ld.weight > landLimit) problems.push(`Landing أعلى من الحد بـ ${fmt(ld.weight - landLimit, 1)} lb.`);
  if (ld.cg < ldLimits.forward) problems.push(`Landing أمامي عن Forward CG limit بـ ${fmt(ldLimits.forward - ld.cg, 2)} in.`);
  if (ld.cg > ldLimits.aft) problems.push(`Landing خلفي عن Aft CG limit بـ ${fmt(ld.cg - ldLimits.aft, 2)} in.`);
  const fuel = state.loads.find((row) => row.kind === 'fuel');
  const fuelWeight = Number(fuel?.weight || 0);
  const bagA = state.loads.find((row) => row.kind === 'bag-a');
  const bagB = state.loads.find((row) => row.kind === 'bag-b');
  const bagSum = Number(bagA?.weight || 0) + Number(bagB?.weight || 0);
  const issues = [];
  const fuelCapWeight = Number(state.fuelCapacity ?? 53) * Number(state.fuelDensity ?? 6);
  if (fuelWeight > fuelCapWeight) issues.push(`خفّض الوقود بمقدار ${fmt(fuelWeight - fuelCapWeight, 1)} lb ليطابق السعة المرجعية.`);
  const bagAExcess = Math.max(0, Number(bagA?.weight || 0) - Number(state.bagAMax ?? 120));
  const bagBExcess = Math.max(0, Number(bagB?.weight || 0) - Number(state.bagBMax ?? 50));
  const bagCombinedExcess = Math.max(0, bagSum - Number(state.bagCombinedMax ?? 120));
  if (bagAExcess) issues.push(`خفّض أمتعة A بمقدار ${fmt(bagAExcess, 1)} lb.`);
  if (bagBExcess) issues.push(`خفّض أمتعة B بمقدار ${fmt(bagBExcess, 1)} lb.`);
  if (bagCombinedExcess) issues.push(`خفّض إجمالي الأمتعة بمقدار ${fmt(bagCombinedExcess, 1)} lb.`);
  const utilityLoadingIssues = [];
  const rearLoad = Number(state.loads.find((r) => r.kind === 'seat-rear')?.weight || 0);
  if (cat === 'utility' && state.utilityNoRearPassengers && rearLoad > 0) utilityLoadingIssues.push(`أزل ${fmt(rearLoad, 1)} lb من المقعد الخلفي`);
  if (cat === 'utility' && state.utilityNoBaggage && bagSum > 0) utilityLoadingIssues.push(`أزل ${fmt(bagSum, 1)} lb من الأمتعة`);
  if (utilityLoadingIssues.length) issues.push(`Utility: ${utilityLoadingIssues.join(' و')}.`);
  const requiredFuelBurn = Number(state.taxiBurn ?? 0) + Number(state.tripBurn ?? 0);
  if (fuelWeight < requiredFuelBurn) issues.push(`الوقود أقل من Taxi + Trip Burn بمقدار ${fmt(requiredFuelBurn - fuelWeight, 1)} lb.`);
  if (issues.length) {
    title.textContent = 'تحقّق من قيود التحميل';
    text.textContent = issues.join(' ');
    actions.innerHTML = issues.map((item) => `<span class="suggestion-chip warn-chip">${safe(item)}</span>`).join('');
    return;
  }
  if (tkOk && ldOk && rampWeight <= rampCap) {
    title.textContent = 'الوزن والاتزان ضمن الحدود المرجعية';
    text.textContent = 'الحالتان محسوبتان ضمن حدود الفئة والملف الحالي. راجع بيانات طائرتك الفعلية والوقود المتاح قبل الاعتماد.';
    actions.innerHTML = '<span class="suggestion-chip success-chip"><i></i> TAKEOFF ضمن الحدود</span><span class="suggestion-chip success-chip"><i></i> LANDING ضمن الحدود</span>';
    return;
  }
  title.textContent = 'تعديل الحمولة مطلوب';
  text.textContent = problems.join(' ');
  const picks = [];
  for (const row of state.loads) {
    const rowWeight = Number(row.weight || 0);
    if (rowWeight <= 0 || row.kind === 'fuel') continue;
    const changed = structuredClone(state);
    const target = changed.loads.find((r) => r.id === row.id);
    if (!target) continue;
    let lo = 0, hi = rowWeight, found = null;
    target.weight = 0;
    const before = state; state = changed;
    const minimumTakeoff = takeoff(), minimumLanding = landing();
    const minimumRamp = Number(state.emptyWeight ?? 0) + state.loads.reduce((sum, load) => sum + Math.max(0, Number(load.weight || 0)), 0);
    const minimumFeasible = minimumRamp <= rampCap && cgOk(minimumTakeoff, cat, cat === 'utility' ? Number(state.utilityMaxTakeoff ?? 2200) : Number(state.maxTakeoff ?? 2550)) && cgOk(minimumLanding, cat, landLimit);
    state = before;
    if (!minimumFeasible) continue;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      target.weight = mid;
      const originalState = state; state = changed;
      const a = takeoff(), b = landing();
      const candidateRamp = Number(state.emptyWeight ?? 0) + state.loads.reduce((sum, load) => sum + Math.max(0, Number(load.weight || 0)), 0);
      state = originalState;
      if (candidateRamp <= rampCap && cgOk(a, cat, cat === 'utility' ? Number(state.utilityMaxTakeoff ?? 2200) : Number(state.maxTakeoff ?? 2550)) && cgOk(b, cat, landLimit)) { found = mid; lo = mid; } else hi = mid;
    }
    if (found !== null && found < rowWeight - 0.2) picks.push({ row, remove: rowWeight - found });
  }
  picks.sort((a, b) => a.remove - b.remove);
  actions.innerHTML = picks.length ? picks.slice(0, 2).map(({ row, remove }) => `<span class="suggestion-chip">جرّب خفض <b>${safe(row.label)}</b> بمقدار ${fmt(remove, 1)} lb، ثم أعد الحساب.</span>`).join('') : '<span class="suggestion-chip warn-chip">جرّب تخفيف حمولة أو إعادة توزيعها ثم راجع الغلاف مرة أخرى.</span>';
}
function updateResults() {
  const tk = takeoff(), ld = landing();
  renderMetric('takeoff', tk, 'takeoff', Number(state.maxTakeoff ?? 2550));
  renderMetric('landing', ld, 'landing', state.category === 'utility' ? Number(state.utilityMaxLanding ?? 2200) : Number(state.maxLanding ?? 2550));
  $('emptyMoment').textContent = fmt(Number(state.emptyWeight ?? 0) * Number(state.emptyArm ?? 0), 0);
  const payload = state.loads.reduce((sum, row) => sum + Math.max(0, Number(row.weight || 0)), 0);
  $('payloadTotal').innerHTML = `${fmt(payload, 1)} <small>lb</small>`;
  $('rampWeight').innerHTML = `${fmt(Number(state.emptyWeight ?? 0) + payload, 1)} <small>lb</small>`;
  const f = state.loads.find((row) => row.kind === 'fuel');
  const fuel = Math.max(0, Number(f?.weight || 0) - Number(state.taxiBurn ?? 0));
  $('fuelAtTakeoff').textContent = `${fmt(fuel, 1)} lb`;
  $('fuelAtTakeoffGal').textContent = `${fmt(fuel / Math.max(.1, Number(state.fuelDensity ?? 6)), 1)} gal`;
  $('fuelArmReadout').textContent = `${fmt(Number(state.fuelArm ?? 0), 1)} in`;
  const alert = $('fuelWarning');
  const fuelOverCap = Number(f?.weight || 0) > Number(state.fuelCapacity ?? 53) * Number(state.fuelDensity ?? 6);
  alert.hidden = !fuelOverCap;
  alert.textContent = fuelOverCap ? `كمية الوقود أعلى من السعة المرجعية ${fmt(Number(state.fuelCapacity), 1)} gal.` : '';
  drawChart();
  buildSuggestions(tk, ld);
}
const PROFILE_FIELDS = ['aircraftName', 'maxRamp', 'maxTakeoff', 'maxLanding', 'forwardCg', 'forwardCgWeight', 'forwardCgAtMax', 'aftCg', 'fuelArm', 'fuelDensity', 'fuelCapacity', 'lemac', 'mac', 'utilityMaxRamp', 'utilityMaxTakeoff', 'utilityMaxLanding', 'utilityForwardCg', 'utilityForwardCgWeight', 'utilityForwardCgAtMax', 'utilityAftCg', 'bagAMax', 'bagBMax', 'bagCombinedMax'];
const PROFILE_TOGGLES = ['utilityNoRearPassengers', 'utilityNoBaggage'];
function fillProfileForm() {
  const values = { aircraftName: state.name, ...state };
  PROFILE_FIELDS.forEach((id) => { $(id).value = values[id] ?? ''; });
  PROFILE_TOGGLES.forEach((id) => { $(id).checked = Boolean(values[id]); });
  $('emptyWeight').value = state.emptyWeight ?? '';
  $('emptyArm').value = state.emptyArm ?? '';
  $('taxiBurn').value = state.taxiBurn ?? 8;
  $('tripBurn').value = state.tripBurn ?? 0;
  $('category').value = state.category || 'normal';
  $('heroAircraft').textContent = state.name;
  $('profileName').textContent = `${state.name} · ${state.profileLabel || 'Custom profile'}`;
  if ($('aircraftLibrarySelect')) $('aircraftLibrarySelect').value = state.aircraftType || 'C172S';
  if ($('aircraftProfileStatus')) $('aircraftProfileStatus').textContent = state.aircraftType === 'C172S' ? 'C172S POH reference' : 'بيانات مخصصة · أرقامك من POH/AFM/WBM';
  if ($('aircraftProfileHelp')) $('aircraftProfileHelp').textContent = state.aircraftType === 'C172S' ? 'مرجع تدريبي عام من C172S POH. لا يمثل طائرة أو رقم serial محددًا.' : 'كل رقم خاص بهذا النوع يجب أن تدخله بنفسك من وثيقة الطائرة. لا توجد أرقام أداء أو أذرع أو حدود مفترضة لهذا النوع.';
  const custom=state.aircraftType && state.aircraftType!=='C172S'; const es=document.querySelector('.empty-heading small'); if(es) es.textContent=custom?'أدخل Empty Weight وArm من تقرير طائرتك الموثق':'طائرة المثال في POH Rev 5 · بدّل القيم من تقرير طائرتك'; const tag=document.querySelector('.sample-tag'); if(tag){tag.textContent=custom?'USER DATA REQUIRED':'SAMPLE AIRPLANE';tag.style.color=custom?'#9b4a42':'';} const intro=document.querySelector('.profile-intro span'); if(intro) intro.textContent=custom?'أدخل حدود الوزن ومحطات الوزن والأذرع وغلاف CG من POH/AFM/WBM لهذه الطائرة. لا تُستخدم أرقام افتراضية.':'هذه نقطة بداية تعليمية. حدّث profile حسب AFM/POH الحالي والـ W&B report للطائرة.';
}
const CUSTOM_REQUIRED = ['maxRamp','maxTakeoff','maxLanding','forwardCg','forwardCgWeight','forwardCgAtMax','aftCg','fuelArm','fuelDensity','fuelCapacity'];
function customProfileProblems(){const required=['emptyWeight','emptyArm',...CUSTOM_REQUIRED];const problems=[];for(const key of required){const raw=state[key];if(raw===''||raw===null||raw===undefined||!Number.isFinite(Number(raw))){problems.push(key);continue;}if(!['emptyArm','fuelArm','forwardCg','forwardCgAtMax','aftCg'].includes(key)&&Number(raw)<=0)problems.push(key);}if(!state.loads.some(r=>r.kind==='fuel'))problems.push('fuel station');for(const r of state.loads){if(r.weight===''||r.weight===null||r.weight===undefined||!Number.isFinite(Number(r.weight))||Number(r.weight)<0)problems.push(`weight:${r.label}`);if(r.kind!=='fuel'&&(r.arm===''||r.arm===null||r.arm===undefined||!Number.isFinite(Number(r.arm))))problems.push(`arm:${r.label}`);}if(state.category==='utility'){for(const k of ['utilityMaxRamp','utilityMaxTakeoff','utilityMaxLanding','utilityForwardCg','utilityForwardCgWeight','utilityForwardCgAtMax','utilityAftCg'])if(state[k]===''||state[k]===null||!Number.isFinite(Number(state[k]))||(['utilityMaxRamp','utilityMaxTakeoff','utilityMaxLanding','utilityForwardCgWeight'].includes(k)&&Number(state[k])<=0))problems.push(k);}return [...new Set(problems)];}
function startCustomAircraft(type){const oldType=state.aircraftType||'C172S';if(oldType!=='C172S')persist();let profiles={};try{profiles=JSON.parse(localStorage.getItem('flight-balance-aircraft-profiles-v1')||'{}')}catch{};if(type==='C172S'){state=structuredClone(SAMPLE_PROFILE);state.aircraftType='C172S';}else if(profiles[type]){state={...profiles[type],aircraftType:type};}else{const label=$('aircraftLibrarySelect').selectedOptions[0]?.textContent.split('·')[0].trim()||'Custom aircraft';state={...structuredClone(SAMPLE_PROFILE),aircraftType:type,name:label,profileLabel:'USER-ENTERED AIRCRAFT DATA',sampleData:false,emptyWeight:'',emptyArm:'',taxiBurn:'',tripBurn:'',category:'normal',...Object.fromEntries([...CUSTOM_REQUIRED,'utilityMaxRamp','utilityMaxTakeoff','utilityMaxLanding','utilityForwardCg','utilityForwardCgWeight','utilityForwardCgAtMax','utilityAftCg','bagAMax','bagBMax','bagCombinedMax','fuelArm','fuelDensity','fuelCapacity','lemac','mac'].map(k=>[k,''])),utilityNoRearPassengers:false,utilityNoBaggage:false,loads:[{id:'fuel',label:'وقود قابل للاستخدام',en:'ENTER STATION + FUEL ARM FROM POH/WBM',weight:'',arm:'',kind:'fuel'},{id:'custom-1',label:'Station 1 · أدخل الاسم',en:'USER-ENTERED STATION / POH-WBM',weight:'',arm:'',kind:'custom'}]};}persist();render();}
function bindProfile() {
  $('aircraftLibrarySelect')?.addEventListener('change', () => startCustomAircraft($('aircraftLibrarySelect').value));
  PROFILE_TOGGLES.forEach((id) => $(id).addEventListener('change', () => { state[id] = $(id).checked; persist(); updateResults(); }));
  ['emptyWeight', 'emptyArm'].forEach((id) => $(id).addEventListener('input', () => {
    state[id] = $(id).value === '' ? '' : Number($(id).value);
    state.sampleData = false;
    persist();
    updateResults();
  }));
  PROFILE_FIELDS.forEach((id) => $(id).addEventListener('input', () => {
    const key = id === 'aircraftName' ? 'name' : id;
    state[key] = id === 'aircraftName' ? $(id).value : ($(id).value === '' ? '' : Number($(id).value));
    if (id === 'aircraftName') {
      state.profileLabel = state.name === SAMPLE_PROFILE.name ? SAMPLE_PROFILE.profileLabel : 'Custom aircraft data';
      $('heroAircraft').textContent = state.name || 'Custom aircraft';
      $('profileName').textContent = `${state.name || 'Custom aircraft'} · ${state.profileLabel}`;
    }
    if (id === 'fuelArm') state.loads.filter((row) => row.kind === 'fuel').forEach((row) => row.arm = Number(state.fuelArm));
    state.sampleData = false;
    persist();
    renderRows(); updateResults();
  }));
  ['taxiBurn', 'tripBurn'].forEach((id) => $(id).addEventListener('input', () => { state[id] = Number($(id).value); persist(); updateResults(); }));
  $('category').addEventListener('change', () => { state.category = $('category').value; persist(); updateResults(); });
}
function render() {
  fillProfileForm();
  renderRows();
  updateResults();
}
function toast(message) {
  const el = $('toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('resetLoads').addEventListener('click', () => {
  if(state.aircraftType && state.aircraftType !== 'C172S'){ state.loads=state.loads.map((r,i)=>({...r,weight:'',arm:r.kind==='fuel'?'':r.arm,label:r.kind==='fuel'?'Fuel · أدخل بيانات المحطة':`Station ${i}`})); state.taxiBurn='';state.tripBurn='';persist();render();toast('تم مسح أوزان المحطات. أدخل بيانات POH/WBM.');return;}
  const fresh = structuredClone(SAMPLE_PROFILE);
  state.loads = fresh.loads; state.emptyWeight = fresh.emptyWeight; state.emptyArm = fresh.emptyArm; state.taxiBurn = fresh.taxiBurn; state.tripBurn = 0;
  persist(); render(); toast('رجعنا بيانات مثال POH. استبدل Empty Weight ببيانات طائرتك.');
});
$('addLoad').addEventListener('click', () => {
  state.loads.push({ id: `custom-${Date.now()}`, label: 'حمولة إضافية', en: 'CUSTOM LOAD', weight: 0, arm: 0, kind: 'custom' });
  persist(); renderRows(); updateResults();
  const inputs = document.querySelectorAll('.row-label'); inputs[inputs.length - 1]?.focus();
});
$('resetProfile').addEventListener('click', () => {
  state = structuredClone(SAMPLE_PROFILE); state.aircraftType='C172S'; persist(); render(); toast('تم استعادة ملف C172S المرجعي.');
});
$('exportProfile').addEventListener('click', () => downloadFile('flight-balance-profile.json', JSON.stringify(state, null, 2), 'application/json'));
$('importProfile').addEventListener('change', async (event) => {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.loads) || !Number.isFinite(Number(data.maxTakeoff))) throw new Error('bad');
    state = { ...structuredClone(SAMPLE_PROFILE), ...data, loads: data.loads.map((row, index) => ({ id: row.id || `import-${index}`, label: String(row.label || 'حمولة'), en: String(row.en || 'CUSTOM LOAD'), weight: Number(row.weight || 0), arm: Number(row.arm || 0), kind: row.kind || 'custom' })) };
    persist(); render(); toast('تم تحميل ملف الطائرة. راجع كل قيمة ومصدرها.');
  } catch (_) { toast('الملف غير صالح. اختر JSON صادرًا من التطبيق.'); }
  event.target.value = '';
});
$('themeToggle').addEventListener('click', () => {
  document.documentElement.classList.toggle('dark');
  localStorage.setItem('flight-balance-theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
});
if (localStorage.getItem('flight-balance-theme') === 'dark') document.documentElement.classList.add('dark');
$('dismissNotice').addEventListener('click', () => document.querySelector('.safety-note').classList.add('notice-hidden'));
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); deferredInstall = event; $('installButton').hidden = false; });
$('installButton').addEventListener('click', async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; $('installButton').hidden = true; });
window.addEventListener('appinstalled', () => toast('تم تثبيت التطبيق.'));
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});
function preparePrintSheet() {
  $('printAircraft').textContent = state.name || 'Custom aircraft';
  $('printDate').textContent = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'short', day: '2-digit' }).format(new Date());
  $('printCategory').textContent = `${state.category.toUpperCase()} CATEGORY`;
}
$('printSheet')?.addEventListener('click', () => { preparePrintSheet(); window.print(); });
window.addEventListener('beforeprint', preparePrintSheet);
const printButton = document.createElement('button'); printButton.id = 'printButton'; printButton.className = 'install-button'; printButton.innerHTML = 'طباعة Load Sheet <span>▣</span>'; printButton.type = 'button'; printButton.addEventListener('click', () => { preparePrintSheet(); window.print(); });
printButton.setAttribute('aria-label', 'طباعة ورقة التحميل');
$('top').querySelector('.top-actions').insertBefore(printButton, $('themeToggle'));
const originalUpdateResults = updateResults;
updateResults = function(){
 if(state.aircraftType && state.aircraftType !== 'C172S'){
   const missing=customProfileProblems();
   if(missing.length){
     ['takeoffWeight','takeoffCg','landingWeight','landingCg'].forEach(id=>$(id).textContent='—');
     ['takeoffKg','takeoffMac','takeoffCgStatus','landingKg','landingMac','landingCgStatus','takeoffWeightStatus','landingWeightStatus'].forEach(id=>$(id).textContent='—');
     $('emptyMoment').textContent='—';$('payloadTotal').innerHTML='— <small>lb</small>';$('rampWeight').innerHTML='— <small>lb</small>';$('fuelAtTakeoff').textContent='— lb';$('fuelAtTakeoffGal').textContent='— gal';$('fuelWarning').hidden=true;$('envelopeChart').innerHTML='';$('limitRows').innerHTML='';
     $('suggestionTitle').textContent='بيانات الطائرة غير مكتملة';$('suggestionText').textContent='الحسابات متوقفة حتى تدخل أوزان المحطات وأذرعها، Empty Weight وArm، الوقود، وحدود الوزن وغلاف CG من POH/AFM/WBM الخاصين بطائرتك.';$('suggestionActions').innerHTML='<span class="suggestion-chip warn-chip">لا توجد بيانات طائرة افتراضية لهذا النوع. أدخل القيم الموثقة يدويًا.</span>';
     return;
   }
 }
 originalUpdateResults();
};
if(!$('aircraftLibrarySelect').value) $('aircraftLibrarySelect').value=state.aircraftType||'C172S';
bindProfile();
render();
