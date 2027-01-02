(function () {
  "use strict";

  const EDIT_ROLES = new Set(["Правление", "Администратор", "Бухгалтер", "Председатель"]);
  const RESOURCE_TYPES = [
    { id: "electricity", label: "Електроенергія" },
    { id: "heat", label: "Тепло" }
  ];
  const ELECTRICITY_GROUP_ID = "__electricity__";
  const state = {
    homeCode: "",
    meters: [],
    channels: [],
    relations: [],
    readings: [],
    values: [],
    selectedMeterId: "",
    readingDate: nearestMonthEndIso(),
    readingDateManual: false,
    actReadingDate: "",
    electricityInputSelected: false,
    chartMonths: 12,
    chartDisabledMeters: new Set(),
    chartDisabledChannels: new Set(),
    chartEnabledChannels: new Set(),
    chartMeterDefaultsHome: "",
    loading: false,
    historyLoading: false,
    historyLoaded: false,
    historyChunksVisible: 1,
    loadGeneration: 0,
    inputDirty: false,
    inputDrafts: new Map(),
    warnTimers: new WeakMap()
  };
  state.mobileView = "input";

  function escapeHtml(value) {
    if (window.GrCommon && GrCommon.escapeHtml) return GrCommon.escapeHtml(value);
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function show(text, type, timeout) {
    if (typeof showMessage === "function") showMessage(text, type || "info", timeout || 5000);
    else console[type === "err" ? "error" : "log"](text);
  }

  function isoDate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function nearestMonthEndIso() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const previousMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
    const currentMonthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const previousDiff = Math.abs(today.getTime() - previousMonthEnd.getTime());
    const currentDiff = Math.abs(currentMonthEnd.getTime() - today.getTime());
    return isoDate(currentDiff <= previousDiff ? currentMonthEnd : previousMonthEnd);
  }

  function todayIso() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return isoDate(today);
  }

  function currentTimeLabel() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }

  function defaultReadingDate() {
    const meter = selectedMeter();
    if (state.selectedMeterId === ELECTRICITY_GROUP_ID || (meter && meter.resource_type === "electricity")) {
      return nearestMonthEndIso();
    }
    if (meter && meter.resource_type === "heat") return todayIso();
    return nearestMonthEndIso();
  }

  function applyDefaultReadingDate() {
    if (!state.readingDateManual) state.readingDate = defaultReadingDate();
  }

  function activeHeatMeters() {
    return activeMeters("heat");
  }

  function meterById(id) {
    return state.meters.find(meter => String(meter.id) === String(id)) || null;
  }

  function applyChartMeterDefaults() {
    if (state.chartMeterDefaultsHome === state.homeCode) return;
    state.chartMeterDefaultsHome = state.homeCode;
    activeHeatMeters().forEach(meter => state.chartDisabledMeters.add(String(meter.id)));
  }

  function selectMeter(nextId) {
    const previousId = String(state.selectedMeterId || "");
    const next = String(nextId || "");
    const previousMeter = meterById(previousId);
    const nextMeter = meterById(next);
    state.selectedMeterId = next;
    if (!nextMeter || nextMeter.resource_type !== "heat") return;
    const nextChartId = String(nextMeter.id);
    if (state.chartDisabledMeters.has(nextChartId)) {
      state.chartDisabledMeters.delete(nextChartId);
      if (previousMeter && previousMeter.resource_type === "heat") state.chartDisabledMeters.add(String(previousMeter.id));
    }
  }

  function monthCodeFromDate(value) {
    const d = new Date(value || Date.now());
    if (Number.isNaN(d.getTime())) return 0;
    return d.getFullYear() * 12 + d.getMonth() + 1;
  }

  function dateLabel(value) {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  }

  function num(value, fallback) {
    const n = Number(String(value == null ? "" : value).replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));
    return Number.isFinite(n) ? n : fallback;
  }

  function fmt(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString("uk-UA", { maximumFractionDigits: 4 }) : "";
  }

  function uiText(value) {
    return String(value || "").replace(/(\p{L})-(\p{L})/gu, "$1$2");
  }

  function uiChannelLabel(channel) {
    return uiText(channel && (channel.label || channel.code) || "Канал");
  }

  function readingDelta(current, previous, channel) {
    const currentNum = num(current, NaN);
    const previousNum = num(previous, NaN);
    if (!Number.isFinite(currentNum) || !Number.isFinite(previousNum)) return null;
    let delta = channel && channel.is_reverse ? previousNum - currentNum : currentNum - previousNum;
    const rollover = num(channel && channel.max_value, NaN);
    if (delta < 0 && Number.isFinite(rollover) && rollover > 0) {
      while (delta < 0) delta += rollover;
    }
    return delta;
  }

  function canEditHome(code) {
    return EDIT_ROLES.has(roles && roles[String(code)]);
  }

  function editableHomes() {
    return (homes || []).filter(home => canEditHome(home.code));
  }

  function homeName(code) {
    const home = (homes || []).find(h => String(h.code) === String(code));
    return home ? (home.name || home.org || home.code) : code;
  }

  function homeMeta(code) {
    return Object.assign(
      {},
      String(code || "") === String(activeHomeCode || "") ? { org, adr } : {},
      (homes || []).find(h => String(h.code) === String(code)) || {},
      (window.homeData && window.homeData[String(code || "")]) || {},
      { code: code || "" }
    );
  }

  function valueByKey(source, keys) {
    const obj = source || {};
    for (const key of keys) {
      if (obj[key] != null && String(obj[key]).trim()) return String(obj[key]).trim();
    }
    const lower = {};
    Object.keys(obj).forEach(key => { lower[key.toLowerCase()] = obj[key]; });
    for (const key of keys) {
      const value = lower[String(key).toLowerCase()];
      if (value != null && String(value).trim()) return String(value).trim();
    }
    return "";
  }

  function homeOkpo(code) {
    const home = homeMeta(code);
    const direct = valueByKey(home, ["okpo", "okpo1", "code", "edrpou", "edrpou_code", "ЄДРПОУ"]);
    if (direct) return direct;
    const map = typeof getReplacementMap === "function" ? getReplacementMap(home || {}) : {};
    return valueByKey(map, ["okpo", "okpo1", "code", "edrpou", "edrpou_code", "ЄДРПОУ"]);
  }

  function homeChair(code) {
    const home = homeMeta(code);
    const direct = valueByKey(home, ["Голова", "голова", "головаfull", "ГоловаFull", "chair", "chair_full", "Председатель"]);
    if (direct) return direct;
    const map = typeof getReplacementMap === "function" ? getReplacementMap(home || {}) : {};
    return valueByKey(map, ["Голова", "голова", "головаfull", "ГоловаFull", "chair", "chair_full", "Председатель"]);
  }

  function homePhone(code) {
    const home = homeMeta(code);
    const direct = valueByKey(home, ["tel", "phone", "Телефон", "телефон", "Конт.тел", "Контактний телефон"]);
    if (direct) return direct;
    const map = typeof getReplacementMap === "function" ? getReplacementMap(home || {}) : {};
    return valueByKey(map, ["tel", "phone", "Телефон", "телефон", "Конт.тел", "Контактний телефон"]);
  }

  function getContainer() {
    return document.getElementById("preview") || document.getElementById("maincontainer");
  }

  function ensureRenderContainer() {
    let preview = document.getElementById("preview");
    if (preview) return preview;
    const main = document.getElementById("maincontainer");
    if (!main) return null;
    main.innerHTML = `<div id="preview"></div>`;
    return document.getElementById("preview");
  }

  function channelsForMeter(meterId) {
    return state.channels
      .filter(ch => String(ch.meter_id) === String(meterId))
      .sort((a, b) => (Number(a.sort_order) || 1000) - (Number(b.sort_order) || 1000) || String(a.code).localeCompare(String(b.code), "uk"));
  }

  function readingForMeterAt(meterId, readingDate) {
    return state.readings.find(row => String(row.meter_id) === String(meterId) && row.reading_date === readingDate) || null;
  }

  function readingForMeter(meterId) {
    return readingForMeterAt(meterId, state.readingDate);
  }

  function valuesForReading(readingId) {
    return state.values.filter(row => String(row.reading_id) === String(readingId));
  }

  function currentValueFor(channelId, readingId) {
    if (!readingId) return "";
    const found = valuesForReading(readingId).find(row => String(row.channel_id) === String(channelId));
    return found ? found.current_value || "" : "";
  }

  function inputDraftKey(meterId, channelId, date = state.readingDate) {
    return JSON.stringify([String(date || ""), String(meterId || ""), String(channelId || "")]);
  }

  function rememberInput(row, value) {
    if (!row) return;
    state.inputDrafts.set(inputDraftKey(row.dataset.meterId, row.dataset.channelId), value);
    // Keep the alternate desktop/mobile layout in sync across rotation or resizing.
    const peer = row.dataset.maMode === "desktop" ? "mobile" : "desktop";
    const other = document.querySelector(`[data-ma-mode="${peer}"][data-channel-id="${CSS.escape(row.dataset.channelId)}"]`);
    if (other) {
      other.querySelector("input").value = value;
      recalcReadingRow(other);
    }
    state.inputDirty = true;
  }

  function previousReadingForAt(meterId, readingDate) {
    return state.readings
      .filter(row => String(row.meter_id) === String(meterId) && row.reading_date < readingDate)
      .sort((a, b) => String(b.reading_date).localeCompare(String(a.reading_date)))[0] || null;
  }

  function previousValueForAt(meterId, channelId, readingDate) {
    // The initial load only contains the latest date. A replacement also has its own opening value.
    if (meterById(meterId)?.resource_type === "electricity") {
      const saved = valueForReading(readingForMeterAt(meterId,readingDate)?.id,channelId)?.previous_value;
      if (String(saved ?? "").trim()) return String(saved);
    }
    const previousReadings = state.readings
      .filter(row => String(row.meter_id) === String(meterId) && row.reading_date < readingDate)
      .sort((a, b) => String(b.reading_date).localeCompare(String(a.reading_date)));
    for (const reading of previousReadings) {
      const found = state.values.find(row => String(row.reading_id) === String(reading.id) && String(row.channel_id) === String(channelId));
      if (found && String(found.current_value || "").trim() !== "") return found.current_value;
    }
    return "";
  }

  function channelForMeterByCode(meterId, code) {
    const target = String(code || "").trim().toLowerCase();
    return channelsForMeter(meterId).find(channel => String(channel.code || "").trim().toLowerCase() === target) || null;
  }

  function valueForReadingChannelCode(meterId, readingId, code) {
    const channel = channelForMeterByCode(meterId, code);
    return channel ? currentValueFor(channel.id, readingId) : "";
  }

  function daysBetweenDates(fromDate, toDate) {
    const from = new Date(`${fromDate || ""}T00:00:00`);
    const to = new Date(`${toDate || ""}T00:00:00`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
    return Math.max(0, Math.round((to.getTime() - from.getTime()) / 86400000));
  }

  function workTimeUnitMultiplier(meterId, channel, previousReading, previousNumber) {
    const unit = String(channel && channel.input_unit || "").trim().toLowerCase();
    if (unit.includes("дн") || unit.includes("day")) return 1;
    if (unit.includes("год") || unit.includes("hour") || unit === "h" || unit === "hr") return 24;

    const beforePreviousReading = previousReadingForAt(meterId, previousReading && previousReading.reading_date);
    if (!beforePreviousReading) return 1;
    const beforePreviousValue = currentValueFor(channel.id, beforePreviousReading.id);
    const beforePreviousNumber = num(beforePreviousValue, NaN);
    if (!Number.isFinite(beforePreviousNumber)) return 1;
    const previousDays = daysBetweenDates(beforePreviousReading.reading_date, previousReading.reading_date);
    if (!previousDays) return 1;
    const previousChange = Math.abs(previousNumber - beforePreviousNumber);
    const daysError = Math.abs(previousChange - previousDays);
    const hoursError = Math.abs(previousChange - previousDays * 24);
    return hoursError < daysError ? 24 : 1;
  }

  function parseTimeValue(value) {
    const match = String(value || "").trim().match(/^(\d{1,2})(?::(\d{1,2}))?/);
    if (!match) return { hours: 0, minutes: 0 };
    const hours = Math.min(23, Math.max(0, Number(match[1]) || 0));
    const minutes = Math.min(59, Math.max(0, Number(match[2]) || 0));
    return { hours, minutes };
  }

  function dateTimeFromValues(dateValue, timeValue) {
    const date = parseDateValue(dateValue);
    if (!date) return null;
    const time = parseTimeValue(timeValue);
    date.setHours(time.hours, time.minutes, 0, 0);
    return date;
  }

  function workTimeDateValue(meterId, reading, fallbackDate) {
    const date = reading ? valueForReadingChannelCode(meterId, reading.id, "current_date") : "";
    return String(date || "").trim() || dateLabel(fallbackDate);
  }

  function workTimeTimeValue(meterId, reading) {
    const time = reading ? valueForReadingChannelCode(meterId, reading.id, "current_time") : "";
    return String(time || "").trim() || "10:00";
  }

  function workTimeStep(meterId, channel, previousReading, previousNumber, readingDate, currentDateValue, currentTimeValue) {
    const unitMultiplier = workTimeUnitMultiplier(meterId, channel, previousReading, previousNumber);
    const previousDate = workTimeDateValue(meterId, previousReading, previousReading && previousReading.reading_date);
    const currentDate = String(currentDateValue || "").trim() || dateLabel(readingDate);
    if (unitMultiplier === 24) {
      const previousTime = workTimeTimeValue(meterId, previousReading);
      const currentTime = String(currentTimeValue || "").trim() || currentTimeLabel();
      const from = dateTimeFromValues(previousDate, previousTime);
      const to = dateTimeFromValues(currentDate, currentTime);
      if (from && to) return Math.max(0, Math.round((to.getTime() - from.getTime()) / 3600000));
    }
    return daysBetweenDates(previousDate, currentDate);
  }

  function signedDaysBetweenDates(fromDate, toDate) {
    const from = parseDateValue(fromDate);
    const to = parseDateValue(toDate);
    if (!from || !to) return null;
    return Math.round((to.getTime() - from.getTime()) / 86400000);
  }

  function parseDateValue(value) {
    const text = String(value || "").trim();
    let match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const d = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    match = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (match) {
      const d = new Date(`${match[3]}-${String(match[2]).padStart(2, "0")}-${String(match[1]).padStart(2, "0")}T00:00:00`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  function defaultCurrentValueFor(meter, channel, readingDate) {
    const code = String(channel && channel.code || "").trim().toLowerCase();
    if (code === "current_date") return dateLabel(readingDate);
    if (code === "current_time") return currentTimeLabel();
    if (code === "error_hours") return "0";
    if (code === "error_code") return "-";
    if (code === "work_time") {
      const previousReading = previousReadingForAt(meter && meter.id, readingDate);
      if (!previousReading) return "";
      const previousValue = currentValueFor(channel.id, previousReading.id);
      const previousNumber = num(previousValue, NaN);
      if (!Number.isFinite(previousNumber)) return "";
      const step = workTimeStep(meter && meter.id, channel, previousReading, previousNumber, readingDate);
      return fmt(channel && channel.is_reverse ? previousNumber - step : previousNumber + step);
    }
    return "";
  }

  function currentValueOrDefaultFor(meter, channel, readingId, readingDate) {
    const key = inputDraftKey(meter && meter.id, channel && channel.id, readingDate);
    if (state.inputDrafts.has(key)) return state.inputDrafts.get(key);
    const current = currentValueFor(channel.id, readingId);
    if (String(current || "").trim() !== "") return current;
    return defaultCurrentValueFor(meter, channel, readingDate || state.readingDate);
  }

  function previousValueFor(meterId, channelId) {
    return previousValueForAt(meterId, channelId, state.readingDate);
  }

  function historicalDeltasForChannel(meterId, channelId) {
    const channel = channelById(channelId);
    const selected = new Date(`${state.readingDate}T00:00:00`);
    if (Number.isNaN(selected.getTime())) return [];
    const since = new Date(selected);
    since.setFullYear(since.getFullYear() - 1);
    const readings = state.readings
      .filter(row => String(row.meter_id) === String(meterId) && row.reading_date < state.readingDate)
      .sort((a, b) => String(a.reading_date).localeCompare(String(b.reading_date)));
    const points = readings.map(reading => {
      const found = state.values.find(row => String(row.reading_id) === String(reading.id) && String(row.channel_id) === String(channelId));
      const value = found && String(found.current_value || "").trim() !== "" ? num(found.current_value, NaN) : NaN;
      return { date: reading.reading_date, value };
    }).filter(point => Number.isFinite(point.value));
    const deltas = [];
    for (let i = 1; i < points.length; i += 1) {
      const date = new Date(`${points[i].date}T00:00:00`);
      const delta = readingDelta(points[i].value, points[i - 1].value, channel);
      if (date >= since && Number.isFinite(delta) && delta >= 0) deltas.push(delta);
    }
    return deltas;
  }

  function autoConsumptionBounds(meterId, channelId) {
    const deltas = historicalDeltasForChannel(meterId, channelId);
    if (!deltas.length) return { min: "", max: "" };
    const min = Math.max(0, Math.min(...deltas) * 0.7);
    const max = Math.max(...deltas) * 1.3;
    return {
      min: Number.isFinite(min) ? min : "",
      max: Number.isFinite(max) && max > 0 ? max : ""
    };
  }

  function meterLabel(meter) {
    return (meter && meter.name) || "Новий прилад";
  }

  function resourceLabel(value) {
    return (RESOURCE_TYPES.find(item => item.id === value) || {}).label || value || "";
  }

  function channelLabelWithUnit(channel, unitField) {
    const label = channel.label || channel.code || "";
    const unit = channel[unitField] || "";
    return `${escapeHtml(label)}${unit ? `<small>${escapeHtml(unit)}</small>` : ""}`;
  }

  function heatUnitLabel(unit) {
    return String(unit || "").replace(/m3/gi, "м³");
  }

  function heatChannelLabel(channel) {
    const label = channel.label || channel.code || "";
    const unit = heatUnitLabel(channel.input_unit || "");
    return `${escapeHtml(label)}${unit ? ` <small>${escapeHtml(unit)}</small>` : ""}`;
  }

  function heatActHeaderLabel(channel) {
    const rawLabel = String(channel.label || channel.code || "");
    const label = escapeHtml(rawLabel).replace(/\s+/g, "<br>");
    const unit = heatUnitLabel(channel.input_unit || "");
    return `${label}${unit ? `<br><small>${escapeHtml(unit)}</small>` : ""}`;
  }

  function heatChannelClass(channel) {
    const code = String(channel.code || "").toLowerCase();
    const label = String(channel.label || "").toLowerCase();
    if (/error|помил|current_time|час$/.test(code) || /код помилки|поточний час/.test(label)) return "ma-heat-col-narrow";
    if (/work_time/.test(code) || /час роботи/.test(label)) return "ma-heat-col-small";
    if (/flow|power|temp|hours/.test(code) || /витрата|потуж|температур|годин/.test(label)) return "ma-heat-col-small";
    return "";
  }

  function heatColumnWidth(channel) {
    const code = String(channel.code || "").toLowerCase();
    if (code === "work_time") return "40pt";
    if (code === "error_code") return "36pt";
    if (code === "current_date") return "78pt";
    if (code === "current_time") return "46pt";
    if (code === "error_hours") return "46pt";
    const cls = heatChannelClass(channel);
    if (cls === "ma-heat-col-narrow") return "44pt";
    if (cls === "ma-heat-col-small") return "54pt";
    return "58pt";
  }

  function heatCellStyle(channel) {
    return `width:${heatColumnWidth(channel)};mso-width-source:userset`;
  }

  function heatHeaderCellStyle(channel) {
    return `${heatCellStyle(channel)};font-weight:normal;font-size:${channelShowsDelta(channel) ? "12pt" : "10pt"}`;
  }

  function channelShowsDelta(channel) {
    return (channel.value_type || "number") === "number";
  }

  function heatShowDelta(channel) {
    return channelShowsDelta(channel);
  }

  function channelById(channelId) {
    return state.channels.find(channel => String(channel.id) === String(channelId)) || null;
  }

  function isWorkTimeChannel(channel) {
    return String(channel && channel.code || "").trim().toLowerCase() === "work_time";
  }

  function selectedMeter() {
    if (state.selectedMeterId === ELECTRICITY_GROUP_ID) {
      return state.meters.find(meter => meter.is_active !== false && meter.resource_type === "electricity") || null;
    }
    return state.meters.find(meter => String(meter.id) === String(state.selectedMeterId)) || null;
  }

  function meterById(meterId) {
    return state.meters.find(meter => String(meter.id) === String(meterId)) || null;
  }


  function renderMeterList() {
    if (!state.meters.length) return `<div class="ma-empty">Прилади ще не додані.</div>`;
    const electricMeters = activeMeters("electricity");
    const heatMeters = activeMeters("heat");
    const items = [];
    if (electricMeters.length) {
      items.push(`<button type="button" class="ma-meter-row ${state.selectedMeterId === ELECTRICITY_GROUP_ID ? "is-selected" : ""}" data-ma-select-meter="${ELECTRICITY_GROUP_ID}">
        <span>
          <strong>Електроенергія</strong>
          <small>${electricMeters.length} лічильників</small>
        </span>
      </button>`);
    }
    heatMeters.forEach(meter => {
      const selected = String(meter.id) === String(state.selectedMeterId);
      const channels = readingChannelsFor(meter);
      items.push(`<button type="button" class="ma-meter-row ${selected ? "is-selected" : ""}" data-ma-select-meter="${escapeHtml(meter.id)}">
        <span>
          <strong>Тепло - ${escapeHtml(meterLabel(meter))}</strong>
          <small>${channels.length || 0} каналів</small>
        </span>
      </button>`);
    });
    return items.join("") || `<div class="ma-empty">Немає активних приладів.</div>`;
  }

  function activeMeters(resourceType) {
    return state.meters
      .filter(meter => meter.is_active !== false && (!resourceType || meter.resource_type === resourceType));
  }

  function readingChannelsFor(meter) {
    return channelsForMeter(meter.id).filter(channel => channel.is_active !== false && channel.is_reading !== false);
  }

  function orderedElectricityMeters() {
    // Preserve the configured sort_order and name within each group.
    const nonApartment = meter => meter.is_non_apartment ?? (meter.role !== "resident");
    return activeMeters("electricity").sort((a, b) => Number(nonApartment(b)) - Number(nonApartment(a)));
  }

  function selectedInputMeters() {
    if (state.selectedMeterId === ELECTRICITY_GROUP_ID) return orderedElectricityMeters();
    const meter = selectedMeter();
    return meter ? [meter] : [];
  }

  function channelColumnLabel(meter, channel, channelCount) {
    const meterText = meterLabel(meter);
    const channelText = channel.label || channel.code || "";
    const unit = channel.input_unit || "";
    const small = [];
    if (channelCount > 1 && channelText) small.push(channelText);
    if (unit) small.push(unit);
    return `<strong>${escapeHtml(meterText)}</strong>${small.length ? `<small>${escapeHtml(small.join(" · "))}</small>` : ""}`;
  }

  function historyChannelHead(text) {
    const parts = String(text || "").split(" · ");
    const label = parts.shift() || "";
    const unit = parts.join(" · ");
    return `${escapeHtml(label)}${unit ? `<small>${escapeHtml(unit)}</small>` : ""}`;
  }

  function historyHeaderCell(content, showDelta) {
    if (!showDelta) return `<th class="ma-history-channel-head ma-history-no-delta" rowspan="2">${content}</th>`;
    return `<th class="ma-history-channel-head ma-history-has-delta" colspan="2">${content}</th>`;
  }

  function inputCell(meter, channel, index, mode, includeDelta, consumption = false) {
    const reading = readingForMeter(meter.id);
    const current = currentValueOrDefaultFor(meter, channel, reading && reading.id, state.readingDate);
    const previous = previousValueFor(meter.id, channel.id);
    const factor = num(channel.unit_factor ?? 1, 1) * num(meter.calculation_factor ?? 1, 1);
    const showDelta = channelShowsDelta(channel);
    const renderDelta = includeDelta == null ? showDelta : includeDelta;
    const delta = showDelta && current !== "" && previous !== "" ? readingDelta(current, previous, channel) : null;
    const report = delta == null ? null : delta * factor;
    const autoBounds = autoConsumptionBounds(meter.id, channel.id);
    const deltaId = `ma-delta-${index}`;
    const saved = valueForReading(reading?.id,channel.id);
    const amount = !consumption ? delta : !state.inputDrafts.has(inputDraftKey(meter.id,channel.id)) &&
      saved?.report_value != null ? saved.report_value : report;
    return `${consumption ? `<td data-ma-prev>${escapeHtml(previous || "—")}</td>` : ""}<td data-ma-reading-row data-ma-mode="${escapeHtml(mode || "desktop")}" data-meter-id="${escapeHtml(meter.id)}" data-channel-id="${escapeHtml(channel.id)}" data-previous="${escapeHtml(previous)}" data-factor="${escapeHtml(factor)}" data-min="${escapeHtml(channel.min_consumption ?? "")}" data-max="${escapeHtml(channel.max_consumption ?? "")}" data-auto-min="${escapeHtml(autoBounds.min)}" data-auto-max="${escapeHtml(autoBounds.max)}" data-delta-target="${escapeHtml(deltaId)}">
      <input name="current_value" value="${escapeHtml(current)}">
      <div class="ma-reading-warning" data-ma-warning hidden></div>
      <span data-ma-report hidden>${escapeHtml(report == null ? "" : fmt(report))}</span>
    </td>${renderDelta ? `<td id="${escapeHtml(deltaId)}" data-ma-delta ${consumption ? "data-ma-consumption" : ""}>${escapeHtml(showDelta && amount != null ? fmt(amount) : consumption ? "—" : "")}</td>` : ""}`;
  }

  function readingInputAttrs(meter, channel, index, mode) {
    const reading = readingForMeter(meter.id);
    const current = currentValueOrDefaultFor(meter, channel, reading && reading.id, state.readingDate);
    const previous = previousValueFor(meter.id, channel.id);
    const factor = num(channel.unit_factor ?? 1, 1) * num(meter.calculation_factor ?? 1, 1);
    const showDelta = channelShowsDelta(channel);
    const delta = showDelta && current !== "" && previous !== "" ? readingDelta(current, previous, channel) : null;
    const autoBounds = autoConsumptionBounds(meter.id, channel.id);
    return {
      current,
      previous,
      showDelta,
      delta,
      attrs: `data-ma-reading-row data-ma-mode="${escapeHtml(mode)}" data-meter-id="${escapeHtml(meter.id)}" data-channel-id="${escapeHtml(channel.id)}" data-previous="${escapeHtml(previous)}" data-factor="${escapeHtml(factor)}" data-min="${escapeHtml(channel.min_consumption ?? "")}" data-max="${escapeHtml(channel.max_consumption ?? "")}" data-auto-min="${escapeHtml(autoBounds.min)}" data-auto-max="${escapeHtml(autoBounds.max)}" data-delta-target="ma-mobile-delta-${escapeHtml(index)}"`
    };
  }

  function historyForMeter(meterId) {
    const meterReadings = state.readings
      .filter(row => String(row.meter_id) === String(meterId))
      .sort((a, b) => String(b.reading_date).localeCompare(String(a.reading_date)));
    return meterReadings.map(reading => ({
      reading,
      values: state.values.filter(value => String(value.reading_id) === String(reading.id))
    }));
  }

  function latestReadingDateForMeter(meterId) {
    const latest = state.readings
      .filter(row => String(row.meter_id) === String(meterId))
      .sort((a, b) => String(b.reading_date).localeCompare(String(a.reading_date)))[0];
    return latest ? latest.reading_date : "";
  }

  function actDateForMeter(meter) {
    if (!meter || !meter.id) return state.readingDate;
    // The first active meter may not have existed in the selected month.
    if (electricityScreen && meter.resource_type === "electricity" && state.selectedMeterId === ELECTRICITY_GROUP_ID) {
      if (state.actReadingDate) return state.actReadingDate;
      if (state.readingDateManual || electricityScreen.months.get(monthCodeFromDate(state.readingDate))?.date === state.readingDate)
        return state.readingDate;
    }
    if (state.actReadingDate && readingForMeterAt(meter.id, state.actReadingDate)) return state.actReadingDate;
    return latestReadingDateForMeter(meter.id) || state.readingDate;
  }

  function readingValueAt(meter, channel, readingDate) {
    const reading = readingForMeterAt(meter.id, readingDate);
    return valueForReading(reading && reading.id, channel.id);
  }

  function allHistoryDatesForMeters(meters) {
    return Array.from(new Set(state.readings
      .filter(row => meters.some(meter => String(meter.id) === String(row.meter_id)))
      .map(row => row.reading_date)))
      .filter(date => date !== state.readingDate)
      .sort((a, b) => String(b).localeCompare(String(a)));
  }

  function historyChunkMonths(meters) {
    return meters.length < 10 ? 60 : 1;
  }

  function visibleHistoryDates(meters, allDates) {
    return allDates.slice(0, historyChunkMonths(meters) * state.historyChunksVisible);
  }

  function moreHistoryLabel(meters) {
    return meters.length < 10 ? "Показати ще 5 років" : "Показати ще 1 місяць";
  }

  function renderWideReadingsTable(meters) {
    const pairs = meters.flatMap(meter => {
      const channels = readingChannelsFor(meter);
      return channels.map(channel => ({ meter, channel, channelCount: channels.length, showDelta: channelShowsDelta(channel) }));
    });
    const selected = selectedMeter();
    const selectedDate = selected ? actDateForMeter(selected) : "";
    const allDates = allHistoryDatesForMeters(meters);
    const dates = visibleHistoryDates(meters, allDates);
    const tableColspan = 1 + pairs.reduce((sum, pair) => sum + (pair.showDelta ? 2 : 1), 0);
    return `<table class="ma-table ma-history-table ma-history-table-wide">
      <thead>
        <tr><th rowspan="2">Дата</th>${pairs.map(pair => historyHeaderCell(channelColumnLabel(pair.meter, pair.channel, pair.channelCount), pair.showDelta)).join("")}</tr>
        <tr>${pairs.map(pair => pair.showDelta ? `<th>Покази</th><th>Різниця</th>` : "").join("")}</tr>
      </thead>
      <tbody>
        <tr class="ma-input-history-row ${selectedDate === state.readingDate ? "is-selected" : ""}" data-ma-act-date="${escapeHtml(state.readingDate)}">
          <td><input type="date" data-ma-reading-date value="${escapeHtml(state.readingDate)}"></td>
          ${pairs.map((pair, index) => inputCell(pair.meter, pair.channel, index, "desktop", pair.showDelta)).join("")}
        </tr>
        ${dates.map(date => {
          const rowSelected = date === selectedDate;
          return `<tr class="ma-history-row ${rowSelected ? "is-selected" : ""}" data-ma-act-date="${escapeHtml(date)}">
            <td>${escapeHtml(dateLabel(date))}</td>
            ${pairs.map(pair => {
              const value = readingValueAt(pair.meter, pair.channel, date);
              return `<td>${escapeHtml(value ? value.current_value : "")}</td>${pair.showDelta ? `<td>${escapeHtml(value && value.delta_value != null ? fmt(value.delta_value) : "")}</td>` : ""}`;
            }).join("")}
          </tr>`;
        }).join("") || `<tr><td colspan="${tableColspan}" class="ma-empty-cell">Історії ще немає.</td></tr>`}
        ${allDates.length > dates.length ? `<tr class="ma-history-more-row"><td colspan="${tableColspan}"><button type="button" class="gr-btn" data-ma-more-history>${moreHistoryLabel(meters)}</button></td></tr>` : ""}
      </tbody>
    </table>`;
  }

  let apartmentQuery = "", apartmentId = "";

  async function openElectricityPeriod(date) {
    state.readingDateManual=true;
    state.readingDate=state.actReadingDate=date;
    state.electricityInputSelected=false;
    apartmentId="";
    await loadData();
  }

  function apartmentTools(meters) {
    if (meters.length < 6 || state.selectedMeterId !== ELECTRICITY_GROUP_ID) return "";
    return `<div data-ma-browser>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0">
        <input type="search" data-ma-find aria-label="Пошук квартири або лічильника"
          placeholder="Квартира, прізвище або № лічильника" style="width:340px;max-width:100%" value="${escapeHtml(apartmentQuery)}">
        <span data-ma-count aria-live="polite"></span>
        <button class="gr-btn" type="button" data-ma-back hidden>← До показань</button>
      </div>
      <div data-ma-detail hidden></div>
    </div>`;
  }

  function apartmentButton(meter) {
    if (state.selectedMeterId !== ELECTRICITY_GROUP_ID || !state.largeElectricityList) return "";
    return `<button type="button" data-ma-apartment="${escapeHtml(meter.id)}"
      aria-label="Історія: ${escapeHtml(meterLabel(meter))}"
      style="background:none;border:0;color:#175993;text-decoration:underline;cursor:pointer;padding:5px 8px;font:inherit">Історія</button>`;
  }

  function apartmentHistory(meter, archived) {
    const screen = electricityScreen;
    if (screen && !screen.detail.has(meter.id)) readApartment(meter,screen);
    const detail = screen?.detail.get(meter.id);
    if (detail?.error) return "<p>Не вдалося отримати історію. Відкрийте її повторно.</p>";
    if (screen && !detail?.rows) return "<p>Завантаження історії…</p>";
    const rows = (detail?.rows || archived).slice();
    const channels = new Map(readingChannelsFor(meter).map(ch=>[ch.id,ch]));
    const readings = new Map(state.readings.filter(r=>r.meter_id===meter.id).map(r=>[r.id,r]));
    if (!screen) for (const v of state.values) {
      const r = readings.get(v.reading_id), channel = channels.get(v.channel_id);
      if (!r || !channel) continue;
      const factor = Number(channel.unit_factor ?? 1)*Number(meter.calculation_factor ?? 1);
      rows.push({meter,reading_date:r.reading_date,report_month:r.report_month,
        previous:v.previous_value,current:v.current_value,
        report:v.report_value ?? (v.delta_value == null ? null : Number(v.delta_value)*factor)});
    }
    const months = new Map();
    for (const r of rows.sort((a,b)=>b.reading_date.localeCompare(a.reading_date))) {
      const key = Number(r.report_month || monthCodeFromDate(r.reading_date));
      if (!months.has(key)) months.set(key,[]);
      months.get(key).push(r);
    }
    const cell = x => escapeHtml(String(x ?? "").trim() || "—");
    const warning = !state.historyLoaded || electricityData?.loading ? "Історія ще неповна." :
      electricityData?.archiveError ? "Архів замінених лічильників недоступний." : "";
    return `<div style="margin:12px 0"><strong>${escapeHtml(meterLabel(meter))}</strong>
      · № ${cell(meter.meter_number)} · Збережені показання ${warning}</div>
      <div class="ma-history-scroll"><table class="ma-table ma-history-table">
      <thead><tr><th>Дата</th><th>№ лічильника</th><th>Попередні</th><th>Поточні</th><th>Споживання, кВт·год</th></tr></thead>
      <tbody>${Array.from(months.values(), group=>{
        const replaced = new Set(group.map(r=>r.meter.id)).size>1;
        const total = group.every(r=>r.report!=null) ? fmt(group.reduce((s,r)=>s+Number(r.report),0)) : "—";
        return group.reverse().map(r=>`<tr><td>${cell(window.BankPresentation?.date(r.reading_date) || dateLabel(r.reading_date).replace(/^0/,""))}</td>
          <td>${cell(r.meter.meter_number)}</td><td>${cell(r.previous)}</td><td>${cell(r.current)}</td>
          <td>${r.report==null?"—":fmt(r.report)}</td></tr>`).join("") +
          (group.length>1 ? `<tr style="background:#eef5ff;font-weight:600"><td colspan="4">${replaced?"Заміна лічильника · ":""}Разом за місяць</td><td>${total}</td></tr>` : "");
      }).join("") || '<tr><td colspan="5">Немає показань</td></tr>'}</tbody></table></div>`;
  }

  function updateApartmentBrowser(root) {
    const panels = root.querySelectorAll("[data-ma-browser]");
    if (!panels.length) return;
    const archive = new Map();
    if (electricityData?.homeCode === state.homeCode) for (const r of electricityScreen ? electricityScreen.inactive.map(meter=>({meter})) : electricityData.archived) {
      const key = r.meter.eic_code;
      if (!key) continue;
      if (!archive.has(key)) archive.set(key,[]);
      archive.get(key).push(r);
    }
    const query = apartmentQuery.trim().toLowerCase();
    const meters = orderedElectricityMeters();
    let matches = meters.filter(m=>{
      if (!query) return true;
      const label = meterLabel(m);
      if (/^\d{1,3}$/.test(query)) return Number(label.match(/^\s*(\d+)/)?.[1])===Number(query);
      const old = archive.get(m.eic_code) || [];
      const text = [label,m.meter_number,m.eic_code,...old.map(r=>r.meter.meter_number)].join(" ");
      return text.toLowerCase().includes(query) || !!window.BankSearch?.test(text,query);
    });
    if (/^\d{1,3}$/.test(query)) {
      const flats = matches.filter(m=>m.role==="resident" && !m.is_non_apartment);
      if (flats.length) matches=flats;
    }
    const ids = new Set(matches.map(m=>String(m.id)));
    const selected = matches.find(m=>String(m.id)===apartmentId);
    for (const panel of panels) {
      const box = panel.parentElement;
      panel.dataset.firstMatch = matches[0]?.id || "";
      const input = panel.querySelector("[data-ma-find]");
      if (input.value!==apartmentQuery) input.value=apartmentQuery;
      panel.querySelector("[data-ma-count]").textContent = matches.length ? matches.length+" з "+meters.length : "Нічого не знайдено";
      panel.querySelector("[data-ma-back]").style.display = selected ? "inline-flex" : "none";
      panel.querySelector("[data-ma-back]").hidden = !selected;
      const mobileDate = box.querySelector(".ma-mobile-date");
      if (mobileDate) mobileDate.style.display = selected ? "none" : "";
      const detail = panel.querySelector("[data-ma-detail]");
      detail.hidden = !selected;
      detail.innerHTML = selected ? apartmentHistory(selected,archive.get(selected.eic_code)||[]) : "";
      const grid = box.querySelector(":scope > .ma-history-scroll");
      if (grid) grid.style.display = selected ? "none" : "";
      let first = null;
      for (const btn of box.querySelectorAll("[data-ma-apartment]")) {
        const row = btn.closest("tr,article");
        const visible = ids.has(btn.dataset.maApartment);
        row.style.display = visible && !(selected && !grid) ? "" : "none";
        if (visible && !first && row.matches(".ma-input-history-row")) first=row;
      }
      const date = grid?.querySelector("[data-ma-reading-date]")?.closest("td");
      if (first && date) {
        if (date.parentElement!==first) first.prepend(date);
        date.rowSpan=matches.length;
      }
      if (grid && !selected && input===document.activeElement) grid.scrollTop=0;
    }
  }

  function renderMeterRowsReadingsTable(meters) {
    const selected = selectedMeter();
    const selectedDate = selected ? actDateForMeter(selected) : "";
    const electric = meters.every(m => m.resource_type === "electricity");
    const maxChannels = Math.max(1, ...meters.map(meter => readingChannelsFor(meter).length));
    const allDates = electric ? [] : allHistoryDatesForMeters(meters);
    const dates = visibleHistoryDates(meters, allDates);
    const columnShowDelta = Array.from({ length: maxChannels }, (_, index) => meters.some(meter => {
      const channel = readingChannelsFor(meter)[index];
      return channel && channelShowsDelta(channel);
    }));
    const tableColspan = 2 + (electric ? columnShowDelta.filter(Boolean).length : 0) + columnShowDelta.reduce((sum, showDelta) => sum + (showDelta ? 2 : 1), 0);
    const headerPairs = Array.from({ length: maxChannels }, (_, index) => {
      const labels = Array.from(new Set(meters.map(meter => {
        const channel = readingChannelsFor(meter)[index];
        if (!channel) return "";
        return [channel.label || channel.code || `Канал ${index + 1}`, channel.input_unit || ""].filter(Boolean).join(" · ");
      }).filter(Boolean)));
      const label = labels.length === 1 ? labels[0] : `Канал ${index + 1}`;
      if (electric && columnShowDelta[index]) return `<th colspan="3">${escapeHtml(maxChannels === 1 ? "Електроенергія" : label)}</th>`;
      return historyHeaderCell(historyChannelHead(label), columnShowDelta[index]);
    }).join("");
    const renderCells = (meter, date, inputBase) => {
      const channels = readingChannelsFor(meter);
      const cells = Array.from({ length: maxChannels }, (_x, index) => {
        const channel = channels[index];
        const showDeltaColumn = columnShowDelta[index];
        const consumption = electric && showDeltaColumn;
        if (!channel && consumption) return "<td></td><td></td><td></td>";
        if (!channel) return `<td></td>${showDeltaColumn ? `<td></td>` : ""}`;
        if (inputBase != null) return inputCell(meter, channel, inputBase + index, "desktop", showDeltaColumn, consumption);
        const showDelta = channelShowsDelta(channel);
        const value = readingValueAt(meter, channel, date);
        if (consumption) {
          const report = value?.report_value ?? (value?.delta_value == null ? null :
            num(value.delta_value,0)*num(channel.unit_factor ?? 1, 1)*num(meter.calculation_factor ?? 1, 1));
          return [value?.previous_value,value?.current_value,report == null ? null : fmt(report)]
            .map(v => "<td>"+escapeHtml(v == null || v === "" ? "—" : v)+"</td>").join("");
        }
        return `<td>${escapeHtml(value ? value.current_value : "")}</td>${showDeltaColumn ? `<td>${escapeHtml(showDelta && value && value.delta_value != null ? fmt(value.delta_value) : "")}</td>` : ""}`;
      }).join("");
      return cells;
    };
    return `<table class="ma-table ma-history-table ma-history-table-by-meter">
      <thead>
        <tr><th rowspan="2">Дата</th><th rowspan="2">Прилад</th>${headerPairs}</tr>
        <tr>${Array.from({ length: maxChannels }, (_x, index) => columnShowDelta[index] ? electric ? `<th>Попередні</th><th>Поточні</th><th>Споживання, кВт·год</th>` : `<th>Покази</th><th>Різниця</th>` : "").join("")}</tr>
      </thead>
      <tbody>
        ${meters.map((meter, meterIndex) => `<tr class="ma-input-history-row ${String(meter.id) === String(selected && selected.id) && selectedDate === state.readingDate ? "is-selected" : ""}" data-ma-act-date="${escapeHtml(state.readingDate)}">
          ${meterIndex === 0 ? `<td rowspan="${meters.length}"><input type="date" data-ma-reading-date value="${escapeHtml(state.readingDate)}"></td>` : ""}
          <td><strong>${escapeHtml(meterLabel(meter))}</strong>${apartmentButton(meter)}</td>
          ${renderCells(meter, state.readingDate, meterIndex * maxChannels)}
        </tr>`).join("")}
        ${dates.flatMap(date => meters.map(meter => {
          const rowSelected = String(meter.id) === String(selected && selected.id) && date === selectedDate;
          return `<tr class="ma-history-row ${rowSelected ? "is-selected" : ""}" data-ma-act-date="${escapeHtml(date)}">
            <td>${escapeHtml(dateLabel(date))}</td>
            <td><strong>${escapeHtml(meterLabel(meter))}</strong>${apartmentButton(meter)}</td>
            ${renderCells(meter, date, null)}
          </tr>`;
        })).join("") || (electric ? "" : `<tr><td colspan="${tableColspan}" class="ma-empty-cell">Історії ще немає.</td></tr>`)}
        ${allDates.length > dates.length ? `<tr class="ma-history-more-row"><td colspan="${tableColspan}"><button type="button" class="gr-btn" data-ma-more-history>${moreHistoryLabel(meters)}</button></td></tr>` : ""}
      </tbody>
    </table>`;
  }

  function renderMobileInput(meters) {
    let index = 0;
    return `<section class="ma-mobile-section ma-mobile-input">
      ${apartmentTools(meters)}
      <label class="ma-mobile-date">Дата<input type="date" data-ma-reading-date value="${escapeHtml(state.readingDate)}"></label>
      ${meters.map(meter => {
        const channels = readingChannelsFor(meter);
        return `<article class="ma-mobile-card">
          <div class="ma-mobile-meter-title">
            <strong>${escapeHtml(meterLabel(meter))}</strong>${apartmentButton(meter)}
          </div>
          ${channels.map((channel, channelIndex) => {
            const itemIndex = index++;
            const data = readingInputAttrs(meter, channel, itemIndex, "mobile");
            const channelName = channels.length > 1 ? uiChannelLabel(channel) : "";
            const unit = channel.input_unit || "";
            return `<div class="ma-mobile-channel ${channelIndex % 2 ? "is-alt" : ""}" ${data.attrs}>
              ${channelName ? `<div class="ma-mobile-channel-name">${escapeHtml(channelName)}${unit ? ` <small>${escapeHtml(unit)}</small>` : ""}</div>` : (unit ? `<div class="ma-mobile-channel-name"><small>${escapeHtml(unit)}</small></div>` : "")}
              <div class="ma-mobile-prev">Попереднє: <strong>${escapeHtml(data.previous)}</strong></div>
              <input name="current_value" inputmode="decimal" autocomplete="off" value="${escapeHtml(data.current)}">
              ${data.showDelta ? `<div class="ma-mobile-delta">Різниця: <strong id="ma-mobile-delta-${escapeHtml(itemIndex)}" data-ma-delta>${escapeHtml(data.delta == null ? "" : fmt(data.delta))}</strong></div>` : ""}
              <div class="ma-reading-warning" data-ma-warning hidden></div>
            </div>`;
          }).join("") || `<div class="ma-empty">Немає активних каналів.</div>`}
        </article>`;
      }).join("") || `<div class="ma-empty">Немає активних каналів показань.</div>`}
      <div class="ma-mobile-savebar">
        ${saveIndicator()}
      </div>
    </section>`;
  }

  function renderMobileHistory(meters) {
    const electricityWide = state.selectedMeterId === ELECTRICITY_GROUP_ID && meters.length < 6;
    return `<section class="ma-mobile-section ma-mobile-history">
      ${apartmentTools(meters)}
      <div class="ma-history-scroll">
        ${meters.length ? (electricityWide ? renderWideReadingsTable(meters) : renderMeterRowsReadingsTable(meters)) : `<div class="ma-empty">Історії ще немає.</div>`}
      </div>
    </section>`;
  }

  function renderMobileView(meters, selected) {
    const view = ["input", "history", "act", "chart"].includes(state.mobileView) ? state.mobileView : "input";
    return `<div class="ma-mobile-view">
      <div class="ma-mobile-switch">
        <button type="button" class="${view === "input" ? "is-selected" : ""}" data-ma-mobile-view="input">Введення</button>
        <button type="button" class="${view === "history" ? "is-selected" : ""}" data-ma-mobile-view="history">Історія</button>
        <button type="button" class="${view === "act" ? "is-selected" : ""}" data-ma-mobile-view="act">Акт</button>
        <button type="button" class="${view === "chart" ? "is-selected" : ""}" data-ma-mobile-view="chart">Графік</button>
      </div>
      ${view === "history" ? renderMobileHistory(meters) : ""}
      ${view === "act" ? `<section class="ma-mobile-section ma-mobile-act">${renderAct(selected)}</section>` : ""}
      ${view === "chart" ? `<section class="ma-mobile-section ma-mobile-chart">${renderMeterChart()}</section>` : ""}
      ${view === "input" ? renderMobileInput(meters) : ""}
    </div>`;
  }

  function currentReadingSnapshot(meter, readingDate) {
    const date = readingDate || state.readingDate;
    const channels = channelsForMeter(meter.id).filter(ch => ch.is_active !== false && ch.is_reading !== false);
    const rows = channels.map(channel => {
      const reading = readingForMeterAt(meter.id, date);
      const saved = valueForReading(reading && reading.id, channel.id);
      const current = currentValueOrDefaultFor(meter, channel, reading && reading.id, date);
      const previous = previousValueForAt(meter.id, channel.id, date);
      const factor = num(channel.unit_factor, 1) * num(meter.calculation_factor, 1);
      const showDelta = channelShowsDelta(channel);
      const savedDelta = saved && saved.delta_value != null ? num(saved.delta_value, NaN) : NaN;
      const delta = showDelta && Number.isFinite(savedDelta) ? savedDelta : (showDelta && current !== "" && previous !== "" ? readingDelta(current, previous, channel) : null);
      return {
        channel,
        previous,
        current,
        showDelta,
        delta,
        report: delta == null ? null : delta * factor
      };
    });
    return { channels, rows };
  }

  function valueForReading(readingId, channelId) {
    if (!readingId) return null;
    return state.values.find(row => String(row.reading_id) === String(readingId) && String(row.channel_id) === String(channelId)) || null;
  }

  function monthYearLabel(value) {
    const d = new Date(`${value || state.readingDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("uk-UA", { month: "long", year: "numeric" });
  }

  function signatureLine(code, length) {
    const half = Math.floor(length / 2);
    return `<span style="white-space:nowrap">${"_".repeat(half)}<span class="ma-ecp-anchor ma-ecp-marker" aria-hidden="true">ECP ${escapeHtml(code)}</span>${"_".repeat(length - half)}</span>`;
  }

  function actTools() {
    return `<div class="ma-act-tools no-print">
      <button type="button" class="gr-btn" data-ma-print-act>Друк</button>
      <button type="button" class="gr-btn" data-ma-pdf-act>PDF</button>
      <button type="button" class="gr-btn" data-ma-word-act>Word</button>
      ${window.BankElectricityMail && selectedMeter()?.resource_type === "electricity" ? '<button type="button" class="gr-btn gr-btn-primary" data-ma-mail>Відправити</button>' : ""}
    </div>`;
  }

  function actPageActionsHtml() {
    if (window.GrCommon && GrCommon.renderPageActionsHtml) return GrCommon.renderPageActionsHtml(0);
    return "";
  }

  function heatActRows(meter, readingDate) {
    const previousReading = previousReadingForAt(meter.id, readingDate);
    const currentReading = readingForMeterAt(meter.id, readingDate);
    const channels = channelsForMeter(meter.id).filter(ch => ch.is_active !== false && ch.is_reading !== false);
    const rows = channels.map(channel => {
      const previous = valueForReading(previousReading && previousReading.id, channel.id);
      const current = valueForReading(currentReading && currentReading.id, channel.id);
      const previousValue = previous ? previous.current_value : "";
      const currentValue = current && String(current.current_value || "").trim() !== "" ? current.current_value : defaultCurrentValueFor(meter, channel, readingDate);
      const factor = num(channel.unit_factor, 1) * num(meter.calculation_factor, 1);
      const showDelta = heatShowDelta(channel);
      const savedDelta = current && current.delta_value != null ? num(current.delta_value, NaN) : NaN;
      const delta = showDelta && Number.isFinite(savedDelta) ? savedDelta : (showDelta && currentValue !== "" && previousValue !== "" ? readingDelta(currentValue, previousValue, channel) : null);
      return {
        channel,
        previous: previousValue,
        current: currentValue,
        showDelta,
        delta,
        report: delta == null ? null : delta * factor
      };
    });
    return { previousReading, currentReading, rows };
  }

  function heatEnergyDeltaGcal(rows) {
    const energyRow = (rows || []).find(row => String(row.channel && row.channel.code || "").toLowerCase() === "energy");
    if (!energyRow || energyRow.delta == null) return null;
    const unit = String((energyRow.channel && (energyRow.channel.input_unit || energyRow.channel.report_unit)) || "").trim().toLowerCase();
    const factorByUnit = {
      "gcal": 1,
      "гкал": 1,
      "gj": 1000000 / 4190000,
      "гдж": 1000000 / 4190000,
      "mj": 1000 / 4190000,
      "мдж": 1000 / 4190000,
      "kj": 1 / 4190000,
      "кдж": 1 / 4190000,
      "mcal": 0.001,
      "мкал": 0.001,
      "kcal": 0.000001,
      "ккал": 0.000001
    };
    const factor = factorByUnit[unit] == null ? 1 : factorByUnit[unit];
    return energyRow.delta * factor;
  }

  function renderHeatAct(meter, actDate = actDateForMeter(meter)) {
    const snap = heatActRows(meter, actDate);
    const home = homeName(meter.home_code);
    const entrance = meterLabel(meter).trim();
    const address = valueByKey(homeMeta(meter.home_code), ["adr"]);
    const account = valueByKey(meter, ["operator_account"]);
    const heading = [home, address, entrance && `(${entrance})`, account && `о/р ${account}`]
      .filter(Boolean).join(" ");
    const chair = homeChair(meter.home_code);
    const phone = homePhone(meter.home_code);
    const okpo = homeOkpo(meter.home_code);
    const cols = snap.rows.map(row => row.channel);
    const energyGcal = heatEnergyDeltaGcal(snap.rows);
    const previousDate = snap.previousReading ? snap.previousReading.reading_date : "";
    return `${actTools()}
    <div class="gr-sheet-wrap">
    <div class="gr-sheet gr-sheet-landscape ma-act-sheet ma-act-heat-sheet" data-ma-heat-date="${escapeHtml(actDate)}">
      <div class="ma-act ma-act-heat">
        <h2>Відомість обліку споживання теплової енергії</h2>
        <h3>${escapeHtml(heading)}</h3>
        <div class="ma-act-subtitle">Тип теплолічильника ${escapeHtml(meter.meter_type || meter.name || "")}</div>
        <div class="ma-act-line">
          <span>Дата первинного приймання ${escapeHtml(dateLabel(meter.contract_date || ""))}</span>
          <span>Теплові втрати: ${escapeHtml(meter.heat_loss || "____________________")}</span>
        </div>
        <table class="ma-act-table ma-heat-table">
          <colgroup>
            <col class="ma-heat-col-date" style="width:78pt">
            ${cols.map(ch => `<col class="${escapeHtml(heatChannelClass(ch))}" style="width:${escapeHtml(heatColumnWidth(ch))}">`).join("")}
          </colgroup>
          <thead>
            <tr>
              <th style="width:78pt;mso-width-source:userset;font-weight:normal">Дата</th>
              ${cols.map(ch => `<th class="${channelShowsDelta(ch) ? "ma-heat-delta-head" : "ma-heat-no-delta-head"}" style="${escapeHtml(heatHeaderCellStyle(ch))}">${heatActHeaderLabel(ch)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="ma-nowrap" nowrap style="width:78pt;mso-width-source:userset;white-space:nowrap">${escapeHtml(dateLabel(previousDate))}</td>
              ${snap.rows.map(row => `<td style="${escapeHtml(heatCellStyle(row.channel))}">${escapeHtml(row.previous)}</td>`).join("")}
            </tr>
            <tr>
              <td class="ma-nowrap" nowrap style="width:78pt;mso-width-source:userset;white-space:nowrap">${escapeHtml(dateLabel(actDate))}</td>
              ${snap.rows.map(row => `<td style="${escapeHtml(heatCellStyle(row.channel))}">${escapeHtml(row.current)}</td>`).join("")}
            </tr>
            <tr class="ma-act-total-row">
              <th style="width:78pt;mso-width-source:userset">Різниця:</th>
              ${snap.rows.map(row => `<th style="${escapeHtml(heatCellStyle(row.channel))}">${escapeHtml(row.showDelta ? (row.delta == null ? "" : fmt(row.delta)) : "-")}</th>`).join("")}
            </tr>
          </tbody>
        </table>
        <div class="ma-act-total">Gcal: <strong>${escapeHtml(energyGcal == null ? "" : fmt(energyGcal))}</strong></div>
        <div class="ma-act-signatures ma-act-signatures-wide">
          <div>Здав: Голова правління ${escapeHtml(home)}<br><br>${signatureLine(okpo, 30)}/${escapeHtml(chair)}<br>Конт.тел: ${escapeHtml(phone)}</div>
          <div>Прийняв ________________________________<br><br>Контролер теплозбуту:____________________</div>
        </div>
      </div>
    </div>
    ${actPageActionsHtml()}</div>`;
  }

  function mainReadingChannel(meter) {
    return channelsForMeter(meter.id).find(ch => ch.is_active !== false && ch.is_reading !== false && (ch.value_type || "number") === "number") || null;
  }

  function electricityActRows(readingDate) {
    const active = orderedElectricityMeters()
      .map(meter => {
        const channel = mainReadingChannel(meter);
        const reading = readingForMeterAt(meter.id, readingDate);
        const value = channel ? valueForReading(reading && reading.id, channel.id) : null;
        const currentValue = value?.current_value ?? "";
        const previousValue = channel ? previousValueForAt(meter.id, channel.id, readingDate) : "";
        const savedDelta = value && value.delta_value != null ? num(value.delta_value, NaN) : NaN;
        const delta = Number.isFinite(savedDelta) ? savedDelta : (currentValue !== "" && previousValue !== "" ? readingDelta(currentValue, previousValue, channel) : null);
        const factor = num(channel?.unit_factor ?? 1, 1) * num(meter.calculation_factor ?? 1, 1);
        return {
          meter,
          channel,
          current: currentValue,
          previous: previousValue,
          factor,
          report: value?.report_value ?? (delta == null ? null : delta * factor)
        };
      })
      .filter(row => row.channel);
    const rows = [];
    const archived = new Set((electricityData?.homeCode === state.homeCode ? electricityData.archived : [])
      .filter(r => r.reading_date <= readingDate && String(r.report_month || monthCodeFromDate(r.reading_date)) === String(monthCodeFromDate(readingDate))));
    for (const row of active) {
      let replaced = false;
      for (const old of archived) {
        if (!row.meter.eic_code || row.meter.eic_code !== old.meter.eic_code) continue;
        rows.push(old);
        archived.delete(old);
        replaced = true;
      }
      // A new meter may only have its opening reading on the replacement report.
      if (!replaced || row.current !== "" || row.previous !== "") rows.push(row);
    }
    return rows.concat([...archived]);
  }

  const electricityActStyles = `
    .ma-act-electric h2 { font-size:18px; font-weight:400; color:#35495c; }
    .ma-act-electric h3 { font-size:19px; font-weight:700; }
    .ma-act-electric .ma-act-electric-top { margin:0 0 5px; table-layout:fixed; }
    .ma-act-electric .ma-act-electric-top td { width:27%; vertical-align:middle; overflow-wrap:anywhere; }
    .ma-act-electric .ma-act-electric-top td.ma-electric-title { width:46%; text-align:center; }
    .ma-act-electric .ma-electric-title h2 { margin:0; line-height:1.2; }
    .ma-act-electric-top strong { font-size:18px; }
    .ma-act-electric-top .ma-requisite-label { color:#667085; }
    .ma-electric-table .ma-last-reading, .ma-electric-table .ma-act-total-row,
    .ma-electric-table:has(.ma-act-total-row) { page-break-after:avoid; break-after:avoid; }
    .ma-act-electric .ma-act-sign-table { page-break-before:avoid; break-before:avoid; page-break-inside:avoid; break-inside:avoid; }
    .ma-act-electric h3 .ma-electric-address { font-size:14px; font-weight:400; color:#425264; }
    .ma-act-electric .ma-act-continuation strong { font-weight:400; }
    .ma-electric-table .ma-act-total-row td:first-child { font-weight:400; }
    .ma-electric-table td strong { font-size:15px; color:#142c40; }
    .ma-act-electric .ma-act-subtitle { font-size:14px; color:#425264; margin-top:7px; }
    table.ma-electric-table { border-collapse:separate; border-spacing:0; }
    .ma-electric-table th, .ma-electric-table td {
      border:0; border-right:1px solid #b6c2cc; border-bottom:1px solid #b6c2cc;
      padding:7px 5px; color:#1d2935;
    }
    .ma-electric-table tr > :first-child { border-left:1px solid #b6c2cc; }
    .ma-electric-table thead th {
      background:#f8fafc; border-top:1px solid #93a4b3; border-bottom-color:#93a4b3;
      font-size:12px; line-height:1.25; color:#35495c; font-weight:400;
    }
    .ma-electric-table .ma-act-total-row td { background:#f8fafc; color:#193c59; }
    .ma-electric-table .ma-act-total-row td:first-child { text-align:right; padding-right:12px; }
    table.ma-electric-compact { margin-top:10px; font-size:13px; line-height:1.08; }
    .ma-electric-compact .ma-el-col-no { width:32px; }
    .ma-electric-compact .ma-el-col-date { width:78px; }
    .ma-electric-compact .ma-el-col-name { width:252px; }
    .ma-electric-compact .ma-el-col-eic { width:135px; }
    .ma-electric-compact .ma-el-col-meter { width:192px; }
    .ma-electric-compact .ma-el-col-type { width:66px; }
    .ma-electric-compact .ma-el-col-value { width:70px; }
    .ma-electric-compact .ma-el-col-factor { width:55px; }
    .ma-electric-compact .ma-el-col-consumption { width:86px; }
    table.ma-electric-compact thead th { padding:4px 2px; font-size:11px; line-height:1.15; }
    table.ma-electric-compact tbody td { padding:2px 3px; overflow-wrap:anywhere; }
    table.ma-electric-compact td:nth-child(3),
    table.ma-electric-compact td:nth-child(4),
    table.ma-electric-compact td:nth-child(5) { font-size:12px; }
    table.ma-electric-compact td strong { font-size:13px; }
    .ma-electric-compact .ma-meter-model { font-size:11px; color:#455769; margin-right:5px; }
    .ma-electric-compact .ma-serial { white-space:nowrap; }
  `;

  function renderElectricityAct(meter) {
    if (electricityData?.homeCode === state.homeCode && electricityData.hasArchive.length) {
      if (electricityData.loading) return "<p>Завантажуємо показання замінених лічильників…</p>";
      if (electricityData.archiveError) return "<p>Не вдалося завантажити замінені лічильники. Оновіть сторінку.</p>";
    }
    if (!document.getElementById("ma-electric-styles")) {
      const style = document.createElement("style");
      style.id = "ma-electric-styles";
      style.textContent = electricityActStyles;
      document.head.append(style);
    }
    const actDate = actDateForMeter(meter);
    const rows = electricityActRows(actDate);
    const compact = rows.length > 10;
    const home = homeName(meter.home_code);
    const address = valueByKey(homeMeta(meter.home_code), ["adr", "address"]);
    const chair = homeChair(meter.home_code);
    const hasMain = rows.some(row => electricityGroup(row.meter) === "main");
    // Lighting downstream of a building input is already included in its reading.
    const included = row => hasMain && electricityGroup(row.meter) === "other";
    const total = rows.reduce((sum, row) => included(row) ? sum : sum + (electricitySignedReport(row) || 0), 0);
    const objectNames = Array.from(new Set(rows.map(row => String(row.meter.object_name || "").trim()).filter(Boolean)));
    const commonObjectName = objectNames.length === 1 ? objectNames[0] : "";
    const renderPage = (pageRows, pageIndex, offset, options) => {
      const opts = options || {};
      return `<div class="gr-sheet gr-sheet-landscape ma-act-sheet ma-act-electric-sheet">
        <div class="ma-act ma-act-electric">
          ${pageIndex === 0 ? `
          <table class="ma-act-plain-table ma-act-electric-top"><tbody><tr>
            <td><span class="ma-requisite-label">Код ЄДРПОУ:</span> ${escapeHtml(homeOkpo(meter.home_code))}</td>
            <td class="ma-electric-title"><h2>Звіт про покази засобів обліку електричної енергії</h2></td>
            <td><span class="ma-requisite-label">Особовий рахунок:</span> <strong>${escapeHtml(meter.operator_account || "")}</strong></td>
          </tr></tbody></table>
          <h3>${escapeHtml(home)}${address ? ` <span class="ma-electric-address">(${escapeHtml(address)})</span>` : ""}</h3>
          <div class="ma-act-subtitle">відповідно до договору про надання послуг з розподілу електричної енергії № ${escapeHtml(meter.contract_number || "")} від ${escapeHtml(dateLabel(meter.contract_date || ""))}</div>
          <div class="ma-act-subtitle">за ${escapeHtml(monthYearLabel(actDate))}</div>
          ` : `<div class="ma-act-continuation" style="display:grid;grid-template-columns:1fr auto 1fr;align-items:start"><span style="grid-column:2"><strong>Звіт про покази засобів обліку електричної енергії</strong> · ${escapeHtml(home)} · ${escapeHtml(monthYearLabel(actDate))}</span><span class="ma-page-number" style="justify-self:end;white-space:nowrap;color:#586573">Сторінка ${pageIndex + 1} із ${opts.totalPages}</span></div>`}
          <table class="ma-act-table ma-electric-table${compact ? " ma-electric-compact" : ""}">
            <colgroup>
              <col class="ma-el-col-no">
              <col class="ma-el-col-date">
              <col class="ma-el-col-name">
              <col class="ma-el-col-eic">
              <col class="ma-el-col-meter">
              <col class="ma-el-col-type">
              <col class="ma-el-col-value">
              <col class="ma-el-col-value">
              <col class="ma-el-col-factor">
              <col class="ma-el-col-consumption">
            </colgroup>
            <thead>
              <tr>
                <th>№</th>
                <th>Дата зняття<br>показів</th>
                <th>Найменування приєднання</th>
                <th>EIC-код</th>
                <th>№ лічильника</th>
                <th>Тип вимірювань</th>
                <th>Поточні</th>
                <th>Попередні</th>
                <th>Розрах.<br>коеф.</th>
                <th>Споживання,<br>кВт·год</th>
              </tr>
            </thead>
            <tbody>
              ${pageRows.map((row, rowIndex) => {
                const model = String(row.meter.meter_type || "");
                const modelClass = model.length > 16 ? "ma-electric-meter-model-long" : "";
                const connectionLabel = commonObjectName
                  ? (row.meter.connection_name || row.meter.name || "")
                  : ([row.meter.connection_name, row.meter.object_name].filter(Boolean).join("; ") || row.meter.name || "");
                return `<tr${opts.isLast && rowIndex === pageRows.length - 1 ? ' class="ma-last-reading"' : ''}>
                  <td>${offset + rowIndex + 1}</td>
                  <td>${escapeHtml(dateLabel(row.reading_date || actDate))}</td>
                  <td>${escapeHtml(connectionLabel)}</td>
                  <td>${escapeHtml(row.meter.eic_code || "")}</td>
                  <td><span class="${compact ? "ma-meter-model" : modelClass}">${escapeHtml(model)}</span>${model && row.meter.meter_number ? (compact ? " " : "<br>") : ""}<span class="ma-serial">${escapeHtml(row.meter.meter_number || "")}</span></td>
                  <td>${escapeHtml(row.meter.measurement_type || "")}</td>
                  <td><strong>${escapeHtml(row.current)}</strong></td>
                  <td>${escapeHtml(row.previous)}</td>
                  <td>${escapeHtml(fmt(row.factor))}</td>
                  <td>${included(row) && row.report != null ? "<small>у т. ч. </small>" : ""}<strong>${escapeHtml(row.report == null ? "" : fmt(electricitySignedReport(row)))}</strong></td>
                </tr>`;
              }).join("")}
              ${opts.isLast ? `<tr class="ma-act-total-row"><td colspan="9">Разом:</td><td><strong>${escapeHtml(fmt(total))}</strong></td></tr>` : ""}
            </tbody>
          </table>
          ${opts.isLast ? `
          <table class="ma-act-plain-table ma-act-sign-table"><tbody><tr>
            <td>Голова правління${signatureLine(homeOkpo(meter.home_code), 19)}/${escapeHtml(chair)}<br>${escapeHtml(dateLabel(actDate))}</td>
            <td>Оператор системи розподілу прийняв:<br><br>________________ / ____________________</td>
          </tr></tbody></table>
          ` : ""}
        </div>
      </div>`;
    };
    const pages = paginateElectricityActRows(rows, renderPage);
    return `${actTools()}
    <div class="gr-sheet-wrap">
    <div class="ma-act-pages">
    ${pages.map((page, pageIndex) => renderPage(page.rows, pageIndex, page.offset, {
      totalPages: pages.length,
      isLast: pageIndex === pages.length - 1
    })).join("")}
    </div>
    ${actPageActionsHtml()}</div>`;
  }

  function electricityMeterSign(meter) {
    const group = electricityGroup(meter);
    return group === "flats" || group === "deduct" ? -1 : 1;
  }

  function electricitySignedReport(row) {
    if (!row || row.report == null) return null;
    const value = Number(row.report) * electricityMeterSign(row.meter);
    return Object.is(value, -0) ? 0 : value;
  }

  function measureActSheetFits(sheetHtml) {
    let host = document.getElementById("gr-measure-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "gr-measure-host";
      host.setAttribute("aria-hidden", "true");
      document.body.appendChild(host);
    }
    host.innerHTML = sheetHtml;
    const sheet = host.querySelector(".gr-sheet");
    const fits = sheet ? sheet.scrollHeight <= sheet.clientHeight + 2 : true;
    host.innerHTML = "";
    return fits;
  }

  function paginateElectricityActRows(rows, renderPage) {
    const source = rows || [];
    if (!source.length) return [{ rows: [], offset: 0 }];
    const pages = [];
    let offset = 0;
    let pageIndex = 0;
    while (offset < source.length) {
      let low = 1;
      let high = source.length - offset;
      let best = 0;
      while (low <= high) {
        const count = Math.floor((low + high) / 2);
        const pageRows = source.slice(offset, offset + count);
        const isLast = offset + count >= source.length;
        if (measureActSheetFits(renderPage(pageRows, pageIndex, offset, { measuring: true, totalPages: 999, isLast }))) {
          best = count;
          low = count + 1;
        } else {
          high = count - 1;
        }
      }
      if (best < 1) best = 1;
      pages.push({ rows: source.slice(offset, offset + best), offset });
      offset += best;
      pageIndex += 1;
      if (pageIndex > 300) break;
    }
    return pages;
  }

  function renderAct(meter) {
    if (!meter || !meter.id) return "";
    if (meter.resource_type === "heat") return renderHeatAct(meter);
    if (meter.resource_type === "electricity") return renderElectricityAct(meter);
    const actDate = actDateForMeter(meter);
    const snap = currentReadingSnapshot(meter, actDate);
    const total = snap.rows.reduce((sum, row) => sum + (Number(row.report) || 0), 0);
    const home = homeName(meter.home_code);
    return `${actTools()}
    <div class="gr-sheet-wrap">
    <div class="gr-sheet gr-sheet-landscape ma-act-sheet">
      <div class="ma-act">
        <div class="ma-act-top">
          <div>
            <h2>Акт фіксації показань приладу обліку</h2>
            <div>${escapeHtml(home)}</div>
          </div>
          <div class="ma-act-date">${escapeHtml(dateLabel(actDate))}</div>
        </div>
        <div class="ma-act-meta">
          <div><strong>Прилад:</strong> ${escapeHtml(meter.name || "")}</div>
          <div><strong>Номер:</strong> ${escapeHtml(meter.meter_number || "")}</div>
          <div><strong>Ресурс:</strong> ${escapeHtml(resourceLabel(meter.resource_type))}</div>
          <div><strong>EIC:</strong> ${escapeHtml(meter.eic_code || "")}</div>
          <div><strong>Особовий рахунок:</strong> ${escapeHtml(meter.operator_account || "")}</div>
          <div><strong>Об'єкт:</strong> ${escapeHtml(meter.object_name || meter.connection_name || "")}</div>
        </div>
        <table class="ma-act-table">
          <thead><tr><th>Показник</th><th>Попереднє</th><th>Поточне</th><th>Різниця</th><th>До звіту</th></tr></thead>
          <tbody>${snap.rows.map(row => `<tr>
            <td>${channelLabelWithUnit(row.channel, "report_unit")}</td>
            <td>${escapeHtml(row.previous)}</td>
            <td>${escapeHtml(row.current)}</td>
            <td>${escapeHtml(row.delta == null ? "" : fmt(row.delta))}</td>
            <td>${escapeHtml(row.report == null ? "" : fmt(row.report))}</td>
          </tr>`).join("")}</tbody>
          <tfoot><tr><th colspan="4">Разом</th><th>${escapeHtml(fmt(total))}</th></tr></tfoot>
        </table>
        <div class="ma-act-signatures">
          <div>Представник ОСББ/ЖБК ____________________</div>
          <div>Представник оператора ____________________</div>
        </div>
      </div>
    </div>
    ${actPageActionsHtml()}</div>`;
  }

  function chartMeters() {
    if (state.selectedMeterId === ELECTRICITY_GROUP_ID) {
      const main = activeMeters("electricity")
        .filter(meter => !["resident", "control"].includes(String(meter.role || "").toLowerCase()));
      return main.length ? main : activeMeters("electricity");
    }
    const meter = selectedMeter();
    if (meter && meter.resource_type === "heat") return activeHeatMeters();
    return meter ? [meter] : [];
  }

  function chartChannelsFor(meter) {
    return readingChannelsFor(meter).filter(channel => !chartChannelHidden(channel));
  }

  function chartChannelKey(channel) {
    return String(channel.code || channel.id || "");
  }

  function chartChannelHidden(channel) {
    return /date|hours|time|error/i.test(String(channel && channel.code || ""));
  }

  function chartScaleKey(point) {
    const code = String(point.channel && point.channel.code || "");
    const parts = code.split("_").filter(Boolean);
    const unit = point.unit || chartChannelUnit(point.channel);
    const normalizedCode = chartNormalizedCode(point.channel);
    if (normalizedCode) return `${normalizedCode}:${unit}`;
    if (parts.length > 1) return `${parts[parts.length - 1]}:${unit}`;
    return `${code || point.channelKey}:${unit}`;
  }

  function chartSeriesKey(point) {
    return `${point.meter && point.meter.id}:${point.channel && (point.channel.id || point.channel.code)}`;
  }

  function stableColorForKey(key) {
    const colors = ["#1f5a9d", "#16a34a", "#dc2626", "#7c3aed", "#ea580c", "#0891b2", "#4b5563", "#be123c"];
    let hash = 0;
    String(key || "").split("").forEach(char => {
      hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
    });
    return colors[Math.abs(hash) % colors.length];
  }

  function chartChannelUnit(channel) {
    return channelShowsDelta(channel) ? (channel.report_unit || channel.input_unit || "") : (channel.input_unit || channel.report_unit || "");
  }

  function normalizedUnitText(unit) {
    return String(unit || "")
      .trim()
      .toLowerCase()
      .replace(/³/g, "3")
      .replace(/·/g, "")
      .replace(/\s+/g, "");
  }

  function chartNormalizedCode(channel) {
    const code = String(channel && channel.code || "").toLowerCase();
    if (code === "energy") return "energy";
    if (/^volume\d*$/.test(code)) return "volume";
    if (code === "flow") return "flow";
    if (code === "power") return "power";
    return "";
  }

  function chartUnitFactor(channel) {
    const code = chartNormalizedCode(channel);
    const unit = normalizedUnitText(chartChannelUnit(channel));
    if (code === "energy") {
      if (unit.includes("гдж") || unit.includes("gj")) return { unit: "Gcal", factor: 1 / 4.19 };
      if (unit.includes("мдж") || unit.includes("mj")) return { unit: "Gcal", factor: 1 / 4190 };
      if (unit.includes("кдж") || unit.includes("kj")) return { unit: "Gcal", factor: 1 / 4190000 };
      if (unit.includes("мкал") || unit.includes("mcal")) return { unit: "Gcal", factor: 0.001 };
      if (unit.includes("ккал") || unit.includes("kcal")) return { unit: "Gcal", factor: 0.000001 };
      return { unit: "Gcal", factor: 1 };
    }
    if (code === "volume") {
      if (unit === "л" || unit === "l" || unit.includes("литр") || unit.includes("літр")) return { unit: "м³", factor: 0.001 };
      return { unit: "м³", factor: 1 };
    }
    if (code === "flow") {
      if (unit.includes("л/") || unit.includes("l/") || unit.includes("лгод") || unit.includes("lh")) return { unit: "м³/год", factor: 0.001 };
      return { unit: "м³/год", factor: 1 };
    }
    if (code === "power") {
      if (unit.includes("мвт") || unit.includes("mw")) return { unit: "kW", factor: 1000 };
      if (unit === "вт" || unit === "w") return { unit: "kW", factor: 0.001 };
      return { unit: "kW", factor: 1 };
    }
    return { unit: chartChannelUnit(channel), factor: 1 };
  }

  function chartPointFactor(meter, channel) {
    const normalized = chartUnitFactor(channel);
    if (meter && meter.resource_type === "heat") return normalized.factor;
    return normalized.factor * num(channel.unit_factor, 1) * num(meter && meter.calculation_factor, 1);
  }

  function chartChannelDefaultEnabled(channel, meter) {
    const code = String(channel.code || "").toLowerCase();
    if (meter && meter.resource_type === "electricity") return channelShowsDelta(channel) && /^zone_\d+$/.test(code);
    if (meter && meter.resource_type === "heat") return code === "energy";
    return channelShowsDelta(channel);
  }

  function chartChannelEnabled(option) {
    const key = String(option.key || "");
    if (state.chartEnabledChannels.has(key)) return true;
    if (state.chartDisabledChannels.has(key)) return false;
    return !!option.defaultEnabled;
  }

  function monthDiffInclusive(fromDate, toDate) {
    const from = new Date(`${fromDate || ""}T00:00:00`);
    const to = new Date(`${toDate || ""}T00:00:00`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
    return Math.max(1, (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()) + 1);
  }

  function addMonthsIso(dateValue, months) {
    const d = new Date(`${dateValue || ""}T00:00:00`);
    if (Number.isNaN(d.getTime())) return "";
    d.setMonth(d.getMonth() + months);
    return isoDate(d);
  }

  function chartRawPoints(meters) {
    const points = [];
    meters.forEach(meter => {
      chartChannelsFor(meter).forEach(channel => {
        const readings = state.readings
          .filter(row => String(row.meter_id) === String(meter.id))
          .sort((a, b) => String(a.reading_date).localeCompare(String(b.reading_date)));
        const values = readings.map(reading => {
          const value = valueForReading(reading.id, channel.id);
          const current = value && String(value.current_value || "").trim() !== "" ? num(value.current_value, NaN) : NaN;
          const delta = value && value.delta_value != null ? num(value.delta_value, NaN) : NaN;
          return { reading, current, delta };
        }).filter(item => Number.isFinite(item.current));
        const showDelta = channelShowsDelta(channel);
        const chartUnit = chartUnitFactor(channel).unit;
        if (!showDelta) {
          values.forEach(item => {
            points.push({
              meter,
              channel,
              channelKey: chartChannelKey(channel),
              unit: chartUnit,
              date: item.reading.reading_date,
              days: null,
              delta: null,
              value: item.current * chartPointFactor(meter, channel),
              kind: "value"
            });
          });
          return;
        }
        for (let index = 1; index < values.length; index += 1) {
          const prev = values[index - 1];
          const curr = values[index];
          const days = daysBetweenDates(prev.reading.reading_date, curr.reading.reading_date);
          const delta = Number.isFinite(curr.delta) ? curr.delta : readingDelta(curr.current, prev.current, channel);
          if (!days || !Number.isFinite(delta)) continue;
          const factor = chartPointFactor(meter, channel);
          const normalizedDelta = delta * factor;
          points.push({
            meter,
            channel,
            channelKey: chartChannelKey(channel),
            unit: chartUnit,
            date: curr.reading.reading_date,
            days,
            delta: normalizedDelta,
            value: normalizedDelta / days * 30.44,
            kind: "monthly"
          });
        }
      });
    });
    return points.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }

  function chartScope(meters) {
    const dates = state.readings
      .filter(row => meters.some(meter => String(meter.id) === String(row.meter_id)))
      .map(row => row.reading_date)
      .filter(Boolean)
      .sort((a, b) => String(a).localeCompare(String(b)));
    if (dates.length < 2) return { hasSlider: false, maxMonths: 12, selectedMonths: 12, cutoff: "" };
    const maxMonths = monthDiffInclusive(dates[0], dates[dates.length - 1]);
    const hasSlider = maxMonths > 12;
    const selectedMonths = hasSlider ? Math.min(Math.max(Number(state.chartMonths) || 12, 1), maxMonths) : maxMonths;
    const cutoff = addMonthsIso(dates[dates.length - 1], -selectedMonths);
    return { hasSlider, maxMonths, selectedMonths, cutoff };
  }

  function chartChannelOptions(meters) {
    const byKey = new Map();
    meters.forEach(meter => {
      chartChannelsFor(meter).forEach(channel => {
        const key = chartChannelKey(channel);
        const existing = byKey.get(key);
        const defaultEnabled = chartChannelDefaultEnabled(channel, meter);
        if (!existing) byKey.set(key, {
          key,
          label: uiChannelLabel(channel) || key,
          unit: chartUnitFactor(channel).unit,
          valueType: channel.value_type || "number",
          showDelta: channelShowsDelta(channel),
          defaultEnabled
        });
        else existing.defaultEnabled = existing.defaultEnabled || defaultEnabled;
      });
    });
    return Array.from(byKey.values()).sort((a, b) => String(a.label).localeCompare(String(b.label), "uk"));
  }

  function renderChartSvg(points) {
    const width = 980;
    const height = 310;
    const pad = { left: 54, right: 18, top: 18, bottom: 54 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const dates = Array.from(new Set(points.map(point => point.date))).sort((a, b) => String(a).localeCompare(String(b)));
    const dateTimes = dates.map(date => new Date(`${date}T00:00:00`).getTime()).filter(time => Number.isFinite(time));
    const minTime = Math.min(...dateTimes);
    const maxTime = Math.max(...dateTimes);
    const x = date => {
      const time = new Date(`${date}T00:00:00`).getTime();
      if (!Number.isFinite(time) || !Number.isFinite(minTime) || !Number.isFinite(maxTime) || minTime === maxTime) return pad.left + plotW / 2;
      return pad.left + (time - minTime) / (maxTime - minTime) * plotW;
    };
    const bySeries = new Map();
    points.forEach(point => {
      const key = chartSeriesKey(point);
      const arr = bySeries.get(key) || [];
      arr.push(point);
      bySeries.set(key, arr);
    });
    const maxByScale = new Map();
    points.forEach(point => {
      const key = chartScaleKey(point);
      maxByScale.set(key, Math.max(maxByScale.get(key) || 1, Math.max(0, Number(point.value) || 0)));
    });
    const visibleUnits = Array.from(new Set(points.map(point => String(point.unit || "").trim()).filter(Boolean)));
    const absoluteAxis = visibleUnits.length === 1;
    const pointValues = points.map(point => Number(point.value)).filter(Number.isFinite);
    const minPointValue = pointValues.length ? Math.min(...pointValues) : 0;
    const maxPointValue = pointValues.length ? Math.max(...pointValues) : 1;
    const axisMin = absoluteAxis ? Math.max(0, minPointValue - Math.abs(minPointValue) * 0.1) : 0;
    const axisMax = absoluteAxis ? Math.max(axisMin + 1, maxPointValue) : 1;
    const seriesList = Array.from(bySeries.values()).map(series => {
      const scaleKey = chartScaleKey(series[0]);
      const maxValue = Math.max(1, maxByScale.get(scaleKey) || 1);
      return { series, maxValue, color: stableColorForKey(chartSeriesKey(series[0])) };
    });
    const datePositions = dates.map(date => x(date)).sort((a, b) => a - b);
    const minDateGap = datePositions.slice(1).reduce((min, value, index) => {
      const gap = value - datePositions[index];
      return gap > 0 ? Math.min(min, gap) : min;
    }, plotW);
    const y = (value, maxValue) => {
      const n = Number(value) || 0;
      if (absoluteAxis) return pad.top + plotH - (Math.max(axisMin, n) - axisMin) / (axisMax - axisMin) * plotH;
      return pad.top + plotH - Math.max(0, n) / maxValue * plotH;
    };
    const ticks = [0, 0.25, 0.5, 0.75, 1];
    return `<svg class="ma-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Графік споживання">
      ${ticks.map(part => {
        const yy = pad.top + plotH - part * plotH;
        const label = absoluteAxis ? fmt(axisMin + part * (axisMax - axisMin)) : `${Math.round(part * 100)}%`;
        return `<line x1="${pad.left}" y1="${yy}" x2="${width - pad.right}" y2="${yy}" class="ma-chart-grid"></line><text x="${pad.left - 8}" y="${yy + 4}" class="ma-chart-axis" text-anchor="end">${escapeHtml(label)}</text>`;
      }).join("")}
      <line x1="${pad.left}" y1="${pad.top}" x2="${pad.left}" y2="${height - pad.bottom}" class="ma-chart-axis-line"></line>
      <line x1="${pad.left}" y1="${height - pad.bottom}" x2="${width - pad.right}" y2="${height - pad.bottom}" class="ma-chart-axis-line"></line>
      ${dates.map((date, index) => {
        const xx = x(date);
        if (dates.length > 12 && index % Math.ceil(dates.length / 12) !== 0 && index !== dates.length - 1) return "";
        return `<text x="${xx}" y="${height - 24}" class="ma-chart-axis" text-anchor="middle">${escapeHtml(dateLabel(date).slice(0, 5))}</text>`;
      }).join("")}
      ${seriesList.map(({ series, maxValue, color }, seriesIndex) => {
        const isMonthly = series[0] && series[0].kind === "monthly";
        if (isMonthly) {
          const monthlyCount = Math.max(1, seriesList.filter(item => item.series[0] && item.series[0].kind === "monthly").length);
          const monthlyIndex = seriesList.slice(0, seriesIndex).filter(item => item.series[0] && item.series[0].kind === "monthly").length;
          const step = dates.length <= 1 ? plotW : Math.max(8, minDateGap);
          const barW = Math.max(2, Math.min(28, step * 0.82 / monthlyCount));
          return series.map(point => {
            const xx = x(point.date) - (monthlyCount * barW) / 2 + monthlyIndex * barW;
            const yy = y(point.value, maxValue);
            const baselineY = absoluteAxis ? y(axisMin, maxValue) : pad.top + plotH;
            const h = baselineY - yy;
            return `<rect x="${xx}" y="${yy}" width="${barW - 2}" height="${Math.max(1, h)}" fill="${color}" opacity="0.82"><title>${escapeHtml(`${dateLabel(point.date)} · ${meterLabel(point.meter)} · ${uiChannelLabel(point.channel)}: ${fmt(point.value)} ${point.unit || ""}/міс.; різниця ${fmt(point.delta)} ${point.unit || ""} за ${point.days} дн.`)}</title></rect>`;
          }).join("");
        }
        const path = series.map(point => `${x(point.date)},${y(point.value, maxValue)}`).join(" ");
        return `<polyline points="${path}" fill="none" stroke="${color}" stroke-width="2.5"></polyline>${series.map(point => {
          const detail = point.kind === "monthly"
            ? `${fmt(point.value)} ${point.unit || ""}/міс.; різниця ${fmt(point.delta)} ${point.unit || ""} за ${point.days} дн.`
            : `${fmt(point.value)} ${point.unit || ""}`;
          return `<circle cx="${x(point.date)}" cy="${y(point.value, maxValue)}" r="3.5" fill="${color}"><title>${escapeHtml(`${dateLabel(point.date)} · ${meterLabel(point.meter)} · ${uiChannelLabel(point.channel)}: ${detail}`)}</title></circle>`;
        }).join("")}`;
      }).join("")}
    </svg>`;
  }

  function renderChartLegend(points) {
    const bySeries = new Map();
    points.forEach(point => {
      const key = chartSeriesKey(point);
      const arr = bySeries.get(key) || [];
      arr.push(point);
      bySeries.set(key, arr);
    });
    const maxByScale = new Map();
    const sampleByScale = new Map();
    points.forEach(point => {
      const key = chartScaleKey(point);
      maxByScale.set(key, Math.max(maxByScale.get(key) || 1, Math.max(0, Number(point.value) || 0)));
      if (!sampleByScale.has(key)) sampleByScale.set(key, point);
    });
    const scaleInfo = Array.from(sampleByScale.entries()).map(([key, sample]) => {
      const suffix = sample.kind === "monthly" ? `${sample.unit || ""}/міс.` : (sample.unit || "");
      return `<span>${escapeHtml(uiChannelLabel(sample.channel))}: max ${escapeHtml(fmt(maxByScale.get(key) || 0))}${suffix ? ` ${escapeHtml(suffix)}` : ""}</span>`;
    }).join("");
    return `<div class="ma-chart-legend">${Array.from(bySeries.values()).map(series => {
      const sample = series[0];
      const suffix = sample.kind === "monthly" ? `${sample.unit || ""}/міс.` : (sample.unit || "");
      const shape = sample.kind === "monthly" ? "стовпці" : "лінія";
      return `<span><i style="background:${stableColorForKey(chartSeriesKey(sample))}"></i>${escapeHtml(meterLabel(sample.meter))} · ${escapeHtml(uiChannelLabel(sample.channel))}${suffix ? ` <small>${escapeHtml(suffix)}</small>` : ""} <small>${shape}</small></span>`;
    }).join("")}${scaleInfo ? `<div class="ma-chart-scale-info">${scaleInfo}</div>` : ""}</div>`;
  }

  function renderMeterChart() {
    if (electricityScreen && state.selectedMeterId===ELECTRICITY_GROUP_ID && !electricityScreen.chartLoaded) {
      return '<button type="button" class="gr-btn" data-ma-load-chart>Показати графік споживання</button>';
    }
    const meters = chartMeters();
    const numberChannels = chartChannelOptions(meters);
    if (!meters.length || !numberChannels.length) return `<div class="ma-panel ma-chart-panel no-print"><h3>Графік</h3><div class="ma-empty">Немає числових каналів для графіка.</div></div>`;
    const scope = chartScope(meters);
    const visibleMeters = meters.filter(meter => !state.chartDisabledMeters.has(String(meter.id)));
    const enabledChannelKeys = new Set(numberChannels.filter(option => chartChannelEnabled(option)).map(option => option.key));
    const points = chartRawPoints(visibleMeters)
      .filter(point => enabledChannelKeys.has(point.channelKey))
      .filter(point => !scope.cutoff || point.date >= scope.cutoff);
    return `<div class="ma-panel ma-chart-panel no-print">
      <div class="ma-chart-head">
        <h3>Графік споживання</h3>
        ${scope.hasSlider ? `<label>Період: <strong>${scope.selectedMonths} міс.</strong><input type="range" min="1" max="${escapeHtml(scope.maxMonths)}" value="${escapeHtml(scope.selectedMonths)}" data-ma-chart-months></label>` : `<span>Вся історія</span>`}
      </div>
      <div class="ma-chart-controls">
        <div>${meters.length > 1 ? meters.map(meter => `<label><input type="checkbox" data-ma-chart-meter="${escapeHtml(meter.id)}" ${state.chartDisabledMeters.has(String(meter.id)) ? "" : "checked"}> ${escapeHtml(meterLabel(meter))}</label>`).join("") : ""}</div>
        <div>${numberChannels.length > 1 ? numberChannels.map(channel => `<label><input type="checkbox" data-ma-chart-channel="${escapeHtml(channel.key)}" ${chartChannelEnabled(channel) ? "checked" : ""}> ${escapeHtml(channel.label)}${channel.unit ? ` <small>${escapeHtml(channel.unit)}</small>` : ""}${channel.showDelta ? ` <small>міс.</small>` : ""}</label>`).join("") : ""}</div>
      </div>
      ${points.length ? `${renderChartSvg(points)}${renderChartLegend(points)}` : `<div class="ma-empty">Недостатньо даних для графіка за вибраний період.</div>`}
    </div>`;
  }

  let electricityData = null;

  let electricityScreen = null;

  function storedMonths(rows) {
    const months = new Map();
    for (const row of rows) {
      const m = electricityMonth(row.reading_date);
      m.pointCount = 0;
      for (const [group, bucket] of Object.entries(row.groups)) {
        m[group] = bucket.values;
        m.counts[group] = bucket.n;
        m.pointCount += bucket.n;
        m.missing += bucket.missing;
        m.hasData ||= bucket.values[2] != null;
      }
      m.hasMain = !!m.counts.main;
      m.hasDeduct = !!m.counts.deduct;
      months.set(row.report_month,m);
    }
    return months;
  }

  async function loadElectricityScreen(generation) {
    const home = state.homeCode, date = state.readingDate;
    const otherIds = state.meters.filter(m=>m.resource_type!=="electricity").map(m=>m.id);
    const [response,channels,relations,other] = await Promise.all([
      client.rpc("electricity_screen",{p_home:home,p_date:date}),
      loadMeterChannelsInBatches(otherIds),loadMeterRelationsInBatches(otherIds),
      loadMeterReadingsInBatches(otherIds,generation)
    ]);
    if (generation!==state.loadGeneration) return;
    if (response.error) throw response.error;
    const data = response.data;
    const active = new Set(state.meters.map(m=>m.id));
    state.channels = channels.concat(data.channels);
    state.relations = relations.concat(data.relations);
    applyReadingsData(other.concat(data.readings.filter(r=>active.has(r.meter_id))));
    const inactive = electricityData.hasArchive;
    const archived = archiveRows(inactive,data.channels,data.relations,data.readings);
    electricityData.archived = archived;
    electricityScreen = {home,archived,inactive,months:storedMonths(data.totals),detail:new Map()};
    state.historyLoaded = true;
    if (pendingReadings.size) flushReadings();
  }

  async function readApartment(meter,screen) {
    const entry = {};
    screen.detail.set(meter.id,entry);
    const devices = [meter,...screen.inactive.filter(m=>meter.eic_code && m.eic_code===meter.eic_code)];
    try {
      const readings = await loadMeterReadingsInBatches(devices.map(m=>m.id));
      if (screen!==electricityScreen || screen.detail.get(meter.id)!==entry) return;
      entry.rows = archiveRows(devices,state.channels,state.relations,readings);
    } catch (error) {
      console.error(error);
      entry.error = true;
    }
    if (screen===electricityScreen && apartmentId===String(meter.id)) updateApartmentBrowser(document);
  }

  async function reloadTotals(screen) {
    screen.refreshing=true;
    const token = screen.token = {};
    try {
      const {data,error} = await client.from("electricity_month_totals")
        .select("reading_date,report_month,groups").eq("home_code",screen.home);
      if (screen!==electricityScreen || screen.token!==token) return;
      if (error) throw error;
      screen.months=storedMonths(data);
      screen.refreshing=false;
      screen.failed=false;
      refreshElectricity();
    } catch (error) {
      if (screen!==electricityScreen || screen.token!==token) return;
      screen.refreshing=false;
      screen.failed=true;
      console.error(error);
      show("Показання збережено. Не вдалося оновити підсумки.", "err",7000);
      refreshElectricity();
    }
  }

  async function archiveReadings(meters) {
    if (!meters.length) return [];
    const ids = meters.map(m => m.id);
    const [channels,relations,readings] = await Promise.all([
      loadMeterChannelsInBatches(ids),loadMeterRelationsInBatches(ids),loadMeterReadingsInBatches(ids)
    ]);
    return archiveRows(meters,channels,relations,readings);
  }

  function archiveRows(meters,channels,relations,readings) {
    const devices = new Map(meters.map(m => [m.id,{...m,sign:relations.find(r=>r.child_meter_id===m.id)?.sign}]));
    const byChannel = new Map(channels.filter(c=>c.is_reading!==false && channelShowsDelta(c)).map(c=>[c.id,c]));
    const rows = [];
    for (const reading of readings) {
      const meter = devices.get(reading.meter_id);
      for (const v of reading.meter_reading_values || []) {
        const channel = byChannel.get(v.channel_id);
        if (!channel || !meter) continue;
        const factor = num(meter.calculation_factor ?? 1, 1)*num(channel.unit_factor ?? 1, 1);
        const delta = v.delta_value ?? (String(v.current_value ?? "").trim() && String(v.previous_value ?? "").trim() ? readingDelta(v.current_value,v.previous_value,channel) : null);
        const report = v.report_value ?? (delta == null ? null : num(delta,0)*factor);
        rows.push({meter,channel,factor,report,current:v.current_value,previous:v.previous_value,
          reading_date:reading.reading_date,report_month:reading.report_month});
      }
    }
    return rows.sort((a,b)=>a.reading_date.localeCompare(b.reading_date));
  }

  async function loadElectricityData(homeCode, archived) {
    const data = electricityData = {homeCode, hasArchive:archived, loading:true, tariffs:[], archived:[]};
    try {
      const [mapping, archive] = await Promise.all([
        client.from("electricity_profiles").select("profile").eq("home_code", homeCode),
        state.largeElectricityList ? {data:electricityScreen?.archived || []} : archiveReadings(archived).then(data=>({data}),error=>({error}))
      ]);
      data.archived = electricityScreen?.archived || archive.data || [];
      data.archiveError = !!archive.error;
      if (archive.error) console.error(archive.error);
      if (mapping.error) throw mapping.error;
      const profile = mapping.data[0]?.profile || 0;
      const rates = await client.from("electricity_tariffs").select("profile,date,tariff")
        .or("profile.lt.1,profile.eq." + profile).order("date", {ascending:false}).order("profile", {ascending:false});
      if (rates.error) throw rates.error;
      data.tariffs = rates.data;
    } catch (error) {
      console.error(error);
      data.error = true;
    } finally {
      data.loading = false;
      if (data === electricityData && homeCode === state.homeCode) {
        updateApartmentBrowser(document);
        refreshElectricity();
        const selected = selectedMeter();
        if (archived.length && selected?.resource_type === "electricity") {
          document.querySelectorAll(".ma-desktop-act,.ma-mobile-act").forEach(host=>{
            host.innerHTML = renderAct(selected);
            bindActEvents(host);
          });
        }
      }
    }
  }

  function electricityGroup(meter) {
    const relation = meter.sign ?? state.relations.find(r => r.child_meter_id === meter.id)?.sign;
    const negative = Number(relation) === -1;
    // Some imported building inputs are marked resident despite their transformer ratio.
    if (!negative && (meter.role === "main" || (meter.is_non_apartment && meter.role === "resident" &&
        Number(meter.calculation_factor) > 1 && relation == null))) return "main";
    if (negative || (relation == null && meter.role === "resident")) return meter.is_non_apartment ? "deduct" : "flats";
    return "other";
  }

  function electricityMonth(date) {
    return {date, ids:new Set(), counts:{main:0, flats:0, other:0, deduct:0}, missing:0, main:[0,0,0], flats:[0,0,0], other:[0,0,0], deduct:[0,0,0],
      hasMain:false, hasDeduct:false, hasData:false};
  }

  function addElectricity(month, group, previous, current, consumption) {
    month.hasMain ||= group === "main";
    month.hasDeduct ||= group === "deduct";
    if (consumption == null || !Number.isFinite(consumption)) {
      month.missing++;
      return;
    }
    month.hasData = true;
    const row = month[group];
    [previous,current,consumption].forEach((value,i) => {
      row[i] = row[i] == null || value == null ? null : row[i] + value;
    });
  }

  function electricityBalance(month, expected) {
    const {main, flats, other, deduct} = month;
    const subtract = (a,b) => a.map((v,i) => v == null || b[i] == null ? null : v - b[i]);
    const base = subtract(subtract(main,flats),deduct);
    const loss = month.hasMain && month.counts.other >= expected.other ? subtract(base,other) : [null,null,null];
    const payable = month.hasMain ? base : subtract(subtract(other,flats),deduct);
    const price = electricityData.tariffs.find(t => t.date <= month.date)?.tariff;
    const partial = month.missing || electricityScreen?.failed || electricityData.archiveError || !state.historyLoaded ||
      Object.keys(expected).some(group => !(group === "other" && month.hasMain) && month.counts[group] < expected[group]);
    return {price, loss, payable, partial, valid:month.hasData && !partial};
  }

  function electricityHistory(meters, draft) {
    const months = new Map(), readings = new Map();
    const groups = new Map(meters.map(m => [m.id,electricityGroup(m)]));
    const draftMonth = draft && monthCodeFromDate(draft.date);
    const factors = new Map();
    for (const m of meters) for (const c of readingChannelsFor(m).filter(channelShowsDelta))
      factors.set(c.id, Number(m.calculation_factor ?? 1) * Number(c.unit_factor ?? 1));
    function getMonth(row) {
      const key = row.report_month || monthCodeFromDate(row.reading_date);
      if (!months.has(key)) months.set(key,draft || electricityMonth(row.reading_date));
      const month = months.get(key);
      if (month.date < row.reading_date) month.date = row.reading_date;
      return month;
    }
    for (const r of state.readings) {
      if (draft && (r.reading_date >= draft.date || (r.report_month || monthCodeFromDate(r.reading_date)) !== draftMonth)) continue;
      if (groups.has(r.meter_id)) readings.set(r.id,r);
    }
    for (const v of state.values) {
      const r = readings.get(v.reading_id);
      if (!r || !factors.has(v.channel_id)) continue;
      const month = getMonth(r), factor = factors.get(v.channel_id);
      if (!month.ids.has(r.meter_id)) month.counts[groups.get(r.meter_id)]++;
      month.ids.add(r.meter_id);
      const weighted = x => x == null || String(x).trim() === "" ? null : num(x,NaN) * factor;
      addElectricity(month,groups.get(r.meter_id),weighted(v.previous_value),weighted(v.current_value),
        v.report_value == null ? weighted(v.delta_value) : Number(v.report_value));
    }
    for (const row of electricityData.archived) {
      if (draft && (row.reading_date > draft.date || (row.report_month || monthCodeFromDate(row.reading_date)) !== draftMonth)) continue;
      const month = getMonth(row);
      const group = electricityGroup(row.meter);
      const replacement = meters.find(m=>m.eic_code && m.eic_code===row.meter.eic_code);
      const id = replacement?.id ?? row.meter.id;
      // The retired device contributes usage, but cannot complete an empty new reading.
      const awaitingCurrent = draft && replacement && state.readings.some(r =>
        r.meter_id === replacement.id && r.reading_date === draft.date);
      if (!awaitingCurrent && !month.ids.has(id)) {
        month.counts[group]++;
        month.ids.add(id);
      }
      const weighted = value => String(value ?? "").trim() ? num(value,NaN)*row.factor : null;
      addElectricity(month,group,weighted(row.previous),weighted(row.current),row.report);
    }
    return months;
  }

  function electricityInput(container, meters) {
    const month = electricityMonth(state.readingDate);
    electricityHistory(meters,month);
    const byId = new Map(meters.map(m => [String(m.id),m]));
    const readings = new Map(state.readings.filter(r => r.reading_date === state.readingDate).map(r => [r.id,r.meter_id]));
    const saved = new Map(state.values.filter(v => readings.has(v.reading_id)).map(v => [v.channel_id,v]));
    for (const row of container.querySelectorAll('[data-ma-reading-row][data-ma-mode="desktop"]')) {
      const m = byId.get(row.dataset.meterId), c = channelById(row.dataset.channelId);
      if (!m || !c || !channelShowsDelta(c)) continue;
      const key = inputDraftKey(m.id,c.id), v = saved.get(c.id);
      const current = state.inputDrafts.get(key) ?? v?.current_value ?? row.querySelector("input")?.value;
      const previous = v?.previous_value || row.dataset.previous;
      if (!String(current ?? "").trim()) continue;
      if (!month.ids.has(m.id)) month.counts[electricityGroup(m)]++;
      month.ids.add(m.id);
      const factor = Number(row.dataset.factor);
      const delta = String(previous ?? "").trim() ? readingDelta(current,previous,c) : null;
      const report = !state.inputDrafts.has(key) && v?.report_value != null ? Number(v.report_value) :
        delta == null ? null : delta * factor;
      addElectricity(month,electricityGroup(m),previous ? num(previous,NaN)*factor : null,num(current,NaN)*factor,report);
    }
    return month;
  }
  function electricityMoney(kwh, price) {
    if (kwh == null || price == null) return "—";
    return Number((kwh * price).toFixed(8)).toLocaleString("uk-UA",{minimumFractionDigits:2, maximumFractionDigits:2});
  }

  function electricityDetails(month, result) {
    const {price,loss,payable,valid} = result;
    const rows = [["Основні",month.counts.main ? month.main : []],["Квартири (−)",month.counts.flats ? month.flats : []],["Неквартирні",month.counts.other ? month.other : []]];
    if (month.hasDeduct) rows.push(["Неквартирні (−)",month.deduct]);
    rows.push(["Втрати",valid ? loss : []],["Споживання",valid ? payable : []]);
    return '<div class="ma-balance-scroll"><table class="ma-table"><thead><tr><th>Група</th><th>Попередні</th><th>Поточні</th><th>Різниця, кВт·год</th><th>Сума, грн</th></tr></thead><tbody>' +
      rows.map(([label,row]) => '<tr><td>'+label+'</td>'+[0,1,2].map(i => '<td>'+(row[i] == null ? "—" : fmt(row[i]))+'</td>').join("")+
        '<td>'+electricityMoney(row[2],price)+'</td></tr>').join("")+'</tbody></table></div>'+
      '<small>Покази з урахуванням коефіцієнтів. У підсумкових рядках попередні й поточні значення є розрахунковими. Фіксовані обсяги входять лише до споживання. '+(month.hasMain ?
        'Споживання = основні − квартири − інші відрахування. Втрати = споживання − неквартирні.' :
        'Споживання = неквартирні − квартири − інші відрахування. Без основного лічильника втрати не визначаються.')+'</small>';
  }

  function refreshElectricity(inputOnly = false) {
    const root = document.querySelector("[data-ma-balance]");
    if (!root || state.selectedMeterId !== ELECTRICITY_GROUP_ID) return;
    const data = electricityData, meters = selectedInputMeters();
    if (!data || data.homeCode !== state.homeCode || data.loading) return;
    if (data.error) {
      root.querySelector("[data-ma-rate]").textContent = "Не вдалося отримати тарифи. Оновіть сторінку.";
      return;
    }
    const app = root.closest(".ma-app");
    const complex = meters.length > 5 || meters.some(m => electricityMeterSign(m) < 0 || electricityGroup(m) === "main" && meters.length > 1);
    const savedMonth = electricityScreen?.months.get(monthCodeFromDate(state.readingDate));
    const input = savedMonth?.date===state.readingDate && !state.inputDirty && !inputOnly &&
      !electricityScreen.failed && !electricityScreen.refreshing ? savedMonth : electricityInput(app,meters);
    const rate = data.tariffs.find(t => t.date <= state.readingDate);
    const expected = {main:0, flats:0, other:0, deduct:0};
    for (const m of meters) expected[electricityGroup(m)]++;
    const result = m => electricityBalance(m,expected);
    const dateText = date => window.BankPresentation?.date(date) || dateLabel(date).replace(/^0/,"");
    const caption = (m, summary = false) => {
      const r = result(m);
      const rateLabel = r.price == null ? "тариф не задано" : fmt(r.price)+" грн/кВт·год";
      const total = r.valid ? fmt(r.payable[2])+" кВт·год · "+electricityMoney(r.payable[2],r.price)+" грн" :
        !state.historyLoaded ? "Очікуємо повну історію" : "Неповні дані ("+(m.pointCount ?? m.ids.size)+" з "+meters.length+")";
      const notice = r.valid && m.hasMain && r.loss[2] == null ? " · бракує неквартирних показань для втрат" : "";
      if (summary) {
        const mutedRate = '<span style="color:#667085">'+rateLabel+'</span>';
        if (!r.valid) return total+" · "+mutedRate;
        const amount = r.price == null ? "" : " · <strong>"+electricityMoney(r.payable[2],r.price)+" грн</strong>";
        return fmt(r.payable[2])+" кВт·год · "+mutedRate+notice+amount;
      }
      return '<strong>'+total+'</strong> · '+rateLabel+notice;
    };
    const cells = (tr,m) => {
      const r = m && result(m);
      const values = [r?.valid ? fmt(r.payable[2]) : "—", r?.valid ? electricityMoney(r.payable[2],r.price) : "—"];
      values.forEach((v,i) => {
        const td = tr.querySelector('[data-total="'+i+'"]') || tr.insertCell();
        td.dataset.total = i;
        td.textContent = v;
        td.title = r?.valid ? (r.price == null ? "Тариф не задано" : fmt(r.price)+" грн/кВт·год") : "Неповні показання";
      });
    };
    app.querySelectorAll(".ma-history-table-wide .ma-input-history-row").forEach(tr => cells(tr,input));
    const live = root.querySelector("[data-ma-live]");
    const meter = selectedMeter();
    const useInput = inputOnly || state.electricityInputSelected ||
      (!state.actReadingDate && input.hasData);
    const selectedDate = useInput ? state.readingDate : actDateForMeter(meter);
    app.querySelectorAll(".ma-history-table tr[data-ma-act-date]").forEach(row => {
      const selected = useInput ? row.classList.contains("ma-input-history-row") :
        row.classList.contains("ma-history-row") && row.dataset.maActDate === selectedDate;
      row.classList.toggle("is-selected",selected);
    });
    const history = root.querySelector("[data-ma-months]");
    const selected = monthCodeFromDate(selectedDate);
    const rebuild = !inputOnly || (complex && history.dataset.selected !== String(selected));
    const months = rebuild ? electricityScreen?.months || electricityHistory(meters) : null;
    const month = useInput ? input : months.get(selected) || electricityMonth(selectedDate);
    const balance = result(month);
    live.innerHTML = '<div class="ma-balance-line"><span>'+caption(month,true)+'</span></div>'+
      (complex && month.hasData ? electricityDetails(month,balance) : "");
    const amount = balance.valid && balance.price != null
      ? Math.round(Number((balance.payable[2]*balance.price).toFixed(8))*100)/100 : 0;
    if (window.BankPayments?.electricitySummary) {
      const line = live.querySelector(".ma-balance-line");
      const details = document.createElement("small");
      details.textContent = fmt(balance.payable[2])+" кВт·год · "+fmt(balance.price)+" грн/кВт·год";
      if (month.hasMain && balance.loss[2] == null) details.textContent += " · бракує неквартирних показань для втрат";
      const complete = balance.valid && balance.price != null;
      if (complete) line.before(details);
      window.BankPayments.electricitySummary({line,data,date:month.date,consumption:complete ? amount : null,
        canPay:canEditHome(state.homeCode),contract:meter.contract_number,
        contractDate:meter.contract_date,account:meter.operator_account});
    }
    if (!rebuild) return;
    app.querySelectorAll(".ma-history-table-wide").forEach(table => {
      if (!table.querySelector("[data-total-head]")) {
        table.tHead.rows[0].insertAdjacentHTML("beforeend",'<th data-total-head rowspan="2">Разом, кВт·год</th><th rowspan="2">Сума, грн</th>');
        table.querySelectorAll("tbody td[colspan]").forEach(td => td.colSpan += 2);
      }
      table.querySelectorAll(".ma-history-row").forEach(tr => cells(tr,months.get(monthCodeFromDate(tr.dataset.maActDate))));
    });
    if (complex) {
      history.dataset.selected = String(selected);
      const sorted = [...months.values()].filter(m => monthCodeFromDate(m.date) !== selected)
        .sort((a,b) => b.date.localeCompare(a.date));
      history.hidden = !sorted.length && !electricityScreen?.failed;
      history.innerHTML = '<h3>Розрахунок за місяцями</h3><div class="ma-month-list">'+sorted.map(m =>
        '<details><summary>'+dateText(m.date)+' · '+caption(m)+'</summary>'+
        (electricityScreen ? '<button type="button" class="gr-btn" data-ma-period="'+m.date+'">Показання та акт</button>' : '')+
        electricityDetails(m,result(m))+'</details>').join("")+'</div>';
      if (electricityScreen?.failed) history.textContent="Підсумки недоступні. Оновіть сторінку.";
      history.querySelectorAll("[data-ma-period]").forEach(btn=>btn.onclick=()=>openElectricityPeriod(btn.dataset.maPeriod));
    }
    const tools = root.querySelector("[data-ma-rate]");
    tools.textContent = data.archiveError ? "Архів недоступний. Підсумки неповні. " : "";
    if (window.BankElectricityTariffs && canEditHome(state.homeCode)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gr-btn";
      button.textContent = "Змінити тариф";
      button.onclick = () => window.BankElectricityTariffs({homeCode:data.homeCode,date:state.readingDate,price:rate?.tariff,
        history:data.tariffs,onSaved:() => {
          if (data.homeCode === state.homeCode) loadElectricityData(data.homeCode,data.hasArchive);
        }});
      tools.append(button);
    }
  }

  function renderReadings() {
    const meters = selectedInputMeters();
    const electricityWide = state.selectedMeterId === ELECTRICITY_GROUP_ID && meters.length < 6;
    return `<div class="ma-panel ma-readings ma-desktop-readings">
      <div class="ma-form-head">
        <h3>Показання та історія</h3>
        <div class="ma-reading-tools">
          ${state.historyLoading ? `<span class="ma-history-loading" data-ma-history-status>Завантажую попередні місяці...</span>` : ""}
          ${saveIndicator()}
        </div>
      </div>
      ${apartmentTools(meters)}
      <div class="ma-history-scroll">
        ${meters.length ? (electricityWide ? renderWideReadingsTable(meters) : renderMeterRowsReadingsTable(meters)) : `<div class="ma-empty">Немає активних каналів показань.</div>`}
      </div>
    </div>`;
  }

  function renderApp() {
    const selected = selectedMeter();
    state.largeElectricityList = activeMeters("electricity").length >= 6;
    return `<div class="gr-app ma-app">
      <div class="ma-toolbar">
        <h2>Прилади обліку</h2>
        ${state.meters.length ? `<div class="ma-meter-tabs">${renderMeterList()}</div>` : ""}
      </div>
      ${state.loading ? `<div class="od-loading">Завантаження...</div>` : `
        <div class="ma-layout ma-layout-single">
          <main class="ma-main">
            ${renderReadings()}
            ${renderMobileView(selectedInputMeters(), selected)}
            ${state.selectedMeterId === ELECTRICITY_GROUP_ID ? '<section class="ma-panel ma-balance" data-ma-balance><div data-ma-rate>Завантаження тарифів…</div><div data-ma-live></div><div data-ma-months></div></section>' : ""}
            <div class="ma-desktop-act">${renderAct(selected)}</div>
            <div class="ma-desktop-chart">${renderMeterChart()}</div>
          </main>
        </div>
      `}
    </div>`;
  }

  function render() {
    const container = ensureRenderContainer();
    if (!container) return;
    try {
      const focused = document.activeElement;
      const searchIndex = Array.from(container.querySelectorAll("[data-ma-find]")).indexOf(focused);
      container.innerHTML = renderApp();
      bindEvents(container);
      if (searchIndex>=0) container.querySelectorAll("[data-ma-find]")[searchIndex]?.focus({preventScroll:true});
    } catch (err) {
      console.error(err);
      state.loading = false;
      container.innerHTML = `<div class="gr-app ma-app"><div class="ma-toolbar"><h2>Прилади обліку</h2></div><div class="ma-empty">Не вдалося показати прилади обліку. Подивіться помилку в консолі браузера.</div></div>`;
    }
  }

  async function loadData() {
    if (!state.homeCode) return;
    electricityScreen = null;
    const generation = ++state.loadGeneration;
    state.loading = true;
    state.historyLoading = false;
    state.historyLoaded = false;
    state.historyChunksVisible = 1;
    state.inputDirty = state.inputDrafts.size > 0;
    render();
    let loadHistoryAfterRender = false;
    try {
      const { data: metersData, error: metersError } = await client
        .from("meters")
        .select("*")
        .eq("home_code", state.homeCode)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });
      if (metersError) {
        console.error(metersError);
        show("Не вдалося завантажити прилади обліку", "err", 7000);
        state.meters = [];
        state.relations = [];
        return;
      }
      // Lavanda 0492 is outside the managed list. Keep its records out of both entry and billing.
      const managed = (metersData || []).filter(m => m.resource_type !== "electricity" ||
        (String(m.eic_code || "").trim() !== "62Z7924314808998" &&
         !/^0492\.\s*телекомунікаційне обладнання вул\. Добровольців, буд\. 4$/iu.test(String(m.name || "").trim())));
      state.meters = managed.filter(meter => meter.is_active !== false);
      applyChartMeterDefaults();
      const hasElectricity = state.meters.some(meter => meter.is_active !== false && meter.resource_type === "electricity");
      state.largeElectricityList = activeMeters("electricity").length >= 6;
      if (hasElectricity) loadElectricityData(state.homeCode, managed.filter(m => m.resource_type === "electricity" && m.is_active === false));
      const selectedExists = state.selectedMeterId === ELECTRICITY_GROUP_ID
        ? hasElectricity
        : state.meters.some(m => String(m.id) === String(state.selectedMeterId));
      if (!selectedExists) {
        const firstHeat = state.meters.find(meter => meter.is_active !== false && meter.resource_type === "heat");
        selectMeter(hasElectricity ? ELECTRICITY_GROUP_ID : (firstHeat ? firstHeat.id : (state.meters[0] ? state.meters[0].id : "")));
      }
      applyDefaultReadingDate();
      if (state.largeElectricityList) {
        await loadElectricityScreen(generation);
        return;
      }
      await loadChildren({ recentOnly: true });
      if (generation !== state.loadGeneration) return;
      state.historyLoading = true;
      loadHistoryAfterRender = true;
    } catch (err) {
      if (generation!==state.loadGeneration) return;
      console.error(err);
      state.meters = [];
      state.channels = [];
      state.relations = [];
      state.readings = [];
      state.values = [];
      show("Не вдалося завантажити прилади обліку", "err", 7000);
    } finally {
      if (generation!==state.loadGeneration) return;
      state.loading = false;
      render();
      if (loadHistoryAfterRender) {
        setTimeout(() => loadHistoryInBackground(state.meters.map(meter => meter.id).filter(Boolean), generation), 0);
      }
    }
  }

  async function loadChildren(options) {
    const opts = options || {};
    const ids = state.meters.map(meter => meter.id).filter(Boolean);
    state.channels = [];
    state.relations = [];
    state.readings = [];
    state.values = [];
    if (!ids.length) return;
    let channelsData;
    let relationsData;
    let readingsData;
    try {
      [channelsData, relationsData, readingsData] = await Promise.all([
        loadMeterChannelsInBatches(ids),
        loadMeterRelationsInBatches(ids),
        opts.recentOnly ? loadRecentMeterReadingsInBatches(ids, opts.includeDate) : loadMeterReadingsInBatches(ids)
      ]);
    } catch (error) {
      console.error(error);
      show("Не вдалося завантажити канали або показання", "err", 7000);
      return;
    }
    state.channels = channelsData.sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
    state.relations = relationsData;
    applyReadingsData(readingsData);
  }

  function applyReadingsData(readingsData) {
    state.values = [];
    state.readings = readingsData.map(row => {
      const reading = Object.assign({}, row);
      const values = Array.isArray(reading.meter_reading_values) ? reading.meter_reading_values : [];
      state.values.push(...values);
      delete reading.meter_reading_values;
      return reading;
    }).sort((a, b) => String(b.reading_date || "").localeCompare(String(a.reading_date || "")));
  }

  async function loadHistoryInBackground(meterIds, generation) {
    try {
      if (generation !== state.loadGeneration) return;
      const readingsData = await loadMeterReadingsInBatches(meterIds, generation);
      if (generation !== state.loadGeneration) return;
      applyReadingsData(readingsData);
      state.historyLoaded = true;
      if (pendingReadings.size) flushReadings();
    } catch (error) {
      if (generation !== state.loadGeneration) return;
      console.error(error);
      state.historyLoaded = false;
      const code = String(error?.code || error?.status || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 24);
      show("Не вдалося завантажити повну історію показань" + (code ? " (" + code + ")" : "") + ". Натисніть «Повторити» біля історії.", "err", 9000);
    } finally {
      if (generation !== state.loadGeneration) return;
      state.historyLoading = false;
      const activeInput = document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-ma-reading-row]");
      if (!activeInput) {
        render();
        return;
      }
      for (const row of document.querySelectorAll("[data-ma-reading-row]")) {
        if (meterById(row.dataset.meterId)?.resource_type !== "electricity") continue;
        row.dataset.previous = previousValueFor(row.dataset.meterId,row.dataset.channelId);
        const prev = row.previousElementSibling;
        if (prev?.hasAttribute("data-ma-prev")) prev.textContent = row.dataset.previous || "—";
        recalcReadingRow(row);
      }
      refreshElectricity();
      // Keep the focused field intact. Drafts restore all edits when the user leaves it.
      document.querySelectorAll("[data-ma-history-status]").forEach(node => {
        node.textContent = state.historyLoaded ? "Історію завантажено" : "Історія недоступна";
      });
      if (!state.historyLoaded) {
        document.querySelectorAll(".ma-reading-tools, .ma-mobile-savebar").forEach(bar => {
          if (!bar.querySelector("[data-ma-retry]")) bar.prepend(historyRetryButton());
        });
      }
      activeInput.querySelector("input")?.addEventListener("blur", () => {
        setTimeout(() => {
          if (generation === state.loadGeneration && activeInput.isConnected &&
              !document.activeElement?.closest("[data-ma-reading-row]") && !state.historyLoading &&
              !document.querySelector("dialog[open]")) render();
        }, 150);
      }, { once: true });
    }
  }

  async function loadMeterChannelsInBatches(meterIds) {
    const batches = splitIntoBatches(meterIds, 50);
    const results = await Promise.all(batches.map(async batch => {
      const { data, error } = await client
        .from("meter_channels")
        .select("*")
        .in("meter_id", batch)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return data || [];
    }));
    return results.flat();
  }

  function historyRetryButton() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gr-btn";
    button.dataset.maRetry = "1";
    button.textContent = "Повторити завантаження історії";
    button.onclick = async () => {
      if (state.historyLoading) return;
      if (state.largeElectricityList) return loadData();
      state.historyLoading = true;
      button.disabled = true;
      try {
        await loadHistoryInBackground(state.meters.map(m => m.id), state.loadGeneration);
      } finally {
        if (state.historyLoaded) button.remove();
        else button.disabled = false;
      }
    };
    return button;
  }

  async function loadMeterReadingsInBatches(meterIds, generation = state.loadGeneration) {
    const batches = splitIntoBatches(meterIds, 20);
    const pageSize = 250;
    const results = [];
    let next = 0;
    let failed = false;
    async function worker() {
      while (!failed && next < batches.length) {
        const batch = batches[next++];
        for (let from = 0; ; from += pageSize) {
          let page;
          for (let attempt = 0; ; attempt++) {
            if (failed || generation !== state.loadGeneration) return;
            try {
              const { data, error, status } = await client
                .from("meter_readings")
                .select("id,meter_id,reading_date,report_month,meter_reading_values(reading_id,channel_id,previous_value,previous_manual,current_value,delta_value,report_value)")
                .in("meter_id", batch)
                .order("reading_date", { ascending: false })
                .order("id", { ascending: true })
                .range(from, from + pageSize - 1);
              // An exact multiple of pageSize can end with an out-of-range response.
              if (from && status === 416 && error?.code === "PGRST103") { page = []; break; }
              if (error) throw Object.assign(new Error(error.message), {code:error.code, status});
              page = data || [];
              break;
            } catch (error) {
              if (attempt >= 2 || (error.status >= 400 && error.status < 500 && ![408,429].includes(error.status))) {
                failed = true;
                throw error;
              }
              await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
            }
          }
          results.push(...page);
          if (page.length < pageSize) break;
        }
      }
    }
    await Promise.all([worker(), worker()]);
    return results;
  }

  async function loadRecentMeterReadingsInBatches(meterIds, includeDate) {
    const batches = splitIntoBatches(meterIds, 50);
    const latestRows = await Promise.all(batches.map(async batch => {
      const { data, error } = await client
        .from("meter_readings")
        .select("reading_date")
        .in("meter_id", batch)
        .order("reading_date", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data && data[0] ? data[0].reading_date : "";
    }));
    const latestDate = latestRows.filter(Boolean).sort((a, b) => String(b).localeCompare(String(a)))[0] || "";
    if (!latestDate) return [];
    const dates = Array.from(new Set([latestDate, includeDate].filter(Boolean)));
    const results = await Promise.all(batches.map(async batch => {
      const { data, error } = await client
        .from("meter_readings")
        .select("*,meter_reading_values(*)")
        .in("meter_id", batch)
        .in("reading_date", dates)
        .order("reading_date", { ascending: false });
      if (error) throw error;
      return data || [];
    }));
    return results.flat();
  }

  async function loadMeterRelationsInBatches(meterIds) {
    const batches = splitIntoBatches(meterIds, 50);
    const results = await Promise.all(batches.map(async batch => {
      const { data, error } = await client
        .from("meter_relations")
        .select("child_meter_id,sign,is_active")
        .in("child_meter_id", batch)
        .eq("is_active", true);
      if (error) throw error;
      return data || [];
    }));
    return results.flat();
  }

  function splitIntoBatches(values, size) {
    const result = [];
    for (let index = 0; index < values.length; index += size) {
      result.push(values.slice(index, index + size));
    }
    return result;
  }

  const pendingReadings = new Map();
  let writing = false;
  let inFlight;
  function flushReadings() {
    if (writing) return inFlight;
    inFlight = writePendingReadings();
    return inFlight;
  }
  let saveTimer;
  let savedHome = "";

  function saveIndicator() {
    return '<span data-ma-autosave role="status"></span>';
  }

  function updateSaveStatus() {
    const jobs = [...pendingReadings.values()].filter(j => j.home === state.homeCode);
    const failed = jobs.some(j => j.error);
    const warnings = jobs.some(j => j.warnings?.length);
    const text = !jobs.length ? (savedHome === state.homeCode ? "Збережено" : "") :
      failed ? "Не збережено" : !state.historyLoaded ? "Очікуємо історію" :
      jobs.some(j => j.invalid) ? "Незавершене значення" :
      warnings ? "Потрібна перевірка" : "Збереження…";
    document.querySelectorAll("[data-ma-autosave]").forEach(host => {
      host.textContent = text;
      if (!failed && !warnings) return;
      const action = document.createElement("button");
      action.type = "button";
      action.className = "gr-btn";
      action.textContent = failed ? "Повторити" : "Перевірити";
      action.onclick = async () => {
        const selected = jobs.filter(j => failed ? j.error : j.warnings?.length);
        if (!failed) {
          const message = selected.flatMap(j => j.warnings).join("\n") + "\n\nЗберегти ці показання?";
          const ok = typeof showConfirmDialog === "function"
            ? await showConfirmDialog({title:"Перевірка показань",message,okText:"Зберегти",cancelText:"Скасувати"})
            : confirm(message);
          if (!ok) return;
        }
        for (const job of selected) {
          if (!failed) job.approved = true;
          job.warnings = null;
          job.error = false;
        }
        flushReadings();
      };
      host.append(" ",action);
    });
  }

  function queueReading(row) {
    const {meterId,maMode} = row.dataset;
    const date = state.readingDate, home = state.homeCode;
    const key = JSON.stringify([home,date,meterId]);
    if (!canEditHome(home)) return;
    const group = row.closest("tr,.ma-mobile-card");
    const rows = Array.from(group.querySelectorAll("[data-ma-reading-row]"))
      .filter(r => r.dataset.meterId === meterId && r.dataset.maMode === maMode)
      .map(r => r.cloneNode(true));
    pendingReadings.set(key,{key,home,date,meterId,rows,drafts:state.inputDrafts});
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushReadings,800);
    updateSaveStatus();
  }

  function prepareReading(job) {
    const {meterId,date,rows} = job;
    const reading = readingForMeterAt(meterId,date);
    const changes = [], defaults = [], filled = [];
    for (const row of rows) {
      const channel = channelById(row.dataset.channelId);
      if (!channel) continue;
      const key = inputDraftKey(meterId,channel.id,date);
      const changed = state.inputDrafts.has(key);
      const saved = valueForReading(reading?.id,channel.id);
      const raw = changed ? state.inputDrafts.get(key) : saved?.current_value ?? rowCurrentValue(row);
      const current = String(raw ?? "").trim();
      row.querySelector("input").value = current;
      const numeric = channelShowsDelta(channel);
      const measure = numeric || ["flow","power","return_temp","supply_temp","error_hours"].includes(channel.code);
      const incomplete = !current ||
        (measure && !/^[+-]?(?:\d+|\d*[.,]\d+)$/.test(current.replace(/\s/g,""))) ||
        (channel.code === "current_time" && !/^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(current)) ||
        (channel.code === "current_date" && !parseDateValue(current));
      if (incomplete) {
        if (changed && (current || saved)) job.invalid = true;
        else if (changed) state.inputDrafts.delete(key);
        continue;
      }
      const previous = saved?.previous_manual ? saved.previous_value :
        previousValueForAt(meterId,channel.id,date) || saved?.previous_value || "";
      row.dataset.previous = previous;
      filled.push(row);
      if (!changed && saved) continue;
      const delta = numeric && previous !== "" ? readingDelta(current,previous,channel) : null;
      const value = {channel_id:channel.id,current_value:current,previous_value:previous,
        previous_manual:!!saved?.previous_manual,delta_value:delta,
        report_value:delta == null ? null : delta * num(row.dataset.factor,1)};
      (changed ? changes : defaults).push({key,raw,value});
    }
    if (!changes.length) return [];
    if (!job.approved) {
      job.warnings = collectValidationWarnings(filled,false,date).map(msg => dateLabel(date)+" · "+msg);
      if (job.warnings.length) return [];
    }
    return changes.concat(defaults);
  }

  async function writePendingReadings() {
    if (writing || !state.historyLoaded || !canEditHome(state.homeCode)) return;
    const home = state.homeCode;
    const jobs = [];
    for (const job of pendingReadings.values()) {
      if (job.home !== home || job.error || job.invalid || job.warnings?.length) continue;
      job.items = prepareReading(job);
      if (job.items.length) jobs.push(job);
      else if (!job.invalid && !job.warnings?.length) pendingReadings.delete(job.key);
    }
    state.inputDirty = state.inputDrafts.size > 0;
    updateSaveStatus();
    if (!jobs.length) return;
    writing = true;
    try {
      const headers = jobs.map(j => ({meter_id:j.meterId,reading_date:j.date,
        report_month:monthCodeFromDate(j.date),source:"manual"}));
      const {data,error} = await client.from("meter_readings")
        .upsert(headers,{onConflict:"meter_id,reading_date"}).select("*");
      if (error) throw error;
      const values = [];
      for (const job of jobs) {
        job.reading = data.find(r => String(r.meter_id) === job.meterId && r.reading_date === job.date);
        for (const item of job.items) values.push({...item.value,reading_id:job.reading.id});
      }
      const result = await client.from("meter_reading_values").upsert(values,{onConflict:"reading_id,channel_id"});
      if (result.error) throw result.error;
      for (const job of jobs) {
        if (pendingReadings.get(job.key) === job && !job.invalid) pendingReadings.delete(job.key);
      }
      if (home !== state.homeCode) return;
      for (const job of jobs) {
        if (!readingForMeterAt(job.meterId,job.date)) state.readings.push(job.reading);
        for (const item of job.items) {
          if (state.inputDrafts.get(item.key) === item.raw) state.inputDrafts.delete(item.key);
        }
      }
      state.readings.sort((a,b)=>b.reading_date.localeCompare(a.reading_date));
      for (const value of values) {
        const old = valueForReading(value.reading_id,value.channel_id);
        if (old) Object.assign(old,value);
        else state.values.push(value);
      }
      if (electricityScreen && !state.loading) {
        for (const job of jobs) electricityScreen.detail.delete(job.meterId);
        updateApartmentBrowser(document);
        reloadTotals(electricityScreen);
      }
      savedHome = home;
      state.inputDirty = state.inputDrafts.size > 0;
    } catch (error) {
      console.error(error);
      for (const job of jobs) job.error = true;
      show("Не вдалося зберегти показання. Повторіть спробу.","err",7000);
      return;
    } finally {
      writing = false;
      updateSaveStatus();
      if ([...pendingReadings.values()].some(j => j.home === state.homeCode && !j.error && !j.invalid && !j.warnings?.length)) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(flushReadings,800);
      }
    }
    const app = document.querySelector(".ma-app");
    if (!app) return;
    const meter = selectedMeter();
    if (!meter) return;

    refreshElectricity();
    app.querySelectorAll(".ma-desktop-act, .ma-mobile-act").forEach(host => {
      host.innerHTML = renderAct(meter);
      bindActEvents(host);
    });
  }

  document.addEventListener("visibilitychange",()=>{if (document.hidden) flushReadings();});
  window.addEventListener("beforeunload",event=>{
    if (![...pendingReadings.values()].some(j => j.home === state.homeCode)) return;
    event.preventDefault();
    event.returnValue = "";
  });

  function actSheets() {
    const containers = Array.from(document.querySelectorAll(".ma-mobile-act, .ma-desktop-act"))
      .filter(container => container.querySelector(".ma-act-sheet"));
    const visible = containers.find(container => container.offsetParent !== null);
    const scope = visible || containers.find(container => container.classList.contains("ma-desktop-act")) || containers[0];
    return scope ? Array.from(scope.querySelectorAll(".ma-act-sheet")) : [];
  }

  function printAct() {
    const sheets = actSheets();
    if (!sheets.length) return;
    const frame = document.createElement("iframe");
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.border = "0";
    frame.setAttribute("aria-hidden", "true");
    document.body.appendChild(frame);
    const doc = frame.contentDocument || frame.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
      @page{size:A4 landscape;margin:0}
      *{box-sizing:border-box}
      html,body{margin:0;padding:0;width:297mm;overflow:visible;background:#fff;color:#111;font-family:Arial,sans-serif}
      .ma-act-print-page{width:297mm;height:210mm;padding:28px 32px;overflow:hidden;page-break-after:always;break-after:page}
      .ma-act-print-page:last-child{page-break-after:auto;break-after:auto}
      .ma-act{width:100%;font-size:14px;color:#111}
      h2,h3{text-align:center;margin:0}
      h2{font-size:22px;line-height:1.25}
      h3{font-size:20px;margin-top:4px}
      .ma-act-subtitle{text-align:center;margin-top:10px;font-size:16px}
      .ma-act-plain-table{width:100%;border-collapse:collapse;margin:16px 0 8px}
      .ma-act-plain-table td{width:50%;border:0!important;padding:0!important;vertical-align:top}
      .ma-act-plain-table td:last-child{text-align:right}
      .ma-act-sign-table{margin-top:44px}
      .ma-act-table{width:100%;border-collapse:collapse;font-size:14px}
      .ma-act-table th,.ma-act-table td{border:1px solid #555;padding:7px 8px}
      .ma-act-table th{background:#edf2f7}
      .ma-heat-table,.ma-electric-table{margin-top:16px;font-size:14px;table-layout:fixed}
      .ma-heat-table th,.ma-heat-table td,.ma-electric-table th,.ma-electric-table td{border-color:#111;text-align:center;vertical-align:middle}
      .ma-heat-table th{font-size:11px;line-height:1.05;overflow-wrap:anywhere;word-break:break-word}
      .ma-heat-table td{font-size:13px}
      .ma-heat-table small{font-size:10px;line-height:1}
      .ma-heat-table .ma-heat-col-date{width:88px}
      .ma-heat-table .ma-heat-col-small{width:76px}
      .ma-heat-table .ma-heat-col-narrow{width:64px}
      .ma-electric-table th:nth-child(3),.ma-electric-table td:nth-child(3){text-align:left;overflow-wrap:anywhere;word-break:break-word}
      .ma-electric-table .ma-el-col-no{width:28px}
      .ma-electric-table .ma-el-col-date{width:82px}
      .ma-electric-table .ma-el-col-name{width:210px}
      .ma-electric-table .ma-el-col-eic{width:150px}
      .ma-electric-table .ma-el-col-meter{width:110px}
      .ma-electric-table .ma-el-col-type{width:90px}
      .ma-electric-table .ma-el-col-value{width:72px}
      .ma-electric-table .ma-el-col-factor{width:68px}
      .ma-electric-table .ma-el-col-consumption{width:94px}
      .ma-electric-table th{font-size:13px;line-height:1.08;overflow-wrap:anywhere}
      .ma-electric-table .ma-el-factor-head{font-size:11px;line-height:1.02}
      .ma-electric-meter-model-long{font-size:8pt;line-height:1.05}
      .ma-act-continuation{text-align:center;margin-bottom:8px;font-size:14px}
      .ma-act-total-row th,.ma-act-total-row td{font-weight:700}
      ${electricityActStyles}
      .ma-act-total{margin-top:8px;font-size:18px;font-weight:700}
      .ma-ecp-marker{display:inline-block;color:#fff;background:#fff;font-size:1px;line-height:1}
    </style></head><body>${sheets.map(sheet => `<div class="ma-act-print-page">${sheet.innerHTML}</div>`).join("")}</body></html>`);
    doc.close();
    setTimeout(() => {
      let cleanupTimer = null;
      const cleanup = () => {
        if (cleanupTimer) window.clearTimeout(cleanupTimer);
        frame.remove();
      };
      frame.contentWindow.addEventListener("afterprint", cleanup, { once: true });
      cleanupTimer = window.setTimeout(cleanup, 60000);
      frame.contentWindow.focus();
      frame.contentWindow.print();
    }, 50);
  }

  async function pdfAct(event) {
    const button = event?.currentTarget;
    if (button) button.disabled = true;
    try {
      await downloadMeterPdf((index, count) => {
        if (button) button.textContent = `PDF ${index + 1}/${count}`;
      });
    } catch (error) {
      console.error(error);
      show("Не вдалося сформувати PDF", "err");
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "PDF";
      }
    }
  }

  function meterActFilename(extension, meter = selectedMeter(), date = actDateForMeter(meter)) {
    const home = homeMeta(meter.home_code);
    const compact = value => String(value ?? "").replace(/[^\p{L}\p{N}]/gu, "");
    const fallback = String(home.prfoname || homeName(meter.home_code)).replace(/^(ОСББ|ЖБК|ЖК|ТОВ|ОК)\s+/iu, "");
    const prefix = (compact(home.org3) || compact(fallback) || compact(meter.home_code) || "АКТ").slice(0,3).toUpperCase();
    const period = String(date).slice(0,7);
    const account = String(meter.operator_account ?? "").trim().replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(0,80) || "без-рахунку";
    const type = meter.resource_type === "heat" ? "опалення" : "ел_енерг";
    return [prefix,period,account,type].join("_") + "." + extension;
  }

  function openElectricityMail() {
    const meter = selectedMeter();
    if (!meter || meter.resource_type !== "electricity") return;
    const date = actDateForMeter(meter);
    const act = {homeCode:state.homeCode, date, account:meter.operator_account, filename:meterActFilename("pdf",meter,date),
      rows:electricityActRows(date).map(({meter,current}) => ({name:meter.name,serial:meter.meter_number,current}))};
    const original = actSheets()[0];
    window.BankElectricityMail(act, async progress => {
      if (!state.historyLoaded || !original?.isConnected || original !== actSheets()[0] || state.homeCode !== act.homeCode)
        throw Error("Дочекайтеся завантаження історії та відкрийте акт повторно.");
      const blob = await downloadMeterPdf(progress, true);
      if (!blob?.size) throw Error("Не вдалося отримати PDF відкритого акта.");
      return blob;
    }, state.inputDirty);
  }

  async function downloadMeterPdf(onProgress, returnBlob = false) {
    if (!window.GrCommon || !GrCommon.downloadPdfFromSheets) return show("PDF недоступний", "warn");
    const meter = selectedMeter();
    let sheets = actSheets();
    if (meter && meter.resource_type === "heat") {
      const wrapper = document.createElement("div");
      const actDate = sheets[0]?.dataset.maHeatDate || actDateForMeter(meter);
      const meters = activeHeatMeters().filter(item => readingForMeterAt(item.id, actDate));
      if (!meters.length) return show("За цю дату немає збережених показань тепла", "warn");
      wrapper.innerHTML = meters.map(item => renderHeatAct(item, actDate)).join("");
      sheets = Array.from(wrapper.querySelectorAll(".ma-act-sheet"));
    }
    if (!sheets.length) return;
    const filename = meterActFilename("pdf",meter,sheets[0]?.dataset.maHeatDate || actDateForMeter(meter));
    // Snapshot every page before the first await so navigation cannot change the attachment.
    if (returnBlob) sheets = sheets.map(sheet => sheet.cloneNode(true));
    return GrCommon.downloadPdfFromSheets(sheets, filename, onProgress, {
      returnBlob,
      isolateSheet: returnBlob || meter?.resource_type === "heat",
      captureTextMarkers: (pdfSheet, _index, pageSize) => {
        // keytest_iit centers the stamp on the text. Only signed pages have this anchor.
        const anchor = pdfSheet.querySelector(".ma-ecp-anchor");
        if (!anchor) return [];
        const sheetRect = pdfSheet.getBoundingClientRect();
        const line = anchor.parentElement.getBoundingClientRect();
        if (!sheetRect.width || !sheetRect.height || !line.width) throw Error("Не визначено місце для КЕП");
        return [{
          text: anchor.textContent,
          x: ((line.left + line.width / 2 - sheetRect.left) / sheetRect.width) * pageSize.width - 1.2,
          y: ((line.top + line.height / 2 - sheetRect.top) / sheetRect.height) * pageSize.height,
          size: 1,
          color: [255, 255, 255]
        }];
      }
    });
  }

  function wordActHtml(sheet, includeMarker) {
    const clone = sheet.cloneNode(true);
    const thead = clone.querySelector(".ma-electric-table thead");
    if (thead) {
      thead.style.display = "table-header-group";
      thead.querySelectorAll("tr").forEach(row => {
        row.style.cssText = `${row.style.cssText};mso-table-header-repeat:yes;`;
      });
    }
    clone.querySelectorAll(".ma-act-plain-table").forEach(table => {
      table.setAttribute("border", "0");
      table.setAttribute("cellspacing", "0");
      table.setAttribute("cellpadding", "0");
      table.style.cssText = `${table.style.cssText};border:none;mso-border-alt:none;border-collapse:collapse;`;
      table.querySelectorAll("tr,td,th").forEach(cell => {
        cell.style.cssText = `${cell.style.cssText};border:none;mso-border-alt:none;`;
        cell.style.padding = cell.tagName === "TD" ? "0" : cell.style.padding;
      });
      table.querySelectorAll("td:last-child").forEach(cell => {
        cell.style.textAlign = "right";
      });
    });
    // Word repaginates the combined table. Keep both rows with the following paragraph.
    clone.querySelectorAll(".ma-electric-table .ma-last-reading td, .ma-electric-table .ma-act-total-row td").forEach(cell => {
      const paragraph = document.createElement("p");
      paragraph.setAttribute("style","margin:0;page-break-after:avoid;mso-pagination:widow-orphan lines-together");
      paragraph.append(...cell.childNodes);
      cell.append(paragraph);
    });
    if (!includeMarker) clone.querySelectorAll(".ma-ecp-marker").forEach(marker => marker.remove());
    return clone.innerHTML;
  }

  function combinedElectricityWordSheet(sheets) {
    const combined = sheets[0].cloneNode(true);
    const targetTable = combined.querySelector(".ma-electric-table");
    const targetBody = targetTable && targetTable.tBodies[0];
    if (!targetTable || !targetBody) return combined;
    let totalRow = targetBody.querySelector(".ma-act-total-row");
    if (totalRow) totalRow.remove();
    sheets.slice(1).forEach(sheet => {
      const sourceBody = sheet.querySelector(".ma-electric-table tbody");
      if (!sourceBody) return;
      Array.from(sourceBody.children).forEach(row => {
        if (row.classList.contains("ma-act-total-row")) {
          totalRow = row.cloneNode(true);
          return;
        }
        targetBody.appendChild(row.cloneNode(true));
      });
    });
    if (totalRow) targetBody.appendChild(totalRow);
    if (!combined.querySelector(".ma-act-sign-table")) {
      const lastSignatures = sheets[sheets.length - 1].querySelector(".ma-act-sign-table");
      if (lastSignatures) targetTable.insertAdjacentElement("afterend", lastSignatures.cloneNode(true));
    }
    combined.querySelectorAll(".ma-act-continuation").forEach(node => node.remove());
    return combined;
  }

  function electricityWordHeaderHtml(sheets) {
    if (sheets.length < 2) return "";
    const continuation = sheets[1].querySelector(".ma-act-continuation");
    if (!continuation) return "";
    return `<div class="ma-word-header" style="mso-element:header" id="h1"><span style="float:right;white-space:nowrap">Сторінка <span style="mso-field-code:PAGE"></span> із <span style="mso-field-code:NUMPAGES"></span></span>${continuation.firstElementChild.innerHTML}</div>
      <div class="ma-word-first-header" style="mso-element:header" id="fh1"><p>&nbsp;</p></div>`;
  }

  function wordAct() {
    const sheets = actSheets();
    if (!sheets.length) return;
    const isElectricity = sheets[0].classList.contains("ma-act-electric-sheet");
    const bodyHtml = isElectricity
      ? wordActHtml(combinedElectricityWordSheet(sheets), true)
      : sheets.map((sheet, index) => `<div class="ma-word-page">${wordActHtml(sheet, index === sheets.length - 1)}</div>`).join("");
    const headerHtml = isElectricity ? electricityWordHeaderHtml(sheets) : "";
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
      @page WordSection1{size:841.9pt 595.3pt;mso-page-orientation:landscape;margin:28.35pt 28.35pt 28.35pt 28.35pt;mso-header-margin:12pt;mso-title-page:yes;mso-header:h1;mso-first-header:fh1}
      div.WordSection1{page:WordSection1}
      body{font-family:Arial,sans-serif;font-size:12pt}
      table{border-collapse:collapse;width:100%}
      th,td{border:1px solid #555;padding:4px}
      h2,h3{text-align:center;margin:0}
      h2{font-size:18pt}
      h3{font-size:16pt;margin-top:4px}
      small{display:block;color:#555;font-size:9pt}
      .ma-act-subtitle{text-align:center;margin-top:8px}
      .ma-act-line{display:table;width:100%;margin:12px 0 8px}
      .ma-act-line span{display:table-cell;width:50%;white-space:nowrap}
      .ma-act-line span:last-child{text-align:right}
      .ma-act-plain-table{width:100%;border-collapse:collapse;margin:12px 0 8px}
      .ma-act-plain-table,.ma-act-plain-table tr,.ma-act-plain-table td{border:none!important;mso-border-alt:none!important}
      .ma-act-plain-table td{padding:0!important;vertical-align:top}
      .ma-act-plain-table td:last-child{text-align:right}
      .ma-act-top{display:flex;justify-content:space-between;border-bottom:3px solid #1f5a9d;margin-bottom:14px}
      .ma-act-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:12px 0}
      .ma-act-signatures{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:36px}
      .ma-act-sign-table{margin-top:36px}
      .ma-heat-table th,.ma-heat-table td,.ma-electric-table th,.ma-electric-table td{text-align:center;border-color:#111}
      .ma-heat-table{table-layout:fixed;width:100%;font-size:7pt}
      .ma-heat-table th{font-size:7pt;line-height:1.02;padding:2pt 2pt;word-break:normal;font-weight:normal}
      .ma-heat-table th.ma-heat-no-delta-head{font-size:10pt}
      .ma-heat-table td{font-size:7pt;line-height:1.05;padding:2pt 2pt;white-space:nowrap}
      .ma-heat-table small{font-size:6pt;line-height:1;white-space:nowrap}
      .ma-heat-table .ma-heat-col-date{width:78pt}
      .ma-heat-table .ma-heat-col-small{width:54pt}
      .ma-heat-table .ma-heat-col-narrow{width:44pt}
      .ma-nowrap{white-space:nowrap}
      .ma-electric-table{table-layout:fixed}
      .ma-electric-table thead{display:table-header-group}
      .ma-electric-table thead tr{mso-table-header-repeat:yes}
      .ma-electric-table tr{page-break-inside:avoid}
      .ma-electric-table .ma-el-col-no{width:28px}
      .ma-electric-table .ma-el-col-date{width:82px}
      .ma-electric-table .ma-el-col-name{width:210px}
      .ma-electric-table .ma-el-col-eic{width:150px}
      .ma-electric-table .ma-el-col-meter{width:110px}
      .ma-electric-table .ma-el-col-type{width:90px}
      .ma-electric-table .ma-el-col-value{width:72px}
      .ma-electric-table .ma-el-col-factor{width:68px}
      .ma-electric-table .ma-el-col-consumption{width:94px}
      .ma-electric-table th{font-size:10pt;line-height:1.08}
      .ma-electric-table .ma-el-factor-head{font-size:8.5pt;line-height:1.02}
      .ma-electric-table th:nth-child(3),.ma-electric-table td:nth-child(3){text-align:left;overflow-wrap:anywhere;word-break:break-word}
      .ma-electric-meter-model-long{font-size:8pt;line-height:1.05}
      .ma-act-continuation{text-align:center;margin-bottom:6pt;font-size:10pt}
      .ma-word-header{mso-element:header;text-align:center;font-size:10pt;line-height:1.05}
      .ma-word-first-header{mso-element:header;text-align:center;font-size:1pt;line-height:1}
      .ma-word-page{page-break-after:always}
      .ma-word-page:last-child{page-break-after:auto}
      .ma-act-total-row th,.ma-act-total-row td{font-weight:bold}
      ${electricityActStyles}
      .ma-act-total{margin-top:8px;font-size:14pt;font-weight:bold}
      .ma-ecp-marker{display:inline-block;color:#fff;background:#fff;font-size:1px;line-height:1}
    </style></head><body>${headerHtml}<div class="WordSection1">${bodyHtml}</div></body></html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = meterActFilename("doc");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function recalcReadingRow(row) {
    const current = String(row.querySelector('[name="current_value"]')?.value || "").trim();
    const previous = String(row.dataset.previous || "").trim();
    const channel = channelById(row.dataset.channelId);
    const showDelta = channelShowsDelta(channel || {});
    const deltaCell = row.querySelector("[data-ma-delta]") || (row.dataset.deltaTarget ? document.getElementById(row.dataset.deltaTarget) : null);
    const reportCell = row.querySelector("[data-ma-report]");
    if (!showDelta || !current || !previous) {
      if (deltaCell) deltaCell.textContent = deltaCell.hasAttribute("data-ma-consumption") ? "—" : "";
      if (reportCell) reportCell.textContent = "";
      return;
    }
    const delta = readingDelta(current, previous, channel);
    if (delta == null) return;
    const report = delta * num(row.dataset.factor, 1);
    if (deltaCell) deltaCell.textContent = fmt(deltaCell.hasAttribute("data-ma-consumption") ? report : delta);
    if (reportCell) reportCell.textContent = fmt(report);
  }

  function inputRowForChannelCode(meterId, code, mode) {
    const target = String(code || "").trim().toLowerCase();
    return Array.from(document.querySelectorAll(`[data-ma-reading-row][data-meter-id="${CSS.escape(String(meterId || ""))}"][data-ma-mode="${CSS.escape(String(mode || ""))}"]`))
      .find(row => {
        const channel = channelById(row.dataset.channelId);
        return String(channel && channel.code || "").trim().toLowerCase() === target;
      }) || null;
  }

  function inputValueForChannelCode(meterId, code, mode) {
    const row = inputRowForChannelCode(meterId, code, mode);
    return String(row && row.querySelector('[name="current_value"]')?.value || "").trim();
  }

  function recalcWorkTimeInput(meterId, mode) {
    const row = inputRowForChannelCode(meterId, "work_time", mode);
    if (!row) return;
    const input = row.querySelector('[name="current_value"]');
    const channel = channelById(row.dataset.channelId);
    const previousReading = previousReadingForAt(meterId, state.readingDate);
    if (!input || !channel || !previousReading) return;
    const previousValue = currentValueFor(channel.id, previousReading.id);
    const previousNumber = num(previousValue, NaN);
    if (!Number.isFinite(previousNumber)) return;
    const currentDate = inputValueForChannelCode(meterId, "current_date", mode);
    const currentTime = inputValueForChannelCode(meterId, "current_time", mode);
    const step = workTimeStep(meterId, channel, previousReading, previousNumber, state.readingDate, currentDate, currentTime);
    input.value = fmt(channel.is_reverse ? previousNumber - step : previousNumber + step);
    rememberInput(row, input.value);
    recalcReadingRow(row);
  }

  function validationMessageForRow(row, date = state.readingDate) {
    const current = String(row.querySelector('[name="current_value"]')?.value || "").trim();
    const previous = String(row.dataset.previous || "").trim();
    const channel = channelById(row.dataset.channelId);
    const code = String(channel && channel.code || "").toLowerCase();
    if (code === "current_date" && current) {
      const diff = signedDaysBetweenDates(date, current);
      if (diff != null && Math.abs(diff) > 31) return `поточна дата ${current} далі ніж на місяць від дати зняття показань ${dateLabel(date)}.`;
    }
    if (isWorkTimeChannel(channel)) return "";
    if (!channelShowsDelta(channel || {})) return "";
    if (!current || !previous) return "";
    const delta = readingDelta(current, previous, channel);
    if (!Number.isFinite(delta)) return "";
    const manualMin = num(row.dataset.min, 0);
    const manualMax = num(row.dataset.max, 0);
    const autoMin = num(row.dataset.autoMin, NaN);
    const autoMax = num(row.dataset.autoMax, NaN);
    const hasMin = manualMin > 0 || Number.isFinite(autoMin);
    const hasMax = manualMax > 0 || (Number.isFinite(autoMax) && autoMax > 0);
    const min = manualMin > 0 ? manualMin : autoMin;
    const max = manualMax > 0 ? manualMax : autoMax;
    if (hasMin && delta < min) return `споживання ${fmt(delta)} менше мінімального ${fmt(min)}.`;
    if (hasMax && delta > max) return `споживання ${fmt(delta)} більше максимального ${fmt(max)}.`;
    return "";
  }

  function emptyFieldMessageForRow(row) {
    const current = String(row.querySelector('[name="current_value"]')?.value || "").trim();
    return current ? "" : "показання не заповнено.";
  }

  function rowCurrentValue(row) {
    return String(row.querySelector('[name="current_value"]')?.value || "").trim();
  }

  function rowDeltaValue(row, channel) {
    const current = rowCurrentValue(row);
    const previous = String(row.dataset.previous || "").trim();
    if (!channelShowsDelta(channel || {}) || !current || !previous) return null;
    return readingDelta(current, previous, channel);
  }

  function channelBaseCode(channel) {
    return String(channel && channel.code || "").toLowerCase().replace(/\d+/g, "");
  }

  function average(values) {
    const nums = values.filter(value => Number.isFinite(value));
    return nums.length ? nums.reduce((sum, value) => sum + value, 0) / nums.length : null;
  }

  function labelForWarning(channel) {
    const label = uiChannelLabel(channel);
    return channel && channel.input_unit ? `${label} ${channel.input_unit}` : label;
  }

  function channelNameForWarning(channel) {
    return uiChannelLabel(channel);
  }

  function modalWarningText(row, text) {
    const channel = channelById(row && row.dataset.channelId);
    const meter = meterById(row && row.dataset.meterId);
    const withMeter = state.selectedMeterId === ELECTRICITY_GROUP_ID || selectedInputMeters().length > 1;
    const prefix = [withMeter && meter ? meterLabel(meter) : "", channelNameForWarning(channel)].filter(Boolean).join(" ");
    return `${prefix}: ${text}`;
  }

  function groupedValidationMessages(rows) {
    const messages = [];
    const byMeter = new Map();
    rows.forEach(row => {
      const meterId = String(row.dataset.meterId || "");
      if (!meterId) return;
      const arr = byMeter.get(meterId) || [];
      arr.push(row);
      byMeter.set(meterId, arr);
    });
    byMeter.forEach(meterRows => {
      const byCode = new Map();
      meterRows.forEach(row => {
        const channel = channelById(row.dataset.channelId);
        if (!channel) return;
        byCode.set(String(channel.code || "").toLowerCase(), { row, channel });
      });
      const supply = byCode.get("supply_temp");
      const ret = byCode.get("return_temp");
      const supplyValue = supply ? num(rowCurrentValue(supply.row), NaN) : NaN;
      const returnValue = ret ? num(rowCurrentValue(ret.row), NaN) : NaN;
      if (Number.isFinite(supplyValue) && Number.isFinite(returnValue) && supplyValue < returnValue) {
        messages.push({
          row: supply.row,
          text: `температура подачі ${fmt(supplyValue)} менша за температуру повернення ${fmt(returnValue)}.`
        });
      }

      const deltaGroups = new Map();
      meterRows.forEach(row => {
        const channel = channelById(row.dataset.channelId);
        if (!channel || isWorkTimeChannel(channel) || !channelShowsDelta(channel)) return;
        const baseCode = channelBaseCode(channel);
        if (!baseCode) return;
        const delta = rowDeltaValue(row, channel);
        if (!Number.isFinite(delta)) return;
        const arr = deltaGroups.get(baseCode) || [];
        arr.push({ row, channel, delta });
        deltaGroups.set(baseCode, arr);
      });
      deltaGroups.forEach(items => {
        if (items.length < 2) return;
        for (let i = 0; i < items.length; i += 1) {
          for (let j = i + 1; j < items.length; j += 1) {
            const left = items[i];
            const right = items[j];
            const historyAvg = average([
              ...historicalDeltasForChannel(left.row.dataset.meterId, left.channel.id),
              ...historicalDeltasForChannel(right.row.dataset.meterId, right.channel.id)
            ]);
            if (!Number.isFinite(historyAvg) || historyAvg <= 0) continue;
            const diff = Math.abs(left.delta - right.delta);
            if (diff > historyAvg * 0.01) {
              messages.push({
                row: right.row,
                text: `${labelForWarning(left.channel)} ${fmt(left.delta)}, а ${labelForWarning(right.channel)} ${fmt(right.delta)}.`
              });
            }
          }
        }
      });
    });
    return messages;
  }

  function collectValidationWarnings(rows, visible, date) {
    const rowMessages = new Map();
    const modalMessages = [];
    const add = (row, text) => {
      if (!row || !text) return;
      const arr = rowMessages.get(row) || [];
      arr.push(text);
      rowMessages.set(row, arr);
      modalMessages.push(modalWarningText(row, text));
    };
    rows.forEach(row => {
      add(row, validationMessageForRow(row,date));
      add(row, emptyFieldMessageForRow(row));
    });
    groupedValidationMessages(rows).forEach(item => add(item.row, item.text));
    rows.forEach(row => {
      const warning = row.querySelector("[data-ma-warning]");
      const messages = rowMessages.get(row) || [];
      if (warning) {
        warning.textContent = messages.join(" ");
        warning.hidden = !(visible && messages.length);
      }
    });
    return modalMessages;
  }

  function validateReadingRow(row, visible) {
    const warning = row.querySelector("[data-ma-warning]");
    const message = validationMessageForRow(row);
    if (warning) {
      warning.textContent = message;
      warning.hidden = !(visible && message);
    }
    return message;
  }

  function scheduleReadingWarning(input) {
    const row = input.closest("[data-ma-reading-row]");
    if (!row) return;
    const previous = state.warnTimers.get(input);
    if (previous) clearTimeout(previous);
    const timer = setTimeout(() => validateReadingRow(row, true), 4500);
    state.warnTimers.set(input, timer);
  }

  function bindActEvents(container) {
    container.querySelector("[data-ma-print-act]")?.addEventListener("click", printAct);
    container.querySelector("[data-ma-pdf-act]")?.addEventListener("click", pdfAct);
    container.querySelector("[data-ma-word-act]")?.addEventListener("click", wordAct);
    container.querySelectorAll("[data-ma-mail]").forEach(btn => btn.addEventListener("click", openElectricityMail));
    container.querySelectorAll("[data-gr-copy-page], [data-gr-share-page]").forEach(btn => btn.addEventListener("click", event => {
      const wrap = event.currentTarget.closest(".gr-sheet-wrap");
      const sheet = wrap && wrap.querySelector(".gr-sheet");
      if (!sheet || !window.GrCommon) return;
      if (event.currentTarget.hasAttribute("data-gr-copy-page") && GrCommon.copyPageImage) {
        GrCommon.copyPageImage(sheet, meterActFilename("png"));
      } else if (GrCommon.sharePageImage) {
        GrCommon.sharePageImage(sheet, meterActFilename("png"));
      }
    }));
  }

  function selectElectricityInput(container) {
    const meter = selectedMeter();
    const before = actDateForMeter(meter);
    state.electricityInputSelected = true;
    state.actReadingDate = state.readingDate;
    if (before !== actDateForMeter(meter)) {
      container.querySelectorAll(".ma-desktop-act, .ma-mobile-act").forEach(host => {
        host.innerHTML = renderAct(meter);
        bindActEvents(host);
      });
    }
    refreshElectricity(true);
  }

  function bindEvents(container) {
    updateApartmentBrowser(container);
    for (const panel of container.querySelectorAll("[data-ma-browser]")) {
      const input = panel.querySelector("[data-ma-find]");
      const back = panel.querySelector("[data-ma-back]");
      const refresh = id => {
        if (!id && electricityScreen?.detail.get(apartmentId)?.error) electricityScreen.detail.delete(apartmentId);
        apartmentId=id;
        updateApartmentBrowser(container);
        if (id) back.focus();
      };
      input.oninput=()=>{apartmentQuery=input.value;refresh("");};
      input.onkeydown=e=>{
        if (e.key==="Enter") {
          e.preventDefault();
          if (panel.dataset.firstMatch) refresh(panel.dataset.firstMatch);
        }
      };
      back.onclick=()=>{refresh("");input.focus({preventScroll:true});};
      panel.onkeydown=e=>{if(e.key==="Escape" && apartmentId){e.preventDefault();back.click();}};
      for (const btn of panel.parentElement.querySelectorAll("[data-ma-apartment]")) {
        btn.onclick=e=>{e.stopPropagation();refresh(btn.dataset.maApartment);};
      }
    }
    refreshElectricity();
    if (!state.loading && !state.historyLoaded && !state.historyLoading && state.meters.length) {
      container.querySelectorAll(".ma-reading-tools, .ma-mobile-savebar").forEach(bar => bar.prepend(historyRetryButton()));
    }
    container.querySelectorAll("[data-ma-mobile-view]").forEach(btn => btn.addEventListener("click", () => {
      state.mobileView = btn.dataset.maMobileView || "input";
      render();
    }));
    container.querySelectorAll("button[data-ma-select-meter]").forEach(btn => btn.addEventListener("click", () => {
      selectMeter(btn.dataset.maSelectMeter || "");
      applyDefaultReadingDate();
      state.historyChunksVisible = 1;
      state.actReadingDate = "";
      state.electricityInputSelected = false;
      render();
    }));
    container.querySelectorAll("[data-ma-reading-date]").forEach(input => input.addEventListener("change", async event => {
      const value = event.target.value || "";
      state.readingDateManual = Boolean(value);
      state.readingDate = value || defaultReadingDate();
      state.electricityInputSelected = state.selectedMeterId === ELECTRICITY_GROUP_ID;
      state.actReadingDate = "";
      if (electricityScreen && state.electricityInputSelected) return loadData();
      render();
    }));
    container.querySelectorAll("[data-ma-reading-row] input").forEach(input => input.addEventListener("input", inputEvent => {
      const row = input.closest("[data-ma-reading-row]");
      if (row) {
        rememberInput(row, input.value);
        if (state.selectedMeterId === ELECTRICITY_GROUP_ID) {
          selectElectricityInput(container);
        }
        recalcReadingRow(row);
        const channel = channelById(row.dataset.channelId);
        const code = String(channel && channel.code || "").trim().toLowerCase();
        if (code === "current_date" || code === "current_time") {
          recalcWorkTimeInput(row.dataset.meterId, row.dataset.maMode);
        }
        const warning = row.querySelector("[data-ma-warning]");
        if (warning) warning.hidden = true;
        scheduleReadingWarning(input);
        if (!inputEvent.isComposing) queueReading(row);
      }
    }));
    updateSaveStatus();
    if (window.BankLavandaReadings && state.homeCode === "41017707" && state.selectedMeterId === ELECTRICITY_GROUP_ID && canEditHome(state.homeCode)) {
      container.querySelectorAll("[data-ma-autosave]").forEach(save => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "gr-btn";
        button.textContent = "З Google Таблиць";
        save.before(button);
        button.addEventListener("click", () => {
          if (!state.historyLoaded) return show(state.historyLoading ? "Дочекайтеся завантаження історії показань" : "Повторіть завантаження історії", "warn");
          const date = state.readingDate;
          const inputs = () => selectedInputMeters().flatMap(meter => {
            const channel = readingChannelsFor(meter).find(ch => ch.code === "zone_1");
            if (!channel) return [];
            const key = inputDraftKey(meter.id, channel.id, date);
            const saved = readingForMeterAt(meter.id, date);
            const current = state.inputDrafts.get(key) ?? currentValueFor(channel.id, saved?.id);
            return [{key, serial:meter.meter_number, eic:meter.eic_code,
              apt:String(meter.name || "").match(/^(\d{3})\./)?.[1],
              previous:previousValueForAt(meter.id, channel.id, date), current,
              busy:state.inputDrafts.has(key) || !!saved}];
          });
          window.BankLavandaReadings(button, date, inputs, values => {
            if (!button.isConnected || state.readingDate !== date || state.homeCode !== "41017707") return;
            const vacant = new Set(inputs().filter(i => !i.busy).map(i => i.key));
            for (const row of values) if (vacant.has(row.key)) state.inputDrafts.set(row.key, row.value);
            state.inputDirty = state.inputDrafts.size > 0;
            state.electricityInputSelected = true;
            state.actReadingDate = date;
            render();
            container.querySelectorAll('[data-ma-reading-row][data-ma-mode="desktop"]').forEach(row => {
              if (state.inputDrafts.has(inputDraftKey(row.dataset.meterId,row.dataset.channelId))) queueReading(row);
            });
          });
        });
      });
    }
    container.querySelectorAll("[data-ma-more-history]").forEach(btn => btn.addEventListener("click", () => {
      state.historyChunksVisible += 1;
      render();
    }));
    container.querySelectorAll("[data-ma-act-date]").forEach(row => row.addEventListener("click", () => {
      const nextMeterId = row.dataset.maSelectMeter || "";
      const nextDate = row.dataset.maActDate || "";
      const meterChanged = nextMeterId && String(nextMeterId) !== String(state.selectedMeterId);
      const currentDate = actDateForMeter(selectedMeter());
      const selectedDate = state.actReadingDate || currentDate;
      if (state.selectedMeterId === ELECTRICITY_GROUP_ID) {
        if (row.classList.contains("ma-input-history-row")) {
          selectElectricityInput(container);
          return;
        }
        state.electricityInputSelected = false;
      } else if (!meterChanged && nextDate === selectedDate) return;
      if (nextMeterId) selectMeter(nextMeterId);
      state.actReadingDate = nextDate;
      render();
    }));
    bindActEvents(container);
    container.querySelectorAll("[data-ma-load-chart]").forEach(btn=>btn.onclick=async()=>{
      const screen=electricityScreen;
      btn.disabled=true;
      try {
        const rows=await loadMeterReadingsInBatches(chartMeters().map(m=>m.id));
        if (screen!==electricityScreen) return;
        const seen=new Set(state.readings.map(r=>r.id));
        for (const {meter_reading_values,...reading} of rows) {
          if (seen.has(reading.id)) continue;
          state.readings.push(reading);
          state.values.push(...(meter_reading_values || []));
        }
        screen.chartLoaded=true;
        render();
      } catch (error) {
        btn.disabled=false;
        show("Не вдалося завантажити графік","err",5000);
      }
    });
    container.querySelectorAll("[data-ma-chart-meter]").forEach(input => input.addEventListener("change", () => {
      const id = String(input.dataset.maChartMeter || "");
      if (!id) return;
      if (input.checked) state.chartDisabledMeters.delete(id);
      else state.chartDisabledMeters.add(id);
      render();
    }));
    container.querySelectorAll("[data-ma-chart-channel]").forEach(input => input.addEventListener("change", () => {
      const key = String(input.dataset.maChartChannel || "");
      if (!key) return;
      if (input.checked) {
        state.chartDisabledChannels.delete(key);
        state.chartEnabledChannels.add(key);
      } else {
        state.chartEnabledChannels.delete(key);
        state.chartDisabledChannels.add(key);
      }
      render();
    }));
    container.querySelector("[data-ma-chart-months]")?.addEventListener("input", event => {
      state.chartMonths = Number(event.target.value) || 12;
      render();
    });
  }

  let openingHome = 0;
  async function openMeterAdmin(homeCodeParam) {
    const request = ++openingHome;
    const first = editableHomes()[0];
    const nextHome = String(homeCodeParam || activeHomeCode || (first && first.code) || "");
    if (nextHome !== state.homeCode) {
      if (pendingReadings.size && state.historyLoaded) {
        if (writing) await inFlight;
        if (request !== openingHome) return;
        await flushReadings();
        if (request !== openingHome) return;
      }
      state.inputDrafts = [...pendingReadings.values()].find(j => j.home === nextHome)?.drafts || new Map();
      state.inputDirty = state.inputDrafts.size > 0;
      savedHome = "";
    }
    if (state.homeCode!==nextHome) apartmentQuery=apartmentId="";
    state.homeCode = nextHome;
    state.actReadingDate = "";
    state.electricityInputSelected = false;
    selectMeter("");
    state.chartMeterDefaultsHome = "";
    document.body.classList.remove("files-mode");
    await loadData();
  }

  window.openMeterAdmin = openMeterAdmin;
})();
