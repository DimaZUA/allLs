// meeting-protocols.js
(function () {
  "use strict";

  const byFlor = new Set([36988222]);

  const TABLE = "meeting_protocols";
  const SECTION = "meeting_protocols";
  const MEETING_TYPES = [
    { id: "board", label: "Засідання правління" },
    { id: "general", label: "Загальні збори" },
    { id: "representatives", label: "Збори представників" }
  ];
  const VOTE_BASIS = [
    { id: "apartment", label: "1 квартира = 1 голос" },
    { id: "area", label: "Пропорційно площі" }
  ];
  const MEETING_FORMATS = [
    { id: "none", label: "не указано" },
    { id: "in_person", label: "Очно" },
    { id: "written_poll", label: "Письмове опитування" },
    { id: "mixed", label: "Змішано" }
  ];
  const MEETING_INITIATORS = [
    { id: "none", label: "не указано" },
    { id: "board", label: "Правління" },
    { id: "initiative_group", label: "Ініціативна група" },
    { id: "chair", label: "Голова правління" }
  ];
  const MEETING_KINDS = [
    { id: "none", label: "не указано" },
    { id: "regular", label: "чергові, відповідно до Статуту" },
    { id: "extraordinary", label: "Позачергові" }
  ];
  const MONTHS_UA_LOC = [
    "січні", "лютому", "березні", "квітні", "травні", "червні",
    "липні", "серпні", "вересні", "жовтні", "листопаді", "грудні"
  ];

  const state = {
    homeCode: "",
    items: [],
    questionTemplates: [],
    selectedHomeCodes: [],
    filter: "",
    current: null
  };

  function matchesSearch(value, query) {
    if (window.GrCommon && typeof GrCommon.matchesSearch === "function") {
      return GrCommon.matchesSearch(value, query);
    }
    const text = String(query || "").trim().toLowerCase();
    if (!text) return true;
    return text.split("|").map(part => part.trim()).filter(Boolean)
      .some(part => String(value || "").toLowerCase().includes(part));
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function apartmentHtml(kv, accountId, homeCode) {
    if (window.GrCommon && typeof GrCommon.apartmentLinkHtml === "function") {
      return GrCommon.apartmentLinkHtml(kv, accountId, homeCode);
    }
    return `<span class="gr-apt-no">${escapeHtml(kv)}</span>`;
  }

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatDate(value) {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  }

  function shortDate(value) {
    if (!value) return todayIso();
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return todayIso();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function money(v) {
    const n = Number(v) || 0;
    return n.toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function parseAmount(value) {
    return Number(String(value || "").replace(/\s+/g, "").replace(",", ".")) || 0;
  }

  function parseKv(value) {
    const m = String(value || "").match(/^(\d+)/);
    return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
  }

  function getHomeByCode(code) {
    return (homes || []).find(h => String(h.code) === String(code)) || null;
  }

  function canEditHome(code) {
    void code;
    return typeof hasDocumentSectionAccess !== "function" || hasDocumentSectionAccess(SECTION);
  }

  function show(text, type, duration) {
    if (typeof showMessage === "function") showMessage(text, type || "inf", duration || 4000);
  }

  function typeLabel(id) {
    return (MEETING_TYPES.find(t => t.id === id) || MEETING_TYPES[0]).label;
  }

  function voteBasisLabel(id) {
    return (VOTE_BASIS.find(t => t.id === id) || VOTE_BASIS[0]).label;
  }

  function meetingFormatLabel(id) {
    if (id === "none") return "";
    return (MEETING_FORMATS.find(t => t.id === id) || MEETING_FORMATS[0]).label;
  }

  function meetingInitiatorLabel(id) {
    if (id === "none") return "";
    return (MEETING_INITIATORS.find(t => t.id === id) || MEETING_INITIATORS[0]).label;
  }

  function defaultMeetingKind(initiator) {
    return initiator === "initiative_group" ? "extraordinary" : "regular";
  }

  function meetingKindLabel(id) {
    if (id === "none") return "";
    return (MEETING_KINDS.find(t => t.id === id) || MEETING_KINDS[0]).label;
  }

  function meetingKindValue(item) {
    if (!item) return "regular";
    const stored = item.meeting_kind || (item.placeholder_values && item.placeholder_values.__meeting_kind);
    return stored || defaultMeetingKind(item.meeting_initiator || "board");
  }

  function getHomeMeta(code) {
    return Object.assign(
      {},
      String(code || "") === String(activeHomeCode || "") ? { org, adr } : {},
      getHomeByCode(code) || {},
      (window.homeData && window.homeData[String(code || "")]) || {}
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

  function homeOkpoValue(home) {
    const direct = valueByKey(home, ["code", "okpo", "edrpou", "ЄДРПОУ", "edrpou_code"]);
    if (direct) return direct;
    const map = typeof getReplacementMap === "function" ? getReplacementMap(home || {}) : {};
    return valueByKey(map, ["okpo", "code", "edrpou", "ЄДРПОУ", "edrpou_code"]);
  }

  function presentCountValue(item) {
    const raw = String(item && item.present_count != null ? item.present_count : "").trim();
    const n = Number(raw.replace(",", "."));
    return raw && Number.isFinite(n) && n > 0 ? String(Math.round(n)) : "";
  }

  function presentAreaValue(item) {
    const raw = String(item && item.present_area != null ? item.present_area : "").trim();
    const n = Number(raw.replace(/\s+/g, "").replace(",", "."));
    return raw && Number.isFinite(n) && n > 0 ? money(n) : "";
  }

  function presentText(item) {
    const count = presentCountValue(item);
    if (!count) return "";
    if (item && item.vote_basis === "area") {
      return `${count} (${presentAreaValue(item) || "______"} м²)`;
    }
    return count;
  }

  function votingText(item) {
    const count = presentCountValue(item);
    if (item && item.vote_basis === "area") {
      const area = presentAreaValue(item) || "______";
      return count
        ? `за ${count} (${area} м²), проти 0, утримались 0.`
        : `за ____ (${area} м²), проти ____ (______ м²), утримались ____ (______ м²).`;
    }
    return count
      ? `за ${count}, проти 0, утримались 0.`
      : "за ___, проти ___, утримались ___.";
  }

  function chairFullName(homeCode) {
    const home = getHomeMeta(homeCode);
    const direct = valueByKey(home, ["головаfull", "ГоловаFull", "chairfull", "chair_full", "Председатель"]);
    if (direct) return direct;
    const map = typeof getReplacementMap === "function" ? getReplacementMap(home) : {};
    return valueByKey(map, ["головаfull", "голова"]);
  }

  function defaultChair(homeCode) {
    return "{ГоловаFull}";
  }

  function defaultLocation(homeCode) {
    return "{adr}";
  }

  function detectGender(fullName) {
    const text = String(fullName || "").trim();
    if (/(?:івна|ївна|овна|евна|ична)(?=$|[^А-Яа-яІіЇїЄєҐґ])/i.test(text)) return "female";
    if (/(?:ович|евич|йович|іч|ич)(?=$|[^А-Яа-яІіЇїЄєҐґ])/i.test(text)) return "male";
    return "male";
  }

  function resolveChairValue(homeCode, explicitChair) {
    const raw = String(explicitChair || defaultChair(homeCode) || "").trim();
    if (/^\{\s*(?:головаfull|голова)\s*\}$/i.test(raw)) return chairFullName(homeCode);
    return raw;
  }

  function chairPhrase(homeCode, explicitChair) {
    const name = resolveChairValue(homeCode, explicitChair);
    const gender = detectGender(name);
    return {
      name,
      gender
    };
  }

  function renderedChairName(item) {
    const raw = resolveChairValue(item && item.home_code, item && item.chair);
    return renderProtocolText(raw, item || {}, null, { askUnknown: false });
  }

  function renderedLocation(item) {
    const raw = String(item && item.location || defaultLocation(item && item.home_code) || "").trim();
    return renderProtocolText(raw, item || {}, null, { askUnknown: false });
  }

  function applyGenderVariants(text, gender) {
    return String(text || "").replace(/\{m:([^{}|]*)\|f:([^{}|]*)\}/gi, function (_match, male, female) {
      return gender === "female" ? female : male;
    });
  }

  function detectGenderFromText(text, fallback) {
    const source = String(text || "");
    if (/(?:івна|ївна|овна|евна|ична)(?=$|[^А-Яа-яІіЇїЄєҐґ])/i.test(source)) return "female";
    if (/(?:ович|евич|йович|іч|ич)(?=$|[^А-Яа-яІіЇїЄєҐґ])/i.test(source)) return "male";
    return fallback || "male";
  }

  function templateAvailable(template, meetingType) {
    return !template.types || template.types.includes(meetingType || "general");
  }

  function availableTemplates(meetingType) {
    return state.questionTemplates
      .map((template, index) => ({ template, index }))
      .filter(item => templateAvailable(item.template, meetingType))
      .sort((a, b) => (Number(a.template.sort_order) || 1000) - (Number(b.template.sort_order) || 1000) || a.index - b.index)
      .map(item => item.template);
  }

  function questionTemplateLabel(templateId) {
    const template = state.questionTemplates.find(t => t.id === templateId);
    return template && template.id !== "custom" ? template.label : "Типове питання";
  }

  function inferQuestionTemplateId(question, meetingType) {
    if (question && question.template_id) return question.template_id;
    const subject = String(question && question.subject || "").trim();
    if (!subject) return "";
    const found = availableTemplates(meetingType)
      .filter(t => t.id !== "custom")
      .find(t => String(t.subject || "").trim() === subject || String(buildQuestionFromTemplate(t.id, meetingType).subject || "").trim() === subject);
    return found ? found.id : "";
  }

  function buildQuestionFromTemplate(templateId, meetingType) {
    const template = state.questionTemplates.find(t => t.id === templateId && templateAvailable(t, meetingType));
    if (!template || template.id === "custom") {
      return { template_id: "", repair_amount: "", program_name: "", subject: "", speaker: "", discussion: "", decision: "" };
    }
    return {
      template_id: template.id,
      repair_amount: "",
      program_name: "",
      subject: template.subject || "",
      speaker: template.speaker || "",
      discussion: template.discussion || "",
      decision: template.decision || ""
    };
  }

  function questionTemplateExtraField(templateId, fieldName) {
    const template = state.questionTemplates.find(t => t.id === templateId);
    return !!(template && template.extra_fields && template.extra_fields[fieldName]);
  }

  function renderProtocolText(text, item, question, options) {
    const chair = chairPhrase(item.home_code, item.chair);
    const secretaryName = String(
      item.secretary ||
      (Array.isArray(item.participants) && item.participants[1] && item.participants[1].fio) ||
      ""
    ).trim();
    const currentSnapshot = placeholderSnapshot(Object.assign({}, item, { placeholder_values: {} }));
    const repairAmount = parseAmount(question && question.repair_amount);
    const programName = String(question && question.program_name || "").trim();
    const totalArea = totalAreaForHome(item.home_code);
    const targetContribution = totalArea > 0 ? repairAmount / totalArea : 0;
    let out = String(text || "")
      .replace(/\{головаFull\}/gi, snapshotValue(item, "головаFull", currentSnapshot["головаFull"] || ""))
      .replace(/\{ГоловаFull\}/g, snapshotValue(item, "головаFull", currentSnapshot["головаFull"] || ""))
      .replace(/\{голова\}/gi, snapshotValue(item, "голова", currentSnapshot["голова"] || ""))
      .replace(/\{секретар\}/gi, snapshotValue(item, "секретар", secretaryName || "______________________________"))
      .replace(/\{org\}/gi, snapshotValue(item, "org", currentSnapshot["org"] || ""))
      .replace(/\{adr\}/gi, snapshotValue(item, "adr", currentSnapshot["adr"] || ""))
      .replace(/\{назваПрограми\}/gi, programName || "______________________________")
      .replace(/\{месяц\}/gi, snapshotValue(item, "месяц", currentSnapshot["месяц"] || ""))
      .replace(/\{СледМесяц\}/gi, snapshotValue(item, "СледМесяц", currentSnapshot["СледМесяц"] || ""))
      .replace(/\{НаступнийМісяць\}/gi, snapshotValue(item, "НаступнийМісяць", currentSnapshot["НаступнийМісяць"] || ""))
      .replace(/\{сумаРемонту\}/gi, repairAmount ? money(repairAmount) : "________")
      .replace(/\{цільовийВнесок\}/gi, targetContribution ? money(targetContribution) : "________");
    out = applyGenderVariants(out, detectGenderFromText(out, chair.gender));
    if (window.GrCommon && typeof GrCommon.replacePlaceholders === "function") {
      out = GrCommon.replacePlaceholders(out, item && item.placeholder_values || {}, item && item.protocol_date, Object.assign({ askUnknown: !!(item && item.__askUnknownPlaceholders) }, options || {}));
    }
    return out;
  }

  async function prepareUnknownProtocolPlaceholders(item) {
    if (!window.GrCommon || typeof GrCommon.ensureUnknownPlaceholders !== "function") return true;
    const sourceItem = item || {};
    const agenda = normalizeAgenda(sourceItem.agenda);
    const texts = [];
    if (sourceItem.title) texts.push(renderProtocolText(sourceItem.title, sourceItem, null, { askUnknown: false }));
    if (sourceItem.notes) texts.push(renderProtocolText(sourceItem.notes, sourceItem, null, { askUnknown: false }));
    agenda.forEach(question => {
      ["subject", "speaker", "discussion", "decision"].forEach(name => {
        if (question && question[name]) texts.push(renderProtocolText(question[name], sourceItem, question, { askUnknown: false }));
      });
    });
    sourceItem.placeholder_values = sourceItem.placeholder_values && typeof sourceItem.placeholder_values === "object"
      ? sourceItem.placeholder_values
      : {};
    return GrCommon.ensureUnknownPlaceholders(texts, sourceItem.placeholder_values, sourceItem.protocol_date, { okText: "Продолжить" });
  }

  function renderQuestionTemplateItems(meetingType, filter) {
    const q = String(filter || "").trim();
    const items = availableTemplates(meetingType)
      .filter(template => template.id !== "custom")
      .filter(template => !q || matchesSearch(template.label, q) || matchesSearch(template.subject, q))
      .map(template => `<button type="button" data-mp-question-template-option="${escapeHtml(template.id)}">${escapeHtml(template.label)}</button>`)
      .join("");
    return items || `<div class="mp-template-empty">Нічого не знайдено</div>`;
  }

  async function ensureHomeData(code) {
    const key = String(code || "");
    window.homeData = window.homeData || {};
    if (window.homeData[key]) return window.homeData[key];
    if (typeof fetchHomeData === "function") return fetchHomeData(key);
    return {};
  }

  function selectedHomes() {
    const list = homes || [];
    if (list.length === 1) return list;
    if (!state.selectedHomeCodes.length) return [];
    const selected = new Set(state.selectedHomeCodes.map(String));
    return list.filter(h => selected.has(String(h.code)));
  }

  function editableHomes() {
    return (homes || []).filter(h => canEditHome(h.code));
  }

  function defaultEditableHome() {
    const current = getHomeByCode(state.homeCode);
    if (current && canEditHome(current.code)) return String(current.code);
    const first = editableHomes()[0];
    return first ? String(first.code) : String(state.homeCode || "");
  }

  function maxNumberForHome(homeCode, excludeId) {
    return state.items
      .filter(item => String(item.home_code) === String(homeCode) && String(item.id || "") !== String(excludeId || ""))
      .map(item => Number(String(item.protocol_number || "").replace(/[^\d]/g, "")))
      .filter(Number.isFinite)
      .reduce((max, n) => Math.max(max, n), 0);
  }

  function latestProtocol(homeCode, meetingType, excludeId) {
    return state.items
      .filter(item =>
        String(item.home_code) === String(homeCode || "") &&
        String(item.meeting_type || "") === String(meetingType || "") &&
        String(item.id || "") !== String(excludeId || "")
      )
      .sort((a, b) => {
        const da = new Date(a.protocol_date || 0).getTime() || 0;
        const db = new Date(b.protocol_date || 0).getTime() || 0;
        if (db !== da) return db - da;
        return Number(b.protocol_number || 0) - Number(a.protocol_number || 0);
      })[0] || null;
  }

  function normalizeAgenda(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") return Object.values(value);
    return [];
  }

  function escapeHtmlWithBreaks(value) {
    return escapeHtml(value).replace(/\r?\n/g, "<br>");
  }

  function renderProtocolRichInline(text, item, question) {
    const replaced = renderProtocolText(text || "", item, question);
    if (window.GrCommon && GrCommon.parseRichText && GrCommon.renderRuns) {
      const blocks = GrCommon.parseRichText(replaced, {}, item && item.protocol_date);
      return blocks.map(block => GrCommon.renderRuns(block.runs)).join("<br>");
    }
    return escapeHtmlWithBreaks(replaced);
  }

  function renderProtocolRichBlock(text, item, question, paragraphClass, defaultAlign) {
    const replaced = renderProtocolText(text || "", item, question);
    if (window.GrCommon && GrCommon.parseRichText && GrCommon.renderRichHtml) {
      return GrCommon.renderRichHtml(
        GrCommon.parseRichText(replaced, {}, item && item.protocol_date),
        paragraphClass || "mp-rich-p",
        defaultAlign || "justify"
      );
    }
    return `<p class="${paragraphClass || "mp-rich-p"}">${escapeHtmlWithBreaks(replaced)}</p>`;
  }

  function visibleProtocolTitle(item, agenda) {
    const raw = String(item && item.title || "").trim();
    if (raw.startsWith("-")) return "";
    return raw;
  }

  function agendaTitleForInterface(item, agenda) {
    return normalizeAgenda(agenda || item && item.agenda)
      .filter(q => q && q.subject && q.template_id !== "meetingChairSecretary")
      .map(q => renderProtocolText(q.subject || "", item, q))
      .filter(Boolean)
      .join("; ");
  }

  function interfaceProtocolTitle(item) {
    const raw = String(item && item.title || "").trim();
    if (raw.startsWith("-")) return raw.slice(1).trim();
    return raw || agendaTitleForInterface(item);
  }

  function normalizeParticipants(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") return Object.values(value);
    return [];
  }

  function accountNote(item) {
    return String(item?.note || item?.notes || item?.prim || item?.comment || item?.coment || "");
  }

  function accountFio(item) {
    return String(item?.fio || item?.owner || item?.name || "").trim();
  }

  function sourceLsForHome(homeCode) {
    const meta = getHomeMeta(homeCode);
    return meta.ls || (String(homeCode || "") === String(activeHomeCode || "") ? window.ls : null) || {};
  }

  function accountIdByKv(homeCode, kv) {
    const target = String(kv || "").trim();
    if (!target) return "";
    const source = sourceLsForHome(homeCode);
    const found = Object.entries(source).find(([, item]) => String(item && item.kv || "").trim() === target);
    return found ? found[0] : "";
  }

  function totalAreaForHome(homeCode) {
    const source = sourceLsForHome(homeCode);
    return Object.values(source).reduce((sum, item) => {
      const area = Number(String(item?.pl || item?.area || "0").replace(",", ".")) || 0;
      return sum + area;
    }, 0);
  }

  function protocolMonthText(value) {
    const d = new Date(value || Date.now());
    if (Number.isNaN(d.getTime())) return "";
    return `${MONTHS_UA_LOC[d.getMonth()]} ${d.getFullYear()} р.`;
  }

  function effectiveDateText(value) {
    const d = new Date(value || Date.now());
    if (Number.isNaN(d.getTime())) return "01 __________ 20__ р.";
    const target = new Date(d.getFullYear(), d.getMonth() + (d.getDate() === 1 ? 0 : 1), 1);
    return `01 ${MONTHS_UA_LOC[target.getMonth()]} ${target.getFullYear()} р.`;
  }

  function placeholderSnapshot(item) {
    const home = getHomeMeta(item.home_code);
    const chair = chairPhrase(item.home_code, item.chair);
    const secretaryName = String(
      item.secretary ||
      (Array.isArray(item.participants) && item.participants[1] && item.participants[1].fio) ||
      ""
    ).trim();
    return {
      org: valueByKey(home, ["org", "name", "orgname"]) || "",
      adr: valueByKey(home, ["adr", "address", "adrfull", "adrlong"]) || "",
      "головаFull": chair.name || "",
      "голова": chair.name || "",
      "секретар": secretaryName || "",
      "месяц": protocolMonthText(item.protocol_date),
      "СледМесяц": effectiveDateText(item.protocol_date),
      "НаступнийМісяць": effectiveDateText(item.protocol_date),
      "ФормаПроведення": meetingFormatLabel(item.meeting_format || "in_person"),
      "Ініціатор": meetingInitiatorLabel(item.meeting_initiator || "board"),
      "ВидЗборів": meetingKindLabel(meetingKindValue(item))
    };
  }

  function snapshotValue(item, key, fallback) {
    if (/^голова/i.test(String(key || "")) && /\{голова(?:full)?\}/i.test(String(item && item.chair || ""))) {
      return fallback;
    }
    if (String(key || "").toLowerCase() === "adr" && /\{adr\}/i.test(String(item && item.location || ""))) {
      return fallback;
    }
    const values = item && item.placeholder_values && typeof item.placeholder_values === "object"
      ? item.placeholder_values
      : {};
    const value = values[key];
    return value != null && String(value) !== "" ? String(value) : fallback;
  }

  function participantsFromNotes(homeCode, meetingType) {
    const source = sourceLsForHome(homeCode);
    const match = meetingType === "board"
      ? /правл/i
      : /(уповноваж|представ|уполномоч)/i;
    const rows = [];
    Object.entries(source).forEach(([id, item]) => {
      const note = accountNote(item);
      if (!match.test(note)) return;
      const fio = accountFio(item);
      if (!fio) return;
      rows.push({ account_id: id, kv: item.kv || "", fio });
    });
    return rows.sort((a, b) => parseKv(a.kv) - parseKv(b.kv) || String(a.fio).localeCompare(String(b.fio), "uk"));
  }

  function ensureChairFirst(rows, homeCode, meetingType) {
    if (meetingType !== "board" && meetingType !== "representatives") return rows;
    const chair = chairFullName(homeCode);
    if (!chair) return rows;
    const filtered = rows.filter(row => String(row.fio || "").trim() !== chair);
    return [Object.assign({}, filtered[0] || {}, { fio: chair })].concat(filtered);
  }

  function defaultParticipants(homeCode, meetingType, excludeId) {
    if (meetingType !== "board" && meetingType !== "representatives") return [];
    const previous = latestProtocol(homeCode, meetingType, excludeId);
    const previousRows = normalizeParticipants(previous && previous.participants);
    const rows = previousRows.length ? previousRows : participantsFromNotes(homeCode, meetingType);
    return ensureChairFirst(rows.map(row => Object.assign({}, row)), homeCode, meetingType);
  }

  function defaultNotes(homeCode, meetingType, excludeId) {
    const previous = latestProtocol(homeCode, meetingType, excludeId);
    return previous ? String(previous.notes || "") : "";
  }

  function defaultSecretary(homeCode, meetingType, participants, excludeId) {
    if (meetingType === "board" || meetingType === "representatives") {
      return String((participants && participants[1] && participants[1].fio) || "");
    }
    const previous = latestProtocol(homeCode, "general", excludeId);
    return previous ? String(previous.secretary || "") : "";
  }

  function defaultAgenda(homeCode, meetingType, participants) {
    if (meetingType !== "general") return [];
    const q = buildQuestionFromTemplate("meetingChairSecretary", meetingType);
    return [q];
  }

  function filteredItems() {
    const selected = new Set(selectedHomes().map(h => String(h.code)));
    const q = state.filter.trim();
    return state.items.filter(item => {
      if (selected.size && !selected.has(String(item.home_code))) return false;
      if (!q) return true;
      const hay = [
        item.protocol_number,
        typeLabel(item.meeting_type),
        item.title,
        item.location,
        item.chair,
        item.secretary,
        JSON.stringify(item.agenda || [])
      ].join(" ");
      return matchesSearch(hay, q);
    });
  }

  function renderHomeCombo() {
    if (typeof renderMultiHomePicker !== "function") return "";
    return renderMultiHomePicker({
      id: "mp-home-picker",
      homes: homes || [],
      selectedCodes: state.selectedHomeCodes,
      allSelected: state.selectedHomeCodes.length === (homes || []).length,
      label: "Будинки",
      placeholder: "Оберіть будинок...",
      allLabel: "(Всі)",
      searchPlaceholder: "Пошук будинку..."
    });
  }

  function renderRowsHtml() {
    return filteredItems().map(item => {
      const home = getHomeByCode(item.home_code);
      const editable = canEditHome(item.home_code);
      return `<tr data-mp-row="${escapeHtml(item.id)}" ${editable ? `data-mp-edit-row="${escapeHtml(item.id)}"` : ""} class="${editable ? "mp-clickable-row" : ""}">
        <td>${escapeHtml(formatDate(item.protocol_date))}</td>
        <td>${escapeHtml(item.protocol_number || "")}</td>
        <td>${escapeHtml(home ? home.name : item.home_code)}</td>
        <td>${escapeHtml(typeLabel(item.meeting_type))}</td>
        <td>${escapeHtml(interfaceProtocolTitle(item))}</td>
        <td class="mp-row-actions">
          <div class="od-action-menu">
            <button type="button" class="od-action-toggle" data-mp-menu-toggle aria-label="Дії">⋮</button>
            <div class="od-action-dropdown">
              <button type="button" data-mp-show="${escapeHtml(item.id)}"><i data-lucide="eye"></i><span>Показати</span></button>
              <button type="button" data-mp-word="${escapeHtml(item.id)}"><span>Word</span></button>
              <button type="button" data-mp-copy="${escapeHtml(item.id)}" ${editable ? "" : "disabled"}><i data-lucide="copy"></i><span>Копія</span></button>
              <button type="button" data-mp-edit="${escapeHtml(item.id)}" ${editable ? "" : "disabled"}><i data-lucide="pencil"></i><span>Редагувати</span></button>
              <button type="button" data-mp-delete="${escapeHtml(item.id)}" ${editable ? "" : "disabled"}><i data-lucide="trash-2"></i><span>Видалити</span></button>
            </div>
          </div>
        </td>
      </tr>`;
    }).join("") || `<tr><td colspan="6" class="mp-empty">Протоколів не знайдено</td></tr>`;
  }

  function renderList() {
    return `
      <div class="gr-app mp-app">
        <div class="gr-toolbar mp-toolbar">
          <div class="gr-toolbar-grid mp-toolbar-grid">
            ${renderHomeCombo()}
            <div class="gr-field mp-filter-field">
              <label>Фільтр</label>
              <input type="search" data-mp-filter value="${escapeHtml(state.filter)}" placeholder="номер, тема, тип, голова, секретар">
            </div>
            <div class="gr-field mp-toolbar-actions">
              <label>&nbsp;</label>
              <button type="button" class="gr-btn gr-btn-primary" data-mp-new>Новий протокол</button>
            </div>
          </div>
        </div>
        <div class="od-list-wrap">
          <table class="od-table mp-table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>№</th>
                <th>Будинок</th>
                <th>Тип</th>
                <th>Тема</th>
                <th></th>
              </tr>
            </thead>
            <tbody>${renderRowsHtml()}</tbody>
          </table>
        </div>
      </div>`;
  }

  function renderHomeSelect(value) {
    const list = editableHomes();
    if (list.length <= 1) {
      const code = list[0] ? list[0].code : value;
      return `<input type="hidden" name="home_code" value="${escapeHtml(code || "")}">`;
    }
    return `<label>Будинок<select name="home_code" required>
      ${list.map(home => `<option value="${escapeHtml(home.code)}" ${String(home.code) === String(value) ? "selected" : ""}>${escapeHtml(home.name || home.code)}</option>`).join("")}
    </select></label>`;
  }

  function renderAgendaEditor(agenda, meetingType) {
    const rows = normalizeAgenda(agenda);
    const list = rows.length ? rows : [{ subject: "", speaker: "", discussion: "", decision: "" }];
    return list.map((q, index) => {
      const templateId = inferQuestionTemplateId(q, meetingType || "general");
      return `<div class="mp-question" data-mp-question>
      <div class="mp-question-head">
        <strong>Питання ${index + 1}</strong>
        <input type="hidden" name="template_id" value="${escapeHtml(templateId)}">
        <div class="mp-question-move">
          <button type="button" class="gr-btn" data-mp-question-up title="Вгору">▲</button>
          <button type="button" class="gr-btn" data-mp-question-down title="Вниз">▼</button>
        </div>
        <div class="mp-question-template" data-mp-template-combo>
          <button type="button" class="mp-template-toggle" data-mp-template-toggle>${escapeHtml(questionTemplateLabel(templateId))}</button>
          <div class="mp-template-dropdown">
            <input type="search" data-mp-question-template-filter placeholder="фільтр">
            <div class="mp-template-options" data-mp-template-options>${renderQuestionTemplateItems(meetingType || "general", "")}</div>
          </div>
        </div>
        <button type="button" class="gr-btn" data-mp-remove-question><i data-lucide="trash-2"></i><span>Видалити</span></button>
      </div>
      <label class="mp-repair-amount-field ${questionTemplateExtraField(q.template_id, "repair_amount") ? "" : "is-hidden"}">Загальна сума робіт, грн<input name="repair_amount" value="${escapeHtml(q.repair_amount || "")}"></label>
      <label class="mp-program-name-field ${questionTemplateExtraField(q.template_id, "program_name") ? "" : "is-hidden"}">Назва програми<input name="program_name" value="${escapeHtml(q.program_name || "")}"></label>
      <label class="gr-ph-field">Питання порядку денного<button type="button" class="gr-ph-btn" data-gr-ph-picker title="Вставити placeholder">⋯</button><input name="subject" value="${escapeHtml(q.subject || "")}"><div class="mp-placeholder-preview" data-mp-placeholder-preview="subject"></div></label>
      <label class="gr-ph-field">Виступили<button type="button" class="gr-ph-btn" data-gr-ph-picker title="Вставити placeholder">⋯</button><textarea name="speaker" rows="3">${escapeHtml(q.speaker || "")}</textarea><div class="mp-placeholder-preview" data-mp-placeholder-preview="speaker"></div></label>
      <label class="gr-ph-field">Обговорення<button type="button" class="gr-ph-btn" data-gr-ph-picker title="Вставити placeholder">⋯</button><textarea name="discussion" rows="4">${escapeHtml(q.discussion || "")}</textarea><div class="mp-placeholder-preview" data-mp-placeholder-preview="discussion"></div></label>
      <label class="gr-ph-field">Вирішили<button type="button" class="gr-ph-btn" data-gr-ph-picker title="Вставити placeholder">⋯</button><textarea name="decision" rows="4">${escapeHtml(q.decision || "")}</textarea><div class="mp-placeholder-preview" data-mp-placeholder-preview="decision"></div></label>
    </div>`;
    }).join("");
  }

  function renderParticipantRow(row, meetingType, index) {
    const item = row || {};
    if (meetingType === "board") {
      return `<tr data-mp-participant>
        <td>${index + 1}</td>
        <td><input name="participant_fio" value="${escapeHtml(item.fio || "")}"></td>
        <td><input name="participant_passport" value="${escapeHtml(item.passport || "")}"></td>
        <td><input name="participant_tax_id" value="${escapeHtml(item.tax_id || item.code || "")}"></td>
        <td><input type="date" name="participant_birth_date" value="${escapeHtml(item.birth_date || "")}"></td>
        <td><input type="date" name="participant_passport_date" value="${escapeHtml(item.passport_date || "")}"></td>
        <td><input name="participant_passport_issuer" value="${escapeHtml(item.passport_issuer || "")}"></td>
        <td><button type="button" class="gr-btn" data-mp-remove-participant><i data-lucide="trash-2"></i></button></td>
      </tr>`;
    }
    return `<tr data-mp-participant>
      <td>${index + 1}</td>
      <td><input name="participant_kv" value="${escapeHtml(item.kv || "")}"></td>
      <td><input name="participant_fio" value="${escapeHtml(item.fio || "")}"></td>
      <td><button type="button" class="gr-btn" data-mp-remove-participant><i data-lucide="trash-2"></i></button></td>
    </tr>`;
  }

  function renderParticipantsEditor(meetingType, participants) {
    if (meetingType !== "board" && meetingType !== "representatives") return "";
    const rows = normalizeParticipants(participants);
    const list = rows.length ? rows : [{ fio: "" }, { fio: "" }];
    const isBoard = meetingType === "board";
    return `<div class="mp-participants" data-mp-participants data-mp-participants-type="${escapeHtml(meetingType)}">
      <div class="mp-participants-head">
        <h3>${isBoard ? "Члени правління" : "Уповноважені представники"}</h3>
        <button type="button" class="gr-btn" data-mp-add-participant><i data-lucide="plus"></i><span>Додати</span></button>
      </div>
      <div class="mp-participants-note">Першим у списку має бути голова. Другий у списку буде секретарем протоколу.</div>
      <table class="mp-participants-table">
        <thead>
          ${isBoard
            ? "<tr><th>№</th><th>П.І.Б.</th><th>Паспорт</th><th>Код</th><th>Дата народження</th><th>Дата видачі</th><th>Ким видан</th><th></th></tr>"
            : "<tr><th>№</th><th>Кв.</th><th>П.І.Б.</th><th></th></tr>"}
        </thead>
        <tbody>${list.map((row, index) => renderParticipantRow(row, meetingType, index)).join("")}</tbody>
      </table>
    </div>`;
  }

  function participantRowsForPreview(item, fallbackVoters) {
    if (item.meeting_type !== "board" && item.meeting_type !== "representatives") return fallbackVoters;
    return normalizeParticipants(item.participants)
      .filter(row => row && (row.fio || row.kv))
      .map(row => ({
        account_id: row.account_id || accountIdByKv(item.home_code, row.kv),
        passport: row.passport || "",
        tax_id: row.tax_id || row.code || "",
        birth_date: row.birth_date || "",
        passport_date: row.passport_date || "",
        passport_issuer: row.passport_issuer || "",
        kv: row.kv || "",
        fio: row.fio || "",
        area: 0,
        votes: 1
      }));
  }

  function renderEditor(item) {
    const isNew = !item || !item.id;
    const defaultHome = item?.home_code || defaultEditableHome();
    const defaultType = item?.meeting_type || "general";
    const defaultParticipantRows = item
      ? normalizeParticipants(item.participants)
      : defaultParticipants(defaultHome, defaultType, item?.id);
    const doc = item || {
      home_code: defaultHome,
      protocol_date: todayIso(),
      protocol_number: "",
      meeting_type: defaultType,
      vote_basis: "apartment",
      meeting_format: "in_person",
      meeting_initiator: "board",
      meeting_kind: "regular",
      present_count: "",
      present_area: "",
      title: "",
      location: defaultLocation(defaultHome),
      chair: defaultChair(defaultHome),
      secretary: defaultSecretary(defaultHome, defaultType, defaultParticipantRows),
      notes: defaultNotes(defaultHome, defaultType),
      participants: defaultParticipantRows,
      agenda: defaultAgenda(defaultHome, defaultType, defaultParticipantRows)
    };
    if (item) doc.participants = defaultParticipantRows;
    if ((doc.meeting_type === "board" || doc.meeting_type === "representatives") && !doc.secretary) {
      doc.secretary = defaultSecretary(doc.home_code, doc.meeting_type, doc.participants, doc.id);
    }
    if (isNew && doc.home_code && !doc.protocol_number) {
      doc.protocol_number = String(maxNumberForHome(doc.home_code) + 1);
    }
    return `
      <div class="gr-app mp-app">
        <div class="od-editor mp-editor">
          <div class="od-editor-head">
            <h2>${isNew ? "Новий протокол" : "Редагування протоколу"}</h2>
            <div class="od-editor-actions">
              <button type="button" class="gr-btn" data-mp-cancel><i data-lucide="arrow-left"></i><span>Назад</span></button>
              <button type="button" class="gr-btn" data-mp-editor-show><i data-lucide="eye"></i><span>Показати</span></button>
              <button type="button" class="gr-btn" data-mp-editor-word><span>Word</span></button>
              <button type="button" class="gr-btn gr-btn-primary" data-mp-save><i data-lucide="save"></i><span>Зберегти</span></button>
            </div>
          </div>
          <form data-mp-form data-mp-id="${escapeHtml(doc.id || "")}">
            <div class="mp-editor-grid">
              ${renderHomeSelect(doc.home_code)}
              <label>Дата<input type="date" name="protocol_date" value="${escapeHtml(shortDate(doc.protocol_date))}"></label>
              <label>Номер<input name="protocol_number" value="${escapeHtml(doc.protocol_number || "")}"></label>
              <label>Тип<select name="meeting_type">
                ${MEETING_TYPES.map(t => `<option value="${t.id}" ${t.id === doc.meeting_type ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}
              </select></label>
              <label>Облік голосів<select name="vote_basis">
                ${VOTE_BASIS.map(t => `<option value="${t.id}" ${t.id === doc.vote_basis ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}
              </select></label>
              <label class="mp-general-only-field ${doc.meeting_type === "general" ? "" : "is-hidden"}">Форма проведення<select name="meeting_format">
                ${MEETING_FORMATS.map(t => `<option value="${t.id}" ${t.id === (doc.meeting_format || "in_person") ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}
              </select></label>
              <label class="mp-general-only-field ${doc.meeting_type === "general" ? "" : "is-hidden"}">Ініціатор<select name="meeting_initiator">
                ${MEETING_INITIATORS.map(t => `<option value="${t.id}" ${t.id === (doc.meeting_initiator || "board") ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}
              </select></label>
              <label class="mp-general-only-field ${doc.meeting_type === "general" ? "" : "is-hidden"}">Вид зборів<select name="meeting_kind">
                ${MEETING_KINDS.map(t => `<option value="${t.id}" ${t.id === meetingKindValue(doc) ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}
              </select></label>
              <label>Місце проведення<input name="location" value="${escapeHtml(doc.location || "")}"></label>
              <label>Кількість присутніх<input type="number" min="0" step="1" name="present_count" value="${escapeHtml(doc.present_count || "")}"></label>
              <label class="mp-present-area-field ${doc.vote_basis === "area" ? "" : "is-hidden"}">Площа присутніх, м²<input type="number" min="0" step="0.01" name="present_area" value="${escapeHtml(doc.present_area || "")}"></label>
              <label>Головуючий на зборах<input name="chair" value="${escapeHtml(doc.chair || "")}"></label>
              <label class="mp-secretary-field ${doc.meeting_type === "board" || doc.meeting_type === "representatives" ? "is-hidden" : ""}">Секретар<input name="secretary" value="${escapeHtml(doc.secretary || "")}"></label>
              <label class="mp-title-field gr-ph-field">Тема / короткий опис<button type="button" class="gr-ph-btn" data-gr-ph-picker title="Вставити placeholder">⋯</button><input name="title" value="${escapeHtml(doc.title || "")}"></label>
              <label class="mp-notes-field gr-ph-field">Додаткові дані<button type="button" class="gr-ph-btn" data-gr-ph-picker title="Вставити placeholder">⋯</button><textarea name="notes" rows="4">${escapeHtml(doc.notes || "")}</textarea></label>
            </div>
            <div data-mp-participants-wrap>${renderParticipantsEditor(doc.meeting_type, doc.participants)}</div>
            <div class="mp-questions-head">
              <h3>Порядок денний, виступи, рішення</h3>
            </div>
            <div data-mp-questions>${renderAgendaEditor(doc.agenda, doc.meeting_type)}</div>
            <div class="mp-add-question-row">
              <button type="button" class="gr-btn" data-mp-add-question><i data-lucide="plus"></i><span>Додати питання</span></button>
            </div>
          </form>
        </div>
      </div>`;
  }

  function editorPayload(form) {
    const fd = new FormData(form);
    const agenda = Array.from(form.querySelectorAll("[data-mp-question]")).slice(0, 10).map(block => ({
      template_id: String(block.querySelector('[name="template_id"]')?.value || "").trim(),
      repair_amount: String(block.querySelector('[name="repair_amount"]')?.value || "").trim(),
      program_name: String(block.querySelector('[name="program_name"]')?.value || "").trim(),
      subject: String(block.querySelector('[name="subject"]')?.value || "").trim(),
      speaker: String(block.querySelector('[name="speaker"]')?.value || "").trim(),
      discussion: String(block.querySelector('[name="discussion"]')?.value || "").trim(),
      decision: String(block.querySelector('[name="decision"]')?.value || "").trim()
    })).filter(q => q.subject || q.speaker || q.discussion || q.decision);
    const meetingType = String(fd.get("meeting_type") || "general");
    const participants = Array.from(form.querySelectorAll("[data-mp-participant]")).map(block => {
      const row = {
        kv: String(block.querySelector('[name="participant_kv"]')?.value || "").trim(),
        fio: String(block.querySelector('[name="participant_fio"]')?.value || "").trim()
      };
      if (meetingType === "board") {
        row.passport = String(block.querySelector('[name="participant_passport"]')?.value || "").trim();
        row.tax_id = String(block.querySelector('[name="participant_tax_id"]')?.value || "").trim();
        row.birth_date = String(block.querySelector('[name="participant_birth_date"]')?.value || "").trim();
        row.passport_date = String(block.querySelector('[name="participant_passport_date"]')?.value || "").trim();
        row.passport_issuer = String(block.querySelector('[name="participant_passport_issuer"]')?.value || "").trim();
      }
      return row;
    }).filter(row => row.fio || row.kv || row.passport || row.tax_id);
    const secretary = meetingType === "board" || meetingType === "representatives"
      ? String((participants[1] && participants[1].fio) || "")
      : String(fd.get("secretary") || "").trim();
    return {
      home_code: String(fd.get("home_code") || ""),
      protocol_date: fd.get("protocol_date") || null,
      protocol_number: String(fd.get("protocol_number") || "").trim(),
      meeting_type: meetingType,
      vote_basis: String(fd.get("vote_basis") || "apartment"),
      meeting_format: meetingType === "general" ? String(fd.get("meeting_format") || "in_person") : "in_person",
      meeting_initiator: meetingType === "general" ? String(fd.get("meeting_initiator") || "board") : "board",
      meeting_kind: meetingType === "general" ? String(fd.get("meeting_kind") || defaultMeetingKind(String(fd.get("meeting_initiator") || "board"))) : "regular",
      present_count: String(fd.get("present_count") || "").trim(),
      present_area: String(fd.get("present_area") || "").trim(),
      title: String(fd.get("title") || "").trim(),
      location: String(fd.get("location") || "").trim(),
      chair: String(fd.get("chair") || "").trim(),
      secretary,
      notes: String(fd.get("notes") || ""),
      participants,
      agenda,
      placeholder_values: {}
    };
  }

  function hasPlaceholderSnapshot(item) {
    return !!(item && item.placeholder_values && typeof item.placeholder_values === "object" && Object.keys(item.placeholder_values).length);
  }

  function placeholderSnapshotNeedsRefresh(previous, payload) {
    if (!hasPlaceholderSnapshot(previous)) return true;
    const keys = ["home_code", "protocol_number", "meeting_type", "chair", "secretary", "meeting_format", "meeting_initiator"];
    if (keys.some(key => String(previous?.[key] || "") !== String(payload?.[key] || ""))) return true;
    if (String(meetingKindValue(previous) || "") !== String(payload?.meeting_kind || "")) return true;
    return shortDate(previous?.protocol_date) !== shortDate(payload?.protocol_date);
  }

  function collectVoters(homeData, voteBasis) {
    const source = (homeData && homeData.ls) || (String(homeData?.code || "") === String(activeHomeCode || "") ? window.ls : null) || {};
    const byKv = new Map();
    Object.entries(source).forEach(([id, item]) => {
      const kv = String(item && item.kv || "").trim();
      if (!kv) return;
      if (parseKv(kv) === 0) return;
      const fio = String(item.fio || item.owner || "").trim();
      const area = Number(String(item.pl || item.area || "0").replace(",", ".")) || 0;
      const pod = String(item.pod ?? item.podezd ?? item.entrance ?? item.pid ?? "").trim();
      const floor = String(item.et ?? "").trim().replace(",", ".");
      if (!byKv.has(kv)) byKv.set(kv, { account_id: id, kv, pod, floor, fioList: [], area: 0 });
      const row = byKv.get(kv);
      if (!row.account_id && id) row.account_id = id;
      if (!row.pod && pod) row.pod = pod;
      if (!row.floor && floor) row.floor = floor;
      if (fio && !row.fioList.includes(fio)) row.fioList.push(fio);
      row.area += area;
    });
    return Array.from(byKv.values())
      .map(row => ({
        account_id: row.account_id || accountIdByKv(homeData?.code, row.kv),
        kv: row.kv,
        pod: row.pod || "",
        floor: row.floor,
        fio: row.fioList.join(", "),
        area: row.area,
        votes: voteBasis === "area" ? row.area : 1
      }))
      .sort((a, b) => parseKv(a.kv) - parseKv(b.kv) || String(a.kv).localeCompare(String(b.kv), "uk"));
  }

  function chunks(items, size) {
    const out = [];
    const step = Math.max(1, Number(size) || 1);
    for (let i = 0; i < items.length; i += step) out.push(items.slice(i, i + step));
    return out.length ? out : [[]];
  }

  function protocolAppendixText(item) {
    return `Додаток до протоколу загальних зборів № ${item.protocol_number || "__"} ${item.protocol_date ? `від ${formatDate(item.protocol_date)}` : "від __.__.____"}`;
  }

  function renderVotingAgenda(agenda, item) {
    const items = normalizeAgenda(agenda).filter(q => q && q.subject);
    if (!items.length) return "";
    return `<div class="mp-voting-agenda">
      <div>Порядок денний:</div>
      <ol>${items.map(q => `<li>${renderProtocolRichInline(q.subject || "", item, q)}</li>`).join("")}</ol>
    </div>`;
  }

  function createMeasureHost() {
    let host = document.getElementById("gr-measure-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "gr-measure-host";
      host.setAttribute("aria-hidden", "true");
      document.body.appendChild(host);
    }
    host.innerHTML = "";
    return host;
  }

  function measureSheetFits(sheetHtml) {
    const host = createMeasureHost();
    host.innerHTML = sheetHtml;
    const sheet = host.querySelector(".gr-sheet");
    const ok = sheet ? sheet.scrollHeight <= sheet.clientHeight + 2 : true;
    host.innerHTML = "";
    return ok;
  }

  function paginateMeasuredRows(items, renderPage) {
    const pages = [];
    let offset = 0;
    let pageIndex = 0;
    const source = items.length ? items : [];
    if (!source.length) return [{ rows: [], offset: 0 }];
    while (offset < source.length) {
      let low = 1;
      let high = source.length - offset;
      let best = 1;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const rows = source.slice(offset, offset + mid);
        if (measureSheetFits(renderPage(rows, pageIndex, offset, { measuring: true, totalPages: 999 }))) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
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

  function podSortKey(pod) {
    const n = parseInt(String(pod || "").replace(/[^\d-]/g, ""), 10);
    return Number.isFinite(n) ? n : 999999;
  }

  function groupAppendixRows(rows, groupByFloor) {
    const source = (rows || []).map((row, index) => Object.assign({ _seq: index + 1 }, row));
    const groups = new Map();
    const groupKey = groupByFloor ? "floor" : "pod";
    const sortKey = groupByFloor
      ? value => value && Number.isFinite(Number(value)) ? Number(value) : Infinity
      : podSortKey;
    source.forEach(row => {
      const key = String(row[groupKey] || "").trim() || (groupByFloor ? "" : "без під'їзду");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    });
    return Array.from(groups.entries())
      .sort((a, b) => sortKey(a[0]) - sortKey(b[0]) || a[0].localeCompare(b[0], "uk"))
      .map(([key, items]) => ({
        title: groupByFloor ? (key ? `Поверх ${key.replace(".", ",")}` : "Поверх не вказано") : `Під'їзд ${key}`,
        items: items.sort((a, b) => parseKv(a.kv) - parseKv(b.kv) || String(a.kv).localeCompare(String(b.kv), "uk"))
      }));
  }

  function paginateRowsAtHeight(items, renderPage, rowHeight) {
    const pages = [];
    let offset = 0;
    let pageIndex = 0;
    const source = items.length ? items : [];
    if (!source.length) return [{ rows: [], offset: 0, rowHeight }];
    while (offset < source.length) {
      let low = 1;
      let high = source.length - offset;
      let best = 1;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const rows = source.slice(offset, offset + mid);
        if (measureSheetFits(renderPage(rows, pageIndex, offset, { measuring: true, totalPages: 999, rowHeight }))) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      if (best < 1) best = 1;
      pages.push({ rows: source.slice(offset, offset + best), offset, rowHeight });
      offset += best;
      pageIndex += 1;
      if (pageIndex > 300) break;
    }
    return pages;
  }

  function choosePodPagination(items, renderPage, options) {
    const opts = options || {};
    const base = Number(opts.baseRowHeight) || 8;
    const min = Number(opts.minRowHeight) || Math.max(4.8, base * 0.65);
    const max = Number(opts.maxRowHeight) || base * 1.8;
    let best = paginateRowsAtHeight(items, renderPage, base);
    const lastCount = () => best.length ? best[best.length - 1].rows.length : 0;
    if (best.length > 1 && lastCount() <= 5) {
      for (let h = base - 0.5; h >= min; h -= 0.5) {
        const candidate = paginateRowsAtHeight(items, renderPage, h);
        if (candidate.length < best.length || (candidate.length === best.length && candidate[candidate.length - 1].rows.length > lastCount())) {
          best = candidate;
        }
      }
    }
    const pageCount = best.length;
    for (let h = best[0].rowHeight + 0.5; h <= max; h += 0.5) {
      const candidate = paginateRowsAtHeight(items, renderPage, h);
      if (candidate.length === pageCount) best = candidate;
      else break;
    }
    return best;
  }

  function paginateAppendix(voters, item, renderPage, options) {
    const groupByFloor = item.meeting_type === "general" && byFlor.has(Number(item.home_code));
    const groups = groupAppendixRows(voters, groupByFloor);
    const pages = [];
    groups.forEach(group => {
      const groupPages = choosePodPagination(group.items, (rows, pageIndex, offset, opts) =>
        renderPage(rows, pageIndex, offset, Object.assign({}, opts, { groupTitle: group.title })), options);
      groupPages.forEach((page, groupPageIndex) => pages.push(Object.assign({}, page, {
        groupTitle: group.title,
        groupPageIndex
      })));
    });
    return pages.length ? pages : [{ rows: [], offset: 0, groupTitle: "", groupPageIndex: 0, rowHeight: (options && options.baseRowHeight) || 8 }];
  }

  function renderVotingPages(home, homeName, voters, agenda, item) {
    const questions = normalizeAgenda(agenda).filter(q => q && q.subject);
    const questionCount = Math.max(1, questions.length);
    const landscape = questionCount > 7;
    const renderPage = (pageRows, pageIndex, offset, opts) => {
      const totalPages = opts && opts.totalPages;
      const rowHeight = opts && opts.rowHeight;
      const groupPageIndex = opts && Number.isFinite(opts.groupPageIndex) ? opts.groupPageIndex : pageIndex;
      const groupTitle = opts && opts.groupTitle ? `<div class="mp-appendix-pod-title">${escapeHtml(opts.groupTitle)}</div>` : "";
      const rows = pageRows.map((v, i) => `<tr>
        <td>${v._seq || offset + i + 1}</td>
        <td>${apartmentHtml(v.kv, v.account_id, item.home_code)}</td>
        <td>${escapeHtml(v.fio)}</td>
        ${Array.from({ length: questionCount }, () => `<td class="mp-vote-cell"></td>`).join("")}
        <td></td>
      </tr>`).join("");
      return `<section class="gr-sheet mp-sheet ${landscape ? "gr-sheet-landscape mp-sheet-landscape" : ""} ${groupPageIndex ? "mp-appendix-continuation" : ""}" ${rowHeight ? `style="--mp-row-height:${rowHeight}mm"` : ""}>
        <div class="mp-page">
          ${renderProtocolHeader(home, "Лист голосування", protocolAppendixText(item))}
          ${groupTitle}
          ${renderVotingAgenda(questions, item)}
          <div class="mp-voting-note">У графі питання власноруч зазначається: "за", "проти" або "утримався".</div>
          <table class="mp-print-table">
            <thead><tr><th>№</th><th>Кв.</th><th>П.І.Б.</th>${Array.from({ length: questionCount }, (_x, i) => `<th>Пит. ${i + 1}</th>`).join("")}<th>Підпис</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          ${totalPages > 1 ? `<div class="mp-page-footer">сторінка ${pageIndex + 1} із ${totalPages}</div>` : ""}
        </div>
      </section>`;
    };
    const pages = paginateAppendix(voters, item, renderPage, {
      baseRowHeight: landscape ? 7 : 8.5,
      minRowHeight: landscape ? 5.2 : 6,
      maxRowHeight: landscape ? 11 : 14
    });
    return pages.map((page, pageIndex) => renderPage(page.rows, pageIndex, page.offset, {
      totalPages: pages.length,
      rowHeight: page.rowHeight,
      groupTitle: page.groupTitle,
      groupPageIndex: page.groupPageIndex
    })).join("");
  }

  function renderRegistrationPages(home, homeName, voters, item) {
    const renderPage = (pageRows, pageIndex, offset, opts) => {
      const totalPages = opts && opts.totalPages;
      const rowHeight = opts && opts.rowHeight;
      const groupPageIndex = opts && Number.isFinite(opts.groupPageIndex) ? opts.groupPageIndex : pageIndex;
      const groupTitle = opts && opts.groupTitle ? `<div class="mp-appendix-pod-title">${escapeHtml(opts.groupTitle)}</div>` : "";
      const rows = pageRows.map((v, i) => `<tr>
        <td>${v._seq || offset + i + 1}</td>
        <td>${apartmentHtml(v.kv, v.account_id, item.home_code)}</td>
        <td>${escapeHtml(v.fio)}</td>
        ${item.vote_basis === "area" ? `<td>${money(v.votes)}</td>` : ""}
        <td></td>
      </tr>`).join("");
      return `<section class="gr-sheet mp-sheet ${groupPageIndex ? "mp-appendix-continuation" : ""}" ${rowHeight ? `style="--mp-row-height:${rowHeight}mm"` : ""}>
        <div class="mp-page">
          ${renderProtocolHeader(home, "Список реєстрації", protocolAppendixText(item))}
          ${groupTitle}
          <table class="mp-print-table">
            <thead><tr><th>№</th><th>Кв.</th><th>П.І.Б.</th>${item.vote_basis === "area" ? "<th>Голосів</th>" : ""}<th>Підпис</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          ${totalPages > 1 ? `<div class="mp-page-footer">сторінка ${pageIndex + 1} із ${totalPages}</div>` : ""}
        </div>
      </section>`;
    };
    const pages = paginateAppendix(voters, item, renderPage, { baseRowHeight: 9, minRowHeight: 6, maxRowHeight: 16 });
    return pages.map((page, pageIndex) => renderPage(page.rows, pageIndex, page.offset, {
      totalPages: pages.length,
      rowHeight: page.rowHeight,
      groupTitle: page.groupTitle,
      groupPageIndex: page.groupPageIndex
    })).join("");
  }

  function renderNoticeDeliveryPages(home, homeName, voters, item) {
    const renderPage = (pageRows, pageIndex, offset, opts) => {
      const totalPages = opts && opts.totalPages;
      const rowHeight = opts && opts.rowHeight;
      const groupPageIndex = opts && Number.isFinite(opts.groupPageIndex) ? opts.groupPageIndex : pageIndex;
      const groupTitle = opts && opts.groupTitle ? `<div class="mp-appendix-pod-title">${escapeHtml(opts.groupTitle)}</div>` : "";
      const rows = pageRows.map((v, i) => `<tr>
        <td>${v._seq || offset + i + 1}</td>
        <td>${apartmentHtml(v.kv, v.account_id, item.home_code)}</td>
        <td>${escapeHtml(v.fio)}</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>`).join("");
      return `<section class="gr-sheet mp-sheet ${groupPageIndex ? "mp-appendix-continuation" : ""}" ${rowHeight ? `style="--mp-row-height:${rowHeight}mm"` : ""}>
        <div class="mp-page">
          ${renderProtocolHeader(home, "Список вручення повідомлень", protocolAppendixText(item))}
          ${groupTitle}
          <table class="mp-print-table">
            <thead><tr><th>№</th><th>Кв.</th><th>П.І.Б.</th><th>Дата отримання</th><th>Підпис</th><th>Примітка</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          ${totalPages > 1 ? `<div class="mp-page-footer">сторінка ${pageIndex + 1} із ${totalPages}</div>` : ""}
        </div>
      </section>`;
    };
    const pages = paginateAppendix(voters, item, renderPage, { baseRowHeight: 10, minRowHeight: 6.5, maxRowHeight: 18 });
    return pages.map((page, pageIndex) => renderPage(page.rows, pageIndex, page.offset, {
      totalPages: pages.length,
      rowHeight: page.rowHeight,
      groupTitle: page.groupTitle,
      groupPageIndex: page.groupPageIndex
    })).join("");
  }

  function renderMeetingNoticePages(home, homeName, voters, agenda, item) {
    const questions = normalizeAgenda(agenda).filter(q => q && q.subject && q.template_id !== "meetingChairSecretary");
    const meetingDate = item.protocol_date ? formatDate(item.protocol_date) : "__.__.____";
    const meetingPlace = String(renderedLocation(item) || "________________").trim();
    const pages = chunks(voters, 6);
    const agendaHtml = questions.length
      ? `<ol>${questions.map(q => `<li>${renderProtocolRichInline(q.subject || "", item, q)}</li>`).join("")}</ol>`
      : `<div class="mp-notice-muted">Порядок денний буде повідомлено додатково.</div>`;
    return pages.map((pageRows) => `
      <section class="gr-sheet mp-sheet">
        <div class="mp-page mp-notice-page">
          <div class="mp-notice-grid">
            ${pageRows.map(v => `
              <div class="mp-notice-card">
                <h3>Повідомлення про проведення загальних зборів</h3>
                <div class="mp-notice-recipient">Співвласнику квартири <strong>${escapeHtml(v.kv)}</strong></div>
                <div class="mp-notice-fio">${escapeHtml(v.fio)}</div>
                <p>Повідомляємо про проведення загальних зборів співвласників будинку <strong>${escapeHtml(homeName)}</strong>.</p>
                <div class="mp-notice-meta">
                  <div><strong>Дата:</strong> ${escapeHtml(meetingDate)}</div>
                  <div><strong>Місце:</strong> ${escapeHtml(meetingPlace)}</div>
                </div>
                <div class="mp-notice-agenda">
                  <strong>Порядок денний:</strong>
                  ${agendaHtml}
                </div>
                <div class="mp-notice-sign">Правління ОСББ/ЖБК ____________________</div>
              </div>
            `).join("")}
          </div>
        </div>
      </section>
    `).join("");
  }

  function renderPollPages(home, homeName, voters, agenda, item) {
    const questions = normalizeAgenda(agenda).filter(q => q && q.subject);
    return voters.map((v, index) => `<section class="gr-sheet mp-sheet">
      <div class="mp-page">
        ${renderProtocolHeader(home, "Лист опитування", protocolAppendixText(item))}
        <div class="mp-poll-meta">
          <div><strong>Квартира:</strong> ${escapeHtml(v.kv)}</div>
          <div><strong>Співвласник:</strong> ${escapeHtml(v.fio)}</div>
          <div><strong>Кількість голосів:</strong> ${item.vote_basis === "area" ? money(v.votes) : "1"}</div>
        </div>
        <table class="mp-print-table">
          <thead><tr><th>№</th><th>Формулювання рішення</th><th>Голос</th></tr></thead>
          <tbody>${questions.map((q, i) => `<tr><td>${i + 1}</td><td>${renderProtocolRichInline(q.decision || q.subject || "", item, q)}</td><td class="mp-poll-vote-cell"></td></tr>`).join("")}</tbody>
        </table>
        <div class="mp-voting-note">У графі "Голос" власноруч зазначається: "за", "проти" або "утримався".</div>
        <div class="mp-poll-sign">Підпис співвласника ____________________________ / ${escapeHtml(shortInitials(v.fio || ""))}</div>
      </div>
    </section>`).join("");
  }

  function xmlEscape(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function docxRun(text, opts) {
    if (window.GrCommon && typeof GrCommon.docxRun === "function") return GrCommon.docxRun(text, opts);
    return `<w:r><w:rPr><w:lang w:val="uk-UA" w:eastAsia="uk-UA" w:bidi="uk-UA"/></w:rPr><w:t xml:space="preserve">${xmlEscape(text || "")}</w:t></w:r>`;
  }

  function docxP(text, opts) {
    if (window.GrCommon && typeof GrCommon.docxP === "function") return GrCommon.docxP(text, opts);
    return `<w:p>${docxRun(text || "", opts)}</w:p>`;
  }

  function docxPRuns(runs, opts) {
    if (window.GrCommon && typeof GrCommon.docxPRuns === "function") return GrCommon.docxPRuns(runs, opts);
    return `<w:p>${(runs || []).map(run => docxRun(run.text, run)).join("")}</w:p>`;
  }

  function docxLabelParagraph(label, text) {
    if (window.GrCommon && typeof GrCommon.docxLabelParagraph === "function") return GrCommon.docxLabelParagraph(label, text);
    return docxPRuns([{ text: label, bold: true }, { text: text ? ` ${text}` : "" }]);
  }

  function docxRichBlocks(text, item, question, opts) {
    const replaced = renderProtocolText(text || "", item, question);
    if (window.GrCommon && GrCommon.parseRichText && GrCommon.docxRichParagraphs) {
      return GrCommon.docxRichParagraphs(GrCommon.parseRichText(replaced, {}, item && item.protocol_date), opts);
    }
    return docxP(replaced, opts);
  }

  function docxLabelRichBlocks(label, text, item, question, opts) {
    const replaced = renderProtocolText(text || "", item, question);
    if (window.GrCommon && GrCommon.parseRichText && GrCommon.docxLabelRichParagraphs) {
      return GrCommon.docxLabelRichParagraphs(label, GrCommon.parseRichText(replaced, {}, item && item.protocol_date), opts);
    }
    return docxLabelParagraph(label, replaced);
  }

  function docxSectionRichBlocks(label, text, item, question, opts) {
    return docxP(label, { bold: true }) + docxRichBlocks(text, item, question, Object.assign({ firstLine: 567 }, opts || {}));
  }

  function docxQuestion(q, index, item) {
    return [
      docxP(""),
      docxRichBlocks(`*${index + 1}. ${q.subject || ""}*`, item, q, { size: 13 }),
      q.speaker ? docxSectionRichBlocks("Виступили:", q.speaker, item, q, { align: "justify" }) : "",
      q.discussion ? docxSectionRichBlocks("Обговорення:", q.discussion, item, q, { align: "justify" }) : "",
      q.decision ? docxSectionRichBlocks("Вирішили:", q.decision, item, q, { align: "justify" }) : "",
      docxLabelParagraph("Голосування:", votingText(item)),
      docxP("Рішення прийнято.", { bold: true })
    ].join("");
  }

  function docxSignatureBlock(item) {
    const participants = normalizeParticipants(item.participants).filter(row => row && row.fio);
    const chairName = renderedChairName(item);
    if (item.meeting_type === "general") {
      return [
        docxP(""),
        docxP(`Головуючий на зборах __________________ / ${shortInitials(chairName)}`),
        docxP(""),
        docxP(`Секретар __________________ / ${shortInitials(item.secretary || "")}`)
      ].join("");
    }
    const title = item.meeting_type === "board" ? "Члени правління:" : "Уповноважені представники:";
    const chair = shortInitials((participants[0] && participants[0].fio) || chairName || "");
    const members = participants.slice(1).map(row =>
      docxP(`${shortInitials(row.fio)} __________________`, { firstLine: 567 })
    ).join("");
    return [
      docxP(""),
      docxP(`Голова правління __________________ / ${chair}`),
      participants.length > 1 ? docxP(title, { bold: true }) : "",
      members
    ].join("");
  }

  function protocolDocxHeaderXml(item, homeName) {
    const caption = `Протокол № ${item.protocol_number || ""}`;
    const date = item.protocol_date ? `від ${formatDate(item.protocol_date)}` : "";
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:tbl>
          <w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="single" w:sz="12" w:space="1" w:color="1F5A9D"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr>
          <w:tblGrid><w:gridCol w:w="5200"/><w:gridCol w:w="5200"/></w:tblGrid>
          <w:tr>
            <w:tc><w:tcPr><w:tcW w:w="5200" w:type="dxa"/></w:tcPr>${docxP(homeName, { bold: true, size: 10 })}</w:tc>
            <w:tc><w:tcPr><w:tcW w:w="5200" w:type="dxa"/></w:tcPr>${docxP(`${caption} ${date}`.trim(), { bold: true, size: 10, align: "right" })}</w:tc>
          </w:tr>
        </w:tbl>
      </w:hdr>`;
  }

  function docxMetaTableCell(content, width) {
    return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders></w:tcPr>${content || docxP("")}</w:tc>`;
  }

  function docxMetaTable(items) {
    const rows = [];
    for (let i = 0; i < items.length; i += 2) {
      const left = items[i];
      const right = items[i + 1];
      rows.push(`<w:tr>
        ${docxMetaTableCell(docxLabelParagraph(left.label, left.value), 5000)}
        ${docxMetaTableCell(right ? docxLabelParagraph(right.label, right.value) : docxP(""), 5000)}
      </w:tr>`);
    }
    return `<w:tbl>
      <w:tblPr><w:tblW w:w="10000" w:type="dxa"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr>
      <w:tblGrid><w:gridCol w:w="5000"/><w:gridCol w:w="5000"/></w:tblGrid>
      ${rows.join("")}
    </w:tbl>`;
  }

  function protocolMetaItems(item, home, voters) {
    const list = Array.isArray(voters) ? voters : [];
    const formatLabel = meetingFormatLabel(item.meeting_format || "in_person");
    const initiatorLabel = meetingInitiatorLabel(item.meeting_initiator || "board");
    const kindLabel = meetingKindLabel(meetingKindValue(item));
    const presentLine = presentText(item);
    const items = [
      { label: "Код ЄДРПОУ:", value: homeOkpoValue(home) },
      { label: "Місце проведення:", value: renderedLocation(item) },
      ...(item.meeting_type === "general" && formatLabel ? [{ label: "Форма проведення:", value: formatLabel }] : []),
      ...(item.meeting_type === "general" && initiatorLabel ? [{ label: "Ініціатор:", value: initiatorLabel }] : []),
      ...(item.meeting_type === "general" && kindLabel ? [{ label: "Вид зборів:", value: kindLabel }] : []),
      { label: "Кількість осіб, які мають право голосу:", value: String(list.length) },
      ...(presentLine ? [{ label: "Зареєстровано для участі у зборах:", value: `${presentLine}\nЗбори правомочні відповідно до Статуту` }] : [])
    ];
    if (items.length % 2) items.push({ label: "", value: "" });
    items.push(
      { label: item.meeting_type === "general" ? "Головуючий на зборах:" : "Голова правління:", value: renderedChairName(item) },
      { label: "Секретар:", value: item.secretary || "" }
    );
    return items;
  }

  async function buildProtocolDocxBlob(item) {
    if (!window.JSZip) throw new Error("JSZip is not loaded");
    item = Object.assign({}, item, { __askUnknownPlaceholders: true });
    item.placeholder_values = Object.assign({}, item.placeholder_values || {});
    await prepareUnknownProtocolPlaceholders(item);
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const voters = participantRowsForPreview(item, collectVoters(home, item.vote_basis));
    const homeName = home?.name || home?.org || item.home_code || "";
    const agenda = normalizeAgenda(item.agenda).filter(q => q && q.subject);
    const title = visibleProtocolTitle(item, agenda);
    const metaItems = protocolMetaItems(item, home, voters);
    const progressTitle = item.meeting_type === "board" ? "ХІД ЗАСІДАННЯ" : "ХІД ЗБОРІВ";
    const body = [
      docxP(homeName, { bold: true, size: 16, align: "center" }),
      docxP(`Протокол № ${item.protocol_number || ""} ${item.protocol_date ? `від ${formatDate(item.protocol_date)}` : ""}`, { bold: true, size: 14, align: "center" }),
      docxP(typeLabel(item.meeting_type), { bold: true, size: 14, align: "center" }),
      title ? docxP(title, { bold: true, align: "center" }) : "",
      docxMetaTable(metaItems),
      docxP(""),
      docxP("ПОРЯДОК ДЕННИЙ", { bold: true, size: 13, align: "center" }),
      agenda.map((q, i) => docxRichBlocks(`${i + 1}. ${q.subject || ""}`, item, q, { size: 13, align: "justify" })).join(""),
      docxP(progressTitle, { bold: true, size: 13, align: "center" }),
      agenda.map((q, i) => docxQuestion(q, i, item)).join(""),
      item.notes ? docxLabelRichBlocks("Додатково:", item.notes, item, null) : "",
      docxSignatureBlock(item)
    ].join("");
    const zip = new JSZip();
    zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>`);
    zip.folder("_rels").file(".rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
    zip.folder("word").folder("_rels").file("document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdHeader1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>`);
    zip.folder("word").file("header1.xml", protocolDocxHeaderXml(item, homeName));
    zip.folder("word").file("document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rIdHeader1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`);
    return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }

  function saveBlob(blob, name) {
    if (typeof saveAs === "function") saveAs(blob, name);
    else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  }

  function filePart(value) {
    return String(value || "").replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "protocol";
  }

  async function downloadProtocolWord(idOrItem) {
    const item = typeof idOrItem === "object" ? idOrItem : findItem(idOrItem);
    if (!item) return;
    try {
      const blob = await buildProtocolDocxBlob(item);
      const home = getHomeByCode(item.home_code);
      saveBlob(blob, `${filePart(home && (home.org3 || home.name) || item.home_code)}_${filePart(`protocol_${item.protocol_number || ""}`)}.docx`);
    } catch (e) {
      console.error(e);
      show("Не вдалося сформувати Word", "err", 7000);
    }
  }

  function renderProtocolHeader(home, title, subtitle) {
    const homeName = home?.name || home?.org || home?.code || "";
    const address = home?.adr || home?.address || "";
    return `<div class="mp-doc-head">
      <div class="mp-brand">
        <img class="mp-logo" src="img/logo.png" alt="">
        <div>
          <div class="mp-org">${escapeHtml(homeName)}</div>
          ${address ? `<div class="mp-address">${escapeHtml(address)}</div>` : ""}
        </div>
      </div>
      <div class="mp-doc-title">
        <div>${escapeHtml(title || "")}</div>
        ${subtitle ? `<span>${escapeHtml(subtitle)}</span>` : ""}
      </div>
    </div>
    <div class="mp-blue-line"></div>`;
  }

  function renderProtocolMetaHtml(items) {
    return (items || []).map(item => {
      if (!item || (!item.label && !item.value)) return "<div></div>";
      const value = escapeHtml(item.value || "").replace(/\n/g, "<br>");
      return `<div><strong>${escapeHtml(item.label)}</strong> ${value}</div>`;
    }).join("");
  }

  function shortInitials(fullName) {
    const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length < 3) return String(fullName || "").trim();
    return `${parts[0]} ${parts[1][0]}.${parts[2][0]}.`;
  }

  function renderInlineSignatures(item, options) {
    const opts = options || {};
    const participants = normalizeParticipants(item.participants).filter(row => row && row.fio);
    const chairName = renderedChairName(item);
    if (item.meeting_type === "general") {
      return `<div class="mp-signatures">
        <div class="mp-signature-line"><span>Головуючий на зборах</span><b></b><em>/ ${escapeHtml(shortInitials(chairName))}</em></div>
        <div class="mp-signature-line"><span>Секретар</span><b></b><em>/ ${escapeHtml(shortInitials(item.secretary || ""))}</em></div>
      </div>`;
    }
    const title = item.meeting_type === "board" ? "Члени правління:" : "Уповноважені представники:";
    const memberRows = participants.slice(1).map(row =>
      `<div class="mp-member-signature">${escapeHtml(shortInitials(row.fio))} __________________</div>`
    ).join("");
    return `<div class="mp-signature-block ${opts.compactMembers ? "mp-signature-block-compact" : ""}">
      <div>Голова правління __________________ / ${escapeHtml(shortInitials((participants[0] && participants[0].fio) || chairName || ""))}</div>
      ${participants.length > 1 ? `<div class="mp-member-signatures-title">${escapeHtml(title)}</div><div class="mp-member-signatures-list">${memberRows}</div>` : ""}
    </div>`;
  }

  function renderProtocolBlock(block, item) {
    const q = block && block.q || {};
    const index = block && Number.isFinite(block.index) ? block.index : 0;
    const kind = block && block.kind || "speaker";
    if (kind === "speaker") {
      return `<div class="mp-question-view">
        <h3>${index + 1}. ${renderProtocolRichInline(q.subject || "", item, q)}</h3>
        ${q.speaker ? `<div class="mp-question-rich"><strong>Виступили:</strong>${renderProtocolRichBlock(q.speaker, item, q, "mp-rich-p")}</div>` : ""}
      </div>`;
    }
    if (kind === "discussion") {
      return `<div class="mp-question-view mp-question-view-continuation">
        <div class="mp-question-rich"><strong>Обговорення:</strong>${renderProtocolRichBlock(q.discussion || "", item, q, "mp-rich-p")}</div>
      </div>`;
    }
    return `<div class="mp-question-view mp-question-view-final">
      ${q.decision ? `<div class="mp-question-rich"><strong>Вирішили:</strong>${renderProtocolRichBlock(q.decision, item, q, "mp-rich-p")}</div>` : ""}
      <p><strong>Голосування:</strong> ${escapeHtml(votingText(item))}</p>
      <p><strong>Рішення прийнято.</strong></p>
    </div>`;
  }

  function protocolBlocksFromQuestions(questionRows) {
    const blocks = [];
    (questionRows || []).forEach(row => {
      if (!row || !row.q) return;
      blocks.push({ q: row.q, index: row.index, kind: "speaker" });
      if (row.q.discussion) blocks.push({ q: row.q, index: row.index, kind: "discussion" });
      blocks.push({ q: row.q, index: row.index, kind: "decision" });
    });
    return blocks;
  }

  function paginateProtocolBlocks(blocks, fitsPage) {
    const pages = [];
    const source = blocks.length ? blocks : [];
    if (!source.length) return [{ rows: [], offset: 0 }];
    let offset = 0;
    let pageIndex = 0;
    while (offset < source.length) {
      let low = 1;
      let high = source.length - offset;
      let best = 0;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const isLast = offset + mid >= source.length;
        const rows = source.slice(offset, offset + mid);
        const fits = fitsPage(rows, pageIndex, offset, { measuring: true, totalPages: 999, isLast });
        if (fits) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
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

  function renderProtocolDoc(item, home, voters) {
    const agenda = normalizeAgenda(item.agenda);
    const title = visibleProtocolTitle(item, agenda);
    const protocolCaption = `Протокол № ${item.protocol_number || ""}`;
    const protocolDate = item.protocol_date ? `від ${formatDate(item.protocol_date)}` : "";
    const questionRows = normalizeAgenda(agenda).map((q, index) => ({ q, index })).filter(row => row.q && row.q.subject);
    const protocolBlocks = protocolBlocksFromQuestions(questionRows);
    const metaItems = protocolMetaItems(item, home, voters);
    const progressTitle = item.meeting_type === "board" ? "ХІД ЗАСІДАННЯ" : "ХІД ЗБОРІВ";
    const renderProtocolPage = (pageRows, pageIndex, offset, opts) => `
      <section class="gr-sheet mp-sheet">
        <div class="mp-page">
          ${pageIndex === 0 ? `
            ${renderProtocolHeader(home, protocolCaption, protocolDate)}
            <h1>${escapeHtml(typeLabel(item.meeting_type))}</h1>
            ${title ? `<h2>${renderProtocolRichInline(title, item, null)}</h2>` : ""}
            <div class="mp-meta">
              ${renderProtocolMetaHtml(metaItems)}
            </div>
            <h3 class="mp-section-title">ПОРЯДОК ДЕННИЙ</h3>
            <ol class="mp-agenda-list">${agenda.map(q => `<li>${renderProtocolRichInline(q.subject || "", item, q)}</li>`).join("") || "<li></li>"}</ol>
            <h3 class="mp-section-title">${escapeHtml(progressTitle)}</h3>
          ` : ``}
          ${pageRows.map(row => renderProtocolBlock(row, item)).join("")}
          ${opts && opts.isLast ? `
            ${item.notes ? `<h3>Додатково</h3>${renderProtocolRichBlock(item.notes, item, null, "mp-rich-p")}` : ""}
            ${renderInlineSignatures(item, { compactMembers: opts && opts.compactSignatures })}
          ` : ""}
          ${pageIndex > 0 ? `<div class="mp-page-footer">${escapeHtml(protocolCaption)} ${protocolDate ? escapeHtml(protocolDate) : ""} (сторінка ${pageIndex + 1} із ${opts && opts.totalPages || 1})</div>` : ""}
        </div>
      </section>`;
    function lastPageFits(pages, compactSignatures) {
      if (!pages.length) return true;
      const pageIndex = pages.length - 1;
      const page = pages[pageIndex];
      return measureSheetFits(renderProtocolPage(page.rows, pageIndex, page.offset, {
        totalPages: pages.length,
        isLast: true,
        compactSignatures
      }));
    }
    const measureProtocolPage = (rows, pageIndex, offset, opts) => {
      const pageOpts = opts || {};
      if (!pageOpts.isLast) {
        return measureSheetFits(renderProtocolPage(rows, pageIndex, offset, pageOpts));
      }
      if (measureSheetFits(renderProtocolPage(rows, pageIndex, offset, Object.assign({}, pageOpts, { compactSignatures: false })))) {
        return true;
      }
      return measureSheetFits(renderProtocolPage(rows, pageIndex, offset, Object.assign({}, pageOpts, { compactSignatures: true })));
    };
    let questionPages = paginateProtocolBlocks(protocolBlocks, measureProtocolPage);
    let compactSignatures = false;
    if (!lastPageFits(questionPages, false)) {
      if (lastPageFits(questionPages, true)) {
        compactSignatures = true;
      } else {
        compactSignatures = false;
      }
    }
    const protocolPages = questionPages.map((page, pageIndex) =>
      renderProtocolPage(page.rows, pageIndex, page.offset, {
        totalPages: questionPages.length,
        isLast: pageIndex === questionPages.length - 1,
        compactSignatures
      })
    ).join("");
    return protocolPages;
  }

  function renderExtractDoc(item, home, selectedRows) {
    const caption = `Витяг з протоколу № ${item.protocol_number || ""}`;
    const date = item.protocol_date ? `від ${formatDate(item.protocol_date)}` : "";
    const blocks = protocolBlocksFromQuestions(selectedRows);
    const renderPage = (rows, pageIndex, offset, opts) => `<section class="gr-sheet mp-sheet"><div class="mp-page">
      ${pageIndex === 0 ? `${renderProtocolHeader(home, caption, date)}<h1>ВИТЯГ З ПРОТОКОЛУ</h1>
        <p class="mp-extract-source">${escapeHtml(typeLabel(item.meeting_type))} № ${escapeHtml(item.protocol_number || "")} ${escapeHtml(date)}</p>
        <h3 class="mp-section-title">ПОРЯДОК ДЕННИЙ</h3><ol class="mp-agenda-list">${selectedRows.map(row => `<li value="${row.index + 1}">${renderProtocolRichInline(row.q.subject || "", item, row.q)}</li>`).join("")}</ol>` : ""}
      ${rows.map(row => renderProtocolBlock(row, item)).join("")}
      ${pageIndex > 0 ? `<div class="mp-page-footer">${escapeHtml(caption)} ${escapeHtml(date)} (сторінка ${pageIndex + 1} із ${opts.totalPages})</div>` : ""}
    </div></section>`;
    const pages = paginateProtocolBlocks(blocks, (rows, pageIndex, offset, opts) => measureSheetFits(renderPage(rows, pageIndex, offset, Object.assign({ totalPages: 999 }, opts || {}))));
    return pages.map((page, i) => renderPage(page.rows, i, page.offset, { totalPages: pages.length })).join("");
  }

  async function showExtractChooser(id) {
    const item = findItem(id);
    if (!item) return;
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const questions = normalizeAgenda(item.agenda).map((q, index) => ({ q, index })).filter(row => row.q && row.q.subject);
    render(`<div class="gr-app mp-preview-app"><div class="od-preview-tools no-print"><button type="button" class="gr-btn" data-mp-back-to-protocol="${escapeHtml(item.id)}">Назад</button><strong>Оберіть питання для витягу з протоколу № ${escapeHtml(item.protocol_number || "")}</strong><button type="button" class="gr-btn" data-mp-extract-create>Створити витяг</button></div>
      <form class="mp-extract-chooser" data-mp-extract-form><label class="mp-extract-select-all"><input type="checkbox" data-mp-extract-all checked> Обрати всі питання</label>${questions.map(row => `<label class="mp-extract-option"><input type="checkbox" name="extract_question" value="${row.index}" checked><span>${row.index + 1}. ${renderProtocolRichInline(row.q.subject, item, row.q)}</span></label>`).join("") || "<p>У протоколі немає питань порядку денного.</p>"}</form></div>`);
    const form = document.querySelector("[data-mp-extract-form]");
    const all = form && form.querySelector("[data-mp-extract-all]");
    if (all) all.addEventListener("change", () => form.querySelectorAll('[name="extract_question"]').forEach(input => { input.checked = all.checked; }));
    const create = document.querySelector("[data-mp-extract-create]");
    if (create) create.addEventListener("click", async () => {
      const indexes = new Set(Array.from(form.querySelectorAll('[name="extract_question"]:checked')).map(input => Number(input.value)));
      const rows = questions.filter(row => indexes.has(row.index));
      if (!rows.length) { show("Оберіть хоча б одне питання", "err"); return; }
      const renderItem = Object.assign({}, item, { __askUnknownPlaceholders: true, placeholder_values: Object.assign({}, item.placeholder_values || {}) });
      await prepareUnknownProtocolPlaceholders(renderItem);
      showExtractPreview(renderItem, home, rows);
    });
  }

  function showExtractPreview(item, home, rows) {
    render(`<div class="gr-app mp-preview-app"><div class="od-preview-tools no-print">
      <button type="button" class="gr-btn" data-mp-extract-back="${escapeHtml(item.id)}">До вибору питань</button>
      <button type="button" class="gr-btn" data-mp-print>Друк</button><button type="button" class="gr-btn" data-mp-pdf>PDF</button>
      <button type="button" class="gr-btn" data-mp-extract-word>Word</button>
    </div><div class="gr-output mp-output">${renderExtractDoc(item, home, rows)}</div></div>`);
    const word = document.querySelector("[data-mp-extract-word]");
    if (word) word.addEventListener("click", () => downloadExtractWord(item, home, rows));
    const back = document.querySelector("[data-mp-extract-back]");
    if (back) back.addEventListener("click", () => showExtractChooser(back.dataset.mpExtractBack));
  }

  async function downloadExtractWord(item, home, rows) {
    if (!window.JSZip) { show("Не вдалося сформувати Word", "err"); return; }
    const homeName = home?.name || home?.org || item.home_code || "";
    const content = [docxP(homeName, { bold: true, size: 16, align: "center" }),
      docxP(`ВИТЯГ З ПРОТОКОЛУ № ${item.protocol_number || ""} ${item.protocol_date ? `від ${formatDate(item.protocol_date)}` : ""}`, { bold: true, size: 14, align: "center" }),
      docxP(typeLabel(item.meeting_type), { align: "center" }), docxP("ПОРЯДОК ДЕННИЙ", { bold: true, align: "center" }),
      rows.map(row => docxRichBlocks(`${row.index + 1}. ${row.q.subject || ""}`, item, row.q, { size: 13, align: "justify" })).join(""),
      docxP("ХІД ЗБОРІВ", { bold: true, size: 13, align: "center" }),
      rows.map(row => docxQuestion(row.q, row.index, item)).join("")].join("");
    const zip = new JSZip();
    zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
    zip.folder("_rels").file(".rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
    zip.folder("word").file("document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${content}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="720" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>`);
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    saveBlob(blob, `${filePart(homeName)}_${filePart(`extract_${item.protocol_number || ""}`)}.docx`);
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

  function render(html) {
    const container = ensureRenderContainer();
    if (container) container.innerHTML = html;
    bindEvents();
    if (window.GrCommon) {
      GrCommon.initPlaceholderPicker(container, currentProtocolPlaceholderCatalog);
      GrCommon.initPlaceholderHint(container, { names: ["discussion", "decision"] });
    }
    enhanceProtocolPreview(container);
    if (window.lucide && typeof window.lucide.createIcons === "function") window.lucide.createIcons();
  }

  function currentProtocolPlaceholderCatalog() {
    const form = document.querySelector("[data-mp-form]");
    if (!form || !window.GrCommon || !GrCommon.defaultPlaceholderCatalog) return [];
    const item = editorPayload(form);
    item.placeholder_values = placeholderSnapshot(item);
    const home = getHomeMeta(item.home_code);
    const base = GrCommon.defaultPlaceholderCatalog(home, null);
    const protocolItems = Object.entries(item.placeholder_values || {}).map(([key, value]) => ({
      label: String(value || key),
      token: `{${key}}`
    }));
    return base.concat(protocolItems);
  }

  function enhanceProtocolPreview(container) {
    if (!container || typeof GrCommon === "undefined") return;
    const output = container.querySelector(".mp-output");
    if (!output) return;
    Array.from(output.children).forEach((child, index) => {
      if (!child.classList || !child.classList.contains("gr-sheet")) return;
      const wrap = document.createElement("div");
      wrap.className = "gr-sheet-wrap";
      output.insertBefore(wrap, child);
      wrap.appendChild(child);
      wrap.insertAdjacentHTML("beforeend", GrCommon.renderPageActionsHtml(index));
    });
    GrCommon.renumberSheetActions(output);
    GrCommon.bindPageActions(output, () => GrCommon.renumberSheetActions(output));
  }

  async function downloadProtocolPdf() {
    if (typeof GrCommon === "undefined") return;
    const sheets = GrCommon.getSheetsFromContainer(document.querySelector(".mp-output"));
    await GrCommon.downloadPdfFromSheets(sheets, "protocol.pdf");
  }

  async function loadItems() {
    const codes = (homes || []).map(h => String(h.code));
    if (!codes.length) {
      state.items = [];
      return;
    }
    const { data, error } = await client
      .from(TABLE)
      .select("*")
      .in("home_code", codes)
      .order("protocol_date", { ascending: false });
    if (error) {
      console.error(error);
      show("Не вдалося завантажити протоколи", "err", 7000);
      state.items = [];
      return;
    }
    state.items = data || [];
  }

  async function loadQuestionTemplates() {
    const { data, error } = await client
      .from("meeting_question_templates")
      .select("id,label,types,subject,speaker,discussion,decision,sort_order,is_active,extra_fields")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("label", { ascending: true });
    if (error) {
      console.error(error);
      state.questionTemplates = [];
      show("Не вдалося завантажити шаблони питань порядку денного", "err", 7000);
      return;
    }
    state.questionTemplates = (data || []).map(row => ({
      id: row.id,
      label: row.label || row.id,
      types: Array.isArray(row.types) ? row.types : [],
      subject: row.subject || "",
      speaker: row.speaker || "",
      discussion: row.discussion || "",
      decision: row.decision || "",
      sort_order: Number(row.sort_order) || 1000,
      is_active: row.is_active !== false,
      extra_fields: row.extra_fields || {}
    }));
  }

  async function openMeetingProtocols(homeCodeParam) {
    state.homeCode = String(homeCodeParam || activeHomeCode || "");
    const current = getHomeByCode(state.homeCode);
    state.selectedHomeCodes = current ? [String(current.code)] : [];
    document.body.classList.add("files-mode");
    render(`<div class="gr-app mp-app"><div class="od-loading">Завантаження...</div></div>`);
    await loadQuestionTemplates();
    await loadItems();
    render(renderList());
  }

  function findItem(id) {
    return state.items.find(item => String(item.id) === String(id)) || null;
  }

  async function saveForm(options) {
    const form = document.querySelector("[data-mp-form]");
    if (!form) return null;
    const id = form.dataset.mpId || "";
    const payload = editorPayload(form);
    if (!canEditHome(payload.home_code)) {
      show("Немає прав на зміну протоколів цього будинку", "warn");
      return null;
    }
    if (!payload.protocol_number) payload.protocol_number = String(maxNumberForHome(payload.home_code, id) + 1);
    const previous = id ? findItem(id) : null;
    payload.placeholder_values = previous && !placeholderSnapshotNeedsRefresh(previous, payload)
      ? previous.placeholder_values
      : placeholderSnapshot(payload);
    payload.placeholder_values = Object.assign({}, payload.placeholder_values, {
      __meeting_kind: payload.meeting_kind || "regular"
    });
    delete payload.meeting_kind;
    const query = id
      ? client.from(TABLE).update(payload).eq("id", id).select("*").single()
      : client.from(TABLE).insert(payload).select("*").single();
    const { data, error } = await query;
    if (error) {
      console.error(error);
      show("Не вдалося зберегти протокол", "err", 7000);
      return null;
    }
    const idx = state.items.findIndex(item => item.id === data.id);
    if (idx >= 0) state.items[idx] = data;
    else state.items.unshift(data);
    if (!options || !options.keepEditor) render(renderList());
    return data;
  }

  async function showItem(idOrItem) {
    const item = typeof idOrItem === "object" ? idOrItem : findItem(idOrItem);
    if (!item) return;
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const renderItem = Object.assign({}, item, {
      __askUnknownPlaceholders: true,
      placeholder_values: Object.assign({}, item.placeholder_values || {})
    });
    await prepareUnknownProtocolPlaceholders(renderItem);
    const voters = participantRowsForPreview(item, collectVoters(home, item.vote_basis));
    render(`<div class="gr-app mp-preview-app">
      <div class="od-preview-tools no-print">
        <button type="button" class="gr-btn" data-mp-back>Назад</button>
        <button type="button" class="gr-btn" data-mp-print>Друк</button>
        <button type="button" class="gr-btn" data-mp-pdf>PDF</button>
        <button type="button" class="gr-btn" data-mp-word="${escapeHtml(item.id || "")}"><span>Word</span></button>
        ${item.meeting_type === "general" ? `<button type="button" class="gr-btn" data-mp-registration="${escapeHtml(item.id || "")}">Список реєстрації</button><button type="button" class="gr-btn" data-mp-voting="${escapeHtml(item.id || "")}">Лист голосування</button><button type="button" class="gr-btn" data-mp-polls="${escapeHtml(item.id || "")}">Листи опитування</button><button type="button" class="gr-btn" data-mp-notices="${escapeHtml(item.id || "")}">Повідомлення</button><button type="button" class="gr-btn" data-mp-notice-delivery="${escapeHtml(item.id || "")}">Список вручення</button><button type="button" class="gr-btn" data-mp-extract="${escapeHtml(item.id || "")}">Витяг</button>` : ""}
      </div>
      <div class="gr-output mp-output">${renderProtocolDoc(renderItem, home, voters)}</div>
    </div>`);
  }

  async function showRegistrationList(id) {
    const item = findItem(id);
    if (!item) return;
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const voters = participantRowsForPreview(item, collectVoters(home, item.vote_basis));
    const homeName = home?.name || home?.org || item.home_code || "";
    render(`<div class="gr-app mp-preview-app">
      <div class="od-preview-tools no-print"><button type="button" class="gr-btn" data-mp-back-to-protocol="${escapeHtml(item.id)}">Назад</button><button type="button" class="gr-btn" data-mp-print>Друк</button><button type="button" class="gr-btn" data-mp-pdf>PDF</button></div>
      <div class="gr-output mp-output">${renderRegistrationPages(home, homeName, voters, item)}</div>
    </div>`);
  }

  async function showVotingList(id) {
    const item = findItem(id);
    if (!item) return;
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const voters = participantRowsForPreview(item, collectVoters(home, item.vote_basis));
    const homeName = home?.name || home?.org || item.home_code || "";
    render(`<div class="gr-app mp-preview-app">
      <div class="od-preview-tools no-print"><button type="button" class="gr-btn" data-mp-back-to-protocol="${escapeHtml(item.id)}">Назад</button><button type="button" class="gr-btn" data-mp-print>Друк</button><button type="button" class="gr-btn" data-mp-pdf>PDF</button></div>
      <div class="gr-output mp-output">${renderVotingPages(home, homeName, voters, normalizeAgenda(item.agenda), item)}</div>
    </div>`);
  }

  async function showNoticeDeliveryList(id) {
    const item = findItem(id);
    if (!item) return;
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const voters = participantRowsForPreview(item, collectVoters(home, item.vote_basis));
    const homeName = home?.name || home?.org || item.home_code || "";
    render(`<div class="gr-app mp-preview-app">
      <div class="od-preview-tools no-print"><button type="button" class="gr-btn" data-mp-back-to-protocol="${escapeHtml(item.id)}">Назад</button><button type="button" class="gr-btn" data-mp-print>Друк</button><button type="button" class="gr-btn" data-mp-pdf>PDF</button></div>
      <div class="gr-output mp-output">${renderNoticeDeliveryPages(home, homeName, voters, item)}</div>
    </div>`);
  }

  async function showPollSheets(id) {
    const item = findItem(id);
    if (!item) return;
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const voters = participantRowsForPreview(item, collectVoters(home, item.vote_basis));
    const homeName = home?.name || home?.org || item.home_code || "";
    render(`<div class="gr-app mp-preview-app">
      <div class="od-preview-tools no-print"><button type="button" class="gr-btn" data-mp-back-to-protocol="${escapeHtml(item.id)}">Назад</button><button type="button" class="gr-btn" data-mp-print>Друк</button><button type="button" class="gr-btn" data-mp-pdf>PDF</button></div>
      <div class="gr-output mp-output">${renderPollPages(home, homeName, voters, normalizeAgenda(item.agenda), item)}</div>
    </div>`);
  }

  async function showMeetingNotices(id) {
    const item = findItem(id);
    if (!item) return;
    const homeData = await ensureHomeData(item.home_code);
    const home = Object.assign({}, homeData || {}, getHomeByCode(item.home_code) || {}, { code: item.home_code });
    const voters = participantRowsForPreview(item, collectVoters(home, item.vote_basis));
    const homeName = home?.name || home?.org || item.home_code || "";
    render(`<div class="gr-app mp-preview-app">
      <div class="od-preview-tools no-print"><button type="button" class="gr-btn" data-mp-back-to-protocol="${escapeHtml(item.id)}">Назад</button><button type="button" class="gr-btn" data-mp-print>Друк</button><button type="button" class="gr-btn" data-mp-pdf>PDF</button></div>
      <div class="gr-output mp-output">${renderMeetingNoticePages(home, homeName, voters, normalizeAgenda(item.agenda), item)}</div>
    </div>`);
  }

  async function deleteItem(id) {
    const item = findItem(id);
    if (!item || !canEditHome(item.home_code)) return;
    const ok = typeof showConfirmDialog === "function"
      ? await showConfirmDialog({ title: "Видалити протокол", message: `Видалити протокол № ${item.protocol_number || ""}?`, okText: "Видалити", cancelText: "Скасувати" })
      : confirm(`Видалити протокол № ${item.protocol_number || ""}?`);
    if (!ok) return;
    const { error } = await client.from(TABLE).delete().eq("id", id);
    if (error) {
      console.error(error);
      show("Не вдалося видалити протокол", "err");
      return;
    }
    state.items = state.items.filter(item => String(item.id) !== String(id));
    render(renderList());
  }

  function editItem(id) {
    const item = findItem(id);
    if (!item || !canEditHome(item.home_code)) return;
    render(renderEditor(item));
  }

  function copyItem(id) {
    const item = findItem(id);
    if (!item || !canEditHome(item.home_code)) return;
    render(renderEditor(Object.assign({}, item, {
      id: "",
      chair: defaultChair(item.home_code),
      location: defaultLocation(item.home_code),
      placeholder_values: {},
      protocol_date: todayIso(),
      protocol_number: String(maxNumberForHome(item.home_code) + 1)
    })));
  }

  function newItem() {
    render(renderEditor(null));
  }

  function bindHomeCombo(container) {
    if (typeof bindMultiHomePicker !== "function") return;
    bindMultiHomePicker({
      id: "mp-home-picker",
      getHomes: () => homes || [],
      getSelection: () => ({
        selectedCodes: state.selectedHomeCodes,
        allSelected: state.selectedHomeCodes.length === (homes || []).length
      }),
      setSelection: selectedCodes => { state.selectedHomeCodes = selectedCodes.slice(); },
      onChange: () => {
        const tbody = container.querySelector(".mp-table tbody");
        if (tbody) {
          tbody.innerHTML = renderRowsHtml();
          bindRowButtons(container);
          if (window.lucide) window.lucide.createIcons();
        }
      },
      placeholder: "Оберіть будинок...",
      allLabel: "(Всі)",
      searchPlaceholder: "Пошук будинку..."
    });
  }

  function bindRowButtons(container) {
    container.querySelectorAll("[data-mp-edit-row]").forEach(row => row.addEventListener("click", () => editItem(row.dataset.mpEditRow)));
    container.querySelectorAll("[data-mp-menu-toggle]").forEach(btn => btn.addEventListener("click", event => {
      event.stopPropagation();
      const menu = btn.closest(".od-action-menu");
      const wasOpen = menu && menu.classList.contains("is-open");
      container.querySelectorAll(".od-action-menu.is-open").forEach(open => open.classList.remove("is-open"));
      if (menu && !wasOpen) menu.classList.add("is-open");
    }));
    container.querySelectorAll("[data-mp-show]").forEach(btn => btn.addEventListener("click", event => {
      event.stopPropagation();
      showItem(btn.dataset.mpShow);
    }));
    container.querySelectorAll("[data-mp-word]").forEach(btn => btn.addEventListener("click", event => {
      event.stopPropagation();
      downloadProtocolWord(btn.dataset.mpWord);
    }));
    container.querySelectorAll("[data-mp-copy]").forEach(btn => btn.addEventListener("click", event => {
      event.stopPropagation();
      copyItem(btn.dataset.mpCopy);
    }));
    container.querySelectorAll("[data-mp-edit]").forEach(btn => btn.addEventListener("click", event => {
      event.stopPropagation();
      editItem(btn.dataset.mpEdit);
    }));
    container.querySelectorAll("[data-mp-delete]").forEach(btn => btn.addEventListener("click", event => {
      event.stopPropagation();
      deleteItem(btn.dataset.mpDelete);
    }));
  }

  function renumberQuestions() {
    document.querySelectorAll("[data-mp-question]").forEach((block, index) => {
      const title = block.querySelector(".mp-question-head strong");
      if (title) title.textContent = `Питання ${index + 1}`;
    });
  }

  function updateAddQuestionVisibility(container) {
    const root = container || getContainer();
    const questions = root?.querySelector("[data-mp-questions]");
    const add = root?.querySelector("[data-mp-add-question]");
    if (!questions || !add) return;
    add.style.display = questions.querySelectorAll("[data-mp-question]").length >= 10 ? "none" : "";
  }

  function refreshQuestionsUi(container) {
    renumberQuestions();
    updateAddQuestionVisibility(container);
  }

  function hasPlaceholder(value) {
    return /\{[^{}]+\}/.test(String(value || ""));
  }

  function questionFromBlock(block) {
    return {
      template_id: String(block?.querySelector('[name="template_id"]')?.value || "").trim(),
      repair_amount: String(block?.querySelector('[name="repair_amount"]')?.value || "").trim(),
      program_name: String(block?.querySelector('[name="program_name"]')?.value || "").trim(),
      subject: String(block?.querySelector('[name="subject"]')?.value || "").trim(),
      speaker: String(block?.querySelector('[name="speaker"]')?.value || "").trim(),
      discussion: String(block?.querySelector('[name="discussion"]')?.value || "").trim(),
      decision: String(block?.querySelector('[name="decision"]')?.value || "").trim()
    };
  }

  function previewItemFromForm(form) {
    if (!form) return {};
    const fd = new FormData(form);
    const participants = Array.from(form.querySelectorAll("[data-mp-participant]")).map(block => ({
      fio: String(block.querySelector('[name="participant_fio"]')?.value || "").trim()
    }));
    return {
      home_code: String(fd.get("home_code") || activeHomeCode || "").trim(),
      protocol_date: String(fd.get("protocol_date") || todayIso()).trim(),
      chair: String(fd.get("chair") || "").trim(),
      secretary: String(fd.get("secretary") || "").trim(),
      participants
    };
  }

  function updateQuestionPlaceholderPreview(block, form) {
    if (!block) return;
    const question = questionFromBlock(block);
    const item = previewItemFromForm(form || block.closest("form"));
    ["subject", "speaker", "discussion", "decision"].forEach(name => {
      const target = block.querySelector(`[data-mp-placeholder-preview="${name}"]`);
      if (!target) return;
      const raw = question[name] || "";
      if (!hasPlaceholder(raw)) {
        target.textContent = "";
        target.classList.remove("is-visible");
        return;
      }
      target.textContent = renderProtocolText(raw, item, question);
      target.classList.add("is-visible");
    });
  }

  function updateAllQuestionPlaceholderPreviews(container) {
    const form = container?.querySelector("[data-mp-form]");
    container?.querySelectorAll("[data-mp-question]").forEach(block => updateQuestionPlaceholderPreview(block, form));
  }

  function fillQuestionBlock(block, question) {
    if (!block || !question) return;
    const fields = {
      template_id: question.template_id || "",
      repair_amount: question.repair_amount || "",
      program_name: question.program_name || "",
      subject: question.subject || "",
      speaker: question.speaker || "",
      discussion: question.discussion || "",
      decision: question.decision || ""
    };
    Object.keys(fields).forEach(name => {
      const input = block.querySelector(`[name="${name}"]`);
      if (input) input.value = fields[name];
    });
    const amountField = block.querySelector(".mp-repair-amount-field");
    if (amountField) amountField.classList.toggle("is-hidden", !questionTemplateExtraField(question.template_id, "repair_amount"));
    const programField = block.querySelector(".mp-program-name-field");
    if (programField) programField.classList.toggle("is-hidden", !questionTemplateExtraField(question.template_id, "program_name"));
    const toggle = block.querySelector("[data-mp-template-toggle]");
    if (toggle) toggle.textContent = questionTemplateLabel(question.template_id || "");
    updateQuestionPlaceholderPreview(block, block.closest("form"));
  }

  function refreshQuestionTemplateOptions(container, meetingType) {
    container.querySelectorAll("[data-mp-template-options]").forEach(options => {
      const block = options.closest("[data-mp-question]");
      const filter = block?.querySelector("[data-mp-question-template-filter]")?.value || "";
      options.innerHTML = renderQuestionTemplateItems(meetingType || "general", filter);
    });
  }

  function renumberParticipants(container) {
    container.querySelectorAll("[data-mp-participant]").forEach((row, index) => {
      const cell = row.querySelector("td");
      if (cell) cell.textContent = String(index + 1);
    });
  }

  function rerenderParticipants(container, meetingType, rows) {
    const wrap = container.querySelector("[data-mp-participants-wrap]");
    if (!wrap) return;
    wrap.innerHTML = renderParticipantsEditor(meetingType, rows);
    if (window.lucide) window.lucide.createIcons();
  }

  function updateSecretaryVisibility(container, meetingType) {
    const field = container.querySelector(".mp-secretary-field");
    if (field) field.classList.toggle("is-hidden", meetingType === "board" || meetingType === "representatives");
  }

  function updateGeneralFieldsVisibility(container, meetingType) {
    container.querySelectorAll(".mp-general-only-field").forEach(field => {
      field.classList.toggle("is-hidden", meetingType !== "general");
    });
  }

  function updatePresentAreaVisibility(container) {
    const voteBasis = container.querySelector('[data-mp-form] [name="vote_basis"]')?.value || "apartment";
    const field = container.querySelector(".mp-present-area-field");
    if (field) field.classList.toggle("is-hidden", voteBasis !== "area");
  }

  function currentHomeCodeFromForm(container) {
    return container.querySelector('[data-mp-form] [name="home_code"]')?.value || defaultEditableHome();
  }

  function currentProtocolId(container) {
    return container.querySelector("[data-mp-form]")?.dataset.mpId || "";
  }

  function bindEvents() {
    const container = getContainer();
    if (!container) return;
    if (window.GrCommon && typeof GrCommon.bindAccountLinks === "function") {
      GrCommon.bindAccountLinks(container);
    }
    bindHomeCombo(container);
    bindRowButtons(container);
    const filter = container.querySelector("[data-mp-filter]");
    if (filter) filter.addEventListener("input", () => {
      state.filter = filter.value;
      const tbody = container.querySelector(".mp-table tbody");
      if (tbody) {
        tbody.innerHTML = renderRowsHtml();
        bindRowButtons(container);
        if (window.lucide) window.lucide.createIcons();
      }
    });
    const add = container.querySelector("[data-mp-new]");
    if (add) add.addEventListener("click", newItem);
    const back = container.querySelector("[data-mp-back], [data-mp-cancel]");
    if (back) back.addEventListener("click", () => render(renderList()));
    const save = container.querySelector("[data-mp-save]");
    if (save) save.addEventListener("click", () => saveForm());
    const showBtn = container.querySelector("[data-mp-editor-show]");
    if (showBtn) showBtn.addEventListener("click", async () => {
      const saved = await saveForm({ keepEditor: true });
      if (saved) await showItem(saved);
    });
    const wordBtn = container.querySelector("[data-mp-editor-word]");
    if (wordBtn) wordBtn.addEventListener("click", async () => {
      const saved = await saveForm({ keepEditor: true });
      if (saved) await downloadProtocolWord(saved);
    });
    const registrationBtn = container.querySelector("[data-mp-registration]");
    if (registrationBtn) registrationBtn.addEventListener("click", () => showRegistrationList(registrationBtn.dataset.mpRegistration));
    const extractBtn = container.querySelector("[data-mp-extract]");
    if (extractBtn) extractBtn.addEventListener("click", () => showExtractChooser(extractBtn.dataset.mpExtract));
    const votingBtn = container.querySelector("[data-mp-voting]");
    if (votingBtn) votingBtn.addEventListener("click", () => showVotingList(votingBtn.dataset.mpVoting));
    const pollsBtn = container.querySelector("[data-mp-polls]");
    if (pollsBtn) pollsBtn.addEventListener("click", () => showPollSheets(pollsBtn.dataset.mpPolls));
    const noticesBtn = container.querySelector("[data-mp-notices]");
    if (noticesBtn) noticesBtn.addEventListener("click", () => showMeetingNotices(noticesBtn.dataset.mpNotices));
    const noticeDeliveryBtn = container.querySelector("[data-mp-notice-delivery]");
    if (noticeDeliveryBtn) noticeDeliveryBtn.addEventListener("click", () => showNoticeDeliveryList(noticeDeliveryBtn.dataset.mpNoticeDelivery));
    const printBtn = container.querySelector("[data-mp-print]");
    if (printBtn) printBtn.addEventListener("click", () => {
      if (typeof GrCommon !== "undefined") GrCommon.printSheets(".mp-output");
      else window.print();
    });
    const pdfBtn = container.querySelector("[data-mp-pdf]");
    if (pdfBtn) pdfBtn.addEventListener("click", downloadProtocolPdf);
    const backToProtocol = container.querySelector("[data-mp-back-to-protocol]");
    if (backToProtocol) backToProtocol.addEventListener("click", () => showItem(backToProtocol.dataset.mpBackToProtocol));
    const homeSelect = container.querySelector('[data-mp-form] select[name="home_code"]');
    if (homeSelect) homeSelect.addEventListener("change", async () => {
      const input = container.querySelector('[name="protocol_number"]');
      if (input) input.value = String(maxNumberForHome(homeSelect.value, container.querySelector("[data-mp-form]")?.dataset.mpId || "") + 1);
      const chair = container.querySelector('[name="chair"]');
      if (chair && !chair.value.trim()) chair.value = defaultChair(homeSelect.value);
      const location = container.querySelector('[name="location"]');
      if (location && !location.value.trim()) location.value = defaultLocation(homeSelect.value);
      const meetingType = container.querySelector('[data-mp-form] select[name="meeting_type"]')?.value || "general";
      await ensureHomeData(homeSelect.value);
      rerenderParticipants(container, meetingType, defaultParticipants(homeSelect.value, meetingType, currentProtocolId(container)));
    });
    const typeSelect = container.querySelector('[data-mp-form] select[name="meeting_type"]');
    if (typeSelect) typeSelect.addEventListener("change", async () => {
      refreshQuestionTemplateOptions(container, typeSelect.value);
      updateSecretaryVisibility(container, typeSelect.value);
      updateGeneralFieldsVisibility(container, typeSelect.value);
      const homeCode = currentHomeCodeFromForm(container);
      await ensureHomeData(homeCode);
      rerenderParticipants(container, typeSelect.value, defaultParticipants(homeCode, typeSelect.value, currentProtocolId(container)));
      const notes = container.querySelector('[name="notes"]');
      if (notes && !notes.value.trim()) notes.value = defaultNotes(homeCode, typeSelect.value, currentProtocolId(container));
    });
    const voteBasisSelect = container.querySelector('[data-mp-form] select[name="vote_basis"]');
    if (voteBasisSelect) voteBasisSelect.addEventListener("change", () => updatePresentAreaVisibility(container));
    const participantWrap = container.querySelector("[data-mp-participants-wrap]");
    if (participantWrap) {
      participantWrap.addEventListener("click", event => {
        const remove = event.target.closest("[data-mp-remove-participant]");
        if (remove) {
          remove.closest("[data-mp-participant]")?.remove();
          renumberParticipants(participantWrap);
          return;
        }
        const addParticipant = event.target.closest("[data-mp-add-participant]");
        if (!addParticipant) return;
        const block = addParticipant.closest("[data-mp-participants]");
        const meetingType = block?.dataset.mpParticipantsType || "representatives";
        const tbody = block?.querySelector("tbody");
        if (!tbody) return;
        const index = tbody.querySelectorAll("[data-mp-participant]").length;
        tbody.insertAdjacentHTML("beforeend", renderParticipantRow({}, meetingType, index));
        if (window.lucide) window.lucide.createIcons();
      });
    }
    const questions = container.querySelector("[data-mp-questions]");
    const addQuestion = container.querySelector("[data-mp-add-question]");
    if (addQuestion && questions) addQuestion.addEventListener("click", () => {
      if (questions.querySelectorAll("[data-mp-question]").length >= 10) return;
      const meetingType = container.querySelector('[data-mp-form] select[name="meeting_type"]')?.value || "general";
      questions.insertAdjacentHTML("beforeend", renderAgendaEditor([{ subject: "", speaker: "", discussion: "", decision: "" }], meetingType));
      refreshQuestionsUi(container);
      updateAllQuestionPlaceholderPreviews(container);
      if (window.lucide) window.lucide.createIcons();
    });
    if (questions) {
      questions.addEventListener("click", event => {
        const toggle = event.target.closest("[data-mp-template-toggle]");
        if (toggle) {
          event.stopPropagation();
          const combo = toggle.closest("[data-mp-template-combo]");
          const wasOpen = combo && combo.classList.contains("is-open");
          questions.querySelectorAll("[data-mp-template-combo].is-open").forEach(open => open.classList.remove("is-open"));
          if (combo && !wasOpen) {
            combo.classList.add("is-open");
            combo.querySelector("[data-mp-question-template-filter]")?.focus();
          }
          return;
        }
        const option = event.target.closest("[data-mp-question-template-option]");
        if (option) {
          event.stopPropagation();
          const block = option.closest("[data-mp-question]");
          const form = container.querySelector("[data-mp-form]");
          const meetingType = form?.querySelector('[name="meeting_type"]')?.value || "general";
          const question = buildQuestionFromTemplate(option.dataset.mpQuestionTemplateOption, meetingType);
          fillQuestionBlock(block, question);
          updateQuestionPlaceholderPreview(block, form);
          option.closest("[data-mp-template-combo]")?.classList.remove("is-open");
          return;
        }
        const remove = event.target.closest("[data-mp-remove-question]");
        if (!remove) {
          const up = event.target.closest("[data-mp-question-up]");
          const down = event.target.closest("[data-mp-question-down]");
          const moveBtn = up || down;
          if (!moveBtn) return;
          event.preventDefault();
          const block = moveBtn.closest("[data-mp-question]");
          if (!block) return;
          if (up && block.previousElementSibling) questions.insertBefore(block, block.previousElementSibling);
          if (down && block.nextElementSibling) questions.insertBefore(block.nextElementSibling, block);
          refreshQuestionsUi(container);
          updateAllQuestionPlaceholderPreviews(container);
          return;
        }
        remove.closest("[data-mp-question]")?.remove();
        refreshQuestionsUi(container);
      });
      questions.addEventListener("input", event => {
        const filter = event.target.closest("[data-mp-question-template-filter]");
        if (filter) {
          const block = filter.closest("[data-mp-question]");
          const options = block?.querySelector("[data-mp-template-options]");
          if (!options) return;
          const meetingType = container.querySelector('[data-mp-form] select[name="meeting_type"]')?.value || "general";
          options.innerHTML = renderQuestionTemplateItems(meetingType, filter.value);
          return;
        }
        const block = event.target.closest("[data-mp-question]");
        if (block) updateQuestionPlaceholderPreview(block, container.querySelector("[data-mp-form]"));
      });
    }
    const form = container.querySelector("[data-mp-form]");
    if (form) {
      form.addEventListener("input", event => {
        if (event.target.closest("[data-mp-question]")) return;
        if (event.target.matches('[name="home_code"], [name="protocol_date"], [name="chair"], [name="secretary"], [name="participant_fio"]')) {
          updateAllQuestionPlaceholderPreviews(container);
        }
      });
      form.addEventListener("change", event => {
        if (event.target.matches('[name="home_code"], [name="protocol_date"], [name="meeting_type"], [name="chair"], [name="secretary"], [name="participant_fio"]')) {
          updateAllQuestionPlaceholderPreviews(container);
        }
      });
      updateAllQuestionPlaceholderPreviews(container);
      updatePresentAreaVisibility(container);
    }
    refreshQuestionsUi(container);
  }

  document.addEventListener("click", function () {
    document.querySelectorAll(".od-action-menu.is-open").forEach(menu => menu.classList.remove("is-open"));
    document.querySelectorAll("[data-mp-template-combo].is-open").forEach(combo => combo.classList.remove("is-open"));
  });

  window.openMeetingProtocols = openMeetingProtocols;
})();
