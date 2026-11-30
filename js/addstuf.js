var isTableFocused = false; // Флаг состояния таблицы
var originalParentTable = null; // Оригинальный родитель для таблицы

var originalParentHeader = null; // Оригинальный родитель для элемента с id="header"
var originalSiblings = []; // Сохраняем другие элементы страницы
var residentInstallPromptEvent = null;

window.addEventListener("beforeinstallprompt", function (event) {
  residentInstallPromptEvent = event;
  event.preventDefault();
});



function handleHeaderClick(event) {
  var table = event.target.closest("table"); // Находим ближайшую таблицу
  if (!table) return;
  var body = document.body;
  if (!isTableFocused) {
    var _document$querySelect, _document$getElementB;
    // Сохраняем оригинальные родительские элементы и соседние элементы
    originalParentTable = table.parentElement;

    originalParentHeader =
      (_document$getElementB = document.getElementById("header")) === null ||
      _document$getElementB === void 0
        ? void 0
        : _document$getElementB.parentElement;
    originalSiblings = Array.from(body.children);

    // Получаем элементы с классом "balance-info" и с id="header"
    //var balanceInfo = document.querySelector(".balance-info");
    var header = document.getElementById("header");
    var settingsModal = document.getElementById("settings-modal");
    // Скрываем всё, кроме таблицы, элементов с классом "balance-info" и с id="header"
    originalSiblings.forEach(function (el) {
      if (el !== table && el !== header && el !== settingsModal) {
        el.style.display = "none";
      }
    });

document.querySelectorAll("button").forEach(function (btn) {
  btn.style.display = "none";
});
    // Создаём обёртку для центрирования
    var wrapper = document.createElement("div");
    wrapper.id = "tableWrapper";

    // Применяем стили обёртки
    Object.assign(wrapper.style, {
      position: "fixed",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      background: "white",
      boxShadow: "0px 0px 10px rgba(0,0,0,0.2)",
      padding: "20px",
      borderRadius: "10px",
      maxWidth: "80vw",
      // Устанавливаем максимальную ширину
      maxHeight: "100vh",
      overflow: "auto"
    });

    // Вставляем таблицу в обёртку
    if (header) wrapper.appendChild(header); // Добавляем элемент с id="header"
    //if (balanceInfo) wrapper.appendChild(balanceInfo); // Добавляем элемент с классом "balance-info"
    wrapper.appendChild(table);
    body.appendChild(wrapper);
    showMessage("Для возврата щелкните мышью по заголовку таблицы");
setTimeout(() => {
  document.addEventListener("click", handleOutsideClick);
}, 0);

    isTableFocused = true;
  } 
}

function handleOutsideClick(event) {
  //var table = event.target.closest("table"); // Находим ближайшую таблицу

var tables = document.querySelectorAll('table#main');
var table = null;

tables.forEach(function(t) {
  if (!table && t.offsetParent !== null) { // таблица видимая
    table = t;
  }
});


  if (!table) return;
  var body = document.body;

  if (isTableFocused){
    var _document$getElementB2;
    var settingsModal = document.getElementById("settings-modal");

    // Восстанавливаем элементы
    originalSiblings.forEach(function (el) {
      if (el !== settingsModal) return (el.style.display = "");
    });
// Показываем все button внутри таблицы
document.querySelectorAll("button").forEach(function (btn) {
   btn.style.display = "";
});
document.getElementById("message").style.display='none';
    // Возвращаем таблицу и элементы обратно в их исходные родительские элементы
    if (originalParentTable) originalParentTable.appendChild(table);
    if (originalParentHeader)
      originalParentHeader.insertBefore(
        document.getElementById("header"),
        originalParentHeader.firstChild
      );

    // Удаляем обёртку
    (_document$getElementB2 = document.getElementById("tableWrapper")) ===
      null ||
      _document$getElementB2 === void 0 ||
      _document$getElementB2.remove();
    isTableFocused = false;
  document.removeEventListener("click", handleOutsideClick);

  }
}

function isUserAuthenticated() {
  return document.body.classList.contains("authenticated");
}

function getPageBaseUrl() {
  const base = new URL(window.location.href);
  base.search = "";
  base.hash = "";
  return base.toString();
}

function getMonthNameByCase(month, monthCase) {
  const idx = Math.max(1, Math.min(12, Number(month) || 1)) - 1;
  const names = {
    gen: [
      "січня", "лютого", "березня", "квітня", "травня", "червня",
      "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"
    ],
    loc: [
      "січні", "лютому", "березні", "квітні", "травні", "червні",
      "липні", "серпні", "вересні", "жовтні", "листопаді", "грудні"
    ]
  };
  return (names[monthCase] || names.gen)[idx];
}

function getTarifUnitPhrase(formula) {
  const f = String(formula || "").trim().toUpperCase();
  if (f === "SQR") return "за 1 м².";
  if (f === "PERS") return "з 1 мешканця.";
  return "";
}

function formatTarifMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return n.toFixedWithComma();
}

function hasTargetContributionPhrase(text) {
  return /ц[іїиieе]л[\s\S]{0,32}в(?:нес|знос)/i.test(String(text || ""));
}

function getPrevMonthTransactions(accountData, year, month) {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return null;
  const prevYear = m > 1 ? y : y - 1;
  const prevMonth = m > 1 ? m - 1 : 12;
  return ((accountData[String(prevYear)] || {})[String(prevMonth)] || null);
}

function pickBestTarifRowsForService(serviceRows, serviceId, currentCharge, accountMeta) {
  if (!Array.isArray(serviceRows) || serviceRows.length <= 1) return serviceRows || [];

  const area = Number((accountMeta && accountMeta.pl) || 0);
  const persons = Number((accountMeta && accountMeta.pers) || 0);
  const charge = Number(currentCharge);
  if (!Number.isFinite(charge)) return serviceRows;

  const candidates = [];
  serviceRows.forEach(function (row, idx) {
    const formula = String(row && row.formula || "").trim().toUpperCase();
    const tarif = Number(row && row.tarif);
    if (!Number.isFinite(tarif) || tarif === -1) return;
    let factor = NaN;
    if (formula === "SQR" && area > 0) factor = area;
    if (formula === "PERS" && persons > 0) factor = persons;
    if (!Number.isFinite(factor)) return;
    const expected = tarif * factor;
    const diff = Math.abs(expected - charge);
    const factTarif = charge / factor;
    const diffPerUnit = Math.abs(factTarif - tarif);
    candidates.push({
      row: row,
      diff: diff,
      diffPerUnit: diffPerUnit,
      idx: idx,
      formula: formula,
      factor: factor,
      tarif: tarif
    });
  });

  if (!candidates.length) return serviceRows;

  // If multiple tariff rows from one month really compose one combined charge,
  // show one summarized tariff line instead of dumping all components.
  const groups = {};
  candidates.forEach(function (c) {
    const key = `${c.formula}|${c.factor}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(c);
  });

  for (const key in groups) {
    const group = groups[key] || [];
    if (group.length <= 1) continue;
    const factor = Number(group[0].factor);
    const sumTarif = group.reduce(function (s, c) { return s + (Number(c.tarif) || 0); }, 0);
    if (!Number.isFinite(sumTarif) || !Number.isFinite(factor) || factor <= 0) continue;
    const expectedSum = sumTarif * factor;
    const diffSum = Math.abs(expectedSum - charge);
    const diffPerUnitSum = Math.abs((charge / factor) - sumTarif);
    if (diffSum <= 0.02 || diffPerUnitSum <= 0.01 + 1e-9) {
      const base = group.slice().sort(function (a, b) { return a.idx - b.idx; })[0].row;
      const merged = Object.assign({}, base, { tarif: Number(sumTarif.toFixed(4)) });
      return [merged];
    }
  }

  candidates.sort(function (a, b) {
    return a.diffPerUnit - b.diffPerUnit;
  });

  const best = candidates[0];
  const second = candidates[1];
  if (best && best.diffPerUnit <= 0.01 + 1e-9) {
    return [best.row];
  }

  if (best && !second) {
    return [best.row];
  }

  // Fallback for rounded area/persons or minor legacy posting drift:
  // when one candidate is clearly closer than the next one, use it.
  if (best && second && best.diffPerUnit * 2 <= second.diffPerUnit) {
    return [best.row];
  }

  return serviceRows;
}

function getTarifRowsByService(source, y, m, monthTransactions, isResidentMode, residentHistoryStartMonth) {
  const byService = {};
  const pushRow = function (serviceId, row) {
    const sid = String(serviceId || "").trim();
    if (!sid || !row || typeof row !== "object") return;
    if (!byService[sid]) byService[sid] = [];
    byService[sid].push(row);
  };
  const residentStartMonth = normalizeResidentHistoryStartMonth(residentHistoryStartMonth);
  const periodKey = Number(y) * 12 + Number(m);
  // Resident mode: for the first visible history month use latest tariff rows
  // (<= HistStart) for services that are actually charged in that month.
  if (isResidentMode && periodKey === residentStartMonth) {
    const chargedServices = Object.keys(monthTransactions || {}).filter(function (serviceId) {
      const sid = String(serviceId || "").trim();
      if (!sid) return false;
      return Number((monthTransactions && monthTransactions[sid]) || 0) !== 0;
    });
    const chargedSet = new Set(chargedServices.map(function (serviceId) {
      return String(serviceId || "").trim();
    }));
    // Fallback for accounts where service 7 is merged into service 1 in month data.
    // If the start month has service 1 but no explicit service 7 key, still include service 7
    // when tariff settings for service 7 exist on/before the first visible history month.
    if (chargedSet.has("1") && !chargedSet.has("7")) {
      const hasService7Tarif = source.some(function (row) {
        if (!row || typeof row !== "object") return false;
        if (String(row.us || "").trim() !== "7") return false;
        const ry = Number(row.year);
        const rm = Number(row.month);
        if (!Number.isFinite(ry) || !Number.isFinite(rm)) return false;
        return ry < y || (ry === y && rm <= m);
      });
      if (hasService7Tarif) {
        chargedSet.add("7");
      }
    }
    chargedServices.forEach(function (serviceId) {
      const sid = String(serviceId);
      const rowsForService = source.filter(function (row) {
        if (!row || typeof row !== "object") return false;
        if (String(row.us || "").trim() !== sid) return false;
        const ry = Number(row.year);
        const rm = Number(row.month);
        if (!Number.isFinite(ry) || !Number.isFinite(rm)) return false;
        return ry < y || (ry === y && rm <= m);
      });
      if (!rowsForService.length) return;
      let latestPeriodKey = -Infinity;
      rowsForService.forEach(function (row) {
        const periodKey = Number(row.year) * 12 + Number(row.month);
        if (Number.isFinite(periodKey) && periodKey > latestPeriodKey) latestPeriodKey = periodKey;
      });
      rowsForService.forEach(function (row) {
        const periodKey = Number(row.year) * 12 + Number(row.month);
        if (periodKey === latestPeriodKey) pushRow(sid, row);
      });
    });
    if (chargedSet.has("7") && !byService["7"]) {
      const rowsForService7 = source.filter(function (row) {
        if (!row || typeof row !== "object") return false;
        if (String(row.us || "").trim() !== "7") return false;
        const ry = Number(row.year);
        const rm = Number(row.month);
        if (!Number.isFinite(ry) || !Number.isFinite(rm)) return false;
        return ry < y || (ry === y && rm <= m);
      });
      if (rowsForService7.length) {
        let latestPeriodKey7 = -Infinity;
        rowsForService7.forEach(function (row) {
          const periodKey = Number(row.year) * 12 + Number(row.month);
          if (Number.isFinite(periodKey) && periodKey > latestPeriodKey7) latestPeriodKey7 = periodKey;
        });
        rowsForService7.forEach(function (row) {
          const periodKey = Number(row.year) * 12 + Number(row.month);
          if (periodKey === latestPeriodKey7) pushRow("7", row);
        });
      }
    }
    return byService;
  }
  const monthRows = source.filter(function (row) {
    return row && typeof row === "object" && Number(row.year) === y && Number(row.month) === m;
  });
  monthRows.forEach(function (row) {
    pushRow(row.us, row);
  });
  return byService;
}
function buildTarifMonthNotes(year, month, monthTransactions, prevMonthTransactions, accountMeta, isResidentMode, residentHistoryStartMonth, serviceFilter) {
  const source = Array.isArray(tarifs)
    ? tarifs
    : (tarifs && typeof tarifs === "object" ? Object.values(tarifs) : []);
  if (!source.length) return [];
  const y = Number(year);
  const m = Number(month);
  const out = [];
  const startMonthInt = normalizeResidentHistoryStartMonth(residentHistoryStartMonth);
  const isResidentStartMonth = !!isResidentMode && (y * 12 + m) === startMonthInt;
  const byService = getTarifRowsByService(source, y, m, monthTransactions, isResidentMode, startMonthInt);
  if (!Object.keys(byService).length) return out;
  Object.keys(byService).forEach(function (serviceId) {
    const sid = String(serviceId || "").trim();
    if (serviceFilter && !serviceFilter.has(sid)) return;
    const serviceRows = byService[serviceId];
    const serviceName = String((us && us[serviceId]) || "").trim();
    const currentCharge = Number((monthTransactions && monthTransactions[serviceId]) || 0);
    const previousCharge = Number((prevMonthTransactions && prevMonthTransactions[serviceId]) || 0);
    if (serviceId === "10") {
      const targetCharge = Number((monthTransactions && monthTransactions[10]) || 0);
      if (!(targetCharge > 0)) return;
      serviceRows.forEach(function (row) {
        const rowYear = Number(row.year) || y;
        const rowMonth = Number(row.month) || m;
        const rowMonthLoc = getMonthNameByCase(rowMonth, "loc");
        const noteText = String(row.note || "").trim().replace(/\s+/g, " ");
        const unitPhrase = getTarifUnitPhrase(row.formula);
        const tariffNum = Number(row.tarif);
        const hasTariff = Number.isFinite(tariffNum) && tariffNum !== -1;
        const showTariffAmount = hasTariff && tariffNum !== 0 && tariffNum !== 1;
        const tariffText = hasTariff ? formatTarifMoney(tariffNum) : "";
        const noteHasTargetPhrase = hasTargetContributionPhrase(noteText);
        let text = `\u0412 ${rowMonthLoc} ${rowYear} \u0440. \u0431\u0443\u043B\u043E \u043D\u0430\u0440\u0430\u0445\u043E\u0432\u0430\u043D\u043E`;
        if (noteText) {
          text += noteHasTargetPhrase ? ` ${noteText}` : ` \u0446\u0456\u043B\u044C\u043E\u0432\u0438\u0439 \u0432\u043D\u0435\u0441\u043E\u043A \u043D\u0430 ${noteText}`;
        } else {
          text += " \u0446\u0456\u043B\u044C\u043E\u0432\u0438\u0439 \u0432\u043D\u0435\u0441\u043E\u043A";
        }
        if (showTariffAmount) text += ` \u0432 \u0440\u043E\u0437\u043C\u0456\u0440\u0456 ${tariffText} \u0433\u0440\u043D`;
        if (unitPhrase) text += ` ${unitPhrase}`;
        out.push(/[.!?…]\s*$/.test(text) ? text : text + ".");
      });
      return;
    }
    if (currentCharge === 0) return;
    if (!isResidentStartMonth && currentCharge === previousCharge) return;
    const rowsForOutput = pickBestTarifRowsForService(serviceRows, serviceId, currentCharge, accountMeta);
    rowsForOutput.forEach(function (row) {
      const rowYear = Number(row.year) || y;
      const rowMonth = Number(row.month) || m;
      const rowMonthGen = getMonthNameByCase(rowMonth, "gen");
      const unitPhrase = getTarifUnitPhrase(row.formula);
      const tariffNum = Number(row.tarif);
      const hasTariff = Number.isFinite(tariffNum) && tariffNum !== -1;
      const showTariffAmount = hasTariff && tariffNum !== 0 && tariffNum !== 1;
      const tariffText = hasTariff ? formatTarifMoney(tariffNum) : "";
      if (!unitPhrase || !showTariffAmount) return;
      const title = serviceName || "\u0432\u043D\u0435\u0441\u043E\u043A";
      out.push(`\u0417 1 ${rowMonthGen} ${rowYear} \u0440. \u0432\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E ${title} \u0432 \u0440\u043E\u0437\u043C\u0456\u0440\u0456 ${tariffText} \u0433\u0440\u043D ${unitPhrase}`);
    });
  });
  return out;
}

function buildTarifNoteRows(notes, colSpan, isCurrentMonth) {
  if (!Array.isArray(notes) || !notes.length || !colSpan) return [];
  const row = document.createElement("tr");
  row.className = "tarif-note-row";
  if (isCurrentMonth) row.classList.add("grey");

  const cell = document.createElement("td");
  cell.colSpan = colSpan;
  cell.className = "tarif-note-cell";
  cell.innerHTML = notes
    .map(function (text) {
      return `<div class="tarif-note-line">• ${String(text || "").trim()}</div>`;
    })
    .join("");

  row.appendChild(cell);
  return [row];
}

function buildTarifSummaryBlock(notes) {
  if (!Array.isArray(notes) || !notes.length) return null;
  const block = document.createElement("div");
  block.className = "tarif-summary-tail";
  block.innerHTML = notes.map(function (text) {
    return `<div class="tarif-note-line">• ${String(text || "").trim()}</div>`;
  }).join("");
  return block;
}

function findLatestNonZeroChargeForService(yearData, serviceId) {
  const months = Object.keys(yearData || {})
    .map(function (monthKey) { return Number(monthKey); })
    .filter(function (monthNum) { return Number.isFinite(monthNum) && monthNum >= 1 && monthNum <= 12; })
    .sort(function (a, b) { return b - a; });

  for (let i = 0; i < months.length; i += 1) {
    const monthNum = months[i];
    const monthTx = (yearData && yearData[String(monthNum)]) || {};
    const charge = Number((monthTx && monthTx[String(serviceId)]) || 0);
    if (Math.abs(charge) > 0.005) {
      return { month: monthNum, charge: charge };
    }
  }

  return null;
}

function buildLatestTarifSummaryNotesForYear(year, yearData, services, accountMeta) {
  const source = Array.isArray(tarifs)
    ? tarifs
    : (tarifs && typeof tarifs === "object" ? Object.values(tarifs) : []);
  if (!source.length) return [];

  const y = Number(year);
  const months = Object.keys(yearData || {})
    .map(function (monthKey) { return Number(monthKey); })
    .filter(function (monthNum) { return Number.isFinite(monthNum) && monthNum >= 1 && monthNum <= 12; })
    .sort(function (a, b) { return b - a; });
  if (!months.length) return [];

  const latestMonth = months[0];
  const latestPeriodKey = y * 12 + latestMonth;
  const serviceIds = Array.from(services || []).filter(function (serviceId) {
    const sid = String(serviceId || "").trim();
    return sid && sid !== "10";
  });

  const out = [];
  serviceIds.forEach(function (serviceId) {
    const sid = String(serviceId);
    const chargeInfo = findLatestNonZeroChargeForService(yearData, sid);
    if (!chargeInfo) return;

    const rowsForService = source.filter(function (row) {
      if (!row || typeof row !== "object") return false;
      if (String(row.us || "").trim() !== sid) return false;
      const rowYear = Number(row.year);
      const rowMonth = Number(row.month);
      if (!Number.isFinite(rowYear) || !Number.isFinite(rowMonth)) return false;
      const rowPeriodKey = rowYear * 12 + rowMonth;
      return rowPeriodKey <= latestPeriodKey;
    });
    if (!rowsForService.length) return;

    let latestTarifPeriodKey = -Infinity;
    rowsForService.forEach(function (row) {
      const rowPeriodKey = Number(row.year) * 12 + Number(row.month);
      if (Number.isFinite(rowPeriodKey) && rowPeriodKey > latestTarifPeriodKey) latestTarifPeriodKey = rowPeriodKey;
    });

    const latestRows = rowsForService.filter(function (row) {
      const rowPeriodKey = Number(row.year) * 12 + Number(row.month);
      return rowPeriodKey === latestTarifPeriodKey;
    });
    if (!latestRows.length) return;

    const chosenRows = pickBestTarifRowsForService(latestRows, sid, chargeInfo.charge, accountMeta);
    const serviceName = String((us && us[sid]) || "").trim() || "\u0432\u043D\u0435\u0441\u043E\u043A";

    chosenRows.forEach(function (row) {
      const formula = String(row && row.formula || "").trim().toUpperCase();
      if (formula !== "SQR" && formula !== "PERS") return;

      const tariffNum = Number(row.tarif);
      const hasTariff = Number.isFinite(tariffNum) && tariffNum !== -1;
      const showTariffAmount = hasTariff && tariffNum !== 0 && tariffNum !== 1;
      if (!showTariffAmount) return;

      const rowYear = Number(row.year);
      const rowMonth = Number(row.month);
      const rowMonthGen = getMonthNameByCase(rowMonth, "gen");
      const unitPhrase = getTarifUnitPhrase(formula);
      const tariffText = formatTarifMoney(tariffNum);

      out.push(`\u0417 1 ${rowMonthGen} ${rowYear} \u0440. \u0432\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E ${serviceName} \u0432 \u0440\u043E\u0437\u043C\u0456\u0440\u0456 ${tariffText} \u0433\u0440\u043D ${unitPhrase}`);
    });
  });

  return out;
}

function buildPrivat24PayUrl(homeToken, personalAccount) {
  const token = String(homeToken || "").trim();
  const account = String(personalAccount || "").trim();
  if (!token || !account || Number(account) <= 0) return "";
  const payload = JSON.stringify({
    token: token,
    personalAccount: account
  });
  return `https://next.privat24.ua/payments/form/${encodeURIComponent(payload)}`;
}

async function buildResidentCabinetUrl(accountId) {
  const homeCode = String(getParam("homeCode") || "");
  const params = new URLSearchParams();

  try {
    if (window.client && typeof client.rpc === "function" && homeCode && accountId) {
      const { data, error } = await client.rpc("resident_token_make", {
        p_okpo: homeCode,
        p_account_id: String(accountId)
      });
      if (!error && data) {
        const rawToken = data && typeof data === "object" ? data.token : data;
        const token = rawToken == null ? "" : String(rawToken).trim();
        if (!token) return "";
        params.set("rt", token);
        return `${getPageBaseUrl()}?${params.toString()}`;
      }
    }
  } catch (e) {
    return "";
  }

  return "";
}

async function copyTextPortable(text) {
  if (!text) return false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // fallback below
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-9999px";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, area.value.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (e) {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

function getResidentAccessShareUrl() {
  try {
    const current = new URL(window.location.href);
    const token = (current.searchParams.get("rt") || "").trim();
    if (token) {
      const clean = new URL(getPageBaseUrl());
      clean.searchParams.set("rt", token);
      return clean.toString();
    }
  } catch (e) {
    // fallback below
  }
  return window.location.href;
}

function setResidentSaveButtonSuccess() {
  const button = document.getElementById("residentSaveAccessBtn");
  if (!button) return;
  const textEl = button.querySelector("span:last-child") || button;
  const original = button.dataset.originalText || "Зберегти доступ";
  button.dataset.originalText = original;
  textEl.textContent = "✓ Доступ збережено";
  window.clearTimeout(button._residentSaveTimer);
  button._residentSaveTimer = window.setTimeout(function () {
    textEl.textContent = original;
  }, 2200);
}

function showResidentManualCopy(container, url) {
  const target = container ? container.querySelector(".resident-save-access-manual") : null;
  if (!target) return;
  target.hidden = false;
  const input = target.querySelector("input");
  if (input) {
    input.value = url;
    input.focus();
    input.select();
  }
}

function closeResidentSaveAccessPanel() {
  const overlay = document.querySelector(".resident-save-access-overlay");
  if (overlay) overlay.remove();
  document.removeEventListener("keydown", handleResidentSaveAccessKeydown);
}

function handleResidentSaveAccessKeydown(event) {
  if (event.key === "Escape") closeResidentSaveAccessPanel();
}

function bindResidentSaveAccessButton() {
  const button = document.getElementById("residentSaveAccessBtn");
  if (!button || button.dataset.bound === "1") return;
  button.dataset.bound = "1";
  button.addEventListener("click", function () {
    openResidentSaveAccessPanel();
  });
}

function openResidentSaveAccessPanel() {
  closeResidentSaveAccessPanel();

  const url = getResidentAccessShareUrl();
  const overlay = document.createElement("div");
  overlay.className = "resident-save-access-overlay";
  overlay.setAttribute("role", "presentation");

  const panel = document.createElement("section");
  panel.className = "resident-save-access-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "resident-save-access-title");

  const installHtml = residentInstallPromptEvent
    ? '<button type="button" class="resident-save-access-action" data-action="install"><span class="resident-save-access-action-icon" aria-hidden="true" data-lucide="smartphone"></span><span>Додати на головний екран</span></button>'
    : '<p class="resident-save-access-hint">На комп’ютері можна додати сторінку в закладки клавішами Ctrl+D.<br><br>На телефоні відкрийте меню браузера та оберіть:<br>«Додати на головний екран» або «Додати в закладки».</p>';
  const shareHtml = navigator.share
    ? '<button type="button" class="resident-save-access-action" data-action="share"><span class="resident-save-access-action-icon" aria-hidden="true" data-lucide="share-2"></span><span>Поділитися</span></button>'
    : "";

  panel.innerHTML = `
    <button type="button" class="resident-save-access-close" aria-label="Закрити">×</button>
    <h3 id="resident-save-access-title">Збережіть доступ до кабінету</h3>
    <p>Це індивідуальне посилання на ваш особовий рахунок.<br>Збережіть його, щоб наступного разу швидко відкрити кабінет.</p>
    <p class="resident-save-access-warning">Не передавайте це посилання стороннім особам.</p>
    <div class="resident-save-access-actions">
      <button type="button" class="resident-save-access-action" data-action="copy"><span class="resident-save-access-action-icon" aria-hidden="true" data-lucide="copy"></span><span>Скопіювати посилання</span></button>
      ${shareHtml}
      ${installHtml}
    </div>
    <div class="resident-save-access-manual" hidden>
      <div>Скопіюйте посилання вручну:</div>
      <input type="text" readonly value="${escapeHtml(url)}">
    </div>
  `;

  panel.addEventListener("click", async function (event) {
    const closeBtn = event.target.closest(".resident-save-access-close");
    if (closeBtn) {
      closeResidentSaveAccessPanel();
      return;
    }

    const actionBtn = event.target.closest(".resident-save-access-action");
    if (!actionBtn) return;
    const action = actionBtn.dataset.action || "";

    if (action === "copy") {
      const copied = await copyTextPortable(url);
      if (copied) {
        showMessage("Посилання скопійовано. Збережіть його у зручному місці.");
        setResidentSaveButtonSuccess();
      } else {
        showResidentManualCopy(panel, url);
      }
      return;
    }

    if (action === "share") {
      if (navigator.share) {
        try {
          await navigator.share({
            text: "Особистий кабінет:\n" + url
          });
          setResidentSaveButtonSuccess();
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
      }
      const copied = await copyTextPortable(url);
      if (copied) {
        showMessage("Посилання скопійовано. Збережіть його у зручному місці.");
        setResidentSaveButtonSuccess();
      } else {
        showResidentManualCopy(panel, url);
      }
      return;
    }

    if (action === "install" && residentInstallPromptEvent) {
      const promptEvent = residentInstallPromptEvent;
      residentInstallPromptEvent = null;
      try {
        promptEvent.prompt();
        const result = await promptEvent.userChoice;
        if (result && result.outcome === "accepted") {
          setResidentSaveButtonSuccess();
        }
      } catch (e) {
        showMessage("Відкрийте меню браузера та оберіть «Додати на головний екран»", "warn");
      }
    }
  });

  overlay.addEventListener("click", function (event) {
    if (event.target === overlay) closeResidentSaveAccessPanel();
  });

  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  document.addEventListener("keydown", handleResidentSaveAccessKeydown);
  renderLucideIcons(panel);

  const firstAction = panel.querySelector(".resident-save-access-action");
  if (firstAction) firstAction.focus();
}

async function ensureResidentCabinetButton(accountId) {
  const host = document.querySelector("#header .buttons-container");
  if (!host) return;

  let button = document.getElementById("residentCabinetCopyBtn");
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.id = "residentCabinetCopyBtn";
    button.className = "xls-button resident-link-button";
    button.title = "\u0421\u043A\u043E\u043F\u0456\u044E\u0432\u0430\u0442\u0438 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043E\u0441\u043E\u0431\u0438\u0441\u0442\u043E\u0433\u043E \u043A\u0430\u0431\u0456\u043D\u0435\u0442\u0443";
    button.setAttribute("aria-label", button.title);
    button.textContent = "\u041E\u041A";
    host.appendChild(button);
  }

  if (!isUserAuthenticated()) {
    button.style.display = "none";
    return;
  }

  button.style.display = "";
  button.onclick = async function () {
    const url = await buildResidentCabinetUrl(accountId);
    if (!url) {
      showMessage("\u041d\u0435 \u0432\u0434\u0430\u043b\u043e\u0441\u044f \u0441\u0442\u0432\u043e\u0440\u0438\u0442\u0438 \u043f\u043e\u0441\u0438\u043b\u0430\u043d\u043d\u044f \u043e\u0441\u043e\u0431\u0438\u0441\u0442\u043e\u0433\u043e \u043a\u0430\u0431\u0456\u043d\u0435\u0442\u0443", "err");
      return;
    }
    const copied = await copyTextPortable(url);
    if (copied) {
      showMessage("\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043D\u0430 \u043E\u0441\u043E\u0431\u0438\u0441\u0442\u0438\u0439 \u043A\u0430\u0431\u0456\u043D\u0435\u0442 \u0441\u043A\u043E\u043F\u0456\u0439\u043E\u0432\u0430\u043D\u043E \u0434\u043E \u0431\u0443\u0444\u0435\u0440\u0443 \u043E\u0431\u043C\u0456\u043D\u0443");
    } else {
      showMessage("\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0441\u043A\u043E\u043F\u0456\u044E\u0432\u0430\u0442\u0438 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F", "err");
    }
  };
}

function ensureCourtAccountButton(accountId, accountMeta, accountData, paymentData, isResidentMode) {
  const host = document.querySelector("#header .buttons-container");
  if (!host) return;

  if (typeof hasDocumentSectionAccess !== "function" || !hasDocumentSectionAccess("court_claims")) {
    document.getElementById("courtAccountDocBtn")?.remove();
    if (typeof loadDocumentSectionAccess === "function") {
      loadDocumentSectionAccess().then(function (access) {
        if (access && access.has && access.has("court_claims")) {
          ensureCourtAccountButton(accountId, accountMeta, accountData, paymentData, isResidentMode);
        }
      });
    }
    return;
  }

  const totalDebt = calculateCourtBalance(accountData, paymentData, null, null).debtEnd;
  if (isResidentMode || totalDebt < 1000) {
    document.getElementById("courtAccountDocBtn")?.remove();
    return;
  }

  let button = document.getElementById("courtAccountDocBtn");
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.id = "courtAccountDocBtn";
    button.className = "xls-button court-doc-button";
    button.title = "Документ для суду";
    button.setAttribute("aria-label", button.title);
    button.textContent = "Суд";
    host.appendChild(button);
  }

  button.onclick = async function () {
    const options = await showCourtAccountDialog(accountId, accountData);
    if (!options) return;
    button.disabled = true;
    try {
      await exportCourtAccountWord(accountId, accountMeta || {}, accountData || {}, paymentData || {}, options);
    } catch (err) {
      console.error(err);
      showMessage(`Не вдалося сформувати документ для суду: ${err && err.message ? err.message : err}`, "err");
    } finally {
      button.disabled = false;
    }
  };
}

function courtMonthCode(year, month) {
  return Number(year) * 12 + Number(month);
}

function courtMonthFromCode(code) {
  const num = Number(code);
  const year = Math.floor((num - 1) / 12);
  const month = num - year * 12;
  return { year, month };
}

function courtMonthInputValue(code) {
  const m = courtMonthFromCode(code);
  return `${m.year}-${String(m.month).padStart(2, "0")}`;
}

function courtMonthInputToCode(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  return courtMonthCode(Number(match[1]), Number(match[2]));
}

function courtMonthLabel(code) {
  const m = courtMonthFromCode(code);
  return `${getMonthName(m.month)} ${m.year}`;
}

function courtMoney(value) {
  return `${normalizeMoney(value).toFixedWithComma()} грн`;
}

function courtMoneyNumber(value) {
  return normalizeMoney(value).toFixedWithComma();
}

function courtPaymentSum(payment) {
  return Number(payment && payment.sum) || 0;
}

function courtSelectedServiceIds(options) {
  const ids = Array.isArray(options && options.services) ? options.services : [];
  return new Set(ids.map(function (id) { return String(id); }));
}

function courtAllMonthCodes(accountData, paymentData) {
  const set = new Set();
  [accountData || {}, paymentData || {}].forEach(function (source) {
    Object.keys(source || {}).forEach(function (year) {
      Object.keys(source[year] || {}).forEach(function (month) {
        const code = courtMonthCode(year, month);
        if (Number.isFinite(code)) set.add(code);
      });
    });
  });
  return Array.from(set).sort(function (a, b) { return a - b; });
}

function courtChargesForMonth(accountData, code, selectedServices) {
  const m = courtMonthFromCode(code);
  const transactions = (((accountData || {})[m.year] || {})[m.month]) || {};
  const out = {};
  let total = 0;
  Object.keys(transactions || {}).forEach(function (serviceId) {
    const sid = String(serviceId);
    if (selectedServices && !selectedServices.has(sid)) return;
    const value = Number(transactions[serviceId]) || 0;
    out[sid] = value;
    total += value;
  });
  return { byService: out, total };
}

function courtPaymentsForMonth(paymentData, code) {
  const m = courtMonthFromCode(code);
  const items = ((((paymentData || {})[m.year] || {})[m.month]) || []).filter(Boolean);
  const total = items.reduce(function (sum, payment) {
    return sum + courtPaymentSum(payment);
  }, 0);
  return { items, total };
}

function calculateCourtBalance(accountData, paymentData, startCode, selectedServices) {
  const allCodes = courtAllMonthCodes(accountData, paymentData);
  let debtStart = 0;
  let balance = 0;
  allCodes.forEach(function (code) {
    const charge = courtChargesForMonth(accountData, code, selectedServices).total;
    const paid = courtPaymentsForMonth(paymentData, code).total;
    if (startCode != null && code < startCode) {
      debtStart += charge - paid;
    }
    balance += charge - paid;
  });
  return { debtStart: normalizeMoney(debtStart), debtEnd: Math.max(0, normalizeMoney(balance)) };
}

function courtAvailableServices(accountData) {
  const ids = new Set();
  Object.keys(accountData || {}).forEach(function (year) {
    Object.keys(accountData[year] || {}).forEach(function (month) {
      Object.keys(accountData[year][month] || {}).forEach(function (serviceId) {
        ids.add(String(serviceId));
      });
    });
  });
  return Array.from(ids).sort(function (a, b) {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return String(a).localeCompare(String(b));
  }).map(function (id) {
    return { id, name: (us && us[id]) || `Нарахування ${id}` };
  });
}

function showCourtAccountDialog(accountId, accountData) {
  return new Promise(function (resolve) {
    const monthCodes = courtAllMonthCodes(accountData, {});
    const lastCode = monthCodes.length ? monthCodes[monthCodes.length - 1] : courtMonthCode(new Date().getFullYear(), new Date().getMonth() + 1);
    const threeYearsStart = lastCode - 35;
    const services = courtAvailableServices(accountData);
    const defaultServices = new Set(["1", "7"]);
    const overlay = document.createElement("div");
    overlay.className = "court-dialog-overlay";
    overlay.innerHTML = `
      <form class="court-dialog" data-court-dialog>
        <h3>Документ для суду</h3>
        <fieldset>
          <legend>Період</legend>
          <label><input type="radio" name="period" value="3y" checked> останні 3 роки</label>
          <label><input type="radio" name="period" value="all"> всі дані</label>
          <label><input type="radio" name="period" value="from"> починаючи з місяця <input type="month" name="fromMonth" value="${escapeHtml(courtMonthInputValue(threeYearsStart))}"></label>
        </fieldset>
        <fieldset>
          <legend>Розрахунок заборгованості</legend>
          <label><input type="radio" name="mode" value="period" checked> неоплачене за вибраний період, борг на початок періоду = 0</label>
          <label><input type="radio" name="mode" value="withOpening"> нараховане за вибраний період, з показом вхідного боргу</label>
        </fieldset>
        <fieldset>
          <legend>Додаткові нарахування</legend>
          <label><input type="checkbox" name="annual3" checked> нарахувати 3% річних</label>
          <label><input type="checkbox" name="inflation" checked> нарахувати індекс інфляції</label>
        </fieldset>
        <fieldset class="court-services">
          <legend>Види нарахувань</legend>
          ${services.map(function (service) {
            const checked = defaultServices.has(String(service.id)) ? "checked" : "";
            return `<label><input type="checkbox" name="service" value="${escapeHtml(service.id)}" ${checked}> <span>${escapeHtml(service.id)}: ${escapeHtml(service.name)}</span></label>`;
          }).join("")}
        </fieldset>
        <div class="court-dialog-actions">
          <button type="button" data-court-cancel>Скасувати</button>
          <button type="submit">Word</button>
        </div>
      </form>
    `;
    if (!document.getElementById("court-dialog-style")) {
      const style = document.createElement("style");
      style.id = "court-dialog-style";
      style.textContent = `
        .court-dialog-overlay{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.36)}
        .court-dialog{width:min(760px,calc(100vw - 28px));max-height:min(88vh,820px);overflow:auto;background:#fff;border:1px solid #cfd6df;border-radius:10px;box-shadow:0 18px 42px rgba(15,23,42,.24);padding:18px;font-family:Arial,sans-serif;color:#111}
        .court-dialog h3{margin:0 0 12px;font-size:20px}
        .court-dialog fieldset{border:1px solid #d7dde6;border-radius:8px;margin:10px 0;padding:10px 12px}
        .court-dialog legend{font-weight:700;padding:0 6px}
        .court-dialog label{display:block;margin:8px 0;line-height:1.35}
        .court-dialog input[type="month"]{margin-left:8px;padding:5px}
        .court-services{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}
        .court-services legend{grid-column:1/-1}
        .court-dialog-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:14px}
        .court-dialog button{border:1px solid #aeb7c3;border-radius:8px;background:#fff;padding:8px 16px;cursor:pointer}
        .court-dialog button[type="submit"]{background:#1f4b7a;border-color:#1f4b7a;color:#fff}
        @media(max-width:700px){.court-services{display:block}}
      `;
      document.head.appendChild(style);
    }
    function close(value) {
      overlay.remove();
      document.removeEventListener("keydown", onKeyDown);
      resolve(value);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") close(null);
    }
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) close(null);
    });
    overlay.querySelector("[data-court-cancel]").addEventListener("click", function () {
      close(null);
    });
    overlay.querySelector("[data-court-dialog]").addEventListener("submit", function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      const checkedServices = Array.from(form.querySelectorAll('input[name="service"]:checked')).map(function (input) {
        return input.value;
      });
      if (!checkedServices.length) {
        showMessage("Оберіть хоча б один вид нарахувань", "warn");
        return;
      }
      close({
        period: form.period.value,
        fromCode: courtMonthInputToCode(form.fromMonth.value),
        lastCode,
        mode: form.mode.value,
        annual3: !!form.annual3.checked,
        inflation: !!form.inflation.checked,
        services: checkedServices
      });
    });
    document.addEventListener("keydown", onKeyDown);
    document.body.appendChild(overlay);
  });
}

function courtEffectiveEndCode(rawEndCode, options) {
  const endCode = Number(rawEndCode);
  if (!Number.isFinite(endCode)) return rawEndCode;
  if (options && (options.inflation || options.annual3)) return endCode;
  const now = new Date();
  const currentCode = courtMonthCode(now.getFullYear(), now.getMonth() + 1);
  const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const lastClosedCode = now.getDate() < currentMonthEnd.getDate() ? currentCode - 1 : currentCode;
  return Math.min(endCode, lastClosedCode);
}

function buildCourtRows(accountId, accountMeta, accountData, paymentData, options) {
  const selected = courtSelectedServiceIds(options);
  const allCodes = courtAllMonthCodes(accountData, paymentData);
  if (!allCodes.length) return { rows: [], serviceTotals: {}, paidTotal: 0, chargeTotal: 0, openingDebt: 0, closingDebt: 0, startCode: null, endCode: null };
  const endCode = courtEffectiveEndCode(options.lastCode || allCodes[allCodes.length - 1], options);
  const firstCode = allCodes[0];
  let startCode = firstCode;
  if (options.period === "3y") startCode = Math.max(firstCode, endCode - 35);
  if (options.period === "from" && options.fromCode) startCode = Math.max(firstCode, options.fromCode);
  if (endCode < startCode) startCode = endCode;
  const openingDebt = options.mode === "withOpening"
    ? Math.max(0, calculateCourtBalance(accountData, paymentData, startCode, selected).debtStart)
    : 0;
  let balance = openingDebt;
  const rows = [];
  const serviceTotals = {};
  let paidTotal = 0;
  let chargeTotal = 0;
  for (let code = startCode; code <= endCode; code += 1) {
    const charge = courtChargesForMonth(accountData, code, selected);
    const payments = courtPaymentsForMonth(paymentData, code);
    balance += charge.total - payments.total;
    chargeTotal += charge.total;
    paidTotal += payments.total;
    Object.keys(charge.byService).forEach(function (serviceId) {
      serviceTotals[serviceId] = (serviceTotals[serviceId] || 0) + charge.byService[serviceId];
    });
    const m = courtMonthFromCode(code);
    const notes = buildTarifMonthNotes(m.year, m.month, (((accountData || {})[m.year] || {})[m.month]) || {}, getPrevMonthTransactions(accountData, m.year, m.month), accountMeta || {}, false, 0, selected);
    const targetNote = nachnote?.[accountId]?.[m.year]?.[m.month]?.[13];
    rows.push({
      code,
      label: courtMonthLabel(code),
      charges: charge.byService,
      chargeTotal: charge.total,
      payments: payments.items,
      paid: payments.total,
      balance: normalizeMoney(balance),
      notes: notes.slice(),
      targetNote: selected.has("10") && (Number(charge.byService["10"]) || 0) !== 0
        ? (Array.isArray(targetNote) ? targetNote.join("; ") : String(targetNote || ""))
        : ""
    });
  }
  return {
    rows,
    serviceTotals,
    paidTotal,
    chargeTotal,
    openingDebt: normalizeMoney(openingDebt),
    closingDebt: Math.max(0, normalizeMoney(balance)),
    startCode,
    endCode
  };
}

function courtPaymentDueDateForChargeMonth(monthCodeValue) {
  const m = courtMonthFromCode(monthCodeValue);
  return new Date(m.year, m.month, 20);
}

function courtBuildLots(rows, options) {
  const lots = [];
  rows.forEach(function (row) {
    Object.keys(row.charges || {}).forEach(function (serviceId) {
      const amount = Number(row.charges[serviceId]) || 0;
      if (!(amount > 0)) return;
      lots.push({
        monthCode: row.code,
        serviceId: String(serviceId),
        label: row.label,
        amount,
        rest: amount,
        dueDate: courtPaymentDueDateForChargeMonth(row.code)
      });
    });
    let paid = row.paid;
    for (let i = 0; i < lots.length && paid > 0; i += 1) {
      const take = Math.min(lots[i].rest, paid);
      lots[i].rest = normalizeMoney(lots[i].rest - take);
      paid = normalizeMoney(paid - take);
    }
  });
  return lots.filter(function (lot) { return lot.rest > 0.005; });
}

function courtDebtByService(lots) {
  const out = {};
  (lots || []).forEach(function (lot) {
    const sid = String(lot.serviceId || "");
    out[sid] = normalizeMoney((out[sid] || 0) + (Number(lot.rest) || 0));
  });
  return out;
}

function calculateCourtAnnual3(lots, asOfDate) {
  const end = asOfDate || new Date();
  return normalizeMoney(lots.reduce(function (sum, lot) {
    const start = new Date(lot.dueDate.getFullYear(), lot.dueDate.getMonth(), lot.dueDate.getDate() + 1);
    const days = Math.max(0, Math.floor((end - start) / 86400000));
    return sum + lot.rest * 0.03 * days / 365;
  }, 0));
}

function buildCourtAnnual3Rows(lots, asOfDate) {
  const end = asOfDate || new Date();
  return (lots || []).map(function (lot) {
    const start = new Date(lot.dueDate.getFullYear(), lot.dueDate.getMonth(), lot.dueDate.getDate() + 1);
    const days = Math.max(0, Math.floor((end - start) / 86400000));
    const amount = normalizeMoney(lot.rest * 0.03 * days / 365);
    return {
      label: lot.label,
      rest: normalizeMoney(lot.rest),
      startDate: formatDate(start, "DD.MM.YYYY"),
      days,
      amount
    };
  }).filter(function (row) {
    return row.rest > 0.005 && row.days > 0 && row.amount > 0.005;
  });
}

async function fetchCourtInflationRates() {
  const map = new Map();
  if (!window.client) throw new Error("Supabase SDK unavailable");
  const { data, error } = await client
    .from("inflation_indices")
    .select("month_code,rate")
    .order("month_code", { ascending: true });
  if (error) throw error;
  (data || []).forEach(function (row) {
    const code = Number(row.month_code);
    const rate = Number(row.rate);
    if (Number.isFinite(code) && Number.isFinite(rate) && rate > 0) {
      map.set(code, rate);
    }
  });
  if (!map.size) throw new Error("індекси інфляції не завантажені в базу");
  return map;
}

async function fetchCourtFeeInfo(asOfDate) {
  const date = asOfDate || new Date();
  const effectiveDate = `${date.getFullYear()}-01-01`;
  if (!window.client) throw new Error("Supabase SDK unavailable");
  let { data, error } = await client
    .from("living_wage_minimums")
    .select("effective_date,able_bodied_amount")
    .eq("effective_date", effectiveDate)
    .maybeSingle();
  if (error && error.code !== "PGRST116") throw error;
  if (!data) {
    const fallback = await client
      .from("living_wage_minimums")
      .select("effective_date,able_bodied_amount")
      .lte("effective_date", effectiveDate)
      .order("effective_date", { ascending: false })
      .limit(1);
    if (fallback.error) throw fallback.error;
    data = fallback.data && fallback.data[0];
  }
  const livingWage = Number(data && data.able_bodied_amount);
  if (!Number.isFinite(livingWage) || livingWage <= 0) {
    throw new Error("прожитковий мінімум для працездатних осіб не завантажений в базу");
  }
  return {
    effectiveDate: data.effective_date,
    livingWage,
    courtFee: normalizeMoney(livingWage * 0.1 * 0.8)
  };
}

function calculateCourtInflation(lots, rates, asOfDate) {
  const end = asOfDate || new Date();
  const endCode = courtMonthCode(end.getFullYear(), end.getMonth() + 1);
  let missing = 0;
  const total = lots.reduce(function (sum, lot) {
    const startCode = courtMonthCode(lot.dueDate.getFullYear(), lot.dueDate.getMonth() + 2);
    let factor = 1;
    for (let code = startCode; code <= endCode; code += 1) {
      if (rates.has(code)) factor *= rates.get(code);
      else missing += 1;
    }
    return sum + Math.max(0, lot.rest * (factor - 1));
  }, 0);
  return { total: normalizeMoney(total), missing };
}

function buildCourtInflationRows(lots, rates, asOfDate) {
  const end = asOfDate || new Date();
  const endCode = courtMonthCode(end.getFullYear(), end.getMonth() + 1);
  return (lots || []).map(function (lot) {
    const startCode = courtMonthCode(lot.dueDate.getFullYear(), lot.dueDate.getMonth() + 2);
    let factor = 1;
    let missing = 0;
    for (let code = startCode; code <= endCode; code += 1) {
      if (rates.has(code)) factor *= rates.get(code);
      else missing += 1;
    }
    const amount = normalizeMoney(Math.max(0, lot.rest * (factor - 1)));
    return {
      label: lot.label,
      rest: normalizeMoney(lot.rest),
      period: startCode <= endCode ? `${courtMonthLabel(startCode)} - ${courtMonthLabel(endCode)}` : "",
      index: factor,
      missing,
      amount
    };
  }).filter(function (row) {
    return row.rest > 0.005 && row.amount > 0.005;
  });
}

function buildCourtPenaltyRows(lots, rates, asOfDate, includeAnnual3, includeInflation) {
  const end = asOfDate || new Date();
  const endCode = courtMonthCode(end.getFullYear(), end.getMonth() + 1);
  return (lots || []).map(function (lot) {
    const start = new Date(lot.dueDate.getFullYear(), lot.dueDate.getMonth(), lot.dueDate.getDate() + 1);
    const days = Math.max(0, Math.floor((end - start) / 86400000));
    const startCode = courtMonthCode(lot.dueDate.getFullYear(), lot.dueDate.getMonth() + 2);
    let factor = 1;
    let missing = 0;
    if (includeInflation && rates) {
      for (let code = startCode; code <= endCode; code += 1) {
        if (rates.has(code)) factor *= rates.get(code);
        else missing += 1;
      }
    }
    const inflationAmount = includeInflation
      ? normalizeMoney(Math.max(0, lot.rest * (factor - 1)))
      : 0;
    const annual3Amount = includeAnnual3
      ? normalizeMoney(lot.rest * 0.03 * days / 365)
      : 0;
    return {
      label: lot.label,
      rest: normalizeMoney(lot.rest),
      period: `${formatDate(start, "DD.MM.YYYY")} - ${formatDate(end, "DD.MM.YYYY")}`,
      days,
      index: includeInflation ? factor : null,
      missing,
      inflationAmount,
      annual3Amount
    };
  }).filter(function (row) {
    return row.rest > 0.005 && (row.inflationAmount > 0.005 || row.annual3Amount > 0.005);
  });
}

function courtPaymentText(payments) {
  if (!payments || !payments.length) return "";
  return payments.map(function (p) {
    const date = p.date || p.dt || "";
    return `${date ? date + " " : ""}${courtMoney(courtPaymentSum(p))}`;
  }).join("; ");
}

function courtOrgKind(value) {
  const text = String(value || "").trim().toUpperCase();
  if (text.startsWith("ОСББ")) return "osbb";
  if (text.startsWith("ЖБК") || text.startsWith("ЖК")) return "coop";
  return "coop";
}

function courtTemplateNeedTpv(options) {
  const selected = courtSelectedServiceIds(options);
  return selected.has("7");
}

function courtTemplateMatchesKind(doc, kind) {
  const hay = `${doc.doc_number || ""} ${doc.summary || ""} ${doc.body || ""}`.toLowerCase();
  const isOsbb = /осбб/.test(hay);
  const isCoop = /(^|[^а-яіїєґ])(жк|жбк)([^а-яіїєґ]|$)/i.test(hay) || /кооператив/.test(hay);
  if (kind === "osbb" && isCoop && !isOsbb) return false;
  if (kind === "coop" && isOsbb && !isCoop) return false;
  return true;
}

function courtTemplateIsTpv(doc) {
  const hay = `${doc.doc_number || ""} ${doc.summary || ""} ${doc.legacy_code || ""}`.toLowerCase();
  return /тпв|сміт|мусор|побутов/.test(hay);
}

async function fetchCourtTemplate(homeCode, orgName, options) {
  if (!window.client || !homeCode) return null;
  try {
    const { data, error } = await client
      .from("outgoing_documents")
      .select("*")
      .eq("home_code", String(homeCode))
      .eq("is_template", true);
    if (error) throw error;
    const kind = courtOrgKind(orgName);
    const needTpv = courtTemplateNeedTpv(options);
    const list = (data || []).filter(function (doc) {
      return courtTemplateMatchesKind(doc || {}, kind);
    });
    const main = list.find(function (doc) {
      return !courtTemplateIsTpv(doc) && /основ|голов|исков|позов|заяв/i.test(`${doc.doc_number || ""} ${doc.summary || ""}`);
    }) || list.find(function (doc) {
      return !courtTemplateIsTpv(doc);
    }) || null;
    const tpv = needTpv ? (list.find(function (doc) {
      return courtTemplateIsTpv(doc) && /тпв|сміт|мусор|побутов/i.test(`${doc.doc_number || ""} ${doc.summary || ""}`);
    }) || list.find(function (doc) {
      return courtTemplateIsTpv(doc);
    }) || null) : null;
    if (!main && !tpv) return null;
    if (!main) return { body: tpv.body || "" };
    const mainBody = String(main.body || "");
    const tpvBody = tpv ? String(tpv.body || "") : "";
    if (!tpvBody) {
      return { body: mainBody.replace(/\{(?:ТПВ|tpv|garbage|сміття)\}/gi, "") };
    }
    if (/\{(?:ТПВ|tpv|garbage|сміття)\}/i.test(mainBody)) {
      return { body: mainBody.replace(/\{(?:ТПВ|tpv|garbage|сміття)\}/gi, tpvBody) };
    }
    return { body: `${mainBody}\n\n${tpvBody}` };
  } catch (err) {
    console.warn("Не вдалося завантажити шаблон судового документа", err);
    return null;
  }
}

function courtFirstValue() {
  for (let i = 0; i < arguments.length; i += 1) {
    const value = arguments[i];
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return "";
}

function courtCleanFlatAddress(value) {
  return String(value || "")
    .replace(/\s*\/\s*$/, "")
    .replace(/\s+\/\s*$/, "")
    .replace(/\s*,\s*кв\.\/прим\.\s*[^,]+$/i, "")
    .replace(/\s*,\s*кв\.?\s*[^,]+$/i, "")
    .replace(/\s+\/\s+.*$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function courtDebtSummaryMarkdown(calc, annual3, inflation, grandTotal, debtByService, options, courtFeeInfo) {
  const selected = courtSelectedServiceIds(options);
  const tpvDebt = normalizeMoney(debtByService && debtByService["7"]);
  const housingDebt = normalizeMoney(calc.closingDebt - (selected.has("7") ? tpvDebt : 0));
  const lines = [];
  if (housingDebt > 0.005) {
    lines.push(`* заборгованість зі сплати внесків та платежів на утримання будинку — **${courtMoney(housingDebt)}**;`);
  }
  if (selected.has("7") && tpvDebt > 0.005) {
    lines.push(`* заборгованість зі сплати платежів за вивезення побутових відходів — **${courtMoney(tpvDebt)}**;`);
  }
  if (options && options.inflation) {
    lines.push(`* інфляційні втрати — **${courtMoney(inflation && inflation.total)}**;`);
  }
  if (options && options.annual3) {
    lines.push(`* три проценти річних — **${courtMoney(annual3)}**.`);
  }
  if (lines.length > 1) {
    lines.push(`**Усього до стягнення за основними вимогами: ${courtMoney(grandTotal)}.**`);
  }
  return lines.join("\n").replace(/;\s*$/, ".");
}

function courtDebtAmounts(calc, debtByService, options) {
  const selected = courtSelectedServiceIds(options);
  const tpvDebt = normalizeMoney(debtByService && debtByService["7"]);
  const housingDebt = normalizeMoney(calc.closingDebt - (selected.has("7") ? tpvDebt : 0));
  return { selected, tpvDebt, housingDebt };
}

function courtDebtSummarySections(calc, annual3, inflation, debtByService, options) {
  const amounts = courtDebtAmounts(calc, debtByService, options);
  const sections = [];
  if (amounts.housingDebt > 0.005) sections.push("housing");
  if (amounts.selected.has("7") && amounts.tpvDebt > 0.005) sections.push("tpv");
  if (options && options.inflation) sections.push("inflation");
  if (options && options.annual3) sections.push("annual3");
  if (sections.length > 1) sections.push("total");
  return sections;
}

function courtPenaltyTextMarkdown(annual3, inflation, options) {
  const hasInflation = !!(options && options.inflation);
  const hasAnnual3 = !!(options && options.annual3);

  if (!hasInflation && !hasAnnual3) {
    return "";
  }

  const inflationText = hasInflation
    ? `\n\n**інфляційні втрати — ${courtMoney(inflation && inflation.total)};**`
    : "";

  const annual3Text = hasAnnual3
    ? `\n\n**три проценти річних — ${courtMoney(annual3)}.**`
    : "";

  const detailText =
    hasInflation && hasAnnual3
      ? "Детальний розрахунок інфляційних втрат та трьох процентів річних додається до заяви."
      : hasInflation
        ? "Детальний розрахунок інфляційних втрат додається до заяви."
        : "Детальний розрахунок трьох процентів річних додається до заяви.";

  const article625 =
    hasInflation && hasAnnual3
      ? "Відповідно до частини другої статті 625 Цивільного кодексу України боржник, який прострочив виконання грошового зобов’язання, на вимогу кредитора зобов’язаний сплатити суму боргу з урахуванням установленого індексу інфляції за весь час прострочення, а також три проценти річних від простроченої суми, якщо інший розмір процентів не встановлений договором або законом."
      : hasInflation
        ? "Відповідно до частини другої статті 625 Цивільного кодексу України боржник, який прострочив виконання грошового зобов’язання, на вимогу кредитора зобов’язаний сплатити суму боргу з урахуванням установленого індексу інфляції за весь час прострочення."
        : "Відповідно до частини другої статті 625 Цивільного кодексу України боржник, який прострочив виконання грошового зобов’язання, на вимогу кредитора зобов’язаний сплатити три проценти річних від простроченої суми, якщо інший розмір процентів не встановлений договором або законом.";

  return `${article625}

У зв’язку з простроченням боржником виконання грошових зобов’язань заявником нараховано:${inflationText}${annual3Text}

${detailText}`;
}

function courtPenaltyAppendicesMarkdown(options) {
  const hasInflation = !!(options && options.inflation);
  const hasAnnual3 = !!(options && options.annual3);
  if (hasInflation && hasAnnual3) return "1. Розрахунок інфляційних втрат та трьох процентів річних.";
  if (hasInflation) return "1. Розрахунок інфляційних втрат.";
  if (hasAnnual3) return "1. Розрахунок трьох процентів річних.";
  return "";
}

function courtPenaltyMode(options) {
  const hasInflation = !!(options && options.inflation);
  const hasAnnual3 = !!(options && options.annual3);
  if (hasInflation && hasAnnual3) return "both";
  if (hasInflation) return "inflation";
  if (hasAnnual3) return "annual3";
  return "none";
}

function courtCivilCodeArticles(options) {
  return options && (options.inflation || options.annual3) ? "509, 525, 526, 625" : "509, 525, 526";
}

function courtClaimsRequestsMarkdown(accountMeta, calc, annual3, inflation, grandTotal, totalWithCourtFee, debtByService, homeName, okpo, addressText, options, courtFeeInfo) {
  const selected = courtSelectedServiceIds(options);
  const fio = accountMeta.fio || "";
  const kv = accountMeta.kv || "";
  const pl = courtFormatArea(accountMeta.pl || accountMeta.area || "");
  const tpvDebt = normalizeMoney(debtByService && debtByService["7"]);
  const housingDebt = normalizeMoney(calc.closingDebt - (selected.has("7") ? tpvDebt : 0));
  const orgKind = courtOrgKind(homeName);
  const orgFull = homeName;
  const debtText = orgKind === "osbb"
    ? "заборгованості зі сплати внесків та платежів ОСББ"
    : "заборгованості зі сплати внесків та платежів на утримання та експлуатацію багатоквартирного будинку і прибудинкової території";
  const base = `з ${fio} на користь ${orgFull}, код ЄДРПОУ ${okpo}`;
  const flat = `за квартирою загальною площею ${pl} кв. м, розташованою за адресою: ${addressText}`;
  const items = [];
  if (housingDebt > 0.005) {
    items.push(`1. **Видати судовий наказ про стягнення ${base} ${debtText} ${flat}, у розмірі ${courtMoney(housingDebt)}.**`);
  }
  if (selected.has("7") && tpvDebt > 0.005) {
    items.push(`${items.length + 1}. **Стягнути ${base} заборгованість зі сплати платежів за вивезення побутових відходів ${flat}, у розмірі ${courtMoney(tpvDebt)}.**`);
  }
  if (options && options.inflation && normalizeMoney(inflation && inflation.total) > 0.005) {
    items.push(`${items.length + 1}. **Стягнути ${base} інфляційні втрати у розмірі ${courtMoney(inflation.total)}.**`);
  }
  if (options && options.annual3 && normalizeMoney(annual3) > 0.005) {
    items.push(`${items.length + 1}. **Стягнути ${base} три проценти річних у розмірі ${courtMoney(annual3)}.**`);
  }
  if (courtFeeInfo && normalizeMoney(courtFeeInfo.courtFee) > 0.005) {
    items.push(`${items.length + 1}. **Стягнути ${base} судовий збір у розмірі ${courtMoney(courtFeeInfo.courtFee)}.**`);
  }
  return items.join("\n");
}

function courtClaimsRequestSections(calc, annual3, inflation, debtByService, options, courtFeeInfo) {
  const amounts = courtDebtAmounts(calc, debtByService, options);
  const sections = [];
  if (amounts.housingDebt > 0.005) sections.push("housing");
  if (amounts.selected.has("7") && amounts.tpvDebt > 0.005) sections.push("tpv");
  if (options && options.inflation && normalizeMoney(inflation && inflation.total) > 0.005) sections.push("inflation");
  if (options && options.annual3 && normalizeMoney(annual3) > 0.005) sections.push("annual3");
  if (courtFeeInfo && normalizeMoney(courtFeeInfo.courtFee) > 0.005) sections.push("courtFee");
  return sections;
}

function courtFormatArea(value) {
  return String(value == null ? "" : value).trim().replace(".", ",");
}

function courtPlaceholderMap(accountId, accountMeta, calc, annual3, inflation, grandTotal, totalWithCourtFee, homeName, okpo, addressText, homeMeta, debtByService, options, courtFeeInfo) {
  const m1 = calc.startCode ? courtMonthFromCode(calc.startCode) : null;
  const m2 = calc.endCode ? courtMonthFromCode(calc.endCode) : null;
  const startDate = m1 ? `01.${String(m1.month).padStart(2, "0")}.${m1.year}` : "";
  let endDate = "";
  if (m2) {
    const monthEnd = new Date(m2.year, m2.month, 0);
    const todayDate = new Date();
    const hasPenaltyCalculation = !!(options && (options.inflation || options.annual3));
    const actualEnd = monthEnd > todayDate
      ? (hasPenaltyCalculation ? todayDate : new Date(m2.year, m2.month - 1, 0))
      : monthEnd;
    endDate = formatDate(actualEnd, "DD.MM.YYYY");
  }
  const tpvDebt = debtByService && debtByService["7"] ? debtByService["7"] : 0;
  const selected = courtSelectedServiceIds(options);
  const housingDebt = normalizeMoney(calc.closingDebt - (selected.has("7") ? normalizeMoney(tpvDebt) : 0));
  const home = homeMeta || {};
  const orgAddress = courtFirstValue(home.adrfull, home.adrlong, home.adr, home.address);
  const headName = courtFirstValue(home["Голова"], home["голова"], home["головаfull"], home.Podpis, home["Дир"]);
  const today = formatDate(new Date(), "DD.MM.YYYY");
  const calculationDate = (options && (options.inflation || options.annual3)) ? today : endDate;
  return {
    org: homeName,
    okpo,
    fio: accountMeta.fio || "",
    adr: courtCleanFlatAddress(addressText),
    flatAddress: addressText,
    kv: accountMeta.kv || "",
    ls: accountMeta.ls || accountId,
    pl: courtFormatArea(accountMeta.pl || accountMeta.area || ""),
    Pers: accountMeta.pers || accountMeta.Pers || accountMeta.people || "",
    "дата початку": startDate,
    "дата закінчення": endDate,
    "дата розрахунку": calculationDate || today,
    "дата": today,
    "адреса осбб": orgAddress,
    "адреса кооперативу": orgAddress,
    "телефон": courtFirstValue(home.tel, home.phone),
    "e-mail": courtFirstValue(home.email, home.mail),
    "піб": headName,
    "головаFull": headName,
    "головаfull": headName,
    "ГоловаFull": headName,
    "сума основної заборгованості": courtMoneyNumber(calc.closingDebt),
    "сума заборгованості на утримання будинку": courtMoneyNumber(housingDebt),
    "сума заборгованості за тпв": courtMoneyNumber(tpvDebt),
    "сума інфляційних втрат": courtMoneyNumber(inflation && inflation.total),
    "сума 3 % річних": courtMoneyNumber(annual3),
    "сума 3% річних": courtMoneyNumber(annual3),
    "сума судового збору": courtMoneyNumber(courtFeeInfo && courtFeeInfo.courtFee),
    "судовий збір": courtMoneyNumber(courtFeeInfo && courtFeeInfo.courtFee),
    "прожитковий мінімум": courtMoneyNumber(courtFeeInfo && courtFeeInfo.livingWage),
    "сума": courtMoneyNumber(grandTotal),
    "сума разом із судовим збором": courtMoneyNumber(totalWithCourtFee || grandTotal),
    tozrahunokBorgu: courtDebtSummaryMarkdown(calc, annual3, inflation, grandTotal, debtByService, options, courtFeeInfo),
    rozrahunokBorgu: courtDebtSummaryMarkdown(calc, annual3, inflation, grandTotal, debtByService, options, courtFeeInfo),
    courtPenaltyText: courtPenaltyTextMarkdown(annual3, inflation, options),
    courtPenaltyAppendices: courtPenaltyAppendicesMarkdown(options),
    courtPenaltyMode: courtPenaltyMode(options),
    courtDebtSummarySections: courtDebtSummarySections(calc, annual3, inflation, debtByService, options),
    courtClaimsRequestSections: courtClaimsRequestSections(calc, annual3, inflation, debtByService, options, courtFeeInfo),
    courtCivilCodeArticles: courtCivilCodeArticles(options),
    "статті цк": courtCivilCodeArticles(options),
    "текст основної заборгованості": courtOrgKind(homeName) === "osbb"
      ? "заборгованості зі сплати внесків та платежів ОСББ"
      : "заборгованості зі сплати внесків та платежів на утримання та експлуатацію багатоквартирного будинку і прибудинкової території",
    courtClaimsRequests: courtClaimsRequestsMarkdown(accountMeta, calc, annual3, inflation, grandTotal, totalWithCourtFee, debtByService, homeName, okpo, addressText, options, courtFeeInfo),
    "___": courtMoney(grandTotal)
  };
}

function courtReplaceTemplateText(text, map) {
  let out = String(text || "");
  Object.keys(map || {}).forEach(function (key) {
    const re = new RegExp(`\\{${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\}`, "gi");
    out = out.replace(re, map[key] == null ? "" : String(map[key]));
  });
  out = out
    .replace(/\[ДАТА ПОЧАТКУ\]/gi, map["дата початку"] || "")
    .replace(/\[ДАТА ЗАКІНЧЕННЯ\]/gi, map["дата закінчення"] || "")
    .replace(/\[ДАТА РОЗРАХУНКУ\]/gi, map["дата розрахунку"] || "")
    .replace(/\[ДАТА\]/gi, map["дата"] || "")
    .replace(/\[АДРЕСА ОСББ\]/gi, map["адреса осбб"] || "")
    .replace(/\[АДРЕСА КООПЕРАТИВУ\]/gi, map["адреса кооперативу"] || "")
    .replace(/\[ТЕЛЕФОН\]/gi, map["телефон"] || "")
    .replace(/\[E-MAIL\]/gi, map["e-mail"] || "")
    .replace(/\[ПІБ\]/gi, map["піб"] || "")
    .replace(/\[СУМА ОСНОВНОЇ ЗАБОРГОВАНОСТІ\]/gi, map["сума основної заборгованості"] || "")
    .replace(/\[СУМА ЗАБОРГОВАНОСТІ ЗА ТПВ\]/gi, map["сума заборгованості за тпв"] || "")
    .replace(/\[СУМА ІНФЛЯЦІЙНИХ ВТРАТ\]/gi, map["сума інфляційних втрат"] || "")
    .replace(/\[СУМА 3 % РІЧНИХ\]/gi, map["сума 3 % річних"] || "")
    .replace(/\[СУМА СУДОВОГО ЗБОРУ\]/gi, map["сума судового збору"] || "")
    .replace(/\[СУМА\]/gi, map["сума"] || "");
  out = courtReplaceTemplateChoiceBlocks(out, map);
  out = courtReplaceTemplateSectionBlocks(out, map);
  out = courtReplacePenaltyTemplateBlocks(out, map);
  out = courtNormalizeCivilCodeArticles(out, map);
  out = courtNormalizeProtocolDecisionText(out, map);
  out = courtNormalizeProtocolAppendices(out);
  out = courtCleanupTemplateControls(out);
  return courtNormalizeCourtFeeParagraph(courtCleanOrgText(out, map && map.org));
}

function courtReplaceTemplateSectionBlocks(text, map) {
  let out = String(text || "");
  out = courtReplaceNamedSectionBlock(out, "courtDebtSummary", map && map.courtDebtSummarySections, false);
  out = courtReplaceNamedSectionBlock(out, "courtClaimsRequests", map && map.courtClaimsRequestSections, true);
  out = out.replace(/\{courtDebtSummary\s*\n([\s\S]*?)\n\}/gi, function (_full, body) {
    return courtSelectTemplateSections(body, map && map.courtDebtSummarySections, false);
  });
  out = out.replace(/\{courtClaimsRequests\s*\n([\s\S]*?)\n\}/gi, function (_full, body) {
    return courtSelectTemplateSections(body, map && map.courtClaimsRequestSections, true);
  });
  return out;
}

function courtReplaceNamedSectionBlock(text, blockName, enabledSections, numbered) {
  return courtReplaceNamedTemplateBlock(text, blockName, function (body) {
    return courtSelectTemplateSections(body, enabledSections, numbered);
  });
}

function courtSelectTemplateSections(body, enabledSections, numbered) {
  const enabled = new Set((Array.isArray(enabledSections) ? enabledSections : []).map(function (key) {
    return String(key).toLowerCase();
  }));
  const source = String(body || "").replace(/\r\n/g, "\n");
  const re = /^@@([a-z0-9_]+)\s*$/gim;
  const markers = [];
  let match;
  while ((match = re.exec(source))) {
    markers.push({ key: match[1].toLowerCase(), start: match.index, end: re.lastIndex });
  }
  const parts = [];
  for (let i = 0; i < markers.length; i += 1) {
    if (!enabled.has(markers[i].key)) continue;
    const next = markers[i + 1] ? markers[i + 1].start : source.length;
    const part = source.slice(markers[i].end, next).trim();
    if (part) parts.push(part);
  }
  if (!numbered) {
    const text = parts.join("\n").trim();
    return text.replace(/;\s*$/, ".");
  }
  return parts.map(function (part, index) {
    return `${index + 1}. ${part.replace(/^\d+[\.\)]\s*/, "")}`;
  }).join("\n");
}

function courtReplaceTemplateChoiceBlocks(text, map) {
  const mode = String(map && map.courtPenaltyMode || "none").toLowerCase();
  let out = String(text || "");
  out = courtReplaceNamedChoiceBlock(out, "courtPenaltyText", mode);
  out = courtReplaceNamedChoiceBlock(out, "courtPenaltyAppendices", mode);
  out = out.replace(/\{courtPenaltyText\s*\n([\s\S]*?)\n\}/gi, function (_full, body) {
    return courtSelectTemplateChoice(body, mode);
  });
  out = out.replace(/\{courtPenaltyAppendices\s*\n([\s\S]*?)\n\}/gi, function (_full, body) {
    return courtSelectTemplateChoice(body, mode);
  });
  return out;
}

function courtReplaceNamedChoiceBlock(text, blockName, mode) {
  return courtReplaceNamedTemplateBlock(text, blockName, function (body) {
    return courtSelectTemplateChoice(body, mode);
  });
}

function courtReplaceNamedTemplateBlock(text, blockName, replacer) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim().toLowerCase() !== `{${String(blockName).toLowerCase()}`) {
      out.push(lines[i]);
      continue;
    }
    const body = [];
    i += 1;
    while (i < lines.length && lines[i].trim() !== "}") {
      body.push(lines[i]);
      i += 1;
    }
    out.push(replacer(body.join("\n")));
  }
  return out.join("\n");
}

function courtSelectTemplateChoice(body, mode) {
  const source = String(body || "").replace(/\r\n/g, "\n");
  const re = /^@@(both|inflation|annual3|none)\s*$/gim;
  const markers = [];
  let match;
  while ((match = re.exec(source))) {
    markers.push({ key: match[1].toLowerCase(), start: match.index, end: re.lastIndex });
  }
  for (let i = 0; i < markers.length; i += 1) {
    if (markers[i].key !== mode) continue;
    const next = markers[i + 1] ? markers[i + 1].start : source.length;
    return source.slice(markers[i].end, next).trim();
  }
  return "";
}

function courtCleanupTemplateControls(text) {
  const seenListItems = new Set();
  const out = [];
  String(text || "").replace(/\r\n/g, "\n").split("\n").forEach(function (line) {
    const trimmed = line.trim();
    if (/^@@[a-z0-9_]+\s*$/i.test(trimmed)) return;
    if (trimmed === "}") return;
    const listMatch = trimmed.match(/^\d+[\.\)]\s+(.+)$/);
    if (listMatch) {
      const key = listMatch[1].replace(/\s+/g, " ").trim().toLowerCase();
      if (seenListItems.has(key)) return;
      seenListItems.add(key);
    }
    out.push(line);
  });
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function courtNormalizeProtocolDecisionText(text, map) {
  let out = String(text || "");
  const orgName = map && map.org ? String(map.org) : "";
  const mainText = `Розміри внесків та платежів на утримання та експлуатацію багатоквартирного будинку і прибудинкової території затверджені відповідними рішеннями загальних зборів ${orgName}, оформленими протоколами, копії яких додаються до заяви.`;
  const tpvText = `Розміри платежів за вивезення побутових відходів затверджені відповідними рішеннями загальних зборів ${orgName}, оформленими протоколами, копії яких додаються до заяви.`;
  out = out.replace(
    /Рішенням загальних зборів\s+[^,\n]+,\s*оформленим протоколом №\s*\*\*[^*\n]*\*\*\s*від\s*\*\*[^*\n]*\*\*,\s*затверджено розмір внесків та платежів співвласників\./gi,
    mainText
  );
  out = out.replace(
    /Рішенням загальних зборів\s+[^,\n]+,\s*оформленим протоколом №\s*\*\*[^*\n]*\*\*\s*від\s*\*\*[^*\n]*\*\*,\s*затверджено розміри внесків та платежів на утримання та експлуатацію багатоквартирного будинку і прибудинкової території\./gi,
    mainText
  );
  out = out.replace(
    /Рішенням загальних зборів\s+[^,\n]+,\s*оформленим протоколом №\s*\*\*[^*\n]*\*\*\s*від\s*\*\*[^*\n]*\*\*,\s*затверджено розмір платежу співвласників за вивезення побутових відходів\./gi,
    tpvText
  );
  out = out.replace(
    /Розмір платежу за вивезення побутових відходів затверджено рішенням загальних зборів\s+[^,\n]+,\s*оформленим протоколом №\s*\*\*[^*\n]*\*\*\s*від\s*\*\*[^*\n]*\*\*\./gi,
    tpvText
  );
  return out;
}

function courtNormalizeProtocolAppendices(text) {
  const appendixText = "Копії протоколів (витяги з протоколів) загальних зборів Кооперативу, якими встановлено розміри внесків та платежів, що діяли у відповідних розрахункових періодах.";
  let out = String(text || "");
  out = out.replace(
    /^\d+[\.\)]\s*Копія протоколу[^\n]*(загальних зборів|протоколу|протоколів)[^\n]*(внесків|платежів|вивезення побутових|ТПВ)[^\n]*$/gim,
    `1. ${appendixText}`
  );
  out = out.replace(
    /^\d+[\.\)]\s*Копії протоколів[^\n]*(загальних зборів|протоколу|протоколів)[^\n]*(внесків|платежів|вивезення побутових|ТПВ)[^\n]*$/gim,
    `1. ${appendixText}`
  );
  out = out.replace(
    /^\s*(1\.\s+Копії протоколів[^\n]+)\s*\n\s*\1\s*$/gim,
    "$1"
  );
  return out;
}

function courtNormalizeCivilCodeArticles(text, map) {
  const articles = map && map.courtCivilCodeArticles ? String(map.courtCivilCodeArticles) : "509, 525, 526";
  return String(text || "")
    .replace(/статтями\s+509,\s*525,\s*526,\s*625\s+Цивільного кодексу України/gi, `статтями ${articles} Цивільного кодексу України`)
    .replace(/статтями\s+509,\s*525,\s*526\s+Цивільного кодексу України/gi, `статтями ${articles} Цивільного кодексу України`);
}

function courtReplacePenaltyTemplateBlocks(text, map) {
  const penaltyText = map && map.courtPenaltyText ? String(map.courtPenaltyText) : "";
  const appendixText = map && map.courtPenaltyAppendices ? String(map.courtPenaltyAppendices) : "";
let out = String(text || "");

out = out.replace(
  /Відповідно до частини другої статті 625 Цивільного кодексу України[\s\S]*?Детальний розрахунок інфляційних втрат та трьох процентів річних додається до заяви\./gi,
  penaltyText
);

out = out.replace(
  /Відповідно до частини другої статті 625 Цивільного кодексу України[\s\S]*?Детальний розрахунок інфляційних втрат додається до заяви\./gi,
  penaltyText
);

out = out.replace(
  /Відповідно до частини другої статті 625 Цивільного кодексу України[\s\S]*?Детальний розрахунок трьох процентів річних додається до заяви\./gi,
  penaltyText
);
  out = out.replace(
    /^\d+[\.\)]\s*Розрахунок інфляційних втрат\.\s*\n\d+[\.\)]\s*Розрахунок трьох процентів річних\.\s*$/gim,
    appendixText
  );
  out = out
    .replace(/^\d+[\.\)]\s*Розрахунок інфляційних втрат та трьох процентів річних\.\s*$/gim, appendixText)
    .replace(/^\d+[\.\)]\s*Розрахунок інфляційних втрат\.\s*$/gim, appendixText)
    .replace(/^\d+[\.\)]\s*Розрахунок трьох процентів річних\.\s*$/gim, appendixText);
  out = out.replace(/^\s*(1\.\s+Розрахунок[^\n]+)\s*\n\s*\1\s*$/gim, "$1");
  return out;
}

function courtNormalizeCourtFeeParagraph(text) {
  return String(text || "").replace(
    /^При зверненні до суду[\s\S]*?сплачено судовий збір у розмірі\s*\*\*([^*\n]+?)\*\*,\s*що підтверджується платіжним документом\./gim,
    "Заява подається до суду в електронній формі через підсистему «Електронний суд». З урахуванням коефіцієнта 0,8, передбаченого частиною третьою статті 4 Закону України «Про судовий збір», заявником сплачено судовий збір у розмірі **$1**, що підтверджується платіжним документом."
  );
}

function courtCleanOrgText(text, orgName) {
  let out = String(text || "");
  const org = String(orgName || "").trim();
  if (!org) return out;
  const escapedOrg = org.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  [
    "Житловим кооперативом",
    "Житлового кооперативу",
    "Житловий кооператив",
    "Житловому кооперативу",
    "Кооперативом",
    "Кооперативу",
    "ОСББ",
    "Об’єднанням співвласників багатоквартирного будинку",
    "Об’єднання співвласників багатоквартирного будинку"
  ].forEach(function (prefix) {
    const re = new RegExp(`${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+«?${escapedOrg}»?`, "gi");
    out = out.replace(re, org);
  });
  return out
    .replace(/Житловим кооперативом\s+(Житловий кооператив|ЖК|ЖБК)\b/gi, "$1")
    .replace(/Житлового кооперативу\s+(Житловий кооператив|ЖК|ЖБК)\b/gi, "$1")
    .replace(/Житловий кооператив\s+(Житловий кооператив|ЖК|ЖБК)\b/gi, "$1")
    .replace(/ОСББ\s+ОСББ\b/gi, "ОСББ");
}

function courtStripInactiveTemplateParts(text, options) {
  let out = String(text || "");
  if (!courtTemplateNeedTpv(options)) {
    out = out
      .replace(/^\d+[\.\)]\s+Копія договору[^\n]*(вивезення побутових|ТПВ)[^\n]*\n?/gim, "")
      .replace(/^\d+[\.\)]\s+Копія протоколу[^\n]*(вивезення побутових|ТПВ)[^\n]*\n?/gim, "")
      .replace(/^\d+[\.\)]\s+Копія [^\n]*(вивезення побутових|ТПВ)[^\n]*\n?/gim, "")
      .replace(/^\d+[\.\)]\s+Розрахунок [^\n]*(вивезення побутових|ТПВ)[^\n]*\n?/gim, "");
  }
  return out;
}

function courtWordPageBreak() {
  return '<br clear="all" style="mso-special-character:line-break;page-break-before:always">';
}

function courtWordSectionBreak() {
  return '<br clear="all" style="page-break-before:always;mso-break-type:section-break">';
}

function courtWordSectionBreakAfter() {
  return '<br clear="all" style="page-break-after:always;mso-break-type:section-break">';
}

function courtTemplateHtml(text, options) {
  let html = courtReplaceMarkdown(courtStripInactiveTemplateParts(courtNormalizeTemplate(text), options));
  const titleIndex = html.search(/<h[12]\b/i);
  if (titleIndex > 0) {
    const headerStyle = "margin:0cm;margin-bottom:0cm;text-align:left;text-indent:0cm;line-height:100%;mso-line-height-rule:exactly";
    const gapStyle = "margin:0cm;margin-bottom:0cm;text-align:left;text-indent:0cm;line-height:100%;mso-line-height-rule:exactly";
    const headerHtml = html.slice(0, titleIndex).replace(/<p style="[^"]*"/g, `<p style="${headerStyle}"`);
    html = `<table class="claim-header" style="width:100%;border-collapse:collapse;table-layout:fixed"><tr><td style="width:50%;border:none;padding:0">&nbsp;</td><td style="width:50%;border:none;padding:0">${headerHtml}</td></tr></table><p style="${gapStyle}">&nbsp;</p>${html.slice(titleIndex)}`;
  }
  return `<div class="WordSectionClaim" style="page:WordSectionClaim"><section class="claim">${html}</section></div>${courtWordSectionBreak()}`;
}

function courtNormalizeTemplate(text) {
  return String(text || "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function courtReplaceMarkdown(text) {
  const lines = courtNormalizeTemplate(text).split("\n");
  const pStyle = "margin:0cm;margin-bottom:0cm;text-align:justify;text-indent:1.0cm;line-height:100%;mso-line-height-rule:exactly";
  const h1Style = "margin:0cm;margin-bottom:0cm;text-align:center;line-height:100%;mso-line-height-rule:exactly";
  const h2Style = "margin:0cm;margin-bottom:0cm;text-align:center;line-height:100%;mso-line-height-rule:exactly";
  const h3Style = "margin:0cm;margin-bottom:0cm;text-align:justify;text-indent:0cm;line-height:100%;mso-line-height-rule:exactly";
  const liStyle = "margin:0cm;margin-bottom:0cm;text-align:justify;line-height:100%;mso-line-height-rule:exactly";
  let inOl = false;
  let inUl = false;
  const closeLists = function () {
    let s = "";
    if (inOl) { s += "</ol>"; inOl = false; }
    if (inUl) { s += "</ul>"; inUl = false; }
    return s;
  };
  return lines.map(function (line) {
    const t = line.trim();
    if (!t) {
      if (inOl || inUl) return "";
      return closeLists() + `<p style="${pStyle}">&nbsp;</p>`;
    }
    let match = t.match(/^#\s+(.+)/);
    if (match) return closeLists() + `<h1 style="${h1Style}">${courtInlineMarkdown(match[1])}</h1>`;
    match = t.match(/^##\s+(.+)/);
    if (match) return closeLists() + `<h2 style="${h2Style}">${courtInlineMarkdown(match[1])}</h2>`;
    match = t.match(/^###\s+(.+)/);
    if (match) return closeLists() + `<h3 style="${h3Style}">${courtInlineMarkdown(match[1])}</h3>`;
    match = t.match(/^\d+\.\s+(.+)/);
    if (match) {
      const open = inOl ? "" : (closeLists() + "<ol>");
      inOl = true;
      return `${open}<li style="${liStyle}">${courtInlineMarkdown(match[1])}</li>`;
    }
    match = t.match(/^\*\s+(.+)/);
    if (match) {
      const open = inUl ? "" : (closeLists() + "<ul>");
      inUl = true;
      return `${open}<li style="${liStyle}">${courtInlineMarkdown(match[1])}</li>`;
    }
    return closeLists() + `<p style="${pStyle}">${courtInlineMarkdown(t)}</p>`;
  }).join("") + closeLists();
}

function courtInlineMarkdown(text) {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function exportCourtDownload(html, fileName) {
  const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

async function exportCourtAccountWord(accountId, accountMeta, accountData, paymentData, options) {
  const selected = courtSelectedServiceIds(options);
  const calc = buildCourtRows(accountId, accountMeta, accountData, paymentData, options);
  const services = courtAvailableServices(accountData).filter(function (service) {
    return selected.has(String(service.id));
  });
  const lots = courtBuildLots(calc.rows, options);
  const debtByService = courtDebtByService(lots);
  const annual3 = options.annual3 ? calculateCourtAnnual3(lots, new Date()) : 0;
  let inflation = { total: 0, missing: 0 };
  let inflationRates = null;
  let inflationNote = "";
  if (options.inflation) {
    try {
      inflationRates = await fetchCourtInflationRates();
      inflation = calculateCourtInflation(lots, inflationRates, new Date());
      if (inflation.missing) inflationNote = "Індекс інфляції розраховано за доступними місяцями.";
    } catch (err) {
      inflationNote = `Індекс інфляції не розраховано: не вдалося прочитати індекси з бази (${err && err.message ? err.message : err}).`;
    }
  }
  const grandTotal = normalizeMoney(calc.closingDebt + annual3 + inflation.total);
  let courtFeeInfo = { livingWage: 0, courtFee: 0 };
  let courtFeeNote = "";
  try {
    courtFeeInfo = await fetchCourtFeeInfo(new Date());
  } catch (err) {
    courtFeeNote = `Судовий збір не розраховано: не вдалося прочитати прожитковий мінімум з бази (${err && err.message ? err.message : err}).`;
  }
  const totalWithCourtFee = normalizeMoney(grandTotal + (courtFeeInfo.courtFee || 0));
  const homeName = document.querySelector("#topbar-title")?.textContent || document.querySelector(".topbar-title")?.textContent || org || "";
  const homeCode = String(getParam("homeCode") || activeHomeCode || "");
  const homeMeta = (Array.isArray(homes) ? homes.find(function (h) { return String(h && h.code) === homeCode; }) : null) || {};
  const okpo = homeMeta.okpo || homeMeta.okpo1 || homeMeta.code || homeCode || "";
  const baseAddress = courtCleanFlatAddress(homeMeta.adr || homeMeta.adrfull || homeMeta.adrlong || document.getElementById("adr")?.textContent || accountMeta.adr || accountMeta.address || "");
  const addressText = [baseAddress, accountMeta.kv ? `кв. ${accountMeta.kv}` : ""].filter(Boolean).join(", ");
  const fio = accountMeta.fio || "";
  const accountNo = accountMeta.ls || accountMeta.kv || accountId;
  const showChargeTotal = services.length > 1;
  const serviceHead = services.map(function (service) {
    return `<th>${escapeHtml(service.name)}</th>`;
  }).join("");
  const tableColspan = 1 + services.length + (showChargeTotal ? 1 : 0) + 2;
  const serviceTotals = {};
  services.forEach(function (service) {
    serviceTotals[service.id] = normalizeMoney(calc.rows.reduce(function (sum, row) {
      return sum + (Number(row.charges[service.id]) || 0);
    }, 0));
  });
  const chargeTotal = normalizeMoney(calc.rows.reduce(function (sum, row) {
    return sum + (Number(row.chargeTotal) || 0);
  }, 0));
  const paidTotal = normalizeMoney(calc.rows.reduce(function (sum, row) {
    return sum + (row.payments || []).reduce(function (inner, payment) {
      return inner + courtPaymentSum(payment);
    }, 0);
  }, 0));
  const rowsHtml = calc.rows.map(function (row) {
    const noteParts = [];
    if (row.targetNote) noteParts.push(`Цільовий внесок: ${row.targetNote}`);
    row.notes.forEach(function (note) { if (noteParts.indexOf(note) < 0) noteParts.push(note); });
    const noteText = noteParts.join(" ");
    const bottomBorder = noteText ? ' style="border-bottom:1px solid #cfd6df"' : "";
    const chargesWithBorder = services.map(function (service) {
      return `<td class="num"${bottomBorder}>${row.charges[service.id] ? courtMoney(row.charges[service.id]) : ""}</td>`;
    }).join("");
    return `<tr>
      <td${noteText ? ' rowspan="2"' : ""}>${escapeHtml(row.label)}</td>
      ${chargesWithBorder}
      ${showChargeTotal ? `<td class="num"${bottomBorder}>${row.chargeTotal ? courtMoney(row.chargeTotal) : ""}</td>` : ""}
      <td${bottomBorder}>${escapeHtml(courtPaymentText(row.payments))}</td>
      <td class="num"${bottomBorder}>${courtMoney(row.balance)}</td>
    </tr>${noteText ? `<tr class="court-note-row"><td colspan="${tableColspan - 1}" style="border-top:1px solid #cfd6df;border-bottom:1px solid #444;color:#333;font-size:8.5pt">${escapeHtml(noteText)}</td></tr>` : ""}`;
  }).join("");
  const totalsChargesHtml = services.map(function (service) {
    return `<td class="num"><strong>${courtMoney(serviceTotals[service.id])}</strong></td>`;
  }).join("");
  const includedServices = services.map(function (service) {
    return `<li>${escapeHtml(service.id)}: ${escapeHtml(service.name)}</li>`;
  }).join("");
  const penaltyRows = buildCourtPenaltyRows(lots, inflationRates, new Date(), !!options.annual3, !!options.inflation && !!inflationRates);
  const penaltyRowsHtml = penaltyRows.map(function (row) {
    return `<tr>
      <td>${escapeHtml(row.label)}</td>
      <td class="num">${courtMoney(row.rest)}</td>
      <td>${escapeHtml(row.period)}</td>
      <td class="num">${row.days}</td>
      <td class="num">${row.index == null ? "" : row.index.toFixed(6).replace(".", ",")}</td>
      <td class="num">${options.inflation ? courtMoney(row.inflationAmount) : ""}</td>
      <td class="num">${options.annual3 ? courtMoney(row.annual3Amount) : ""}</td>
    </tr>`;
  }).join("");
  const penaltyRestTotal = normalizeMoney(penaltyRows.reduce(function (sum, row) {
    return sum + (Number(row.rest) || 0);
  }, 0));
  const template = await fetchCourtTemplate(homeCode, homeName, options);
  const templatePrefix = template && template.body
    ? courtTemplateHtml(courtReplaceTemplateText(template.body, courtPlaceholderMap(accountId, accountMeta, calc, annual3, inflation, grandTotal, totalWithCourtFee, homeName, okpo, addressText, homeMeta, debtByService, options, courtFeeInfo)), options)
    : "";
  const accountSectionName = services.length < 5 ? "WordSectionClaim" : "WordSectionLandscape";
  const showPenaltyTable = !!(options.annual3 || options.inflation);
  const accountSectionBreakAfter = courtWordSectionBreakAfter();
  const html = `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="uk-UA">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Language" content="uk-UA">
<title>Копія особового рахунку № ${escapeHtml(accountNo)}</title>
<xml>
<w:WordDocument>
<w:View>Print</w:View>
<w:Zoom>100</w:Zoom>
<w:DoNotOptimizeForBrowser/>
</w:WordDocument>
</xml>
<style>
@page WordSectionClaim{size:595.3pt 841.9pt;mso-page-orientation:portrait;margin:28.35pt 28.35pt 28.35pt 56.7pt}
@page WordSectionLandscape{size:841.9pt 595.3pt;mso-page-orientation:landscape;margin:28.35pt 28.35pt 28.35pt 56.7pt}
div.WordSectionClaim{page:WordSectionClaim}
div.WordSectionLandscape{page:WordSectionLandscape}
body{font-family:Arial, sans-serif;color:#111;font-size:10pt;line-height:100%;mso-line-height-rule:exactly;mso-ansi-language:UK;mso-fareast-language:UK}
*{mso-ansi-language:UK;mso-fareast-language:UK}
h1{font-size:16pt;text-align:center;margin:0 0 4mm}
h2{font-size:12pt;margin:5mm 0 2mm}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:2mm 8mm;margin-bottom:4mm}
.meta div{font-size:11pt}
table{border-collapse:collapse;width:100%;table-layout:fixed}
th,td{border:1px solid #444;padding:3px 4px;vertical-align:top}
th{background:#eef2f6;text-align:center}
tfoot td{font-weight:bold;background:#f3f6fa}
.num{text-align:right;white-space:nowrap}
.court-note-row td{border-top:1px solid #cfd6df;border-bottom:1px solid #444;color:#333;font-size:8.5pt}
.summary{width:70%;margin-top:3mm;border-collapse:collapse}
.summary td{border:none;padding:2px 0}
.summary td:first-child{font-weight:bold}
.penalty-table{width:100%;margin-top:3mm;font-size:9pt}
.note{font-size:9pt;color:#333}
.claim{font-size:12pt;line-height:1;mso-line-height-rule:exactly}
.claim-header{width:100%;border-collapse:collapse;table-layout:fixed}
.claim-header td{border:none;padding:0}
.claim-header p{margin:0cm;margin-bottom:0cm;text-align:left;text-indent:0cm;line-height:100%;mso-line-height-rule:exactly}
.claim h1{font-size:16pt;text-align:center;margin:0}
.claim h2{font-size:13pt;text-align:center;margin:0}
.claim h3{font-size:12pt;margin:0}
.claim p{margin:0;text-align:justify;text-indent:1cm}
.claim ul,.claim ol{margin:0 0 0 8mm;padding-left:7mm;text-align:justify}
.claim li{margin:0;text-align:justify}
.page-break-before{page-break-before:always}
</style>
</head>
<body>
${templatePrefix}
<div class="${accountSectionName}" style="page:${accountSectionName}">
<section class="court-account-section">
<h1>Копія особового рахунку № ${escapeHtml(accountNo)}<br>та розрахунок заборгованості</h1>
<div class="meta">
  <div><strong>Організація:</strong> ${escapeHtml(homeName)}</div>
  <div><strong>Період:</strong> ${escapeHtml(courtMonthLabel(calc.startCode))} - ${escapeHtml(courtMonthLabel(calc.endCode))}</div>
  <div><strong>Боржник:</strong> ${escapeHtml(fio)}</div>
  <div><strong>Адреса:</strong> ${escapeHtml(addressText)}</div>
</div>
<h2>Види нарахувань, включені до розрахунку</h2>
<ul>${includedServices}</ul>
${calc.openingDebt ? `<p><strong>Заборгованість на початок періоду:</strong> ${courtMoney(calc.openingDebt)}</p>` : ""}
<h2>Розрахунок нарахувань, оплат і заборгованості</h2>
<table>
  <thead>
    <tr>
      <th style="width:28mm">Місяць</th>
      ${serviceHead}
      ${showChargeTotal ? '<th style="width:28mm">Нараховано разом</th>' : ""}
      <th style="width:45mm">Оплати</th>
      <th style="width:30mm">Борг на кінець</th>
    </tr>
  </thead>
  <tbody>${rowsHtml}</tbody>
  <tfoot>
    <tr>
      <td>Разом</td>
      ${totalsChargesHtml}
      ${showChargeTotal ? `<td class="num">${courtMoney(chargeTotal)}</td>` : ""}
      <td class="num">${courtMoney(paidTotal)}</td>
      <td class="num">${courtMoney(calc.closingDebt)}</td>
    </tr>
  </tfoot>
</table>
</section>
</div>
${accountSectionBreakAfter}
<div class="WordSectionClaim" style="page:WordSectionClaim">
${showPenaltyTable ? `<h2>Розрахунок інфляційних втрат та 3% річних</h2>
<p class="note">Розрахунок виконано за непогашеними залишками нарахувань за період прострочення. Інфляційні втрати розраховано із застосуванням щомісячних індексів інфляції; 3% річних розраховано за формулою: сума боргу × 3% × кількість днів прострочення / 365.</p>
<table class="penalty-table">
  <thead><tr><th>Місяць</th><th>Непогашений залишок</th><th>Період прострочення</th><th>Днів</th><th>Коефіцієнт</th><th>Інфляційні втрати</th><th>3% річних</th></tr></thead>
  <tbody>${penaltyRowsHtml || '<tr><td colspan="7">Немає непогашених залишків для нарахування інфляційних втрат та 3% річних.</td></tr>'}</tbody>
  <tfoot><tr><td>Разом</td><td class="num">${courtMoney(penaltyRestTotal)}</td><td></td><td></td><td></td><td class="num">${options.inflation ? courtMoney(inflation.total) : ""}</td><td class="num">${options.annual3 ? courtMoney(annual3) : ""}</td></tr></tfoot>
</table>` : ""}
<h2>Підсумок до стягнення</h2>
<table class="summary">
  <tr><td>Основна заборгованість</td><td class="num">${courtMoney(calc.closingDebt)}</td></tr>
  <tr><td>3% річних</td><td class="num">${options.annual3 ? courtMoney(annual3) : "не нараховувались"}</td></tr>
  <tr><td>Індекс інфляції</td><td class="num">${options.inflation ? courtMoney(inflation.total) : "не нараховувався"}</td></tr>
  <tr><td>Разом за основними вимогами</td><td class="num"><strong>${courtMoney(grandTotal)}</strong></td></tr>
  <tr><td>Судовий збір</td><td class="num">${courtFeeInfo.courtFee ? courtMoney(courtFeeInfo.courtFee) : "не розраховано"}</td></tr>
  <tr><td>Разом із судовим збором</td><td class="num"><strong>${courtMoney(totalWithCourtFee)}</strong></td></tr>
</table>
${inflationNote ? `<p class="note">${escapeHtml(inflationNote)}</p>` : ""}
${courtFeeNote ? `<p class="note">${escapeHtml(courtFeeNote)}</p>` : ""}
<p class="note">Розрахунок сформовано за даними особового рахунку, оплатами та нарахуваннями, що містяться в обліковій системі.</p>
</div>
</body>
</html>`;
  exportCourtDownload(html, `Копія особового рахунку ${accountNo}.doc`);
}

function setupResidentSectionMenu(menuRoot, sectionDefs, defaultKey) {
  if (!menuRoot) return;
  const sections = (Array.isArray(sectionDefs) ? sectionDefs : []).filter(function (section) {
    const target = section && section.target;
    if (!target) return false;
    if (target.style && target.style.display === "none") return false;
    return true;
  });

  if (!sections.length) {
    menuRoot.innerHTML = "";
    menuRoot.hidden = true;
    return;
  }

  menuRoot.hidden = false;
  menuRoot.classList.remove(
    "resident-section-menu-count-4",
    "resident-section-menu-count-5",
    "resident-section-menu-count-6"
  );
  menuRoot.classList.add(`resident-section-menu-count-${sections.length}`);
  menuRoot.innerHTML = `
    <div class="resident-section-menu-buttons">
      ${sections.map(function (section) {
        const iconHtml = section.icon
          ? `<span class="resident-section-menu-icon" aria-hidden="true" data-lucide="${section.icon}"></span>`
          : "";
        return `<button type="button" class="resident-section-menu-btn" data-resident-section="${section.key}" data-section-title="${section.title}" aria-label="${section.title}" aria-pressed="false">${iconHtml}<span>${section.label}</span></button>`;
      }).join("")}
    </div>
    <div class="resident-section-menu-hint" aria-live="polite"></div>
  `;

  sections.forEach(function (section) {
    section.target.classList.add("resident-section-panel");
    section.target.setAttribute("data-resident-panel", section.key);
    section.target.querySelectorAll("details").forEach(function (details) {
      details.open = true;
    });
  });

  const buttons = Array.from(menuRoot.querySelectorAll(".resident-section-menu-btn"));
  const hintEl = menuRoot.querySelector(".resident-section-menu-hint");
  const availableKeys = new Set(sections.map(function (section) { return section.key; }));
  const urlSectionKey = residentGetUrlParam("section");
  let activeKey = availableKeys.has(urlSectionKey)
    ? urlSectionKey
    : (defaultKey === "" ? "" : (availableKeys.has(defaultKey) ? defaultKey : sections[0].key));
  let hintTimer = 0;
  let hintText = "";
  let hoveredKey = "";
  let pressedKey = "";
  const setHintText = function (text) {
    if (!hintEl) return;
    const nextText = String(text || "");
    if (hintText === nextText) return;
    window.clearTimeout(hintTimer);
    const oldItem = hintEl.querySelector(".resident-section-menu-hint-item.is-current");
    const newItem = document.createElement("span");
    newItem.className = "resident-section-menu-hint-item is-entering";
    newItem.textContent = nextText;
    hintEl.classList.add("is-visible");
    hintEl.appendChild(newItem);
    void newItem.offsetWidth;
    if (oldItem) {
      oldItem.classList.remove("is-current");
      oldItem.classList.add("is-leaving");
    }
    newItem.classList.remove("is-entering");
    newItem.classList.add("is-current");
    hintText = nextText;
    hintTimer = window.setTimeout(function () {
      hintEl.querySelectorAll(".resident-section-menu-hint-item.is-leaving").forEach(function (item) {
        item.remove();
      });
      if (!nextText) {
        newItem.remove();
        hintEl.classList.remove("is-visible");
      }
    }, 240);
  };
  const getButtonTitle = function (key) {
    const btn = buttons.find(function (button) {
      return button.getAttribute("data-resident-section") === key;
    });
    return btn ? String(btn.getAttribute("data-section-title") || "") : "";
  };
  const showActiveHint = function () {
    setHintText(getButtonTitle(activeKey));
  };
  const triggerResidentEnter = function (el, className) {
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  };

  const setActiveSection = function (key) {
    activeKey = key === "" ? "" : (availableKeys.has(key) ? key : sections[0].key);
    sections.forEach(function (section) {
      const active = section.key === activeKey;
      section.target.hidden = !active;
      if (active) {
        triggerResidentEnter(section.target, "is-entering");
      } else {
        section.target.classList.remove("is-entering");
      }
    });
    buttons.forEach(function (btn) {
      const active = btn.getAttribute("data-resident-section") === activeKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    setHintText(getButtonTitle(activeKey));
    if (activeKey === "flat") {
      scheduleResidentFlatGridLayout(document.querySelector(".resident-flat-grid"));
    }
  };

  buttons.forEach(function (btn) {
    btn.onclick = function () {
      const nextKey = btn.getAttribute("data-resident-section");
      setActiveSection(nextKey);
      residentReplaceUrlState({ section: nextKey, focus: null });
    };
    btn.onmouseenter = function () {
      hoveredKey = btn.getAttribute("data-resident-section") || "";
      setHintText(btn.getAttribute("data-section-title"));
    };
    btn.onfocus = function () {
      setHintText(btn.getAttribute("data-section-title"));
    };
    btn.onmousedown = function () {
      pressedKey = btn.getAttribute("data-resident-section") || "";
      setHintText(btn.getAttribute("data-section-title"));
    };
    btn.onmouseup = function () {
      pressedKey = "";
      hoveredKey = btn.getAttribute("data-resident-section") || "";
      setHintText(btn.getAttribute("data-section-title"));
    };
    btn.onmouseleave = function () {
      if (pressedKey) return;
      hoveredKey = "";
      showActiveHint();
    };
    btn.onblur = function () {
      if (pressedKey) return;
      showActiveHint();
    };
  });
  setActiveSection(activeKey);
  if (activeKey === "contacts" && residentGetUrlParam("focus") === "accounting") {
    window.setTimeout(function () {
      const panel = document.querySelector('.resident-section-panel[data-resident-panel="contacts"]');
      const target = panel ? findResidentContactTarget(panel) : null;
      (target || panel || menuRoot).scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(function () {
        highlightResidentContactTarget(target);
      }, 650);
    }, 250);
  }
}

function residentGetUrlParam(name) {
  try {
    return new URLSearchParams(window.location.search || "").get(name) || "";
  } catch (_) {
    return "";
  }
}

function residentReplaceUrlState(updates) {
  if (!window.history || typeof window.history.replaceState !== "function") return;
  const params = new URLSearchParams(window.location.search || "");
  Object.keys(updates || {}).forEach(function (key) {
    const value = updates[key];
    if (value === null || value === undefined || value === "") {
      params.delete(key);
    } else {
      params.set(key, String(value));
    }
  });
  const nextQuery = params.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash || ""}`;
  window.history.replaceState(window.history.state || null, document.title, nextUrl);
}

window.residentCleanLegacyUrlParams = function () {
  residentReplaceUrlState({
    homeCode: null,
    actionCode: null,
    kv: null
  });
};

function findResidentContactTarget(panel) {
  const cards = Array.from(panel.querySelectorAll(".resident-contact-card"));
  return cards.find(function (card) {
    return /бухгалтер|абон|облік/i.test(card.textContent || "");
  });
}

function highlightResidentContactTarget(target) {
  if (!target) return;
  target.classList.remove("resident-contact-card-highlight");
  void target.offsetWidth;
  target.classList.add("resident-contact-card-highlight");
  window.setTimeout(function () {
    target.classList.remove("resident-contact-card-highlight");
  }, 1950);
}

function openResidentSectionFromLink(sectionKey, options) {
  const key = String(sectionKey || "");
  if (!key) return false;
  const menuRoot = document.querySelector(".resident-section-menu");
  const button = menuRoot ? menuRoot.querySelector(`.resident-section-menu-btn[data-resident-section="${key}"]`) : null;
  if (!button) return false;
  button.click();
  residentReplaceUrlState({
    section: key,
    focus: options && options.highlightContact && key === "contacts" ? "accounting" : null
  });
  window.requestAnimationFrame(function () {
    const panel = document.querySelector(`.resident-section-panel[data-resident-panel="${key}"]`);
    if (options && options.highlightContact && key === "contacts") {
      const target = panel ? findResidentContactTarget(panel) : null;
      (target || panel || menuRoot).scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(function () {
        highlightResidentContactTarget(target);
      }, 650);
      return;
    }
    (panel || menuRoot).scrollIntoView({ behavior: "smooth", block: "start" });
  });
  return true;
}

function bindResidentSectionInlineLinks(root) {
  if (!root || root.__residentInlineLinksBound) return;
  root.__residentInlineLinksBound = true;
  root.addEventListener("click", function (event) {
    const trigger = event.target.closest("[data-resident-open-section]");
    if (!trigger || !root.contains(trigger)) return;
    const sectionKey = trigger.getAttribute("data-resident-open-section");
    if (openResidentSectionFromLink(sectionKey, {
      highlightContact: trigger.hasAttribute("data-resident-highlight-contact")
    })) {
      event.preventDefault();
    }
  });
}

function ensurePayButton(payUrl, isResidentMode) {
  const host = document.querySelector("#header .buttons-container");
  if (!host) return;

  let button = document.getElementById("payLinkBtn");
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.id = "payLinkBtn";
    button.className = "xls-button pay-link-button";
    button.title = "Оплатити";
    button.setAttribute("aria-label", button.title);
    button.textContent = "Оплатити";
    host.appendChild(button);
  }

  if (!isResidentMode || !payUrl) {
    button.style.display = "none";
    button.onclick = null;
    return;
  }

  button.style.display = "";
  button.onclick = function () {
    window.open(payUrl, "_blank", "noopener,noreferrer");
  };
}

function moneyText(value) {
  const num = Number(value) || 0;
  return `${num.toFixedWithComma()} грн`;
}

function base64UrlEncodeUtf8(input) {
  const text = String(input || "");
  let binary = "";
  const bytes = new TextEncoder().encode(text);
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function buildNbuQrLink(params) {
  const receiver = String(params?.receiver || "").trim();
  const iban = String(params?.iban || "").trim();
  if (!receiver || !iban || receiver === "—" || iban === "—") return "";

  const code = String(params?.code || "").trim();
  const purpose = String(params?.purpose || "").trim();
  const amountNum = Math.max(Number(params?.amount) || 0, 0);
  const amount = amountNum.toFixed(2);

  let payload = [
    "BCD",
    "002",
    "2",
    "UCT",
    "",
    receiver,
    iban,
    `UAH${amount}`,
    code,
    "",
    "",
    purpose,
    "",
    ""
  ].join("\n");

  if (payload.length > 500) payload = payload.slice(0, 500);
  payload = payload.replace(/і/g, "i").replace(/І/g, "I");
  return `https://bank.gov.ua/qr/${base64UrlEncodeUtf8(payload)}`;
}

function buildQrImageUrl(data, size) {
  const safeSize = Number(size) > 0 ? Number(size) : 220;
  return "https://api.qrserver.com/v1/create-qr-code/?" +
    "size=" + encodeURIComponent(`${safeSize}x${safeSize}`) +
    "&ecc=L" +
    "&qzone=4" +
    "&format=svg" +
    "&data=" + encodeURIComponent(String(data || ""));
}

function openResidentQrModal(options) {
  const src = options && options.src ? String(options.src) : "";
  if (!src) return;
  if (options && options.qrMethod) {
    residentReplaceUrlState({ qr: options.qrMethod });
  }
  const existing = document.getElementById("residentQrModal");
  if (existing) existing.remove();

  const overlay = document.createElement("div");
  overlay.id = "residentQrModal";
  overlay.className = "resident-qr-modal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");

  const panel = document.createElement("div");
  panel.className = "resident-qr-modal-panel";

  const frame = document.createElement("div");
  frame.className = "resident-qr-modal-frame";

  const img = document.createElement("img");
  img.className = "resident-qr-modal-img";
  img.src = src;
  img.alt = options && options.alt ? String(options.alt) : "QR";
  frame.appendChild(img);

  if (options && options.hasIcon) {
    const icon = document.createElement("img");
    icon.className = "resident-qr-modal-icon";
    icon.src = "img/24.png";
    icon.alt = "";
    icon.setAttribute("aria-hidden", "true");
    frame.appendChild(icon);
  }

  const caption = document.createElement("div");
  caption.className = "resident-qr-modal-caption";
  caption.textContent = options && options.caption ? String(options.caption) : "";

  const closeModal = function () {
    overlay.remove();
    residentReplaceUrlState({ qr: null });
    document.removeEventListener("keydown", onKeyDown);
  };
  function onKeyDown(event) {
    if (event.key === "Escape") closeModal();
  }

  panel.appendChild(frame);
  if (caption.textContent) panel.appendChild(caption);
  overlay.appendChild(panel);
  overlay.addEventListener("click", closeModal);
  document.addEventListener("keydown", onKeyDown);
  document.body.appendChild(overlay);
}

function moneySigned(value) {
  return `${(Number(value) || 0).toFixedWithComma()} грн`;
}

function normalizeMoney(value) {
  const num = Number(value) || 0;
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100;
  return Math.abs(rounded) < 0.005 ? 0 : rounded;
}

function formatResidentAsOfDate(rawDateTime) {
  const raw = String(rawDateTime || "").trim();
  if (!raw) return "—";
  const datePart = raw.split(" ")[0] || "";
  if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(datePart)) {
    return `${datePart} року`;
  }
  return raw;
}

function balanceMeta(balance) {
  const value = normalizeMoney(balance);
  if (value > 0) {
    return {
      cls: "debt",
      status: "Заборгованість",
      currentLabel: "Поточна заборгованість складає"
    };
  }
  if (value < 0) {
    return {
      cls: "credit",
      status: "Переплата",
      currentLabel: "Поточна переплата складає"
    };
  }
  return {
    cls: "neutral",
    status: "Заборгованості немає",
    currentLabel: "Поточний баланс складає"
  };
}

function openingBalanceLabel(value) {
  const num = Number(value) || 0;
  if (num > 0) return "На початок року заборгованість складала";
  if (num < 0) return "На початок року була переплата";
  return "На початок року баланс рахунку складав";
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseJsonLike(value, fallback) {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (_) {
    return fallback;
  }
}

function parseSpendingPayload(rawSpending) {
  const parsed = parseJsonLike(rawSpending, {});
  const dict = parseJsonLike(parsed && parsed.dict, {});
  const data = parseJsonLike(parsed && parsed.data, {});
  return {
    dict: dict && typeof dict === "object" ? dict : {},
    data: data && typeof data === "object" ? data : {}
  };
}

function normalizeExpensesStartMonth(rawValue) {
  const text = String(rawValue ?? "").trim().toLowerCase();
  if (!text || text === "0" || text === "false" || text === "f" || text === "no" || text === "n") return 0;
  if (text === "true" || text === "t" || text === "yes" || text === "y") return 1;
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function normalizeResidentHistoryStartMonth(rawValue) {
  const n = Number(String(rawValue ?? "").trim());
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 24301;
}

function getHistoryOpeningLabel(balance, year, month) {
  const amount = Number(balance) || 0;
  const monthNum = Number(month) || 1;
  const yearNum = Number(year) || "";
  const kind = amount < 0 ? "\u0412\u0445\u0456\u0434\u043d\u0430 \u043f\u0435\u0440\u0435\u043f\u043b\u0430\u0442\u0430" : "\u0412\u0445\u0456\u0434\u043d\u0438\u0439 \u0431\u043e\u0440\u0433";
  if (monthNum === 1) return kind + " \u043d\u0430 \u043f\u043e\u0447\u0430\u0442\u043e\u043a \u0440\u043e\u043a\u0443";
  return kind + " \u043d\u0430 1 " + getMonthNameByCase(monthNum, "gen") + " " + yearNum + " \u0440.";
}

function filterSpendingPayloadByStartMonth(spendingPayload, startMonth) {
  const start = normalizeExpensesStartMonth(startMonth);
  if (!start || start <= 1) return spendingPayload;
  const sourceData = spendingPayload && spendingPayload.data && typeof spendingPayload.data === "object"
    ? spendingPayload.data
    : {};
  const filteredData = {};
  Object.keys(sourceData).forEach(function (yearKey) {
    const yearNum = Number(yearKey);
    const yearData = sourceData[yearKey];
    if (!Number.isFinite(yearNum) || !yearData || typeof yearData !== "object") return;
    Object.keys(yearData).forEach(function (monthKey) {
      const monthNum = Number(monthKey);
      if (!Number.isFinite(monthNum) || monthNum < 1 || monthNum > 12) return;
      if (yearNum * 12 + monthNum < start) return;
      if (!filteredData[yearKey]) filteredData[yearKey] = {};
      filteredData[yearKey][monthKey] = yearData[monthKey];
    });
  });
  return {
    dict: spendingPayload && spendingPayload.dict && typeof spendingPayload.dict === "object" ? spendingPayload.dict : {},
    data: filteredData
  };
}

function spendingMonthShortLabel(monthNum) {
  const labels = ["січ", "лют", "бер", "квіт", "трав", "черв", "лип", "серп", "вер", "жовт", "лист", "груд"];
  return labels[Math.max(1, Math.min(12, Number(monthNum) || 1)) - 1];
}

function spendingMonthTitleLabel(monthNum) {
  const labels = ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень", "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"];
  return labels[Math.max(1, Math.min(12, Number(monthNum) || 1)) - 1];
}

function decodeStoredMonth(serialMonth) {
  const n = Number(serialMonth);
  if (!Number.isFinite(n)) return null;
  // Old/invalid serials are not treated as posting month labels.
  if (n < 24000) return null;
  const year = Math.floor((n - 1) / 12);
  const month = n - year * 12;
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return null;
  return { year: year, month: month };
}

function getSpendingMonthEntries(spendingDataByYear, yearKey, monthNum) {
  const yearData = spendingDataByYear && typeof spendingDataByYear === "object" ? spendingDataByYear[String(yearKey)] : null;
  if (!yearData || typeof yearData !== "object") return [];
  const num = Math.max(1, Math.min(12, Number(monthNum) || 1));
  const padded = String(num).padStart(2, "0");
  const plain = String(num);
  const raw = yearData[padded] || yearData[plain] || [];
  return Array.isArray(raw) ? raw : [];
}

function getSpendingMonthsForYear(spendingDataByYear, yearKey) {
  const yearData = spendingDataByYear && typeof spendingDataByYear === "object" ? spendingDataByYear[String(yearKey)] : null;
  if (!yearData || typeof yearData !== "object") return [];
  const monthsSet = new Set();
  Object.keys(yearData).forEach(function (monthKey) {
    const monthNum = Number(monthKey);
    if (!Number.isFinite(monthNum) || monthNum < 1 || monthNum > 12) return;
    const entries = getSpendingMonthEntries(spendingDataByYear, yearKey, monthNum);
    if (Array.isArray(entries) && entries.length > 0) monthsSet.add(monthNum);
  });
  return Array.from(monthsSet).sort(function (a, b) { return a - b; });
}

function hasSpendingData(spendingPayload) {
  const data = spendingPayload && spendingPayload.data;
  if (!data || typeof data !== "object") return false;
  return Object.keys(data).some(function (yearKey) {
    return getSpendingMonthsForYear(data, yearKey).length > 0;
  });
}

function renderResidentSpendingBlock(root, rawSpending, accountMeta, expensesStartMonth) {
  if (!root) return;
  root.innerHTML = "";
  root.style.display = "none";

  const spendingPayload = filterSpendingPayloadByStartMonth(
    parseSpendingPayload(rawSpending),
    expensesStartMonth
  );
  if (!hasSpendingData(spendingPayload)) return;

  root.style.display = "";
  root.innerHTML = `
    <details class="resident-spending-details">
      <summary><span class="resident-title-icon" aria-hidden="true" data-lucide="banknote-arrow-down"></span><span>Витрати будинку</span></summary>
      <div class="resident-spending-body">
        <div class="resident-spending-panel resident-spending-controls">
          <div class="resident-spending-years"></div>
          <div class="resident-spending-months"></div>
          <div class="resident-spending-caption">
            <strong class="resident-spending-caption-month"></strong>
          </div>
        </div>
        <div class="resident-spending-panel resident-spending-results">
          <div class="resident-spending-table">
            <div class="resident-spending-rows"></div>
            <div class="resident-spending-total">
              <span>Усього витрат</span>
              <strong class="resident-spending-total-value"></strong>
            </div>
          </div>
        </div>
      </div>
    </details>
  `;

  const details = root.querySelector(".resident-spending-details");
  if (details) details.open = false;

  const yearsHost = root.querySelector(".resident-spending-years");
  const monthsHost = root.querySelector(".resident-spending-months");
  const rowsHost = root.querySelector(".resident-spending-rows");
  const captionMonthEl = root.querySelector(".resident-spending-caption-month");
  const totalEl = root.querySelector(".resident-spending-total-value");
  if (!yearsHost || !monthsHost || !rowsHost || !captionMonthEl || !totalEl) return;

  const years = Object.keys(spendingPayload.data || {})
    .filter(function (y) { return /^\d{4}$/.test(String(y)); })
    .sort(function (a, b) { return Number(b) - Number(a); });
  if (!years.length) {
    root.innerHTML = "";
    root.style.display = "none";
    return;
  }

  const state = {
    year: years[0],
    month: 1
  };

  function pickDefaultMonth(yearKey) {
    const months = getSpendingMonthsForYear(spendingPayload.data, yearKey);
    if (!months.length) return 1;
    return months[months.length - 1];
  }

  state.month = pickDefaultMonth(state.year);

  function renderRows() {
    const entries = getSpendingMonthEntries(spendingPayload.data, state.year, state.month);
    const groupedRows = new Map();
    const categoryOrder = [];
    let rowSeq = 0;
    let total = 0;

    entries.forEach(function (entry) {
      if (!Array.isArray(entry) || entry.length < 2) return;
      const rawId = entry[0];
      const amount = Number(entry[1]);
      if (!Number.isFinite(amount)) return;

      const idKey = String(rawId == null ? "" : rawId);
      const categoryName = String(spendingPayload.dict[idKey] || "").trim() || `Категорія ${idKey}`;
      if (!groupedRows.has(idKey)) {
        groupedRows.set(idKey, []);
        categoryOrder.push(idKey);
      }
      groupedRows.get(idKey).push({
        baseName: categoryName,
        amount: normalizeMoney(amount),
        postedYear: (function () {
          const postedMonth = decodeStoredMonth(entry[2]);
          return postedMonth && Number.isFinite(postedMonth.year) ? postedMonth.year : null;
        })(),
        postedMonth: (function () {
          const postedMonth = decodeStoredMonth(entry[2]);
          return postedMonth && Number.isFinite(postedMonth.month) ? postedMonth.month : null;
        })(),
        sortMonth: (function () {
          const postedMonth = decodeStoredMonth(entry[2]);
          return postedMonth && Number.isFinite(postedMonth.month) ? postedMonth.month : state.month;
        })(),
        seq: rowSeq++
      });
      total = normalizeMoney(total + amount);
    });

    const orderedRows = [];
    categoryOrder.forEach(function (idKey) {
      const rows = (groupedRows.get(idKey) || []).slice().sort(function (a, b) {
        if (a.sortMonth !== b.sortMonth) return a.sortMonth - b.sortMonth;
        return a.seq - b.seq;
      });
      rows.forEach(function (row) {
        orderedRows.push(row);
      });
    });

    captionMonthEl.textContent = `${spendingMonthTitleLabel(state.month)} ${state.year}`;
    totalEl.textContent = `${Math.abs(total).toFixedWithComma()} грн`;

    if (!orderedRows.length) {
      rowsHost.innerHTML = '<div class="resident-spending-empty">Немає витрат за обраний місяць.</div>';
      return;
    }

    const desktopRowsHtml = orderedRows.map(function (item) {
      const hasDifferentPostingMonth = Number.isFinite(item.postedMonth)
        && item.postedMonth !== Number(state.month);
      const monthSuffix = hasDifferentPostingMonth && item.postedMonth > 1
        ? ` за ${spendingMonthShortLabel(item.postedMonth)}.`
        : "";
      const name = escapeHtml(`${item.baseName}${monthSuffix}`);
      const amountNum = Number(item.amount) || 0;
      const amount = `${Math.abs(amountNum).toFixedWithComma()} грн`;
      return `<div class="resident-spending-row resident-desktop-card-line"><span class="resident-spending-name resident-desktop-card-label">${name}</span><span class="resident-spending-label resident-spending-label-amount">Витрати будинку:</span><strong class="resident-spending-amount resident-desktop-card-amount">${amount}</strong></div>`;
    }).join("");

    const monthLongLabel = function (monthNum) {
      const labels = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];
      const m = Math.max(1, Math.min(12, Number(monthNum) || 1));
      return labels[m - 1];
    };

    const mobileGroupCards = categoryOrder.map(function (idKey) {
      const rows = (groupedRows.get(idKey) || []).slice().sort(function (a, b) {
        if (a.sortMonth !== b.sortMonth) return a.sortMonth - b.sortMonth;
        return a.seq - b.seq;
      });
      if (!rows.length) return "";
      const groupName = escapeHtml(rows[0].baseName || "");
      const singleCurrentMonthRow = rows.length === 1 && Number(rows[0].sortMonth) === Number(state.month);
      const bodyRows = rows.map(function (row) {
        const amountNum = Number(row.amount) || 0;
        const amount = `${Math.abs(amountNum).toFixedWithComma()} грн`;
        return `<div class="resident-spending-mobile-row resident-mobile-card-line"><span class="resident-spending-mobile-month resident-mobile-card-label">${monthLongLabel(row.sortMonth)}</span><strong class="resident-spending-mobile-amount resident-mobile-card-amount">${amount}</strong></div>`;
      }).join("");
      const singleHeaderAmount = singleCurrentMonthRow
        ? `<strong class="resident-spending-mobile-card-head-amount resident-mobile-card-amount">${Math.abs(Number(rows[0].amount) || 0).toFixedWithComma()} грн</strong>`
        : "";
      return `
        <section class="resident-spending-mobile-card resident-mobile-card">
          <header class="resident-spending-mobile-card-head">
            <strong class="resident-spending-mobile-card-title resident-mobile-card-title">${groupName}</strong>
            ${singleHeaderAmount}
          </header>
          ${singleCurrentMonthRow ? "" : `<div class="resident-spending-mobile-table-body">${bodyRows}</div>`}
        </section>
      `;
    }).join("");

    const mobileTotalCard = `
      <section class="resident-spending-mobile-total-card resident-mobile-card">
        <header class="resident-spending-mobile-card-head">
          <strong class="resident-spending-mobile-card-title resident-mobile-card-title">Усього</strong>
        </header>
        <div class="resident-spending-mobile-total-rows">
          <div class="resident-spending-mobile-total-row resident-mobile-card-line"><span class="resident-mobile-card-label">Витрати будинку</span><strong class="resident-mobile-card-amount">${Math.abs(total).toFixedWithComma()} грн</strong></div>
        </div>
      </section>
    `;

    rowsHost.innerHTML = `
      <div class="resident-spending-desktop-list">${desktopRowsHtml}</div>
      <div class="resident-spending-mobile-list">${mobileGroupCards}${mobileTotalCard}</div>
    `;
  }

  function renderMonths() {
    const availableMonths = new Set(getSpendingMonthsForYear(spendingPayload.data, state.year));
    monthsHost.innerHTML = "";
    for (let m = 1; m <= 12; m += 1) {
      const hasData = availableMonths.has(m);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "resident-period-chip resident-spending-chip resident-spending-month-chip";
      if (m === state.month) btn.classList.add("is-active", "resident-period-chip-active");
      if (!hasData) btn.classList.add("is-empty");
      btn.textContent = spendingMonthShortLabel(m);
      btn.disabled = !hasData;
      btn.addEventListener("click", function () {
        if (!hasData) return;
        state.month = m;
        renderMonths();
        renderRows();
      });
      monthsHost.appendChild(btn);
    }
  }

  function renderYears() {
    yearsHost.innerHTML = "";
    years.forEach(function (yearKey) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "resident-period-chip resident-spending-chip resident-spending-year-chip";
      if (yearKey === state.year) btn.classList.add("is-active", "resident-period-chip-active");
      btn.textContent = yearKey;
      btn.addEventListener("click", function () {
        if (state.year === yearKey) return;
        state.year = yearKey;
        state.month = pickDefaultMonth(yearKey);
        renderYears();
        renderMonths();
        renderRows();
      });
      yearsHost.appendChild(btn);
    });
  }

  renderYears();
  renderMonths();
  renderRows();
}

// Contacts parser/render
function normalizePhone(rawPhone) {
  const source = String(rawPhone || "").trim();
  if (!source) return "";
  let value = source.replace(/[^\d+]/g, "");
  if (!value) return "";
  if (value.startsWith("+")) {
    value = "+" + value.slice(1).replace(/\D/g, "");
  } else {
    value = value.replace(/\D/g, "");
  }
  if (/^\+380\d{9}$/.test(value)) return value;
  if (/^380\d{9}$/.test(value)) return "+" + value;
  if (/^0\d{9}$/.test(value)) return "+38" + value;
  if (/^\d{9}$/.test(value)) return "+380" + value;
  return "";
}

function formatPhone(phone) {
  const p = String(phone || "");
  const m = p.match(/^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/);
  if (!m) return p;
  return `+38 (0${m[1]}) ${m[2]}-${m[3]}-${m[4]}`;
}

function formatShortPhone(rawPhone) {
  const source = String(rawPhone || "").trim();
  const digits = source.replace(/\D/g, "");
  if (!digits) return source;
  if (/^\d{4}$/.test(digits)) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  if (/^\d{6}$/.test(digits)) return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
  return source || digits;
}

function parseContactLabel(leftPart) {
  const source = String(leftPart || "").trim();
  if (!source) return { role: "", title: "", notes: [] };
  const firstParen = source.indexOf("(");
  let role = firstParen >= 0 ? source.slice(0, firstParen).trim() : source;
  let title = "";
  const notes = [];
  const noteSet = new Set();
  const bracketValues = [];
  source.replace(/\(([^()]*)\)/g, function (_full, inner) {
    const value = String(inner || "").trim();
    if (value) bracketValues.push(value);
    return _full;
  });
  if (bracketValues.length) {
    title = bracketValues[0];
    for (let i = 1; i < bracketValues.length; i += 1) {
      const rawNote = String(bracketValues[i] || "").replace(/\s+/g, " ").trim();
      if (!rawNote) continue;
      const note = /^Визов\s+платний$/i.test(rawNote) ? "Виклик платний" : rawNote;
      const key = note.toLowerCase();
      if (noteSet.has(key)) continue;
      noteSet.add(key);
      notes.push(note);
    }
  }
  if (!role && title) role = title;
  return { role, title, notes };
}

function parseContactValue(value) {
  const source = String(value || "").trim();
  if (!source) return null;
  if (source.startsWith("@")) {
    const username = source.replace(/^@+/, "").trim();
    if (!username) return null;
    return { type: "telegram", value: "@" + username };
  }
  if (source.indexOf("@") > 0) {
    return { type: "email", value: source };
  }
  let payload = source.replace(/\s+/g, "");
  let hasViber = false;
  let hasTelegram = false;
  const prefix = payload.match(/^(vt|tv|v|t)(.+)$/i);
  if (prefix) {
    const marker = prefix[1].toLowerCase();
    payload = prefix[2];
    hasViber = marker.indexOf("v") >= 0;
    hasTelegram = marker.indexOf("t") >= 0;
  } else {
    const suffix = payload.match(/^(.+?)(vt|tv|v|t)$/i);
    if (suffix) {
      const marker = suffix[2].toLowerCase();
      payload = suffix[1];
      hasViber = marker.indexOf("v") >= 0;
      hasTelegram = marker.indexOf("t") >= 0;
    }
  }
  if (payload.indexOf("*") >= 0 && /\d/.test(payload)) {
    return {
      type: "phone",
      value: {
        raw: source,
        phone: payload.toLowerCase(),
        displayPhone: payload,
        hasViber: false,
        hasTelegram: false
      }
    };
  }
  const normalized = normalizePhone(payload);
  if (!normalized) {
    const shortDigits = payload.replace(/\D/g, "");
    if (/^\d{3,6}$/.test(shortDigits)) {
      return {
        type: "phone",
        value: {
          raw: source,
          phone: shortDigits,
          displayPhone: formatShortPhone(payload),
          hasViber: false,
          hasTelegram: false
        }
      };
    }
    return null;
  }
  return {
    type: "phone",
    value: {
      raw: source,
      phone: normalized,
      displayPhone: formatPhone(normalized),
      hasViber: !!hasViber,
      hasTelegram: !!hasTelegram
    }
  };
}

function parseContactLine(line) {
  const source = String(line || "").trim();
  if (!source) return null;
  const pos = source.indexOf(":");
  if (pos < 1) return null;
  const leftPart = source.slice(0, pos).trim();
  const rightPart = source.slice(pos + 1).trim();
  const label = parseContactLabel(leftPart);
  if (!label.role && !label.title) return null;
  const phonesMap = new Map();
  const emailsMap = new Map();
  const tgMap = new Map();
  rightPart.split(",").forEach(function (part) {
    const parsed = parseContactValue(part);
    if (!parsed) return;
    if (parsed.type === "email") {
      const email = String(parsed.value || "").trim();
      if (!email) return;
      const key = email.toLowerCase();
      if (!emailsMap.has(key)) emailsMap.set(key, email);
      return;
    }
    if (parsed.type === "telegram") {
      const username = String(parsed.value || "").trim();
      if (!username || username === "@") return;
      const key = username.toLowerCase();
      if (!tgMap.has(key)) tgMap.set(key, username);
      return;
    }
    if (parsed.type === "phone" && parsed.value && parsed.value.phone) {
      const p = parsed.value;
      const existing = phonesMap.get(p.phone);
      if (existing) {
        existing.hasViber = !!(existing.hasViber || p.hasViber);
        existing.hasTelegram = !!(existing.hasTelegram || p.hasTelegram);
      } else {
        phonesMap.set(p.phone, {
          raw: p.raw,
          phone: p.phone,
          displayPhone: p.displayPhone,
          hasViber: !!p.hasViber,
          hasTelegram: !!p.hasTelegram
        });
      }
    }
  });
  return {
    title: label.title || "",
    roles: label.role ? [label.role] : [],
    notes: Array.isArray(label.notes) ? label.notes.slice() : [],
    phones: Array.from(phonesMap.values()),
    emails: Array.from(emailsMap.values()),
    telegramUsernames: Array.from(tgMap.values()),
    isEmergency: /авар/i.test(String(label.role || ""))
  };
}

function groupContactRows(rows) {
  const grouped = new Map();
  const order = [];
  (Array.isArray(rows) ? rows : []).forEach(function (row) {
    if (!row) return;
    const phoneKey = (row.phones || [])
      .map(function (p) { return String(p.phone || "").trim(); })
      .filter(Boolean)
      .sort()
      .join("|");
    const emailKey = (row.emails || [])
      .map(function (v) { return String(v || "").trim().toLowerCase(); })
      .filter(Boolean)
      .sort()
      .join("|");
    const tgKey = (row.telegramUsernames || [])
      .map(function (v) { return String(v || "").trim().toLowerCase(); })
      .filter(Boolean)
      .sort()
      .join("|");
    const hasContactKey = !!(phoneKey || emailKey || tgKey);
    const fallbackKey = [
      (row.roles || []).join("|"),
      String(row.title || "").toLowerCase(),
      (row.notes || []).map(function (n) { return String(n || "").toLowerCase(); }).sort().join("|")
    ].join("||");
    const prefix = row.isEmergency ? "emergency" : "normal";
    const key = hasContactKey
      ? `${prefix}:${phoneKey}::${emailKey}::${tgKey}`
      : `${prefix}:fallback:${fallbackKey}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        title: String(row.title || "").trim(),
        roles: [],
        notes: [],
        phones: [],
        emails: [],
        telegramUsernames: [],
        isEmergency: !!row.isEmergency
      });
      order.push(key);
    }
    const target = grouped.get(key);
    if (!target.title && row.title) target.title = String(row.title).trim();
    (row.roles || []).forEach(function (role) {
      const value = String(role || "").trim();
      if (!value || target.roles.indexOf(value) >= 0) return;
      target.roles.push(value);
    });
    (row.notes || []).forEach(function (note) {
      const value = String(note || "").trim();
      if (!value || target.notes.indexOf(value) >= 0) return;
      target.notes.push(value);
    });
    (row.emails || []).forEach(function (email) {
      const value = String(email || "").trim();
      if (!value || target.emails.indexOf(value) >= 0) return;
      target.emails.push(value);
    });
    (row.telegramUsernames || []).forEach(function (tg) {
      const value = String(tg || "").trim();
      if (!value || target.telegramUsernames.indexOf(value) >= 0) return;
      target.telegramUsernames.push(value);
    });
    (row.phones || []).forEach(function (phone) {
      const keyPhone = String(phone && phone.phone || "").trim();
      if (!keyPhone) return;
      const existing = target.phones.find(function (x) { return x.phone === keyPhone; });
      if (existing) {
        existing.hasViber = !!(existing.hasViber || phone.hasViber);
        existing.hasTelegram = !!(existing.hasTelegram || phone.hasTelegram);
      } else {
        target.phones.push({
          raw: String(phone.raw || ""),
          phone: keyPhone,
          displayPhone: String(phone.displayPhone || formatPhone(keyPhone) || keyPhone),
          hasViber: !!phone.hasViber,
          hasTelegram: !!phone.hasTelegram
        });
      }
    });
  });
  return order.map(function (key) {
    return grouped.get(key);
  }).filter(function (group) {
    return (group.roles && group.roles.length) ||
      (group.notes && group.notes.length) ||
      (group.phones && group.phones.length) ||
      (group.emails && group.emails.length) ||
      (group.telegramUsernames && group.telegramUsernames.length);
  });
}

function parseBuildingContacts(rawText) {
  const text = String(rawText || "").replace(/\r/g, "").trim();
  if (!text) return [];
  const rows = text.split("\n").map(function (line) {
    return parseContactLine(line);
  }).filter(Boolean);
  return groupContactRows(rows);
}

function renderContactGroups(contactGroups, root) {
  if (!root) return;
  const groups = Array.isArray(contactGroups) ? contactGroups : [];
  if (!groups.length) {
    root.innerHTML = "";
    root.style.display = "none";
    return;
  }

  const cardsHtml = groups.map(function (group, idx) {
    const titleHtml = group.title
      ? `<h4 class="resident-contact-title">${escapeHtml(group.title)}</h4>`
      : "";
    const roleBadges = (group.roles || []).map(function (role) {
      return `<span class="resident-contact-role-badge">${escapeHtml(role)}</span>`;
    }).join("");
    const noteBadges = (group.notes || []).map(function (note) {
      return `<span class="resident-contact-note-badge">${escapeHtml(note)}</span>`;
    }).join("");
    const badgesHtml = (roleBadges || noteBadges)
      ? `<div class="resident-contact-roles">${roleBadges}${noteBadges}</div>`
      : "";

    const phoneLines = (group.phones || []).map(function (phone) {
      return `
        <a href="tel:${phone.phone}" class="resident-contact-line resident-contact-line-phone resident-contact-line-clickable">
          <span class="resident-contact-line-main">
            <span class="resident-inline-icon" aria-hidden="true" data-lucide="phone"></span>
            <span class="resident-contact-phone-text">${escapeHtml(phone.displayPhone || phone.phone || "")}</span>
          </span>
        </a>
      `;
    }).join("");

    const emailLines = (group.emails || []).map(function (email) {
      return `
        <a href="mailto:${encodeURIComponent(email)}" class="resident-contact-line resident-contact-line-email resident-contact-line-clickable">
          <span class="resident-contact-line-main">
            <span class="resident-inline-icon" aria-hidden="true" data-lucide="mail"></span>
            <span class="resident-contact-email-text">${escapeHtml(email)}</span>
          </span>
        </a>
      `;
    }).join("");

    const phoneWithViber = (group.phones || []).find(function (p) { return !!p.hasViber; }) || null;
    const phoneWithTelegram = (group.phones || []).find(function (p) { return !!p.hasTelegram; }) || null;
    const tgUsername = String(((group.telegramUsernames || [])[0]) || "").replace(/^@+/, "");

    const actionViber = phoneWithViber
      ? `<a href="viber://chat?number=${encodeURIComponent(phoneWithViber.phone)}" class="resident-contact-action-btn" target="_blank" rel="noopener noreferrer"><span class="resident-inline-icon resident-inline-icon-img" aria-hidden="true"><img src="img/viber.png" alt="" class="resident-messenger-icon-img"></span><span>Viber</span></a>`
      : "";
    const actionTelegram = tgUsername
      ? `<a href="https://t.me/${encodeURIComponent(tgUsername)}" class="resident-contact-action-btn" target="_blank" rel="noopener noreferrer"><span class="resident-inline-icon resident-inline-icon-img" aria-hidden="true"><img src="img/tg.png" alt="" class="resident-messenger-icon-img"></span><span>Telegram</span></a>`
      : (phoneWithTelegram
        ? `<a href="https://t.me/${phoneWithTelegram.phone}" class="resident-contact-action-btn" target="_blank" rel="noopener noreferrer"><span class="resident-inline-icon resident-inline-icon-img" aria-hidden="true"><img src="img/tg.png" alt="" class="resident-messenger-icon-img"></span><span>Telegram</span></a>`
        : "");
    const actionBar = (actionViber || actionTelegram)
      ? `<div class="resident-contact-actions">${actionViber}${actionTelegram}</div>`
      : "";

    return `
      <article class="resident-contact-card${group.isEmergency ? " is-emergency" : ""}" data-contact-card="${idx}">
        ${titleHtml}
        ${badgesHtml}
        <div class="resident-contact-lines">
          ${phoneLines}
          ${emailLines}
        </div>
        ${actionBar}
      </article>
    `;
  }).join("");

  root.innerHTML = `
    <details class="resident-contacts-details">
      <summary><span class="resident-title-icon" aria-hidden="true" data-lucide="contact"></span><span>Контакти будинку</span></summary>
      <div class="resident-contacts-grid">${cardsHtml}</div>
    </details>
  `;
  root.style.display = "";
}

function renderResidentUsefulLinks(root) {
  if (!root) return;
  const cards = Array.isArray(window.RESIDENT_USEFUL_LINKS)
    ? window.RESIDENT_USEFUL_LINKS
    : [];
  if (!cards.length) {
    root.innerHTML = "";
    root.style.display = "none";
    return;
  }

  const phoneToHref = function (rawPhone) {
    const normalized = normalizePhone(rawPhone);
    if (normalized) return `tel:${normalized}`;
    const digits = String(rawPhone || "").replace(/[^\d]/g, "");
    return digits ? `tel:${digits}` : "";
  };

  const getLinkIconHtml = function (label) {
    const key = String(label || "").toLowerCase().trim();
    if (key === "viber") {
      return '<span class="useful-btn-icon useful-btn-icon-img" aria-hidden="true"><img src="img/viber.png" alt=""></span>';
    }
    if (key === "telegram") {
      return '<span class="useful-btn-icon useful-btn-icon-img" aria-hidden="true"><img src="img/tg.png" alt=""></span>';
    }
    if (key.indexOf("mail") >= 0 || key.indexOf("e-mail") >= 0) {
      return '<span class="useful-btn-icon" aria-hidden="true" data-lucide="mail"></span>';
    }
    if (key.indexOf("контакти") >= 0) {
      return '<span class="useful-btn-icon" aria-hidden="true" data-lucide="contact-round"></span>';
    }
    if (key.indexOf("передача") >= 0 || key.indexOf("показ") >= 0) {
      return '<span class="useful-btn-icon" aria-hidden="true" data-lucide="gauge"></span>';
    }
    return '<span class="useful-btn-icon" aria-hidden="true" data-lucide="external-link"></span>';
  };

  const getUsefulCardHomeUrl = function (links) {
    const source = (Array.isArray(links) ? links : []).find(function (link) {
      const href = String(link && link.href || "").trim();
      return /^https:/i.test(href) && !/^https:\/\/t\.me\//i.test(href);
    });
    if (!source) return "";

    try {
      const url = new URL(String(source.href || "").trim());
      if (url.protocol !== "https:") return "";
      let host = url.host;
      host = host.replace(/^(my|billing|pa)\./i, "");
      return `https://${host}`;
    } catch (e) {
      return "";
    }
  };

  const calcCardWeight = function (card) {
    const phones = Array.isArray(card && card.phones) ? card.phones : [];
    const phoneLengths = phones.map(function (p) { return String(p || "").trim().length; });
    const maxPhoneLen = phoneLengths.length ? Math.max.apply(null, phoneLengths) : 0;
    const linksCount = Array.isArray(card && card.links) ? card.links.length : 0;
    const textWeight =
      String(card && card.name || "").length +
      String(card && card.title || "").length +
      String(card && card.subtitle || "").length;
    return phones.length * 10 + maxPhoneLen + linksCount * 3 + Math.round(textWeight * 0.15);
  };

  const renderedCards = cards.map(function (card, index) {
    return {
      index,
      card,
      weight: calcCardWeight(card)
    };
  });

  let wideTarget = 0;
  if (renderedCards.length >= 5) {
    wideTarget = 2;
  } else if (renderedCards.length === 4) {
    wideTarget = 2;
  }

  const sortedByWeight = renderedCards.slice().sort(function (a, b) {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.index - b.index;
  });
  const wideIndexSet = new Set(sortedByWeight.slice(0, wideTarget).map(function (item) { return item.index; }));

  const renderCard = function (item, localIndex, className) {
    const card = item.card;
    const cardClass = `useful-card ${className}`;
    const phonesHtml = (card.phones || []).map(function (phone) {
      const href = phoneToHref(phone);
      const safePhone = escapeHtml(String(phone || "").trim());
      const body = `
          <span class="useful-phone-icon" aria-hidden="true" data-lucide="phone"></span>
          <span>${safePhone}</span>
      `;
      if (href) {
        return `<a class="useful-phone-row" href="${href}">${body}</a>`;
      }
      return `<div class="useful-phone-row">${body}</div>`;
    }).join("");

    const linksHtml = (card.links || []).map(function (link) {
      const iconHtml = getLinkIconHtml(link.label);
      return `
        <a class="useful-link-btn" href="${escapeHtml(link.href || "#")}" target="_blank" rel="noopener noreferrer">
          ${iconHtml}
          <span>${escapeHtml(link.label || "Посилання")}</span>
        </a>
      `;
    }).join("");
    const logoUrl = getUsefulCardHomeUrl(card.links);
    const logoHtml = `
            <span class="useful-card-logo-wrap">
              <img src="${escapeHtml(card.logo || "")}" alt="" class="useful-card-logo" loading="lazy">
            </span>
    `;
    const logoBlock = logoUrl
      ? `<a class="useful-card-logo-link" href="${escapeHtml(logoUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(card.name || card.title || "Site")}">${logoHtml}</a>`
      : logoHtml;

    return `
      <article class="${cardClass} useful-card-${item.index + 1}">
        <div class="useful-card-header">
          ${logoBlock}
          <div>
            ${card.name ? `<div class="useful-card-name">${escapeHtml(card.name)}</div>` : ""}
            <h4 class="useful-card-title">${escapeHtml(card.title || "")}</h4>
            ${card.subtitle ? `<p class="useful-card-subtitle">${escapeHtml(card.subtitle)}</p>` : ""}
          </div>
        </div>
        ${phonesHtml ? `<div class="useful-phone-list">${phonesHtml}</div>` : ""}
        ${linksHtml ? `<div class="useful-actions">${linksHtml}</div>` : ""}
      </article>
    `;
  };

  const wideCards = renderedCards.filter(function (item) { return wideIndexSet.has(item.index); });
  const smallCards = renderedCards.filter(function (item) { return !wideIndexSet.has(item.index); });

  const wideHtml = wideCards.map(function (item, i) {
    return renderCard(item, i, "useful-card-wide");
  }).join("");
  const smallHtml = smallCards.map(function (item, i) {
    return renderCard(item, i, "useful-card-small");
  }).join("");

  const gridsHtml = [
    wideHtml ? `<div class="useful-links-grid useful-links-grid-main">${wideHtml}</div>` : "",
    smallHtml ? `<div class="useful-links-grid useful-links-grid-secondary">${smallHtml}</div>` : ""
  ].join("");

  root.innerHTML = `
    <details class="resident-useful-details useful-links-section">
      <summary class="useful-links-header"><span class="resident-title-icon" aria-hidden="true" data-lucide="info"></span><span>Корисні контакти та посилання</span></summary>
      <div class="useful-links-grid-wrap">${gridsHtml}</div>
    </details>
  `;
  root.style.display = "";
}
function pickRequisites(homeCode, accountData) {
  const home = Array.isArray(homes)
    ? homes.find(h => String(h?.code || "") === String(homeCode || ""))
    : null;
  const details = Object.assign({}, window.residentHomeMeta || {}, home || {});
  let ibanValue = details.Iban || details.iban || "";
  let mfoValue = details.MFO || details.mfo || details["МФО"] || "";
  if (!mfoValue && ibanValue && String(ibanValue).length >= 10) {
    mfoValue = String(ibanValue).substring(4, 10);
  }
  const destination = `ОР ${accountData?.ls || ""}, ${adr || ""}/${accountData?.kv || ""}, ${accountData?.fio || ""}, внесок на управління будинком`;

  return {
    receiver: details.name || details.ORGKR || org || "—",
    code: details.code || details.okpo || homeCode || "—",
    iban: ibanValue || "—",
    bank: details.Bank || details.bank || "—",
    mfo: mfoValue || "—",
    viberQr: String(details.ViberQr || details.viberQr || "").trim(),
    privatToken: String(details.privatToken || details.PrivatToken || details.privat_token || "").trim(),
    privatQr: String(details.PrivatQr || details.privatQr || details.privat_qr || "").trim(),
    privatQrLen: String(details.PrivatQRLen || details.privatQrLen || details.privat_qr_len || "").trim(),
    purpose: destination
  };
}

function requisitesNeedHydration(requisites) {
  if (!requisites || typeof requisites !== "object") return true;
  const iban = String(requisites.iban || "").trim();
  const bank = String(requisites.bank || "").trim();
  return !iban || iban === "—" || !bank || bank === "—";
}

async function fetchHomeMetaByCode(homeCode) {
  const code = String(homeCode || "").trim();
  if (!code || !window.client || typeof client.from !== "function") return null;
  try {
    const { data, error } = await client
      .from("homes")
      .select("data")
      .eq("code", code)
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    const raw = data.data;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch (_) {
    return null;
  }
}

function mergeRequisites(requisites, meta, homeCode) {
  const merged = Object.assign({}, requisites || {});
  const source = meta || {};
  merged.receiver = merged.receiver === "—" ? (source.name || source.ORGKR || merged.receiver) : merged.receiver;
  merged.code = merged.code === "—" ? (source.code || source.okpo || homeCode || merged.code) : merged.code;
  merged.iban = merged.iban === "—" ? (source.Iban || source.iban || merged.iban) : merged.iban;
  merged.bank = merged.bank === "—" ? (source.Bank || source.bank || merged.bank) : merged.bank;
  if (merged.mfo === "—") {
    merged.mfo = source.MFO || source.mfo || source["МФО"] || merged.mfo;
  }
  if ((merged.mfo === "—" || !merged.mfo) && merged.iban && merged.iban !== "—" && String(merged.iban).length >= 10) {
    merged.mfo = String(merged.iban).substring(4, 10);
  }
  if (!merged.privatToken) {
    merged.privatToken = String(source.privatToken || source.PrivatToken || source.privat_token || "").trim();
  }
  if (!merged.privatQr) {
    merged.privatQr = String(source.PrivatQr || source.privatQr || source.privat_qr || "").trim();
  }
  if (!merged.privatQrLen) {
    merged.privatQrLen = String(source.PrivatQRLen || source.privatQrLen || source.privat_qr_len || "").trim();
  }
  return merged;
}

function renderRequisitesFields(requisites) {
  const setText = function (id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text || "—";
  };
  setText("resident-rec-receiver", requisites.receiver);
  setText("resident-rec-code", requisites.code);
  setText("resident-iban-value", requisites.iban);
  setText("resident-rec-bank", requisites.bank);
  setText("resident-rec-mfo", requisites.mfo);
}

async function bindCopyButton(buttonId, textProvider, okText) {
  const btn = document.getElementById(buttonId);
  if (!btn) return;
  btn.onclick = async function () {
    const text = typeof textProvider === "function" ? textProvider() : textProvider;
    const copied = await copyTextPortable(String(text || ""));
    if (copied) {
      showMessage(okText);
    } else {
      showMessage("Не вдалося скопіювати", "err");
    }
  };
}

async function bindCopyRows(root) {
  const container = typeof root === "string" ? document.querySelector(root) : root;
  if (!container) return;

  const rows = container.querySelectorAll(".resident-copy-row");
  rows.forEach(function (row) {
    row.style.cursor = "copy";
    row.title = "Натисніть, щоб скопіювати значення";
    row.onclick = async function (e) {
      if (e.target.closest("a,button,input,textarea,select")) return;
      const valueEl = row.querySelector(".resident-copy-value");
      const value = String(valueEl ? valueEl.textContent : "").trim();
      if (!value || value === "—") return;

      const copied = await copyTextPortable(value);
      if (copied) {
        showMessage("Скопійовано");
      } else {
        showMessage("Не вдалося скопіювати", "err");
      }
    };
  });
}

function addStuff(accountId) {
  if (document.body.classList.contains("resident-mode")) {
    return addStuffResident(accountId);
  }
  return addStuffRegular(accountId);
}

function addStuffRegular(accountId) {
  return addStuffCore(accountId, false);
}

function addStuffResident(accountId) {
  return addStuffCore(accountId, true);
}

function getResidentFlatGridColumnCount(grid) {
  if (!grid) return 10;
  const raw = getComputedStyle(grid).getPropertyValue("--resident-flat-cols");
  const cols = Number(String(raw || "").trim());
  return Number.isFinite(cols) && cols > 0 ? Math.max(1, Math.round(cols)) : 10;
}

function residentFlatTileFits(tile) {
  if (!tile) return true;
  const label = tile.querySelector("span");
  const value = tile.querySelector("strong");
  let labelFits = true;
  let valueFits = true;

  if (label) {
    const labelStyle = getComputedStyle(label);
    const labelLineHeight = parseFloat(labelStyle.lineHeight) || ((parseFloat(labelStyle.fontSize) || 16) * 1.1);
    labelFits =
      label.scrollHeight <= (labelLineHeight * 2 + 2) &&
      label.scrollWidth <= (label.clientWidth + 1);
  }

  if (value) {
    valueFits = value.scrollWidth <= (value.clientWidth + 1);
  }

  return labelFits && valueFits;
}

function layoutResidentFlatGrid(grid) {
  if (!grid || !document.body.classList.contains("resident-mode")) return;
  const cols = getResidentFlatGridColumnCount(grid);
  const items = Array.from(grid.children).filter(function (item) {
    return item && item.nodeType === 1 && item.tagName !== "TEMPLATE";
  });
  if (!items.length) return;

  const spans = items.map(function (item) {
    item.style.gridColumn = "span 1";
    return 1;
  });

  items.forEach(function (item, idx) {
    let span = 1;
    for (; span <= cols; span++) {
      item.style.gridColumn = `span ${span}`;
      if (residentFlatTileFits(item)) break;
    }
    spans[idx] = Math.min(span, cols);
  });

  let col = 1;
  items.forEach(function (item, idx) {
    let span = Math.max(1, Math.min(spans[idx], cols));
    if (col + span - 1 > cols) {
      col = 1;
    }

    const remaining = cols - col + 1;
    const nextSpan = idx + 1 < spans.length ? Math.max(1, Math.min(spans[idx + 1], cols)) : 0;
    const isLastInRow = idx === spans.length - 1 || nextSpan > (remaining - span);
    if (isLastInRow) {
      span = remaining;
    }

    item.style.gridColumn = `span ${span}`;
    col += span;
    if (col > cols) col = 1;
  });
}

function scheduleResidentFlatGridLayout(grid) {
  if (!grid) return;
  const run = function () {
    layoutResidentFlatGrid(grid);
  };
  requestAnimationFrame(run);
  setTimeout(run, 80);

  if (!window.__residentFlatGridResizeHandler) {
    window.__residentFlatGridResizeHandler = function () {
      document.querySelectorAll(".resident-flat-grid").forEach(layoutResidentFlatGrid);
    };
    window.addEventListener("resize", window.__residentFlatGridResizeHandler);
  }
}

function fitResidentStatusPill() {
  if (!document.body.classList.contains("resident-mode")) return;

  const status = document.querySelector(".resident-overview-card .resident-status");
  if (!status) return;
  const pill = status.querySelector(".resident-status-pill-btn");
  if (!pill) return;

  if (!(window.matchMedia && window.matchMedia("(max-width: 640px)").matches)) {
    pill.style.fontSize = "";
    pill.style.paddingTop = "";
    pill.style.paddingBottom = "";
    pill.style.paddingLeft = "";
    pill.style.paddingRight = "";
    pill.classList.remove("is-truncated");
    return;
  }

  // Always start from CSS defaults so repeated recalculations don't lock to previously shrunk inline size.
  pill.style.fontSize = "";
  pill.style.paddingTop = "";
  pill.style.paddingBottom = "";
  pill.style.paddingLeft = "";
  pill.style.paddingRight = "";
  pill.classList.remove("is-truncated");

  const pillStyle = getComputedStyle(pill);
  const maxFont = parseFloat(pillStyle.fontSize) || 16;
  const minFont = Math.max(12, maxFont * 0.5);
  const basePadX = parseFloat(pillStyle.paddingLeft) || 10;
  const basePadY = parseFloat(pillStyle.paddingTop) || 3;
  const text = String(pill.textContent || "").trim();

  let lo = minFont;
  let hi = maxFont;
  let best = minFont;
  let bestPadLeft = Math.max(6, basePadX * (minFont / maxFont));
  let bestPadRight = bestPadLeft;
  let bestPadY = Math.max(2, basePadY * (minFont / maxFont));

  const setPillSize = function (fontPx, padLeft, padRight, padY) {
    pill.style.fontSize = `${fontPx}px`;
    pill.style.paddingTop = `${padY}px`;
    pill.style.paddingBottom = `${padY}px`;
    pill.style.paddingLeft = `${padLeft}px`;
    pill.style.paddingRight = `${padRight}px`;
  };

  const availableWidth = Math.max(0, Math.floor(pill.clientWidth));
  const debugRows = [];
  if (availableWidth <= 0) {
    const retry = Number(pill.dataset.fitRetry || "0");
    if (retry < 5) {
      pill.dataset.fitRetry = String(retry + 1);
      // Layout is not ready yet; retry on the next frame instead of freezing to minimal size.
      window.requestAnimationFrame(fitResidentStatusPill);
      return;
    }
    setPillSize(minFont, bestPadLeft, bestPadRight, bestPadY);
    pill.classList.add("is-truncated");
    console.groupCollapsed("[resident-pill-fit] no width fallback");
    console.log({
      text,
      availableWidth,
      retry,
      minFont,
      maxFont,
      basePadX,
      basePadY,
      iconWidth: pill.querySelector(".resident-status-icon")?.getBoundingClientRect().width || 0,
      pillClientWidth: pill.clientWidth,
      pillScrollWidth: pill.scrollWidth
    });
    console.groupEnd();
    return;
  }
  pill.dataset.fitRetry = "0";

  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    const scale = mid / maxFont;
    const padLeft = Math.max(6, basePadX * scale);
    const padRight = padLeft;
    const padY = Math.max(2, basePadY * scale);
    setPillSize(mid, padLeft, padRight, padY);
    const requiredWidth = pill.scrollWidth;
    const fits = requiredWidth <= (availableWidth + 0.5);
    debugRows.push({
      i,
      mid: Number(mid.toFixed(3)),
      padLeft: Number(padLeft.toFixed(3)),
      padRight: Number(padRight.toFixed(3)),
      requiredWidth: Number(requiredWidth.toFixed(3)),
      availableWidth,
      fits
    });
    if (fits) {
      best = mid;
      bestPadLeft = padLeft;
      bestPadRight = padRight;
      bestPadY = padY;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  setPillSize(best, bestPadLeft, bestPadRight, bestPadY);
  const finalRequiredWidth = pill.scrollWidth;
  const isTruncated = finalRequiredWidth > (availableWidth + 0.5);
  pill.classList.toggle("is-truncated", isTruncated);

  console.groupCollapsed("[resident-pill-fit]");
  console.log({
    text,
    maxFont,
    minFont,
    chosenFont: Number(best.toFixed(3)),
    basePadX,
    basePadY,
    chosenPadLeft: Number(bestPadLeft.toFixed(3)),
    chosenPadRight: Number(bestPadRight.toFixed(3)),
    chosenPadY: Number(bestPadY.toFixed(3)),
    availableWidth,
    finalRequiredWidth: Number(finalRequiredWidth.toFixed(3)),
    isTruncated,
    iconWidth: pill.querySelector(".resident-status-icon")?.getBoundingClientRect().width || 0,
    pillClientWidth: pill.clientWidth,
    pillScrollWidth: pill.scrollWidth,
    pillComputedFontSize: getComputedStyle(pill).fontSize
  });
  console.table(debugRows);
  console.groupEnd();
}

function getMobileMonthShortUa(monthNumber) {
  var names = [
    "\u0441\u0456\u0447.",
    "\u043B\u044E\u0442.",
    "\u0431\u0435\u0440.",
    "\u043A\u0432\u0456\u0442.",
    "\u0442\u0440\u0430\u0432.",
    "\u0447\u0435\u0440\u0432.",
    "\u043B\u0438\u043F.",
    "\u0441\u0435\u0440\u043F.",
    "\u0432\u0435\u0440.",
    "\u0436\u043E\u0432\u0442.",
    "\u043B\u0438\u0441\u0442.",
    "\u0433\u0440\u0443\u0434."
  ];
  var idx = Number(monthNumber) - 1;
  return names[idx] || "";
}

function getResidentMonthShortLabel(monthNumber, yearNumber) {
  var shortMonth = (getMobileMonthShortUa(monthNumber) || "").replace(/\.$/, "");
  var shortYear = String(yearNumber || "").slice(-2);
  return shortMonth && shortYear ? `${shortMonth} ${shortYear}` : `${monthNumber}.${yearNumber}`;
}

function getMonthNameNomUaLower(monthNumber) {
  var names = [
    "\u0441\u0456\u0447\u0435\u043D\u044C",
    "\u043B\u044E\u0442\u0438\u0439",
    "\u0431\u0435\u0440\u0435\u0437\u0435\u043D\u044C",
    "\u043A\u0432\u0456\u0442\u0435\u043D\u044C",
    "\u0442\u0440\u0430\u0432\u0435\u043D\u044C",
    "\u0447\u0435\u0440\u0432\u0435\u043D\u044C",
    "\u043B\u0438\u043F\u0435\u043D\u044C",
    "\u0441\u0435\u0440\u043F\u0435\u043D\u044C",
    "\u0432\u0435\u0440\u0435\u0441\u0435\u043D\u044C",
    "\u0436\u043E\u0432\u0442\u0435\u043D\u044C",
    "\u043B\u0438\u0441\u0442\u043E\u043F\u0430\u0434",
    "\u0433\u0440\u0443\u0434\u0435\u043D\u044C"
  ];
  var idx = Number(monthNumber) - 1;
  return names[idx] || "";
}

function getMobileBalanceMeta(balance, isCurrentMonth, monthYear, monthNumber) {
  const n = normalizeMoney(balance);
  const abs = Math.abs(n).toFixedWithComma();
  const y = Number(monthYear) || 0;
  const m = Number(monthNumber) || 0;
  const hasMonthCtx = !!(y && m);
  const dayEnd = hasMonthCtx ? new Date(y, m, 0).getDate() : 0;
  const shortMonth = hasMonthCtx ? getMobileMonthShortUa(m) : "";
  const closedPrefix = hasMonthCtx ? `\u043D\u0430 ${dayEnd} ${shortMonth}` : "\u043D\u0430 \u043A\u0456\u043D\u0435\u0446\u044C \u043C\u0456\u0441\u044F\u0446\u044F";

  if (n > 0) {
    return {
      cls: "debt",
      short: isCurrentMonth ? "\u041E\u0447\u0456\u043A\u0443\u0432\u0430\u043D\u0430 \u0437\u0430\u0431\u043E\u0440\u0433\u043E\u0432\u0430\u043D\u0456\u0441\u0442\u044C" : "\u0417\u0430\u0431\u043E\u0440\u0433\u043E\u0432\u0430\u043D\u0456\u0441\u0442\u044C",
      shortWithAmount: `${isCurrentMonth ? "\u041E\u0447\u0456\u043A\u0443\u0432\u0430\u043D\u0430 \u0437\u0430\u0431\u043E\u0440\u0433\u043E\u0432\u0430\u043D\u0456\u0441\u0442\u044C" : "\u0417\u0430\u0431\u043E\u0440\u0433\u043E\u0432\u0430\u043D\u0456\u0441\u0442\u044C"} ${abs} \u0433\u0440\u043D`,
      footer: `${isCurrentMonth ? "\u041E\u0447\u0456\u043A\u0443\u0432\u0430\u043D\u0430 \u0437\u0430\u0431\u043E\u0440\u0433\u043E\u0432\u0430\u043D\u0456\u0441\u0442\u044C" : `${closedPrefix} \u0437\u0430\u0431\u043E\u0440\u0433\u043E\u0432\u0430\u043D\u0456\u0441\u0442\u044C:`} ${abs} \u0433\u0440\u043D`
    };
  }
  if (n < 0) {
    return {
      cls: "credit",
      short: isCurrentMonth ? "\u041E\u0447\u0456\u043A\u0443\u0432\u0430\u043D\u0430 \u043F\u0435\u0440\u0435\u043F\u043B\u0430\u0442\u0430" : "\u041F\u0435\u0440\u0435\u043F\u043B\u0430\u0442\u0430",
      shortWithAmount: `${isCurrentMonth ? "\u041E\u0447\u0456\u043A\u0443\u0432\u0430\u043D\u0430 \u043F\u0435\u0440\u0435\u043F\u043B\u0430\u0442\u0430" : "\u041F\u0435\u0440\u0435\u043F\u043B\u0430\u0442\u0430"} ${abs} \u0433\u0440\u043D`,
      footer: `${isCurrentMonth ? "\u041E\u0447\u0456\u043A\u0443\u0432\u0430\u043D\u0430 \u043F\u0435\u0440\u0435\u043F\u043B\u0430\u0442\u0430" : `${closedPrefix} \u043F\u0435\u0440\u0435\u043F\u043B\u0430\u0442\u0430:`} ${abs} \u0433\u0440\u043D`
    };
  }
  return {
    cls: "neutral",
    short: "\u0417\u0430\u0431\u043E\u0440\u0433\u043E\u0432\u0430\u043D\u0456\u0441\u0442\u044C \u0432\u0456\u0434\u0441\u0443\u0442\u043D\u044F",
    shortWithAmount: `\u0411\u0435\u0437 \u0431\u043E\u0440\u0433\u0443 0,00 \u0433\u0440\u043D`,
    footer: `${isCurrentMonth ? "\u041E\u0447\u0456\u043A\u0443\u0432\u0430\u043D\u0438\u0439 \u0431\u0430\u043B\u0430\u043D\u0441" : `${closedPrefix} \u0431\u0435\u0437 \u0431\u043E\u0440\u0433\u0443:`} 0,00 \u0433\u0440\u043D`
  };
}

function updateMobileMonthBadgeByState(card, meta) {
  if (!card || !meta) return;
  const badge = card.querySelector(".mobile-month-badge");
  if (!badge) return;
  if (card.open) {
    badge.style.display = "none";
    badge.textContent = "";
  } else {
    badge.style.display = "";
    badge.textContent = meta.shortWithAmount || meta.short;
  }
}

function formatMobilePaymentDate(rawDate) {
  if (!rawDate) return "";
  const s = String(rawDate).trim();
  if (!s) return "";
  return s;
}

function buildMobileYearCards(yearPayload) {
  const host = document.createElement("div");
  host.className = "mobile-history-cards";

  const summary = yearPayload && yearPayload.summary ? yearPayload.summary : null;
  const yearMonths = (yearPayload && Array.isArray(yearPayload.months)) ? yearPayload.months : [];
  const openingMonth = Number(yearPayload && yearPayload.openingMonth) || (yearMonths[0] && Number(yearMonths[0].month)) || 1;
  const summaryMeta = summary ? getMobileBalanceMeta(summary.closingBalance, false) : null;
  const summaryFinalText = summary
    ? (Number(summary.closingBalance) > 0
      ? `На кінець року: заборгованість ${Math.abs(Number(summary.closingBalance) || 0).toFixedWithComma()} грн`
      : (Number(summary.closingBalance) < 0
        ? `На кінець року: переплата ${Math.abs(Number(summary.closingBalance) || 0).toFixedWithComma()} грн`
        : "На кінець року: заборгованість відсутня"))
    : "";

  if (summary && Math.abs(Number(summary.openingBalance) || 0) > 0.005) {
    const openingLabel = getHistoryOpeningLabel(summary.openingBalance, yearPayload.year, openingMonth);
    const summaryCard = document.createElement("section");
    summaryCard.className = "mobile-year-summary-card";
    summaryCard.innerHTML = `
      <h4>${yearPayload.year} рік</h4>
      <div class="mobile-year-summary-grid">
        <span>${openingLabel}:</span><strong>${Math.abs(summary.openingBalance).toFixedWithComma()} грн</strong>
      </div>
    `;
    host.appendChild(summaryCard);
  }

  let summaryInsertAfterIndex = yearMonths.length - 1;
  if (summaryInsertAfterIndex >= 0 && yearMonths[summaryInsertAfterIndex] && yearMonths[summaryInsertAfterIndex].isCurrent) {
    summaryInsertAfterIndex -= 1;
  }

  const appendYearTailSummary = function () {
    if (!summary) return;
    const openingLabel = getHistoryOpeningLabel(summary.openingBalance, yearPayload.year, openingMonth);

    const closedMonths = yearMonths.filter(function (m) { return !m.isCurrent; });
    const rangeSource = closedMonths.length ? closedMonths : yearMonths;
    const firstRangeMonth = rangeSource.length ? Number(rangeSource[0].month) : 1;
    const lastRangeMonth = rangeSource.length ? Number(rangeSource[rangeSource.length - 1].month) : 12;
    const firstMonthName = getMonthNameNomUaLower(firstRangeMonth);
    const lastMonthName = getMonthNameNomUaLower(lastRangeMonth);
    const firstMonthCap = firstMonthName ? (firstMonthName.charAt(0).toUpperCase() + firstMonthName.slice(1)) : "";
    const rangeTitle = `${firstMonthCap}-${lastMonthName} ${yearPayload.year}`;

    const tail = document.createElement("section");
    tail.className = "mobile-year-summary-card mobile-year-tail-summary";
    tail.innerHTML = `
      <h5 class="mobile-year-tail-title">${rangeTitle}</h5>
      <div class="mobile-year-summary-grid">
        <span>${openingLabel}:</span><strong>${Math.abs(Number(summary.openingBalance) || 0).toFixedWithComma()} грн</strong>
        <span>Усього нараховано:</span><strong>${(Number(summary.accrued) || 0).toFixedWithComma()} грн</strong>
        <span>Сплачено:</span><strong>${(Number(summary.paid) || 0).toFixedWithComma()} грн</strong>
      </div>
      <div class="mobile-year-summary-final mobile-balance-${summaryMeta.cls}">${summaryFinalText}</div>
    `;
    const tailGrid = tail.querySelector(".mobile-year-summary-grid");
    if (tailGrid) {
      const firstSpan = tailGrid.querySelector("span");
      const firstStrong = tailGrid.querySelector("strong");
      if (Math.abs(Number(summary.openingBalance) || 0) > 0.005) {
        if (firstSpan) firstSpan.textContent = getHistoryOpeningLabel(summary.openingBalance, yearPayload.year, openingMonth) + ":";
      } else {
        if (firstSpan) firstSpan.remove();
        if (firstStrong) firstStrong.remove();
      }
    }
    host.appendChild(tail);
  };

  if (summary && yearMonths.length === 0) {
    appendYearTailSummary();
  }
  if (summary && yearMonths.length > 0 && summaryInsertAfterIndex < 0) {
    appendYearTailSummary();
  }

  yearMonths.forEach(function (month, monthIndex) {
    const meta = getMobileBalanceMeta(month.balance, !!month.isCurrent, month.year, month.month);
    const card = document.createElement("details");
    card.className = `mobile-month-card resident-mobile-card mobile-balance-${meta.cls}${month.isCurrent ? " current-month" : ""}`;
    card.open = true;

    const chargesHtml = (month.charges || [])
      .filter(function (c) { return Number(c.value) !== 0; })
      .map(function (c) {
        const detail = String(c.detail || "").trim();
        if (!detail) {
          return `<div class="mobile-month-line-wrap"><div class="mobile-month-line mobile-charge-line"><span>${c.name}</span><strong>${(Number(c.value) || 0).toFixedWithComma()} грн</strong></div></div>`;
        }
        return `<div class="mobile-month-line-wrap mobile-month-line-wrap-detail"><div class="mobile-month-line mobile-charge-line"><button type="button" class="mobile-line-detail-toggle" aria-expanded="false"><span class="mobile-line-detail-name">${c.name}</span><span class="mobile-line-detail-icon">\u24D8</span></button><strong>${(Number(c.value) || 0).toFixedWithComma()} грн</strong></div><div class="mobile-line-detail-body" hidden>${detail.replace(/\n/g, "<br>")}</div></div>`;
      }).join("");

    const hasPayments = (month.payments || []).length > 0;
    const paymentsHtml = hasPayments
      ? month.payments.map(function (p) {
          const sum = (Number(p && p.sum) || 0).toFixedWithComma();
          const date = formatMobilePaymentDate(p && p.date);
          const paidThrough = String(p && p._period || "").trim();
          const periodText = paidThrough ? " " + escapeHtml(paidThrough) + " р." : "";
          return `<div class="mobile-month-line mobile-payment-line"><span>${date || "Оплата"}${periodText}</span><strong>${sum} грн</strong></div>`;
        }).join("")
      : "";
    const paymentsColHtml = hasPayments
      ? `<div class="mobile-month-col">
          <h5>Сплачено</h5>
          ${paymentsHtml}
        </div>`
      : "";

    const monthTag = month.isCurrent ? `<span class="mobile-month-tag">попередньо</span>` : "";
    card.innerHTML = `
      <summary>
        <span class="mobile-month-name resident-mobile-card-title">${month.title}${monthTag}</span>
        <span class="mobile-month-badge mobile-balance-${meta.cls}">${meta.short}</span>
      </summary>
      <div class="mobile-month-body">
        <div class="mobile-month-col">
          ${chargesHtml || `<div class="mobile-month-empty">Нарахувань не було</div>`}
        </div>
        ${paymentsColHtml}
      </div>
      <div class="mobile-month-footer mobile-balance-${meta.cls}">${meta.footer}</div>
    `;
    updateMobileMonthBadgeByState(card, meta);
    card.addEventListener("toggle", function () {
      updateMobileMonthBadgeByState(card, meta);
    });

    if ((month.notes || []).length) {
      const noteWrap = document.createElement("div");
      noteWrap.className = "mobile-month-notes";
      noteWrap.innerHTML = month.notes.map(function (n) {
        return `<div class="tarif-note-line">• ${String(n || "").trim()}</div>`;
      }).join("");
      card.appendChild(noteWrap);
    }

    host.appendChild(card);
    if (summary && monthIndex === summaryInsertAfterIndex) {
      appendYearTailSummary();
    }
  });

  return host;
}

function getMonthsForPaymentRange(accountId, paymentSum, paymentDate) {
  if (!accountId || !paymentDate || !nach[accountId]) return "";
  var paymentDateParts = String(paymentDate).split(".");
  var day = Number(paymentDateParts[0]);
  var month = Number(paymentDateParts[1]);
  var year = Number(paymentDateParts[2]);
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return "";

  var remainingSum = 0;
  var years = [];
  for (var key in nach[accountId]) {
    if (Object.prototype.hasOwnProperty.call(nach[accountId], key)) years.push(key);
  }
  years.sort(function (a, b) { return a - b; });

  if (oplat[accountId]) {
    for (var y in oplat[accountId]) {
      for (var m in oplat[accountId][y]) {
        var paymentsBefore = oplat[accountId][y][m];
        for (var i = 0; i < paymentsBefore.length; i++) {
          var payment = paymentsBefore[i];
          var p = String(payment.date || "").split(".");
          var pDay = Number(p[0]);
          var pMonth = Number(p[1]);
          var pYear = Number(p[2]);
          if (
            pYear < year ||
            (pYear === year && pMonth < month) ||
            (pYear === year && pMonth === month && pDay < day)
          ) {
            remainingSum += Number(payment.sum) || 0;
          }
        }
      }
    }
  }

  remainingSum += Number(paymentSum) || 0;
  // Paid-through is projected against the loaded charge history, including later
  // recalculations, rather than frozen at the historical payment month.
  return getExtrapolatedPaidThrough(accountId, remainingSum, Infinity);
}

function getExtrapolatedPaidThrough(accountId, paidSum, asOfMonth, nachSource, compact) {
  var data = (nachSource || nach)[accountId] || {};
  var months = [];
  var correctionCredit = 0;
  // asOfMonth limits recalculations (report end), not the payment date.
  if (!Number.isFinite(asOfMonth)) asOfMonth = Infinity;
  var money = function (value) { return Math.round((Number(value) || 0) * 100); };
  Object.keys(data).forEach(function (year) {
    Object.keys(data[year] || {}).forEach(function (month) {
      var items = data[year][month] || {};
      var total = 0, regular = 0;
      Object.keys(items).forEach(function (service) {
        var amount = money(items[service]);
        if (Number(service) === 13) {
          // Группа 13: ручные корректировки уже с обратным знаком.
          // Уменьшение долга применяем до определения месяца по FIFO.
          if (Number(year) * 12 + Number(month) > asOfMonth) return;
          if (amount < 0) { correctionCredit -= amount; return; }
        }
        total += amount;
        // 10: target repair contributions; 13: recalculations.
        if (Number(service) !== 10 && Number(service) !== 13) regular += amount;
      });
      months.push({code: Number(year) * 12 + Number(month), total: total, regular: regular});
    });
  });
  months.sort(function (a, b) { return a.code - b.code; });
  if (!months.length) return "";
  var positive = months.filter(function (row) { return row.regular > 0; });
  var remaining = money(paidSum) + correctionCredit;
  var format = function (code, hasPartialPayment) {
    // Следующий месяц показываем только при фактической частичной оплате.
    if (hasPartialPayment) code += 1;
    var year = Math.floor((code - 1) / 12), month = code - year * 12;
    if (compact) return String(month).padStart(2, "0") + "." + String(year).slice(-2);
    var names = ["січень","лютий","березень","квітень","травень","червень","липень","серпень","вересень","жовтень","листопад","грудень"];
    return "за " + names[month - 1] + " " + year;
  };
  var first = positive[0];
  var openingEnd = first ? first.code - 1 : null;
  var rate = first ? first.regular : 0;
  var opening = first ? months.filter(function (row) { return row.code <= openingEnd; }).reduce(function (sum, row) { return sum + row.total; }, 0) : 0;
  if (opening > 0 && rate > 0) {
    // Infer an oldest partial month plus full months, without constructing fake accruals.
    var count = Math.ceil(opening / rate);
    var oldest = openingEnd - count + 1;
    var partial = opening - (count - 1) * rate;
    if (remaining < opening) {
      return format(remaining < partial ? oldest - 1 : oldest + Math.floor((remaining - partial) / rate), remaining < partial ? remaining > 0 : (remaining - partial) % rate > 0);
    }
    remaining -= opening;
    months = months.filter(function (row) { return row.code > openingEnd; });
  }
  var lastPaid = opening > 0 && rate > 0 ? openingEnd : null;
  for (var i = 0; i < months.length; i++) {
    remaining -= months[i].total;
    if (remaining < 0) return format(lastPaid === null ? months[i].code - 1 : lastPaid, remaining + months[i].total > 0);
    if (months[i].total > 0) lastPaid = months[i].code;
  }
  var lastRegular = positive.length ? positive[positive.length - 1] : null;
  if (lastRegular && remaining >= 0) {
    var lastKnown = Math.max(lastRegular.code, months.length ? months[months.length - 1].code : (openingEnd || lastRegular.code));
    return format(lastKnown + Math.floor(remaining / lastRegular.regular), remaining % lastRegular.regular > 0);
  }
  return lastPaid === null ? "" : format(lastPaid);
}

function getMonthsForIndividualPayments(accountId, payments, year, month) {
  var cumulative = 0;
  return payments.map(function(payment) {
    cumulative += Number(payment.sum) || 0;
    return getMonthsForPaymentRange(accountId,cumulative,"01."+String(month).padStart(2,"0")+"."+year);
  });
}

function formatPaymentCoverageRange(from, to) {
  const names = ["січень","лютий","березень","квітень","травень","червень","липень","серпень","вересень","жовтень","листопад","грудень"];
  const short = ["січ","лют","бер","квіт","трав","черв","лип","серп","вер","жовт","лист","груд"];
  const parse = value => {
    const match = /^за\s+(\S+)\s+(\d{4})/.exec(String(value || ""));
    const month = match ? names.indexOf(match[1]) : -1;
    return month < 0 ? null : { month, year: Number(match[2]) };
  };
  const first = parse(from), last = parse(to);
  if (!first || !last) return to || "";
  if (first.year === last.year && first.month === last.month) return "за " + short[last.month] + " " + last.year;
  if (first.year === last.year) return "за " + short[first.month] + "–" + short[last.month] + " " + last.year;
  return "за " + short[first.month] + " " + first.year + "–" + short[last.month] + " " + last.year;
}

function getMonthsForMonthlyPayments(accountId, monthlyPayments, paymentYear, paymentMonth) {
  if (!Array.isArray(monthlyPayments) || !monthlyPayments.length) return "";

  var totalPaymentSum = monthlyPayments.reduce(function (sum, payment) {
    return sum + (Number(payment && payment.sum) || 0);
  }, 0);
  if (!(totalPaymentSum > 0.009)) return "";

  var year = Number(paymentYear);
  var month = Number(paymentMonth);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return "";

  return getMonthsForPaymentRange(
    accountId,
    totalPaymentSum,
    "01." + String(month).padStart(2, "0") + "." + year
  );
}

function buildResidentDesktopYearCards(yearPayload) {
  const host = document.createElement("section");
  host.className = "resident-desktop-history";

  const summary = yearPayload && yearPayload.summary ? yearPayload.summary : null;
  const yearMonths = (yearPayload && Array.isArray(yearPayload.months)) ? yearPayload.months : [];
  const openingMonth = Number(yearPayload && yearPayload.openingMonth) || (yearMonths[0] && Number(yearMonths[0].month)) || 1;
  const yearNum = Number(yearPayload && yearPayload.year) || 0;

  if (summary && Math.abs(Number(summary.openingBalance) || 0) > 0.005) {
    const openingCls = summary.openingBalance > 0
      ? "debt"
      : (summary.openingBalance < 0 ? "credit" : "neutral");
    const openingLabel = getHistoryOpeningLabel(summary.openingBalance, yearNum, openingMonth);
    const yearHead = document.createElement("div");
    yearHead.className = "resident-desktop-year-head";
    yearHead.innerHTML = `
      <h4>${yearNum} рік</h4>
      <div class="resident-desktop-year-opening">
        <span>${openingLabel}:</span>
        <strong class="rhd-opening-${openingCls}">${Math.abs(Number(summary.openingBalance) || 0).toFixedWithComma()} грн</strong>
      </div>
    `;
    host.appendChild(yearHead);
  }

  const getMonthAccrualSum = function (accountId, monthInt) {
    if (!accountId || !monthInt || !nach || !nach[accountId]) return 0;
    const y = Math.floor((Number(monthInt) - 1) / 12);
    const m = Number(monthInt) - y * 12;
    const monthData = nach[accountId] && nach[accountId][String(y)] && nach[accountId][String(y)][String(m)];
    if (!monthData || typeof monthData !== "object") return 0;
    return Object.values(monthData).reduce(function (sum, v) { return sum + (Number(v) || 0); }, 0);
  };

  const getThreeMonthAccrualLimit = function (accountId, year, month) {
    const monthInt = Number(year) * 12 + Number(month);
    if (!Number.isFinite(monthInt)) return 0;
    let total = 0;
    for (let i = 0; i < 3; i += 1) {
      total += getMonthAccrualSum(accountId, monthInt - i);
    }
    return total;
  };

  const table = document.createElement("table");
  table.className = "resident-desktop-history-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Місяць</th>
        <th>Нараховано</th>
        <th>Сплачено</th>
        <th>Стан</th>
      </tr>
    </thead>
  `;
  const tbody = document.createElement("tbody");

  const closedMonths = yearMonths.filter(function (month) { return !month.isCurrent; });
  const currentMonths = yearMonths.filter(function (month) { return !!month.isCurrent; });
  const getHistoryState = function (balance, year, month, accountId, isCurrentMonth) {
    const meta = getMobileBalanceMeta(balance, !!isCurrentMonth, year, month);
    const debt = Number(balance) || 0;
    const dueLimit = getThreeMonthAccrualLimit(accountId, year, month);
    const isDue = debt > 0 && dueLimit > 0 && debt < dueLimit;
    return {
      className: (meta.cls === "debt" && isDue) ? "due" : meta.cls,
      label: meta.cls === "debt"
        ? (isDue ? "Р”Рѕ СЃРїР»Р°С‚Рё" : "Р‘РѕСЂРі")
        : (meta.cls === "credit" ? "РџРµСЂРµРїР»Р°С‚Р°" : "РЎС‚Р°РЅ")
    };
  };
  const getHistoryStateSafe = function (balance, year, month, accountId, isCurrentMonth) {
    const meta = getMobileBalanceMeta(balance, !!isCurrentMonth, year, month);
    const debt = normalizeMoney(balance);
    const dueLimit = getThreeMonthAccrualLimit(accountId, year, month);
    const isDue = debt > 0 && dueLimit > 0 && debt < dueLimit;
    return {
      className: (meta.cls === "debt" && isDue) ? "due" : meta.cls,
      showLabel: meta.cls !== "neutral",
      label: meta.cls === "debt"
        ? (isDue ? "\u0414\u043e \u0441\u043f\u043b\u0430\u0442\u0438" : "\u0411\u043e\u0440\u0433")
        : (meta.cls === "credit" ? "\u041f\u0435\u0440\u0435\u043f\u043b\u0430\u0442\u0430" : "\u0421\u0442\u0430\u043d")
    };
  };

  const appendDesktopMonthRow = function (month) {
    const tr = document.createElement("tr");
    const meta = getMobileBalanceMeta(month.balance, !!month.isCurrent, month.year, month.month);
    const chargeLines = (month.charges || [])
      .filter(function (c) { return Number(c.value) !== 0; })
      .map(function (c) {
        const name = escapeHtml(String(c.name || ""));
        const value = (Number(c.value) || 0).toFixedWithComma();
        const detailRaw = String(c && c.detail || "").trim();
        if (!detailRaw) {
          return `<div class="rhd-line"><span>${name}</span><strong>${value}</strong></div>`;
        }
        const detailHtml = escapeHtml(detailRaw).replace(/\n/g, "<br>");
        return `
          <div class="rhd-line rhd-line-with-detail">
            <button type="button" class="rhd-detail-toggle" aria-expanded="false">
              <span>${name}</span>
              <span class="rhd-detail-icon">\u24D8</span>
            </button>
            <strong>${value}</strong>
            <div class="rhd-line-detail" hidden>${detailHtml}</div>
          </div>
        `;
      }).join("");

    const payments = Array.isArray(month.payments) ? month.payments : [];
    const paidHtml = payments.length
      ? payments.map(function (p) {
          const date = escapeHtml(formatMobilePaymentDate(p && p.date) || "Оплата");
          const value = (Number(p && p.sum) || 0).toFixedWithComma();
          const periodRaw = (p && Object.prototype.hasOwnProperty.call(p, "_period"))
            ? String(p._period || "")
            : getMonthsForPaymentRange(month.accountId, Number(p && p.sum) || 0, p && p.date);
          const period = periodRaw && periodRaw !== "..." ? escapeHtml(periodRaw) : "";
          return `<div class="rhd-paid-line"><span>${date}</span><strong>${value}</strong>${period ? `<div class="rhd-paid-period">${period} р.</div>` : ""}</div>`;
        }).join("")
      : `<div class="rhd-empty">—</div>`;

    const absBalance = Math.abs(normalizeMoney(month.balance)).toFixedWithComma();
    const state = getHistoryStateSafe(month.balance, month.year, month.month, month.accountId, month.isCurrent);
    const monthDebt = normalizeMoney(month.balance);
    const dueLimit = getThreeMonthAccrualLimit(month.accountId, month.year, month.month);
    const isDue = monthDebt > 0 && dueLimit > 0 && monthDebt < dueLimit;
    const stateClass = (meta.cls === "debt" && isDue) ? "due" : meta.cls;
    const stateLabel = meta.cls === "debt"
      ? (isDue ? "До сплати" : "Борг")
      : (meta.cls === "credit" ? "Переплата" : "Стан");

    tr.innerHTML = `
      <td class="rhd-month">${escapeHtml(month.title || "")}${month.isCurrent ? '<span class="rhd-current-tag">попередньо</span>' : ""}</td>
      <td class="rhd-accrual">${chargeLines || '<div class="rhd-empty">—</div>'}</td>
      <td class="rhd-paid">${paidHtml}</td>
      <td class="rhd-result rhd-${state.className}">${state.showLabel ? `<span class="rhd-state-chip">${state.label}</span>` : ""}<strong class="rhd-state-amount">${absBalance}</strong></td>
    `;
    if (month.isCurrent) tr.classList.add("rhd-current-month");
    tbody.appendChild(tr);

    if (Array.isArray(month.notes) && month.notes.length) {
      const lines = month.notes
        .filter(function (n) { return String(n || "").trim().length > 0; })
        .map(function (n) {
          const noteText = String(n || "")
            .trim()
            .replace(/^[\u2022•\-\s]+/, "");
          return `<div class="tarif-note-line">${escapeHtml(noteText)}</div>`;
        })
        .join("");
      if (lines) {
        tr.classList.add("rhd-has-note");
        const noteRow = document.createElement("tr");
        noteRow.className = "rhd-note-row";
        noteRow.innerHTML = `<td colspan="4"><div class="rhd-notes">${lines}</div></td>`;
        tbody.appendChild(noteRow);
      }
    }
  };

  closedMonths.forEach(appendDesktopMonthRow);

  if (summary) {
    const totalMeta = getMobileBalanceMeta(summary.closingBalance, false, yearNum, 12);
    const totalStateMonth = closedMonths.length
      ? closedMonths[closedMonths.length - 1]
      : (yearMonths[yearMonths.length - 1] || { year: yearNum, month: 12, accountId: "" });
    const totalState = getHistoryStateSafe(
      summary.closingBalance,
      Number(totalStateMonth.year) || yearNum,
      Number(totalStateMonth.month) || 12,
      totalStateMonth.accountId,
      false
    );
    const totalAbs = Math.abs(normalizeMoney(summary.closingBalance)).toFixedWithComma();
    const totalStateLabel = totalMeta.cls === "debt"
      ? "Борг"
      : (totalMeta.cls === "credit" ? "Переплата" : "Стан");
    const totalRow = document.createElement("tr");
    totalRow.className = "rhd-total-row";
    totalRow.innerHTML = `
      <td class="rhd-month">\u0420\u0430\u0437\u043e\u043c \u0437\u0430 ${yearNum} \u0440\u0456\u043a</td>
      <td class="rhd-accrual"><div class="rhd-total-accrual"><span>\u0423\u0441\u044c\u043e\u0433\u043e \u043d\u0430\u0440\u0430\u0445\u043e\u0432\u0430\u043d\u043e:</span><strong>${(Number(summary.accrued) || 0).toFixedWithComma()}</strong></div></td>
      <td class="rhd-paid"><strong class="rhd-paid-total">${(Number(summary.paid) || 0).toFixedWithComma()}</strong></td>
      <td class="rhd-result rhd-${totalState.className}">${totalState.showLabel ? `<span class="rhd-state-chip">${totalState.label}</span>` : ""}<strong class="rhd-state-amount">${totalAbs}</strong></td>
    `;
    tbody.appendChild(totalRow);
  }

  currentMonths.forEach(appendDesktopMonthRow);

  table.appendChild(tbody);
  host.appendChild(table);
  return host;
}
function updateAccountPrintTitle(account) {
  const title = document.getElementById("account-print-title");
  if (!title) return;
  const parts = [];
  const address = String(adr || "").trim();
  const kv = String(account && account.kv || "").trim();
  const fio = String(account && account.fio || "").trim();
  if (address) parts.push(kv ? `${address} / ${kv}` : address);
  else if (kv) parts.push(kv);
  if (fio) parts.push(fio);
  title.textContent = parts.join(", ");
}

function addStuffCore(accountId, isResidentMode) {
  if (!ls || !ls[accountId]) return;
  var accountData = nach[accountId] || {}; // Данные для указанного accountId
  var paymentData = oplat[accountId] || {}; // Данные оплат для указанного accountId

  for (const paymentYear in paymentData) {
        if (!accountData[paymentYear]) {
            accountData[paymentYear] = {};
        }
        for (const paymentMonth in paymentData[paymentYear]) {
            if (!accountData[paymentYear][paymentMonth]) {
                accountData[paymentYear][paymentMonth] = { 1: 0 };
            }
        }
    }  
  const paymentHomeCode = isResidentMode
    ? String(window.residentHomeMeta && window.residentHomeMeta.code || "")
    : String(getParam("homeCode") || "");
  const paymentHome = Array.isArray(homes)
    ? (homes.find(function (h) { return String(h && h.code || "") === paymentHomeCode; }) || (isResidentMode ? homes[0] : null))
    : null;
  const link = String((paymentHome && paymentHome.token) || (window.residentHomeMeta && window.residentHomeMeta.token) || "");
  const adrLink=document.getElementById("adr")
  const currentKv=ls[accountId].kv;
const payUrl = buildPrivat24PayUrl(link, currentKv);

if (payUrl && !isResidentMode) {
  adrLink.href = payUrl;
  adrLink.target = "_blank";       // открывать в новой вкладке
  adrLink.rel = "noopener noreferrer"; // безопасное открытие
} else {
  adrLink.removeAttribute("href");
  adrLink.removeAttribute("target");
  adrLink.removeAttribute("rel");
}
  ensurePayButton(payUrl, isResidentMode);
  if (!isResidentMode) {
    ensureResidentCabinetButton(accountId);
  }

  var container = document.getElementById("din"); // Контейнер для таблицы
  container.innerHTML = ""; // Очищаем контейнер перед добавлением новой таблицы
  var curLS = ls[accountId] || {};
  ensureCourtAccountButton(accountId, curLS, accountData, paymentData, isResidentMode);
  document.getElementById("fio").textContent = curLS.fio || "";
  updateAccountPrintTitle(curLS);
  const lsHeadEl = document.getElementById("ls-head");
  if (lsHeadEl) {
    lsHeadEl.textContent = curLS.ls || "—";
  }
  const lsHeadLineEl = document.getElementById("line-ls-head");
  if (lsHeadLineEl && isResidentMode) {
    const kvNorm = String(curLS.kv || "").trim().toLowerCase();
    const lsNorm = String(curLS.ls || "").trim().toLowerCase();
    lsHeadLineEl.classList.toggle("same-as-kv", !!kvNorm && !!lsNorm && kvNorm === lsNorm);
  }
  if (!accountData) {
    container.innerHTML = "<p>Дані для ID " + accountId + " не знайдено.</p>";
    return;
  }
  if (isResidentMode) {
    container.classList.add("resident-cabinet");
  } else {
    container.classList.remove("resident-cabinet");
  }
  var cumulativeBalance = 0;
  var currentMonth = new Date().getMonth(); // Текущий месяц
  var currentYear = new Date().getFullYear();
  var lastYearToggle; // Переменная для хранения чекбокса последнего года
  var lastRow;
  var lastRowExtraRows = [];
  var currentMonthPreliminaryShown = false;
  var yearSummaries = {};
  var residentOverviewRoot = null;
  var residentSectionMenuRoot = null;
  var residentRequisitesRoot = null;
  var residentSpendingRoot = null;
  var residentViberRoot = null;
  var residentContactsRoot = null;
  var residentSocialRowRoot = null;
  var residentUsefulRoot = null;
  var residentFlatRoot = null;
  var historyHost = container;
  var historyContentHost = container;
  var residentHistoryDetails = null;
  var lastYearTarifSummaryBlock = null;
  var showResidentSpending = false;
  var residentExpensesStartMonth = 0;
  var residentHistoryStartMonth = 24301;
  var residentDefaultSectionKey = "";

  if (isResidentMode) {
    const homeCode = String(getParam("homeCode") || "");
    const homeMeta = window.residentHomeMeta || {};
    const homeFromList = Array.isArray(homes)
      ? homes.find(function (h) { return String(h && h.code || "") === homeCode; })
      : null;
    const expensesRaw =
      homeMeta.expenses ??
      (homeFromList && homeFromList.expenses);
    const histStartRaw =
      homeMeta.HistStart ??
      homeMeta.histStart ??
      homeMeta.hist_start ??
      (homeFromList && (homeFromList.HistStart ?? homeFromList.histStart ?? homeFromList.hist_start));
    residentExpensesStartMonth = normalizeExpensesStartMonth(expensesRaw);
    residentHistoryStartMonth = normalizeResidentHistoryStartMonth(histStartRaw);
    showResidentSpending = residentExpensesStartMonth > 0;
  }

  if (isResidentMode) {
    residentOverviewRoot = document.createElement("section");
    residentOverviewRoot.className = "resident-overview-card";
    container.appendChild(residentOverviewRoot);

    residentSectionMenuRoot = document.createElement("nav");
    residentSectionMenuRoot.className = "resident-section-menu";
    residentSectionMenuRoot.hidden = true;
    container.appendChild(residentSectionMenuRoot);

    residentRequisitesRoot = document.createElement("section");
    residentRequisitesRoot.className = "resident-requisites-card";
    container.appendChild(residentRequisitesRoot);

    historyHost = document.createElement("section");
    historyHost.className = "resident-history-block";
    historyHost.innerHTML =
      '<details class="resident-history-details">' +
      '  <summary><span class="resident-title-icon" aria-hidden="true" data-lucide="history"></span><span>Історія нарахувань та оплат</span></summary>' +
      '  <div class="resident-history-content"></div>' +
      '</details>';
    residentHistoryDetails = historyHost.querySelector(".resident-history-details");
    historyContentHost = historyHost.querySelector(".resident-history-content") || historyHost;
    container.appendChild(historyHost);

    if (showResidentSpending) {
      residentSpendingRoot = document.createElement("section");
      residentSpendingRoot.className = "resident-spending-card";
      container.appendChild(residentSpendingRoot);
    }

    residentContactsRoot = document.createElement("section");
    residentContactsRoot.className = "resident-contacts-card";
    residentContactsRoot.style.display = "none";
    container.appendChild(residentContactsRoot);

    residentUsefulRoot = document.createElement("section");
    residentUsefulRoot.className = "resident-useful-root";
    residentUsefulRoot.style.display = "none";
    container.appendChild(residentUsefulRoot);

    residentFlatRoot = document.createElement("div");
    residentFlatRoot.className = "resident-flat-root";
    container.appendChild(residentFlatRoot);
  }
  var allYearsSorted = Object.keys(accountData).sort(function (a, b) {
    return Number(a) - Number(b);
  });
  var yearsToRender = allYearsSorted.filter(function (yearKey) {
    var yearNum = Number(yearKey);
    if (!Number.isFinite(yearNum) || yearNum > currentYear) return false;
    if (!isResidentMode) return true;
    if (!Number.isFinite(yearNum)) return false;
    return Object.keys(accountData[yearKey] || {}).some(function (monthKey) {
      var monthNum = Number(monthKey);
      return Number.isFinite(monthNum) && (yearNum * 12 + monthNum) >= residentHistoryStartMonth;
    });
  });

  // В resident-режиме считаем входящее сальдо по "скрытым" годам (< 2025),
  // чтобы долги в отображаемых годах были корректными.
  if (isResidentMode) {
    allYearsSorted.forEach(function (hiddenYear) {
      var hiddenYearNum = Number(hiddenYear);
      if (!Number.isFinite(hiddenYearNum)) return;
      var months = Object.keys(accountData[hiddenYear] || {}).sort(function (a, b) {
        return Number(a) - Number(b);
      });

      months.forEach(function (monthKey) {
        var hiddenMonthNum = Number(monthKey);
        if (!Number.isFinite(hiddenMonthNum)) return;
        if ((hiddenYearNum * 12 + hiddenMonthNum) >= residentHistoryStartMonth) return;
        var monthChargesByService = accountData[hiddenYear][monthKey] || {};
        var monthCharge = Object.values(monthChargesByService).reduce(function (sum, value) {
          return sum + (Number(value) || 0);
        }, 0);

        var monthPayments = ((paymentData[hiddenYear] || {})[monthKey] || []).reduce(function (sum, payment) {
          return sum + (Number(payment && payment.sum) || 0);
        }, 0);

        cumulativeBalance += monthCharge - monthPayments;
      });
    });
  }

  var _loop = function _loop(year) {
    var yearDiv = document.createElement("div");
    var balanceDiv = document.createElement("div");
    var yearToggle = document.createElement("input");
    var yearLabel = document.createElement("label");
    var yearContent = document.createElement("div");
    var openingBalanceForYear = cumulativeBalance;
    var yearMobilePayload = { year: year, months: [], summary: null, openingMonth: 1 };
    var displayedMonthKeys = Object.keys(accountData[year] || {}).filter(function (monthKey) {
      var yearNumForMonth = Number(year);
      var monthNumForMonth = Number(monthKey);
      if (!Number.isFinite(yearNumForMonth) || !Number.isInteger(monthNumForMonth) ||
          monthNumForMonth < 1 || monthNumForMonth > 12) return false;
      var period = yearNumForMonth * 12 + monthNumForMonth;
      // Future periods must not enter the table, yearly totals or closing balance.
      if (period > currentYear * 12 + currentMonth + 1) return false;
      return !isResidentMode || period >= residentHistoryStartMonth;
    }).sort(function (a, b) {
      return Number(a) - Number(b);
    });
    var historyStartYearForLabel = Math.floor((residentHistoryStartMonth - 1) / 12);
    var historyStartMonthForLabel = residentHistoryStartMonth - historyStartYearForLabel * 12;
    yearMobilePayload.openingMonth = isResidentMode && Number(year) === historyStartYearForLabel
      ? historyStartMonthForLabel
      : 1;

    // Настройка чекбокса для разворачивания/сворачивания
    yearToggle.className = "toggle-box";
    yearToggle.id = `block-${year}`;
    yearToggle.type = "checkbox";
    yearLabel.setAttribute("for", `block-${year}`);
    yearLabel.classList.add("resident-period-chip");
    yearLabel.innerHTML = `<div>${year}</div>`;
    yearContent.className = "box";
    var table = document.createElement("table");
    table.id = "main";
    var thead = document.createElement("thead");
    var tbody = document.createElement("tbody");

    // Определение уникальных услуг для текущего года
    var services = new Set();
    displayedMonthKeys.forEach(function (month) {
      for (var serviceId in accountData[year][month]) {
        services.add(serviceId);
      }
    });

    // Заголовок таблицы
    var headerRow = document.createElement("tr");
const servicesCount = [...services].filter(n => n !== "7").length;
const compactResidentMonthLabel = isResidentMode && servicesCount >= 3;
const compactOrdinaryPrintMonthLabel = !isResidentMode && servicesCount >= 4;
const showChargeTotalColumn = !isResidentMode && servicesCount > 1;

    var getChargeOpeningSummary = function (chargesTotal) {
      var openingBalance = Number(openingBalanceForYear) || 0;
      var openingDateLabel = "01.01." + year + " р.";
      return {
        label: openingBalance < 0
          ? "Нараховано за рік - Переплата на " + openingDateLabel
          : "Нараховано за рік + Борг на " + openingDateLabel,
        total: (Number(chargesTotal) || 0) + openingBalance
      };
    };

headerRow.innerHTML = `
  <td rowspan="2" align="center" class="clickable">Місяць</td>
  <td colspan="${servicesCount + (showChargeTotalColumn ? 1 : 0)}" align="center" class="clickable">
    Нараховано за місяць
  </td>
  <td rowspan="2" align="center" class="clickable">
    Оплачено в місяці<br>(число, сума, період)
  </td>
  <td rowspan="2" align="center" class="clickable">
    Борг(+) Переплата(-) на кінець місяця
  </td>
`;

    // Добавляем обработчик кликов к заголовкам
    //Array.from(headerRow.children).forEach(function (header, index) {
    //  header.addEventListener("click", handleHeaderClick);
    //});
    thead.appendChild(headerRow);

    // Второй ряд заголовка с названиями услуг
    var servicesRow = document.createElement("tr");
    services.forEach(function (serviceId) {
      if (serviceId != 7) {
      	var serviceName = us[serviceId] || `Услуга ${serviceId}`;
        var serviceHeader = document.createElement("td");
        serviceHeader.setAttribute("align", "CENTER");
        serviceHeader.textContent = serviceName;
        serviceHeader.classList.add("clickable"); // Добавляем класс

        // Навешиваем обработчик клика
        //serviceHeader.addEventListener("click", handleHeaderClick);
        servicesRow.appendChild(serviceHeader);
      }
    });
    if (showChargeTotalColumn) {
      var chargeTotalHeader = document.createElement("td");
      chargeTotalHeader.setAttribute("align", "CENTER");
      chargeTotalHeader.textContent = "Разом нараховано";
      chargeTotalHeader.classList.add("clickable");
      servicesRow.appendChild(chargeTotalHeader);
    }
    thead.appendChild(servicesRow); // Добавляем строку с услугами в заголовок


if (cumulativeBalance !== 0) {
  var balanceRow = document.createElement("tr");
  var balanceCell = document.createElement("td");

  // colspan зависит от количества колонок: 1 (месяц) + n (услуги) + 1 (оплата) + 1 (баланс)
  var colSpan = 3 + [...services].filter(n => n !== "7").length + (showChargeTotalColumn ? 1 : 0);
  balanceCell.colSpan = colSpan;
  balanceCell.className = "balance-info";

  var balanceLabelMonth = isResidentMode && Number(year) === historyStartYearForLabel
    ? historyStartMonthForLabel
    : 1;
  var balanceText = (cumulativeBalance > 0 ? "\u26a0\ufe0f " : "\u2705 ") +
    getHistoryOpeningLabel(cumulativeBalance, year, balanceLabelMonth);

  var balanceValue = document.createElement("span");
  balanceValue.textContent = cumulativeBalance.toFixedWithComma();
  balanceValue.classList.add(cumulativeBalance > 0 ? "red" : "green");

  balanceCell.innerHTML = `${balanceText}: `;
  balanceCell.appendChild(balanceValue);
  //balanceCell.append(" грн.");
  balanceRow.appendChild(balanceCell);
  //balanceRow.appendChild(balanceValue);
  tbody.appendChild(balanceRow);
}

    // Переменные для итоговых сумм по году
    var totalChargesByService = {};
    var totalPaymentsByService = {};
    var totalChargeForYear = 0;
    var totalPaymentsForYear = 0;
    // Заполнение таблицы данными по месяцам
    var _loop2 = function _loop2() {
      var _paymentData$year;
      // Пропускаем текущий месяц

      var transactions = accountData[year][_month];
      var cur = _month == currentMonth + 1 && year == currentYear;
      var monthlyPayments =
        ((_paymentData$year = paymentData[year]) === null ||
        _paymentData$year === void 0
          ? void 0
          : _paymentData$year[_month]) || [];
      var currentMonthHasPayments = monthlyPayments.reduce(function (sum, payment) {
        return sum + (Number(payment && payment.sum) || 0);
      }, 0) !== 0;
      var currentMonthHasRecalc = (Number(transactions && transactions[13]) || 0) !== 0;
      if (cur && !currentMonthHasPayments && !currentMonthHasRecalc) return;
      var prevMonthTransactions = getPrevMonthTransactions(accountData, year, _month);
      var monthTarifNotes = buildTarifMonthNotes(year, _month, transactions, prevMonthTransactions, curLS, isResidentMode, residentHistoryStartMonth);
      var row = document.createElement("tr");
      var fullMonthTitleText = `${getMonthName(_month)} ${year}`;
      var monthTitleText = compactResidentMonthLabel
        ? getResidentMonthShortLabel(_month, year)
        : fullMonthTitleText;
      row.innerHTML = `<td align="LEFT">${monthTitleText}${isResidentMode && cur ? '<div class="resident-current-month-note">попередньо</div>' : ""}</td>`;
      if (compactOrdinaryPrintMonthLabel) {
        row.cells[0].innerHTML = `<span class="ordinary-month-screen">${fullMonthTitleText}</span><span class="ordinary-month-print" style="display:none">${spendingMonthShortLabel(_month)} ${year}</span>`;
        row.cells[0].dataset.excelText = fullMonthTitleText;
      }
      var rowCharges = {};
      var monthChargesForMobile = [];
      var monthlyChargesTotal = 0;
      services.forEach(function (serviceId) {
        var charge = transactions[serviceId] || 0;
        if (cur && String(serviceId) !== "13") charge = 0;
        rowCharges[serviceId] = charge;
        monthlyChargesTotal += charge;
      });

      const meterReadings = nachnote?.[accountId]?.[year]?.[_month]?.meterReadings;
      const meterNotes = rowCharges[20] && Array.isArray(meterReadings)
        ? meterReadings.map(function ([reading, usage]) {
          return `Покази лічильника: ${Number(reading).toLocaleString("uk-UA")} · Споживання: ${Number(usage).toLocaleString("uk-UA")} кВт·год`;
        })
        : [];
      if (isResidentMode) monthTarifNotes.push(...meterNotes);

      // Добавляем начисления по каждой услуге в строку
      services.forEach(function (serviceId) {
        var charge = rowCharges[serviceId];
        var mobileDetail = "";
        var cell = document.createElement("td");
        if (serviceId == 1 && rowCharges[7]) charge += rowCharges[7];
        cell.textContent = charge != 0 ? charge.toFixedWithComma() : "";
        if (serviceId == 1 && rowCharges[7]) {
          cell.className = "poster"; // merged service tooltip
          var s1Name = us[1] || "\u0423\u0442\u0440\u0438\u043c\u0430\u043d\u043d\u044f \u0431\u0443\u0434\u0438\u043d\u043a\u0443";
          var s7Name = us[7] || "\u0412\u0438\u0432\u0456\u0437 \u0422\u041f\u0412";
          cell.innerHTML = `${charge.toFixedWithComma()}<div class="descr">${s1Name}:${rowCharges[1].toFixedWithComma()} \u0433\u0440\u043d.<br>${s7Name}:${rowCharges[7].toFixedWithComma()} \u0433\u0440\u043d.</div>`;
          mobileDetail = `${s1Name}: ${(Number(rowCharges[1]) || 0).toFixedWithComma()} \u0433\u0440\u043d.\n${s7Name}: ${(Number(rowCharges[7]) || 0).toFixedWithComma()} \u0433\u0440\u043d.`;
        }
        if (!isResidentMode && serviceId == 20 && meterNotes.length) {
          cell.className = "poster";
          const tooltip = document.createElement("div");
          tooltip.className = "descr";
          tooltip.style.whiteSpace = "pre-line";
          tooltip.textContent = meterNotes.join("\n");
          cell.appendChild(tooltip);
          mobileDetail = tooltip.textContent;
        }
        if (serviceId == 13){
        const val = nachnote?.[accountId]?.[year]?.[_month]?.[13];

        const noteText = Array.isArray(val)
	  ? val.join('\n')
	  : (val ?? '');

        if (noteText) {
          //console.log(noteText);
          cell.className = "poster"; // Добавляем класс оформления
          cell.innerHTML = `${charge.toFixedWithComma()}<div class="descr">${noteText.replace(/\n/g, "<br>")}</div>`;
          mobileDetail = noteText;
        }
        }
        if (serviceId != 7) {
          row.appendChild(cell);
          monthChargesForMobile.push({
            id: serviceId,
            name: us[serviceId] || `Услуга ${serviceId}`,
            value: Number(charge) || 0,
            detail: mobileDetail
          });
        }
      });
      if (showChargeTotalColumn) {
        var monthlyChargesTotalCell = document.createElement("td");
        monthlyChargesTotalCell.textContent = monthlyChargesTotal != 0 ? monthlyChargesTotal.toFixedWithComma() : "";
        row.appendChild(monthlyChargesTotalCell);
      }
      // Получаем данные оплат за текущий месяц
      var totalPayments = createPaymentCell(row, monthlyPayments, accountId, year, _month);
      if (!cur) {
        cumulativeBalance += monthlyChargesTotal - totalPayments;
        // Сохраняем суммы для итогов
        services.forEach(function (serviceId) {
          totalChargesByService[serviceId] =
            (totalChargesByService[serviceId] || 0) + rowCharges[serviceId];
        });
        totalPaymentsForYear += totalPayments;
      }

      // Добавляем ячейку с долгом/переплатой
      var balanceCell = document.createElement("td");
      var monthBalanceForMobile = 0;
      if (cur) {
        monthBalanceForMobile = (
          cumulativeBalance +
          monthlyChargesTotal -
          totalPayments
        );
        balanceCell.textContent = monthBalanceForMobile.toFixedWithComma();
        if (cumulativeBalance + monthlyChargesTotal - totalPayments > 0)
          balanceCell.classList.add("red");
        else balanceCell.classList.add("green");
      } else {
        monthBalanceForMobile = cumulativeBalance;
        balanceCell.textContent = cumulativeBalance.toFixedWithComma();
        if (cumulativeBalance > 0) balanceCell.classList.add("red");
        else balanceCell.classList.add("green");
      }
      yearMobilePayload.months.push({
        accountId: accountId,
        year: Number(year),
        month: Number(_month),
        title: fullMonthTitleText,
        isCurrent: !!cur,
        charges: monthChargesForMobile,
        payments: (function () {
          var paymentPeriods = getMonthsForIndividualPayments(accountId, monthlyPayments, year, _month);
          var lastPaymentIndex = monthlyPayments.length - 1;
          return monthlyPayments.map(function (p, index) {
            return Object.assign({}, p, {
              _period: paymentPeriods[index]
            });
          });
        })(),
        balance: Number(monthBalanceForMobile) || 0,
        notes: monthTarifNotes.slice()
      });
      row.appendChild(balanceCell);
      var noteRows = buildTarifNoteRows(monthTarifNotes, row.children.length, cur);
      if (noteRows.length) {
        row.classList.add("has-tarif-note");
      }
      if (cur) {
        row.classList.add("grey");
        currentMonthPreliminaryShown = true;
        lastRow = row;
        lastRowExtraRows = noteRows;
      } else {
        noteRows.forEach(function (noteRow) {
          tbody.appendChild(noteRow);
        });
        tbody.appendChild(row);
      }
    };
    for (var _monthIndex = 0; _monthIndex < displayedMonthKeys.length; _monthIndex += 1) {
      var _month = displayedMonthKeys[_monthIndex];
      _loop2();
    }
    // Итоги по году
    if (
      Array.from(services).filter(function (n) {
        return n !== "7";
      }).length > 1
    ) {
      // Если несколько услуг
      var totalChargeForAllServices = Object.values(
        totalChargesByService
      ).reduce(function (sum, value) {
        return sum + value;
      }, 0);
      var totalChargeOpeningSummary = getChargeOpeningSummary(totalChargeForAllServices);
      var totalRow = document.createElement("tr");
      totalRow.classList.add("itog");
totalRow.innerHTML =`<td align="center" class="year-total-title">Разом за ${year} рік</td>`;
      if (compactOrdinaryPrintMonthLabel) {
        totalRow.cells[0].innerHTML = `<span class="ordinary-month-screen">Разом за ${year} рік</span><span class="ordinary-month-print" style="display:none">за ${year} р</span>`;
        totalRow.cells[0].dataset.excelText = `Разом за ${year} рік`;
      }

      // Итог по каждой услуге
      services.forEach(function (serviceId) {
        var chargeTotal = totalChargesByService[serviceId] || 0;
        if (serviceId == 1) chargeTotal += totalChargesByService[7] || 0;
        var totalCell = document.createElement("td");
        totalCell.textContent = chargeTotal.toFixedWithComma();
        if (serviceId != 7) totalRow.appendChild(totalCell);
      });
      if (showChargeTotalColumn) {
        var totalAllChargesCell = document.createElement("td");
        totalAllChargesCell.textContent = totalChargeForAllServices.toFixedWithComma();
        totalRow.appendChild(totalAllChargesCell);
      }

      // Общая сумма оплаченных денег
      var totalPaymentsCell = document.createElement("td");
      totalPaymentsCell.textContent = totalPaymentsForYear.toFixedWithComma();
      totalRow.appendChild(totalPaymentsCell);

      // Общий долг/переплата на конец года
      var finalBalanceCell = document.createElement("td");
      if (cumulativeBalance > 0) finalBalanceCell.classList.add("red");
      else finalBalanceCell.classList.add("green");
      finalBalanceCell.textContent = cumulativeBalance.toFixedWithComma();
      totalRow.appendChild(finalBalanceCell);
      tbody.appendChild(totalRow);

      // Ряд с итогами по всем услугам
      var chargesSummaryRow = document.createElement("tr");
      chargesSummaryRow.classList.add("itog");
const servicesCount = Array.from(services).filter(n => n !== "7").length;


chargesSummaryRow.innerHTML =
  `<td colspan="${1 + servicesCount + (showChargeTotalColumn ? 1 : 0)}" align="center">
     ${totalChargeOpeningSummary.label}: ${totalChargeOpeningSummary.total.toFixedWithComma()}
   </td>
   <td>${totalPaymentsForYear.toFixedWithComma()}</td>
   <td class="${cumulativeBalance > 0 ? "red" : "green"}">${cumulativeBalance.toFixedWithComma()}</td>`;

      tbody.appendChild(chargesSummaryRow);
    } else {
      var _Object$values$;
      // Если одна услуга
      var _totalRow = document.createElement("tr");
      _totalRow.classList.add("itog");
_totalRow.innerHTML =`<td align="left" class="year-total-title">Разом за ${year} рік</td>`;


      // Итог начислений по единственной услуге
      var totalChargeForOneService =
        Object.values(totalChargesByService)[0] || 0; // Получаем сумму для единственной услуги
      totalChargeForOneService +=
        (_Object$values$ = Object.values(totalChargesByService)[1]) !== null &&
        _Object$values$ !== void 0
          ? _Object$values$
          : 0;
      _totalRow.innerHTML += `<td>${totalChargeForOneService.toFixedWithComma()}</td>`;

      // Итог по оплатам (без учета текущего месяца текущего года)
      var totalPaymentsForOneService = 0;
      displayedMonthKeys.forEach(function (_month2) {
        if (!(year == currentYear && _month2 == currentMonth + 1)) {
          // Исключаем только текущий месяц текущего года
          var monthlyPayments = ((paymentData[year] || {})[_month2]) || [];
          var monthPaymentsSum = monthlyPayments.reduce(function (
            sum,
            payment
          ) {
            return sum + payment.sum;
          },
          0);
          totalPaymentsForOneService += monthPaymentsSum;
        }
      });
      _totalRow.innerHTML += `<td>${totalPaymentsForOneService.toFixedWithComma()}</td>`;

      // Общий долг/переплата на конец года
      _totalRow.innerHTML += `<td class="${cumulativeBalance > 0 ? "red" : "green"}">${cumulativeBalance.toFixedWithComma()}</td>`;
      tbody.appendChild(_totalRow);

      if (!isResidentMode) {
        var oneServiceSummaryRow = document.createElement("tr");
        oneServiceSummaryRow.classList.add("itog");
        var oneServiceChargeOpeningSummary = getChargeOpeningSummary(totalChargeForOneService);
        oneServiceSummaryRow.innerHTML =
          `<td colspan="2" align="center">
             ${oneServiceChargeOpeningSummary.label}: ${oneServiceChargeOpeningSummary.total.toFixedWithComma()}
           </td>
           <td>${totalPaymentsForOneService.toFixedWithComma()}</td>
           <td class="${cumulativeBalance > 0 ? "red" : "green"}">${cumulativeBalance.toFixedWithComma()}</td>`;
        tbody.appendChild(oneServiceSummaryRow);
      }
    }
    if (lastRow) {
      lastRowExtraRows.forEach(function (noteRow) {
        tbody.appendChild(noteRow);
      });
      tbody.appendChild(lastRow);
    }
    var latestTarifSummaryNotes = [];
    var lastRenderedYear = yearsToRender[yearsToRender.length - 1];
    if (String(year) === String(lastRenderedYear)) {
      latestTarifSummaryNotes = buildLatestTarifSummaryNotesForYear(year, accountData[year] || {}, services, curLS);
    }
    table.appendChild(thead);
    table.appendChild(tbody);
    if (!isResidentMode) {
      yearContent.appendChild(table);
    }
    yearContent.dataset.id = "block-" + year;


const yearBlock = document.createElement("div");
yearBlock.className = "year-block";

yearContent.classList.add("year-table");
yearContent.dataset.id = "block-" + year;

yearBlock.appendChild(yearToggle);
yearBlock.appendChild(yearLabel);
yearBlock.appendChild(yearContent);

historyContentHost.appendChild(yearBlock);
if (latestTarifSummaryNotes.length) {
  var tarifSummaryBlock = buildTarifSummaryBlock(latestTarifSummaryNotes);
  if (tarifSummaryBlock) {
    if (isResidentMode) {
      tarifSummaryBlock.classList.add("resident-history-note");
      lastYearTarifSummaryBlock = tarifSummaryBlock;
    } else {
      historyContentHost.appendChild(tarifSummaryBlock);
    }
  }
}

//yearsBar.appendChild(yearToggle);
//yearsBar.appendChild(yearLabel);
//yearContent.classList.add("year-table");
//container.appendChild(yearContent);

    var totalAccruedForYear = Object.values(totalChargesByService).reduce(function (sum, value) {
      return sum + (Number(value) || 0);
    }, 0);
    yearSummaries[year] = {
      openingBalance: openingBalanceForYear,
      accrued: totalAccruedForYear,
      paid: totalPaymentsForYear,
      closingBalance: cumulativeBalance
    };
    yearMobilePayload.summary = yearSummaries[year];
    yearContent.appendChild(buildMobileYearCards(yearMobilePayload));
    if (isResidentMode) {
      yearContent.appendChild(buildResidentDesktopYearCards(yearMobilePayload));
    }

    lastYearToggle = yearToggle; // Сохраняем чекбокс последнего года
  };
var yearsBar = document.createElement("div");
yearsBar.id = "years-bar";
historyContentHost.appendChild(yearsBar);

  yearsToRender.forEach(function (year) {
    _loop(year);
  });

if (isResidentMode && currentMonthPreliminaryShown) {
  var historyNoteMonths = [
    "січень", "лютий", "березень", "квітень", "травень", "червень",
    "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"
  ];
  var historyNoteMonthName = historyNoteMonths[Math.max(0, Math.min(11, currentMonth))];
  var historyNote = document.createElement("p");
  historyNote.className = "resident-history-note";
  historyNote.textContent = `* За ${historyNoteMonthName} ${currentYear} р. показано попередній розрахунок. Остаточна сума може змінитися.`;
  historyContentHost.appendChild(historyNote);
  if (lastYearTarifSummaryBlock) {
    historyContentHost.appendChild(lastYearTarifSummaryBlock);
  }
}

const preferredYearToggle = document.getElementById(`block-${currentYear}`);
const toggleToOpen = preferredYearToggle || lastYearToggle;
if (toggleToOpen) {
    toggleToOpen.checked = true;

    const id = toggleToOpen.id;
    const table = document.querySelector(`.year-table[data-id="${id}"]`);
    if (table) {
        table.classList.add("active");
    }

    const label = document.querySelector(`label[for="${id}"]`);
    if (label) {
        label.classList.add("active");
    }
}

  if (isResidentMode && residentOverviewRoot) {
    const summaryYear =
      yearSummaries[String(currentYear)] ? String(currentYear) :
      (yearsToRender[yearsToRender.length - 1] || allYearsSorted[allYearsSorted.length - 1] || String(currentYear));

    const summary = yearSummaries[summaryYear] || {
      openingBalance: 0,
      accrued: 0,
      paid: 0,
      closingBalance: cumulativeBalance
    };

    const currentMonthKey = String(currentMonth + 1);
    const currentYearKey = String(currentYear);
    const currentMonthPaidNowRaw =
      summaryYear === currentYearKey
        ? (((paymentData[currentYearKey] || {})[currentMonthKey] || []).reduce(function (sum, payment) {
            return sum + (Number(payment && payment.sum) || 0);
          }, 0))
        : 0;
    const currentMonthPaidNow = normalizeMoney(currentMonthPaidNowRaw);
    const currentMonthAccruedRaw =
      summaryYear === currentYearKey
        ? Object.values(((accountData[currentYearKey] || {})[currentMonthKey] || {})).reduce(function (sum, value) {
            return sum + (Number(value) || 0);
          }, 0)
        : 0;
    const currentMonthAccrued = normalizeMoney(currentMonthAccruedRaw);
    const hasPaymentThisMonth = currentMonthPaidNow >= 0.01;

    const currentBalance = normalizeMoney((Number(summary.closingBalance) || 0) - currentMonthPaidNow);
    const debtTolerance = 10;
    const effectiveBalance = currentBalance > 0 && currentBalance <= debtTolerance ? 0 : currentBalance;
    residentDefaultSectionKey =
      currentMonthAccrued > 0.005 && effectiveBalance > 2.5 * currentMonthAccrued
        ? "history"
        : "";
    const shouldCollapseHistory =
      effectiveBalance <= 0 ||
      (currentMonthAccrued > 0.005 && effectiveBalance < 3 * currentMonthAccrued);
    if (residentHistoryDetails) {
      residentHistoryDetails.open = !shouldCollapseHistory;
    }
    const recommendedToPay = Math.max(effectiveBalance, 0);
    const meta = balanceMeta(effectiveBalance);
    const updatedAtText = formatResidentAsOfDate(dt);
    const updatedAtShort = String(updatedAtText || "").replace(/\s*року$/i, "");
    const asOfDate = updatedAtShort || "—";
    const statusHeadline = `Станом на ${asOfDate}`;
    const statusText =
      effectiveBalance > 0
        ? "Заборгованість"
        : effectiveBalance < 0
          ? "Переплата"
          : "Заборгованість відсутня";
    const requisites = pickRequisites(getParam("homeCode"), curLS);
    const viberUrl = String(requisites.viberQr || "").trim();
    const hasViberQr = viberUrl.length > 0;
    const hasPrivatQr = !!payUrl;
    const monthNamesNom = [
      "січень", "лютий", "березень", "квітень", "травень", "червень",
      "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"
    ];
    const monthNamesGen = [
      "січня", "лютого", "березня", "квітня", "травня", "червня",
      "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"
    ];
    const monthNamesLoc = [
      "січні", "лютому", "березні", "квітні", "травні", "червні",
      "липні", "серпні", "вересні", "жовтні", "листопаді", "грудні"
    ];
    const currentMonthNameGen = monthNamesGen[Math.max(0, Math.min(11, currentMonth))];
    const currentMonthNameNom = monthNamesNom[Math.max(0, Math.min(11, currentMonth))];
    const currentMonthNameLoc = monthNamesLoc[Math.max(0, Math.min(11, currentMonth))];
    const currentMonthYearLocLabel = `${currentMonthNameLoc} ${summaryYear} р.`;
    const nbuPurpose = `кв.${curLS.ls || ""}`.trim();
    const nbuQrLink = buildNbuQrLink({
      receiver: requisites.receiver,
      iban: requisites.iban,
      code: requisites.code,
      purpose: nbuPurpose,
      amount: recommendedToPay
    });
    const hasNbuQr = nbuQrLink.length > 0;
    const paymentMethods = [];
    if (hasPrivatQr) {
      paymentMethods.push({
        id: "privat",
        label: "\u041f\u0440\u0438\u0432\u0430\u044224",
        qrData: payUrl,
        href: payUrl,
        alt: "Privat24 QR",
        caption: "\u0421\u043a\u0430\u043d\u0443\u0439\u0442\u0435 \u0051\u0052 \u0443 \u0437\u0430\u0441\u0442\u043e\u0441\u0443\u043d\u043a\u0443 \u041f\u0440\u0438\u0432\u0430\u044224",
        hasIcon: true
      });
    }
    if (hasNbuQr) {
      paymentMethods.push({
        id: "nbu",
        label: "\u0406\u043d\u0448\u0438\u0439 \u0431\u0430\u043d\u043a",
        qrData: nbuQrLink,
        href: nbuQrLink,
        alt: "NBU QR",
        caption: "\u0421\u043a\u0430\u043d\u0443\u0439\u0442\u0435 \u0051\u0052 \u0443 \u043f\u043b\u0430\u0442\u0456\u0436\u043d\u043e\u043c\u0443 \u0437\u0430\u0441\u0442\u043e\u0441\u0443\u043d\u043a\u0443 \u0432\u0430\u0448\u043e\u0433\u043e \u0431\u0430\u043d\u043a\u0443",
        hasIcon: false
      });
    }
    const hasBothPayOptions = paymentMethods.length > 1;
    const completedMonthsCount =
      summaryYear === currentYearKey
        ? Math.max(0, Math.min(12, currentMonth))
        : 12;
    let periodLabel = `за ${summaryYear} р.`;
    if (completedMonthsCount > 0 && completedMonthsCount < 12) {
      const firstMonth = monthNamesNom[0];
      const lastMonth = monthNamesNom[completedMonthsCount - 1];
      periodLabel =
        completedMonthsCount === 1
          ? `за ${firstMonth} ${summaryYear} р.`
          : `за ${firstMonth}-${lastMonth} ${summaryYear} р.`;
    }
    const currentMonthPaidLine =
      currentMonthPaidNow >= 0.01
        ? `<p>У ${monthNamesLoc[Math.max(0, Math.min(11, currentMonth))]} ${summaryYear} р. вже сплачено ${moneyText(currentMonthPaidNow)}.</p>`
        : "";
    const periodPaidLine =
      normalizeMoney(summary.paid) >= 0.01
        ? `<p>${periodLabel} було сплачено ${moneyText(summary.paid)}.</p>`
        : "";
    let advisoryTone = "neutral";
    let advisoryText = "";
    const debtNow = Math.max(effectiveBalance, 0);
    if (effectiveBalance < 0) {
      advisoryTone = "good";
      advisoryText = "Дякуємо за випереджувальну сплату внесків. Переплата на особовому рахунку допомагає будинку своєчасно оплачувати необхідні послуги, здійснювати обслуговування та виконувати поточні роботи.";
    } else if (effectiveBalance === 0) {
      advisoryTone = "good";
      advisoryText = "Дякуємо за своєчасну сплату внесків. Регулярна оплата допомагає будинку своєчасно оплачувати необхідні послуги, здійснювати обслуговування та виконувати поточні роботи.";
    } else {
      const hasMonthBase = currentMonthAccrued > 0.005;
      const triple = hasMonthBase ? 3 * currentMonthAccrued : Number.POSITIVE_INFINITY;
      const sixfold = hasMonthBase ? 6 * currentMonthAccrued : Number.POSITIVE_INFINITY;
      if (debtNow > sixfold && !hasPaymentThisMonth) {
        advisoryTone = "critical";
        advisoryText = "За особовим рахунком обліковується тривала заборгованість, оплата останнім часом не надходила. Просимо терміново погасити борг або звернутися для звірки. У разі подальшої несплати матеріали можуть бути передані для претензійно-позовної роботи, що може призвести до додаткових витрат боржника.";
      } else if (debtNow > triple && !hasPaymentThisMonth) {
        advisoryTone = "danger";
        advisoryText = "За особовим рахунком обліковується значна заборгованість, а у поточному місяці оплата не надходила. Просимо здійснити оплату або звернутися для звірки. Накопичення боргу ускладнює своєчасну оплату послуг, здійснення обслуговування та виконання робіт, необхідних для утримання будинку.";
      } else if (debtNow > triple && hasPaymentThisMonth) {
        advisoryTone = "warn";
        advisoryText = "Дякуємо, що у поточному місяці була здійснена оплата. Разом з тим, за особовим рахунком ще залишається заборгованість. Просимо поступово погасити залишок або звернутися для звірки, якщо сума потребує уточнення.";
      } else {
        advisoryTone = "neutral";
        advisoryText = "Дякуємо за участь у забезпеченні роботи будинку. За особовим рахунком є поточна сума до сплати. Просимо за можливості сплатити внески своєчасно, щоб будинок міг без затримок оплачувати необхідні послуги, здійснювати обслуговування та виконувати поточні роботи.";
      }
    }
    let overviewStatusText = "\u0404 \u0441\u0443\u043c\u0430 \u0434\u043e \u0441\u043f\u043b\u0430\u0442\u0438";
    if (advisoryTone === "good" && effectiveBalance < 0) {
      overviewStatusText = "\u041f\u0435\u0440\u0435\u043f\u043b\u0430\u0442\u0430";
    } else if (advisoryTone === "good" && effectiveBalance === 0) {
      overviewStatusText = "\u0412\u0441\u0435 \u0441\u043f\u043b\u0430\u0447\u0435\u043d\u043e";
    } else if (advisoryTone === "neutral") {
      overviewStatusText = "\u0404 \u0441\u0443\u043c\u0430 \u0434\u043e \u0441\u043f\u043b\u0430\u0442\u0438";
    } else if (advisoryTone === "warn") {
      overviewStatusText = "\u0429\u0435 \u0454 \u0431\u043e\u0440\u0433";
    } else if (advisoryTone === "danger") {
      overviewStatusText = "\u0417\u0430\u0431\u043e\u0440\u0433\u043e\u0432\u0430\u043d\u0456\u0441\u0442\u044c";
    } else if (advisoryTone === "critical") {
      overviewStatusText = "\u0411\u041e\u0420\u0413";
    }
    const statusIconTone =
      effectiveBalance > 0
        ? (advisoryTone === "critical" ? "critical" : advisoryTone === "danger" ? "danger" : "warn")
        : "good";
    const statusIconName = effectiveBalance > 0 ? "triangle-alert" : "check-circle";
    const statusIconHtml = `<span class="resident-status-icon resident-status-icon-${statusIconTone}" aria-hidden="true" data-lucide="${statusIconName}"></span>`;

    const adviceIconTone =
      advisoryTone === "good"
        ? "good"
        : advisoryTone === "critical"
          ? "critical"
          : advisoryTone === "danger"
            ? "danger"
            : "warn";
    const adviceIconName = advisoryTone === "good" ? "check-circle" : "triangle-alert";
    const contactsLinkHtml =
      '<button type="button" class="resident-advice-contact-link" data-resident-open-section="contacts" data-resident-highlight-contact>\u00ab\u041a\u043e\u043d\u0442\u0430\u043a\u0442\u0438\u00bb</button>';
    const advisoryFollowupText =
      effectiveBalance > 0
        ? `\u0414\u043b\u044f \u0437\u0432\u0456\u0440\u043a\u0438 \u0437\u0430\u0431\u043e\u0440\u0433\u043e\u0432\u0430\u043d\u043e\u0441\u0442\u0456 \u0437\u0432\u0435\u0440\u043d\u0456\u0442\u044c\u0441\u044f \u0434\u043e \u0431\u0443\u0445\u0433\u0430\u043b\u0442\u0435\u0440\u0430 \u0443 \u0440\u043e\u0437\u0434\u0456\u043b\u0456 ${contactsLinkHtml}.`
        : `\u041f\u0438\u0442\u0430\u043d\u043d\u044f \u0449\u043e\u0434\u043e \u043d\u0430\u0440\u0430\u0445\u0443\u0432\u0430\u043d\u044c \u0430\u0431\u043e \u043e\u043f\u043b\u0430\u0442 \u2014 \u0443 \u0440\u043e\u0437\u0434\u0456\u043b\u0456 ${contactsLinkHtml}.`;
    advisoryText += `<span class="resident-advice-followup">${advisoryFollowupText}</span>`;
    const advisoryHtml = `
      <div class="resident-advice resident-advice-${advisoryTone} resident-advice-tone-${statusIconTone}">
        <span class="resident-advice-icon resident-advice-icon-${adviceIconTone}" aria-hidden="true" data-lucide="${adviceIconName}"></span>
        <span class="resident-advice-text">${advisoryText}</span>
      </div>
    `;
    const balanceExplainHtml =
      currentMonthPaidNow >= 0.01
        ? `<div class="resident-balance-explain">Поточний баланс враховує оплати, що вже надійшли у ${currentMonthYearLocLabel} Нарахування за ${currentMonthNameNom} ${summaryYear} р. показано нижче у таблиці як попередній розрахунок.</div>`
        : "";
    const payOptionsHtml = paymentMethods.length
      ? `
        ${hasBothPayOptions ? `
          <div class="resident-payment-method-switcher" aria-label="\u041e\u0431\u0435\u0440\u0456\u0442\u044c \u0441\u043f\u043e\u0441\u0456\u0431 \u043e\u043f\u043b\u0430\u0442\u0438">
            <span>\u041e\u0431\u0435\u0440\u0456\u0442\u044c \u0441\u043f\u043e\u0441\u0456\u0431 \u043e\u043f\u043b\u0430\u0442\u0438:</span>
            ${paymentMethods.map(function (method, index) {
              return `<button type="button" class="resident-payment-method-btn${index === 0 ? " is-active" : ""}" data-payment-method="${method.id}" aria-pressed="${index === 0 ? "true" : "false"}">${method.label}</button>`;
            }).join("")}
          </div>
        ` : ""}
        <div class="resident-pay-details-content${hasBothPayOptions ? " has-payment-switcher" : ""}">
          ${paymentMethods.map(function (method, index) {
            return `
              <div id="resident-pay-${method.id}-pane" class="resident-pay-pane" data-payment-pane="${method.id}"${index === 0 ? "" : " hidden"}>
                <div id="${method.id === "privat" ? "resident-privat-pay-content" : "resident-nbu-pay-content"}" class="resident-payment-method-content">
                  <div class="resident-payment-action-space" data-payment-action-space="${method.id}">${method.id === "nbu" ? '<span class="resident-payment-action-note">\u0420\u0435\u043a\u0432\u0456\u0437\u0438\u0442\u0438 \u0442\u0430 \u0441\u0443\u043c\u0430 \u0432\u0436\u0435 \u0432 QR</span>' : ""}</div>
                  <a id="resident-${method.id}-qr-link" class="resident-privat-qr-link" target="_blank" rel="noopener noreferrer" data-qr-method="${method.id}">
                    <span class="resident-privat-qr-frame">
                      <img id="resident-${method.id}-qr-img" alt="${method.alt}" class="resident-privat-qr-img">
                      ${method.hasIcon ? '<img src="img/24.png" alt="" aria-hidden="true" class="resident-privat-qr-icon">' : ""}
                    </span>
                  </a>
                  <button type="button" class="resident-payment-qr-caption" data-payment-qr-modal="${method.id}">${method.caption}</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `
      : "";
    residentOverviewRoot.className = `resident-overview-card resident-overview-tone-${statusIconTone}`;
    residentOverviewRoot.innerHTML = `
      <h2><span class="resident-title-icon" aria-hidden="true" data-lucide="wallet-cards"></span><span>Поточний стан рахунку</span></h2>
      <div class="resident-status resident-${meta.cls} resident-status-tone-${statusIconTone}">
        <span class="resident-status-left">
          <span class="resident-status-title">${statusHeadline}</span>
          <button
            id="residentStatusToggle"
            type="button"
            class="resident-status-pill resident-status-pill-btn resident-${meta.cls}"
            aria-controls="residentStatusDetails"
            aria-expanded="false"
          >${statusIconHtml}<span>${overviewStatusText}</span></button>
        </span>
        <strong>${moneyText(Math.abs(currentBalance))}</strong>
      </div>
      <div class="resident-overview-body">
        <div class="resident-overview-main">
          <div id="residentStatusDetails" class="resident-status-details" hidden>
            ${balanceExplainHtml}
            <div class="resident-overview-details">
              <p>${openingBalanceLabel(summary.openingBalance)} ${moneyText(Math.abs(summary.openingBalance))}.</p>
              <p>${periodLabel} було нараховано ${moneyText(summary.accrued)}.</p>
              ${periodPaidLine}
              ${currentMonthPaidLine}
              <p><strong>${meta.currentLabel}: <span class="resident-${meta.cls}">${moneyText(Math.abs(currentBalance))}</span>.</strong></p>
            </div>
          </div>
          ${advisoryHtml}
        </div>
        ${payOptionsHtml ? `
          <div class="resident-recommended">
            <div id="resident-pay-slot">
              ${payOptionsHtml}
            </div>
          </div>
        ` : ""}
      </div>
    `;
    bindResidentSectionInlineLinks(residentOverviewRoot);

    const statusToggleBtn = document.getElementById("residentStatusToggle");
    const statusDetails = document.getElementById("residentStatusDetails");
    if (statusToggleBtn && statusDetails) {
      const setStatusDetailsOpen = function (isOpen) {
        statusDetails.hidden = !isOpen;
        statusToggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
      };
      setStatusDetailsOpen(residentGetUrlParam("status") === "details");
      statusToggleBtn.onclick = function () {
        const nextOpen = statusDetails.hidden;
        setStatusDetailsOpen(nextOpen);
        residentReplaceUrlState({ status: nextOpen ? "details" : null });
      };
    }
    window.requestAnimationFrame(fitResidentStatusPill);
    if (!window.__residentStatusFitBound) {
      window.__residentStatusFitBound = true;
      window.addEventListener("resize", function () {
        window.requestAnimationFrame(fitResidentStatusPill);
      });
      window.addEventListener("orientationchange", function () {
        window.requestAnimationFrame(fitResidentStatusPill);
      });
    }

    const paySlot = document.getElementById("resident-pay-slot");
    const payBtn = document.getElementById("payLinkBtn");
    if (paySlot && payBtn) {
      const privatContent = document.getElementById("resident-privat-pay-content") || paySlot;
      const privatActionSpace = paySlot.querySelector('[data-payment-action-space="privat"]');
      (privatActionSpace || privatContent).appendChild(payBtn);
      payBtn.classList.add("resident-main-pay-btn");
      if (recommendedToPay >= 0.01) {
        payBtn.textContent = `Сплатити ${moneyText(recommendedToPay)}`;
        payBtn.title = "Сплатити";
        payBtn.classList.remove("soft-pay");
      } else {
        payBtn.textContent = "Поповнити рахунок";
        payBtn.title = "Поповнити рахунок";
        payBtn.classList.add("soft-pay");
      }
    }

    if (hasBothPayOptions) {
      const methodButtons = Array.from(document.querySelectorAll(".resident-payment-method-btn"));
      const methodPanes = Array.from(document.querySelectorAll("[data-payment-pane]"));
      const triggerPaymentPaneEnter = function (pane) {
        if (!pane) return;
        pane.classList.remove("is-visible");
        void pane.offsetWidth;
        pane.classList.add("is-visible");
      };
      const setPaymentMethod = function (methodId, writeUrl) {
        methodButtons.forEach(function (btn) {
          const active = btn.getAttribute("data-payment-method") === methodId;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
        methodPanes.forEach(function (pane) {
          const active = pane.getAttribute("data-payment-pane") === methodId;
          pane.hidden = !active;
          if (active) {
            triggerPaymentPaneEnter(pane);
          } else {
            pane.classList.remove("is-visible");
          }
        });
        if (writeUrl !== false) {
          residentReplaceUrlState({ pay: methodId });
        }
      };
      methodButtons.forEach(function (btn) {
        btn.onclick = function () {
          setPaymentMethod(btn.getAttribute("data-payment-method"), true);
        };
      });
      const urlPayMethod = residentGetUrlParam("pay");
      if (methodButtons.some(function (btn) { return btn.getAttribute("data-payment-method") === urlPayMethod; })) {
        setPaymentMethod(urlPayMethod, false);
      }
    }

    paymentMethods.forEach(function (method) {
      const linkEl = document.getElementById(`resident-${method.id}-qr-link`);
      const imgEl = document.getElementById(`resident-${method.id}-qr-img`);
      const captionEl = document.querySelector(`[data-payment-qr-modal="${method.id}"]`);
      if (linkEl && method.href) {
        linkEl.href = method.href;
      } else if (linkEl) {
        linkEl.removeAttribute("href");
        linkEl.removeAttribute("target");
        linkEl.removeAttribute("rel");
      }
      if (imgEl) imgEl.src = buildQrImageUrl(method.qrData, 220);
      if (captionEl && imgEl) {
        captionEl.onclick = function () {
          openResidentQrModal({
            src: buildQrImageUrl(method.qrData, 520),
            alt: method.alt,
            caption: method.caption,
            hasIcon: method.hasIcon,
            qrMethod: method.id
          });
        };
      }
    });

    const urlQrMethod = residentGetUrlParam("qr");
    const urlQrPaymentMethod = paymentMethods.find(function (method) {
      return method.id === urlQrMethod;
    });
    if (urlQrPaymentMethod) {
      const methodButton = document.querySelector(`.resident-payment-method-btn[data-payment-method="${urlQrPaymentMethod.id}"]`);
      if (methodButton) methodButton.click();
      window.setTimeout(function () {
        openResidentQrModal({
          src: buildQrImageUrl(urlQrPaymentMethod.qrData, 520),
          alt: urlQrPaymentMethod.alt,
          caption: urlQrPaymentMethod.caption,
          hasIcon: urlQrPaymentMethod.hasIcon,
          qrMethod: urlQrPaymentMethod.id
        });
      }, 200);
    }

    residentRequisitesRoot.innerHTML = `
      <details class="resident-requisites-details">
        <summary><span class="resident-title-icon" aria-hidden="true" data-lucide="landmark"></span><span>Реквізити для оплати вручну</span></summary>
        <div class="resident-requisites-grid">
          <div class="resident-copy-row resident-requisite-receiver"><span>Отримувач</span><strong class="resident-copy-value">${requisites.receiver}</strong></div>
          <div class="resident-copy-row resident-requisite-bank"><span>Банк</span><strong class="resident-copy-value">${requisites.bank}</strong></div>
          <div class="resident-copy-row resident-requisite-code"><span>Код ЄДРПОУ</span><strong class="resident-copy-value">${requisites.code}</strong></div>
          <div class="resident-copy-row resident-requisite-iban"><span>IBAN</span><strong id="resident-iban-value" class="resident-copy-value">${requisites.iban}</strong></div>
          <div class="resident-purpose-row resident-copy-row resident-requisite-purpose"><span>Призначення платежу</span><strong id="resident-purpose-value" class="resident-copy-value">${requisites.purpose}</strong></div>
        </div>
        <div class="resident-requisites-actions">
          <button id="copyIbanBtn" type="button" class="resident-copy-btn">Скопіювати IBAN</button>
          <button id="copyPurposeBtn" type="button" class="resident-copy-btn">Скопіювати призначення платежу</button>
        </div>
      </details>
    `;

    if (!payUrl) {
      const recDetails = residentRequisitesRoot.querySelector(".resident-requisites-details");
      if (recDetails) recDetails.open = true;
    }

    if (showResidentSpending && residentSpendingRoot) {
      renderResidentSpendingBlock(residentSpendingRoot, spending, curLS, residentExpensesStartMonth);
    }

    if (residentViberRoot) {
      residentViberRoot.innerHTML = "";
      residentViberRoot.style.display = "none";
      if (hasViberQr) {
        const isTelegramGroup =
          /(^|\b)(https?:\/\/)?(t\.me|telegram\.me)\//i.test(viberUrl) ||
          /^tg:/i.test(viberUrl);
        const groupName = isTelegramGroup ? "Telegram" : "Viber";
        const groupIcon = isTelegramGroup ? "img/tg.png" : "img/viber.png";
        window.residentMessengerGroupKind = isTelegramGroup ? "telegram" : "viber";
        residentViberRoot.innerHTML = `
          <details class="resident-viber-details">
            <summary><span class="resident-title-icon resident-title-icon-img" aria-hidden="true"><img src="${groupIcon}" alt="" class="resident-messenger-title-img"></span><span>Група будинку у ${groupName}</span></summary>
            <div class="resident-viber-block">
              <a id="resident-viber-link" class="resident-viber-link" target="_blank" rel="noopener noreferrer">
                Приєднуйтесь до групи будинку у ${groupName}.
              </a>
              <a id="resident-viber-qr-link" class="resident-viber-qr-link" target="_blank" rel="noopener noreferrer">
                <img id="resident-viber-qr" alt="${groupName} QR" class="resident-viber-qr-img">
              </a>
            </div>
          </details>
        `;
        residentViberRoot.style.display = "";
      } else {
        window.residentMessengerGroupKind = "";
      }
    }


    const contactsRaw = String(
      (window.residentHomeMeta && (
        window.residentHomeMeta.contacts ||
        (window.residentHomeMeta.home && window.residentHomeMeta.home.contacts)
      )) ||
      (Array.isArray(homes) && homes[0] && (
        homes[0].contacts ||
        (homes[0].home && homes[0].home.contacts)
      )) ||
      ""
    ).trim();
    const contactGroups = parseBuildingContacts(contactsRaw);
    if (residentContactsRoot) {
      renderContactGroups(contactGroups, residentContactsRoot);
    }

    if (residentUsefulRoot) {
      renderResidentUsefulLinks(residentUsefulRoot);
    }

    if (residentSocialRowRoot) {
      const hasViberBlock = !!(residentViberRoot && residentViberRoot.style.display !== "none");
      const hasContactsBlock = !!(residentContactsRoot && residentContactsRoot.style.display !== "none");
      const contactCardCount = Array.isArray(contactGroups) ? contactGroups.length : 0;
      residentSocialRowRoot.style.display = (hasViberBlock || hasContactsBlock) ? "" : "none";
      residentSocialRowRoot.classList.toggle("only-one", !(hasViberBlock && hasContactsBlock));
      residentSocialRowRoot.classList.toggle("contacts-full-width", hasViberBlock && hasContactsBlock && contactCardCount > 1);

      const applyResidentSocialRowLayout = function () {
        if (!residentSocialRowRoot) return;
        residentSocialRowRoot.classList.remove("social-force-stack");
        if (!(hasViberBlock && hasContactsBlock)) return;
        if (!residentViberRoot || !residentContactsRoot) return;
        const vTop = residentViberRoot.offsetTop;
        const cTop = residentContactsRoot.offsetTop;
        const wrapped = cTop > vTop + 1;
        residentSocialRowRoot.classList.toggle("social-force-stack", wrapped);
      };

      if (!window.__residentSocialRowLayoutHandler) {
        window.__residentSocialRowLayoutHandler = function () {
          if (typeof window.__residentSocialRowLayoutApply === "function") {
            window.__residentSocialRowLayoutApply();
          }
        };
        window.addEventListener("resize", window.__residentSocialRowLayoutHandler);
      }
      window.__residentSocialRowLayoutApply = applyResidentSocialRowLayout;
      requestAnimationFrame(applyResidentSocialRowLayout);
      setTimeout(applyResidentSocialRowLayout, 60);
    }

bindCopyButton("copyIbanBtn", function () {
      return requisites.iban;
    }, "IBAN скопійовано");

    bindCopyButton("copyPurposeBtn", function () {
      return requisites.purpose;
    }, "Призначення платежу скопійовано");

    bindCopyRows(residentRequisitesRoot.querySelector(".resident-requisites-grid"));

    if (hasViberQr) {
      const viberLink = document.getElementById("resident-viber-link");
      const viberQrLink = document.getElementById("resident-viber-qr-link");
      const viberQrImg = document.getElementById("resident-viber-qr");
      if (viberLink) viberLink.href = viberUrl;
      if (viberQrLink) viberQrLink.href = viberUrl;
      if (viberQrImg) {
        viberQrImg.src = "https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=" + encodeURIComponent(viberUrl);
      }
    }
  }

  const dateTimeContainer = document.getElementById("datetime");
  if (dateTimeContainer) dateTimeContainer.style.cursor = "default";
  const showChangeRequestButton = isResidentMode || isUserAuthenticated();
  const changeButtonHtml = showChangeRequestButton
    ? '<div class="change-request-wrap"><button id="changeRequestBtn" type="button" class="change-request-btn">Повідомити про зміни</button></div>'
    : "";
  const updatedAt = dt ? `${dt}${typeof timeAgo === "function" ? ` (${timeAgo(dt)} тому.)` : ""}` : "—";
  const residentEmail = String(curLS.email || "").replace(/^-+/, "").trim();
  const residentPhone = String(curLS.tel || "").trim();
  const residentFlatValueVisible = function (value) {
    const text = String(value ?? "").trim();
    if (!text) return false;
    const numeric = Number(text.replace(",", "."));
    return !(Number.isFinite(numeric) && numeric === 0);
  };
  const residentFlatCardHtml = function (label, value) {
    return `<div class="resident-copy-row"><span>${escapeHtml(label)}</span><strong class="resident-copy-value">${escapeHtml(value)}</strong></div>`;
  };
  const residentFlatCards = [];
  if (isResidentMode) {
    residentFlatCards.push(residentFlatCardHtml("Особовий рахунок", curLS.ls || "—"));
    if (residentFlatValueVisible(curLS.pl)) {
      residentFlatCards.push(residentFlatCardHtml("Площа", `${curLS.pl} м²`));
    }
    if (residentFlatValueVisible(curLS.pers)) {
      residentFlatCards.push(residentFlatCardHtml("Кількість мешканців", curLS.pers));
    }
    if (residentFlatValueVisible(curLS.et)) {
      residentFlatCards.push(residentFlatCardHtml("Поверх", curLS.et));
    }
    if (residentFlatValueVisible(curLS.pod)) {
      residentFlatCards.push(residentFlatCardHtml("Під'їзд", curLS.pod));
    }
    if (residentEmail.indexOf("@") > 0) {
      residentFlatCards.push(residentFlatCardHtml("Електронна адреса", residentEmail));
    }

    const seenResidentPhones = new Set();
    residentPhone.split(/[;,]/).forEach(function (part) {
      const raw = String(part || "").trim();
      if (raw.length < 5) return;
      if (raw.indexOf("*") >= 0 && /\d/.test(raw)) {
        const masked = raw.replace(/\s+/g, " ");
        const maskedKey = masked.toLowerCase();
        if (seenResidentPhones.has(maskedKey)) return;
        seenResidentPhones.add(maskedKey);
        residentFlatCards.push(residentFlatCardHtml("Телефон", masked));
        return;
      }
      const normalized = normalizePhone(raw);
      if (!normalized || seenResidentPhones.has(normalized)) return;
      seenResidentPhones.add(normalized);
      residentFlatCards.push(residentFlatCardHtml("Телефон", formatPhone(normalized)));
    });
  }

  const content = isResidentMode
    ? `
      <section class="resident-flat-card">
        <h3><span class="resident-title-icon" aria-hidden="true" data-lucide="home"></span><span>Інформація про квартиру</span></h3>
        <div class="resident-flat-grid">
          ${residentFlatCards.join("")}
          <template hidden>
          <div class="resident-copy-row"><span>Особовий рахунок</span><strong class="resident-copy-value">${curLS.ls || "—"}</strong></div>
          <div class="resident-copy-row"><span>Площа</span><strong class="resident-copy-value">${curLS.pl ? `${curLS.pl} м²` : "—"}</strong></div>
          <div class="resident-copy-row"><span>Кількість мешканців</span><strong class="resident-copy-value">${curLS.pers || "—"}</strong></div>
          <div class="resident-copy-row"><span>Поверх</span><strong class="resident-copy-value">${curLS.et || "—"}</strong></div>
          <div class="resident-copy-row"><span>Під'їзд</span><strong class="resident-copy-value">${curLS.pod || "—"}</strong></div>
          <div class="resident-copy-row"><span>Електронна адреса</span><strong class="resident-copy-value">${residentEmail || "—"}</strong></div>
          <div class="resident-copy-row"><span>Телефон</span><strong class="resident-copy-value">${residentPhone || "—"}</strong></div>
          </template>
        </div>
        ${changeButtonHtml}
      </section>
    `
    : `
      <span class="original">
        <br>
        <div>
          ОР: ${curLS.ls}<br>
          П.І.Б.: ${curLS.fio}<br>
          ${curLS.pl ? `Площа: ${curLS.pl} м²<br>` : ""}
          ${curLS.pers ? `Мешканців: ${curLS.pers}<br>` : ""}
          ${curLS.komn ? `Кімнат: ${curLS.komn}<br>` : ""}
          ${curLS.et ? `Поверх: ${curLS.et}<br>` : ""}
          ${curLS.pod ? `Під'їзд: ${curLS.pod}<br>` : ""}
          ${curLS.lgota ? `Пільговик: ${curLS.lgota}<br>` : ""}
          ${curLS.tel ? `Телефон: ${curLS.tel}<br>` : ""}
          ${curLS.note ? `Примітка: ${curLS.note.replace(/\n/g, "<br>")}<br>` : ""}
          ${curLS.email ? `e-mail: ${curLS.email}<br>` : ""}
          ${changeButtonHtml}
          <br>Дані вказані станом на <br>${updatedAt}
        </div>
      </span>
    `;

  const residentDateTimeHost = document.getElementById("datetime");
  const infoHost = isResidentMode && residentFlatRoot ? residentFlatRoot : residentDateTimeHost;
  if (isResidentMode && residentDateTimeHost) {
    residentDateTimeHost.innerHTML = "";
    residentDateTimeHost.hidden = true;
  } else if (residentDateTimeHost) {
    residentDateTimeHost.hidden = false;
  }
infoHost.innerHTML = content;
  if (isResidentMode) {
    scheduleResidentFlatGridLayout(infoHost.querySelector(".resident-flat-grid"));
    setupResidentSectionMenu(residentSectionMenuRoot, [
      {
        key: "history",
        label: "\u0406\u0441\u0442\u043e\u0440\u0456\u044f",
        title: "\u0406\u0441\u0442\u043e\u0440\u0456\u044f \u043d\u0430\u0440\u0430\u0445\u0443\u0432\u0430\u043d\u044c \u0442\u0430 \u043e\u043f\u043b\u0430\u0442",
        icon: "history",
        target: historyHost
      },
      {
        key: "requisites",
        label: "\u0420\u0435\u043a\u0432\u0456\u0437\u0438\u0442\u0438",
        title: "\u0420\u0435\u043a\u0432\u0456\u0437\u0438\u0442\u0438 \u0434\u043b\u044f \u043e\u043f\u043b\u0430\u0442\u0438 \u0432\u0440\u0443\u0447\u043d\u0443",
        icon: "landmark",
        target: residentRequisitesRoot
      },
      {
        key: "spending",
        label: "\u0412\u0438\u0442\u0440\u0430\u0442\u0438",
        title: "\u0412\u0438\u0442\u0440\u0430\u0442\u0438 \u0431\u0443\u0434\u0438\u043d\u043a\u0443",
        icon: "banknote-arrow-down",
        target: residentSpendingRoot
      },
      {
        key: "contacts",
        label: "\u041a\u043e\u043d\u0442\u0430\u043a\u0442\u0438",
        title: "\u041a\u043e\u043d\u0442\u0430\u043a\u0442\u0438 \u0431\u0443\u0434\u0438\u043d\u043a\u0443",
        icon: "contact",
        target: residentContactsRoot
      },
      {
        key: "useful",
        label: "\u0421\u043b\u0443\u0436\u0431\u0438",
        title: "\u041a\u043e\u0440\u0438\u0441\u043d\u0456 \u043a\u043e\u043d\u0442\u0430\u043a\u0442\u0438 \u0442\u0430 \u043f\u043e\u0441\u0438\u043b\u0430\u043d\u043d\u044f",
        icon: "info",
        target: residentUsefulRoot
      },
      {
        key: "flat",
        label: "\u041a\u0432\u0430\u0440\u0442\u0438\u0440\u0430",
        title: "\u0406\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0456\u044f \u043f\u0440\u043e \u043a\u0432\u0430\u0440\u0442\u0438\u0440\u0443",
        icon: "home",
        target: residentFlatRoot
      }
    ], residentDefaultSectionKey);
  }
  const changeBtn = document.getElementById("changeRequestBtn");
  if (changeBtn) {
    changeBtn.onclick = function () {
      if (isResidentMode) {
        handleResidentChangeRequest(accountId);
      } else {
        handleChangeRequest(accountId);
      }
    };
  }

initPosters();
if (!isResidentMode) {
  setParam("kv", ls[accountId].kv);
}

//lastRow.scrollIntoView({ behavior: "smooth", block: "end" });

  renderLucideIcons(document.getElementById("maincontainer"));
  updateStickyTop(); 
}
function createPaymentCell(row, monthlyPayments, accountId, paymentYear, paymentMonth) {
  var paymentCell = document.createElement("td");
  paymentCell.classList.add("payment-cell");
  var totalPayments = monthlyPayments.reduce(function (sum, payment) {
    return sum + payment.sum;
  }, 0);
  // Формируем строки с данными платежей
if (monthlyPayments.length === 0) {
  // Если оплат нет — вставляем непустое содержимое, чтобы Excel не смещал колонки
  paymentCell.innerHTML = "&nbsp;";
} else {
  var paymentPeriods = getMonthsForIndividualPayments(accountId, monthlyPayments, paymentYear, paymentMonth);
  var coveredPaymentSum = 0;
  var lastPaymentIndex = monthlyPayments.length - 1;
  var tableRows = monthlyPayments
    .map(function (payment, index) {
      var formattedDate = payment.date.split(".")[0]; // Преобразуем дату в формат D
      var formattedSum = payment.sum.toFixed(2).replace(".", ","); // Преобразуем сумму в формат 0.00
      var paymentMonths = paymentPeriods[index];
      // One kopeck after the previous cumulative payment identifies the first
      // month touched by this payment, including partial-month coverage.
      var firstPaymentMonth = Number(payment.sum) > 0
        ? getMonthsForPaymentRange(accountId, coveredPaymentSum + 0.01,
            "01." + String(paymentMonth).padStart(2, "0") + "." + paymentYear)
        : paymentMonths;
      coveredPaymentSum += Number(payment.sum) || 0;
      var paymentRange = formatPaymentCoverageRange(firstPaymentMonth, paymentMonths);
      return (
        '<tr data-payment-period-range="' + escapeHtml(paymentRange) + '">' +
        '<td class="payment-day" data-payment-date="' + escapeHtml(payment.date || "") + '">' +
        '<span class="payment-day-short">' + formattedDate + '-го</span>' +
        '<span class="payment-date-full">сплачено ' + escapeHtml(payment.date || "") + '</span>' +
        "</td>" +
        '<td class="payment-amount">' +
        '<span class="payment-amount-separator">· </span>' + formattedSum +
        "</td>" +
        "<td>" +
        (paymentMonths ? '· ' + paymentMonths : '') +
        "</td>" +
        "</tr>"
      );
    })
    .join("");

  // Устанавливаем содержимое ячейки оплаты
  paymentCell.innerHTML =
    "<div>" +
    '<table class="paysubtable">' +
    "<tbody>" +
    tableRows +
    "</tbody>" +
    "</table>" +
    "</div>";
}

  row.appendChild(paymentCell);
  return totalPayments;
}
function createPaymentCell_old(row, monthlyPayments) {
  var totalPayments = monthlyPayments.reduce(function (sum, payment) {
    return sum + payment.sum;
  }, 0);
  var paymentCell = document.createElement("td");
  if (monthlyPayments.length === 1) {
    paymentCell.className = "poster"; // Добавляем класс оформления
    // Одна оплата — отображаем простую строку
    var payment = monthlyPayments[0];
paymentCell.innerHTML = `
  ${totalPayments.toFixedWithComma()}
  <div class="descr">
    <div class="big">
      Оплачено ${payment.date} через ${b[payment.yur]}
      ${payment.kvit ? `<br>Квітанція: ${payment.kvit}` : ``}
      ${payment.nazn ? `<br>Призначення: ${payment.nazn}` : ``}
    </div>
  </div>
`;
  } else if (monthlyPayments.length > 1) {
    paymentCell.className = "poster"; // Добавляем класс оформления
    // Несколько оплат — отображаем таблицу с деталями
    // Определяем, есть ли хотя бы одна запись для квитанции или назначения
    var hasKvit = monthlyPayments.some(function (payment) {
      return payment.kvit;
    });
    var hasNazn = monthlyPayments.some(function (payment) {
      return payment.nazn;
    });

    // Настраиваем строку заголовка таблицы
var headerRow = `
  <tr>
    <th>Дата</th>
    <th>Оплачено через</th>
    ${hasKvit ? `<th>Квітанція</th>` : ``}
    <th>Сума</th>
    ${hasNazn ? `<th>Призначення</th>` : ``}
  </tr>
`;
    // Формируем строки с данными платежей
    var tableRows = monthlyPayments
      .map(function (payment) {
        return `
    <tr>
        <td class="big">${payment.date}</td>
        <td>${b[payment.yur]}</td>
        ${hasKvit ? `<td>${payment.kvit || ""}</td>` : ""}
        <td class="big">${payment.sum.toFixedWithComma()}</td>
        ${hasNazn ? `<td>${payment.nazn || ""}</td>` : ""}
    </tr>
`;
      })
      .join("");

    // Устанавливаем содержимое ячейки оплаты

    paymentCell.innerHTML = `
      ${totalPayments.toFixedWithComma()}
      <div class="descr">
        <table class="subtable">
          <tbody>
            ${headerRow}
            ${tableRows}
          </tbody>
        </table>
      </div>
    `;
  }
  row.appendChild(paymentCell);
  return totalPayments;
}
function initLSAutocomplete(input, ls) {
let backStateAdded = false;
let suppressPop = false; // блокируем обработчик во время программного закрытия

function isMobile() {
    return window.innerWidth <= 640;
}

    let filteredIds = [];
    let highlightedIndex = -1;

    const picker      = document.getElementById("ls-picker");
    const pickerInput = document.getElementById("ls-picker-input");
    const pickerList  = document.getElementById("ls-picker-list");
    const closeBtn    = document.getElementById("ls-picker-close");

    let lastFoundId = null;

    // ----------------------------------------
    // НОРМАЛИЗАЦИЯ ТЕКСТА
    // ----------------------------------------
    function normalizePhone(phone) {
        return (phone || "")
          .replace(/[\s\-\(\)\+]/g, "")
          .replace(/\D/g, "");
    }

    function extractPhoneQueries(str) {
        if (!str) return [];
        const cleaned = str.replace(/[^\d]/g, "");
        const results = cleaned.match(/\d{5,15}/g);
        return results || [];
    }

    // ----------------------------------------
    // ПОДСВЕТКА
    // ----------------------------------------
    function highlightTokens(text, query) {
        if (!text) return "";
        if (!query) return text;

        const tokens = query
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);

        let result = text;

        for (const token of tokens) {
            const safe = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(safe, "gi");
            result = result.replace(re, m => `<mark>${m}</mark>`);
        }
        return result;
    }

    function highlightPhone(originalPhone, query) {
        if (!originalPhone) return "";

        const queries = extractPhoneQueries(query);
        if (queries.length === 0) return originalPhone;

        const norm = normalizePhone(originalPhone);

        let matchStart = -1, matchLen = 0;

        for (const q of queries) {
            const idx = norm.indexOf(q);
            if (idx >= 0) {
                matchStart = idx;
                matchLen = q.length;
                break;
            }
        }

        if (matchStart < 0) return originalPhone;

        let digitIndex = 0;
        let result = "";

        for (const ch of originalPhone) {
            if (/\d/.test(ch)) {
                if (digitIndex >= matchStart && digitIndex < matchStart + matchLen) {
                    result += `<mark>${ch}</mark>`;
                } else {
                    result += ch;
                }
                digitIndex++;
            } else {
                result += ch;
            }
        }

        return result;
    }

    function lsWildcardSearchRegex(pattern) {
        const text = String(pattern || "").trim();
        if (!text) return null;
        if (text.length > 1 && text.startsWith("/") && text.endsWith("/")) {
            try {
                return new RegExp(text.slice(1, -1), "i");
            } catch (_err) {}
        }
        const parts = text.split("|").map(part => part.trim()).filter(Boolean);
        const source = (parts.length ? parts : [text]).map(part => {
            let out = "";
            for (let i = 0; i < part.length; i++) {
                const ch = part[i];
                if (ch === "*" || /\s/.test(ch)) {
                    out += ".*";
                    while (i + 1 < part.length && (part[i + 1] === "*" || /\s/.test(part[i + 1]))) i++;
                    continue;
                }
                if (ch === "?") {
                    out += ".";
                    continue;
                }
                if (ch === "[") {
                    const end = part.indexOf("]", i + 1);
                    if (end > i + 1) {
                        const body = part.slice(i + 1, end).replace(/[\\\]\^-]/g, "\\$&");
                        out += `[${body}]`;
                        i = end;
                        continue;
                    }
                }
                out += ch.replace(/[\\^$+?.(){}[\]]/g, "\\$&");
            }
            return out;
        }).join("|");
        return new RegExp(source, "i");
    }

    function lsMatchesWildcardSearch(value, pattern) {
        const re = lsWildcardSearchRegex(pattern);
        return !re || re.test(String(value || ""));
    }

    // ----------------------------------------
    // РЕНДЕР СПИСКА
    // ----------------------------------------
function filterList(val) {

    const rawQuery = String(val || "").trim();
    const query = rawQuery.toLowerCase();
    const phoneQueries = extractPhoneQueries(val);

    pickerList.innerHTML = "";
    filteredIds.length = 0;
    highlightedIndex = -1;

    // ==============================================
    // 1. СОБИРАЕМ ВСЕ ЗАПИСИ В МАССИВ (для сортировки)
    // ==============================================
    let results = [];

    Object.entries(ls).forEach(([id, data]) => {

        const kvRaw  = String(data.kv);       // Оригинал
        const kvNorm = kvRaw.toLowerCase();   // Для поиска
        const fioSrc = data.fio || "";
        const fio    = fioSrc.toLowerCase();
        const note   = (data.note || "").toLowerCase();
        const tel    = data.tel || "";
        const emailSrc = data.email || data.mail || "";

        // ---- НОРМАЛИЗОВАТЬ ТЕЛЕФОНЫ ----
        const telNorm = normalizePhone(tel);

let match = false;
let priority = 100;

// 0. Пустой ввод → показываем всё
if (!query) {
    match = true;
    priority = 10;
}

// 1. Точное совпадение квартиры
if (!match && kvNorm === query) {
    match = true;
    priority = 1;
}

// 2. ФИО
if (!match && rawQuery && lsMatchesWildcardSearch(fioSrc, rawQuery)) {
    match = true;
    priority = 3;
}

// 3. Телефон — ОТДЕЛЬНО, НЕ ELSE IF
if (!match && phoneQueries.length > 0 && telNorm) {
    if (phoneQueries.some(q => telNorm.includes(q))) {
        match = true;
        priority = 4;
    }
}

// 4. Email
if (!match && rawQuery && lsMatchesWildcardSearch(emailSrc, rawQuery)) {
    match = true;
    priority = 5;
}

// 5. Примечание
if (!match && rawQuery && lsMatchesWildcardSearch(data.note || "", rawQuery)) {
    match = true;
    priority = 6;
}

if (!match) return;

        // Добавляем результат в массив
        results.push({
            id,
            data,
            kvRaw,
            kvNorm,
            priority
        });
    });

    // ==============================================
    // 2. СОРТИРОВКА:
    //    - сначала priority (1 — лучший)
    //    - внутри сортировка по номеру квартиры
    // ==============================================
    function parseKv(kv) {
        const m = kv.match(/^(\d+)(.*)$/);
        if (!m) return { num: 999999, suf: kv };
        return {
            num: parseInt(m[1], 10),
            suf: m[2] || ""
        };
    }

    results.sort((a, b) => {
        if (a.priority !== b.priority)
            return a.priority - b.priority;

        const A = parseKv(a.kvRaw);
        const B = parseKv(b.kvRaw);

        if (A.num !== B.num)
            return A.num - B.num;

        return A.suf.localeCompare(B.suf, 'uk'); // для А/Б/Г
    });

    // ==============================================
    // 3. РЕНДЕР
    // ==============================================
    results.forEach(({id, data, kvRaw}) => {

        filteredIds.push(id);

        const kvHTML   = highlightTokens(kvRaw, query);
        const fioHTML  = highlightTokens(data.fio || "", query);
        const noteHTML = highlightTokens(data.note || "", query);
        const telHTML  = data.tel ? highlightPhone(data.tel, query) : "";
        const emailValue = data.email || data.mail || "";
        const emailHTML = emailValue ? highlightTokens(emailValue, query) : "";

        const div = document.createElement("div");
        div.className = "ls-item";

        div.innerHTML = `
            <div><strong>Кв. ${kvHTML}</strong></div>
            <div>${fioHTML}</div>
            ${data.tel ? `<div>Тел: ${telHTML}</div>` : ""}
            ${emailValue ? `<div>Email: ${emailHTML}</div>` : ""}
            ${data.note ? `<div class="note">${noteHTML}</div>` : ""}
            <small>Під'їзд: ${data.pod || ""} &nbsp; Поверх: ${data.et || ""}</small>
        `;

        div.onclick = () => selectId(id);

        pickerList.appendChild(div);
    });

    // ===== DESKTOP: авто-высота =====
    if (!isMobile()) {
        const pickerContent = document.getElementById("picker-content");

        picker.style.height = "auto";
        pickerContent.style.height = "auto";
        pickerContent.style.maxHeight = "none";

        const contentH = pickerContent.scrollHeight;
        const maxH = 520;
        const finalH = Math.min(contentH, maxH);

        pickerContent.style.height = finalH + "px";
        pickerContent.style.maxHeight = maxH + "px";

        const headerH = document.querySelector(".ls-picker-header").offsetHeight;
        picker.style.height = (headerH + finalH) + "px";
    }
}

function naturalCompare(a, b) {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}



    // ----------------------------------------
    // Выбор элемента
    // ----------------------------------------
    function selectId(id) {
        lastFoundId = id;
        input.value = ls[id].kv;
        addStuff(id);
        setParam("kv", ls[id].kv);
        closePicker();
    }

    // ----------------------------------------
    // Позиционирование (перекрываем input)
    // ----------------------------------------
function positionPicker() {
    if (isMobile()) return;

    const rect = input.getBoundingClientRect();

    picker.style.left = rect.left + "px";
    picker.style.top  = rect.top + window.scrollY + "px";
}


    // ----------------------------------------
    // Открытие / Закрытие пикера
    // ----------------------------------------
function openPicker() {

    if (isMobile()) {
        picker.style.position = "fixed";
        picker.style.left = "0";
        picker.style.right = "0";
        picker.style.top = "0";
        picker.style.bottom = "0";
        picker.classList.remove("desktop-picker-pos");
        if (!backStateAdded) {
           history.pushState({ lsPicker: true }, ""); 
           backStateAdded = true;
        }
    } else {
        picker.classList.add("desktop-picker-pos");
        positionPicker();
    }

    picker.classList.remove("hidden");

    const val = input.value;
    pickerInput.value = val;

    //filterList(val);
    filterList("");

    // --- МАГИЯ ДЛЯ ГАРАНТИРОВАННОГО ВЫДЕЛЕНИЯ ---
    setTimeout(() => {

        pickerInput.focus();

        // 1) Попытка обычного выделения (работает в desktop)
        pickerInput.select();

        // 2) Попытка ручного выставления диапазона (хуже, но работает в Android)
        try {
            pickerInput.setSelectionRange(0, pickerInput.value.length);
        } catch (e) {}

        // 3) Повторить позже — исправляет iOS, которая сбрасывает выделение
        setTimeout(() => {
            try {
                pickerInput.setSelectionRange(0, pickerInput.value.length);
            } catch (e) {}
        }, 30);

    }, 20);
}




    function closePicker() {
        picker.classList.add("hidden");
        highlightedIndex = -1;
if (backStateAdded) {
    suppressPop = true;                      // чтобы popstate не закрыл ещё раз
    history.back();                          // откат записи
    backStateAdded = false;

    // через микрозадержку сбрасываем блокировку
    setTimeout(() => suppressPop = false, 50);
}
    }

    // ----------------------------------------
    // Навигация в pickerInput
    // ----------------------------------------
pickerInput.addEventListener("keydown", function(e) {

    const items = pickerList.querySelectorAll(".ls-item");
    const total = items.length;

    if (total === 0) return;

    // ESC закрыть
    if (e.key === "Escape") {
        closePicker();
        return;
    }

    // ========= ArrowDown =========
    if (e.key === "ArrowDown") {
        e.preventDefault();

        if (highlightedIndex < total - 1) {
            highlightedIndex++;   // обычный шаг вниз
        }
        // если уже на последнем — остаёмся

        updateHighlight(items);
        return;
    }

    // ========= ArrowUp =========
    if (e.key === "ArrowUp") {
        e.preventDefault();

        if (highlightedIndex > 0) {
            highlightedIndex--;   // обычный шаг вверх
        }
        // если на первом — остаёмся

        updateHighlight(items);
        return;
    }

    // ========= HOME — первая строка =========
    if (e.key === "Home") {
        e.preventDefault();
        highlightedIndex = 0;
        updateHighlight(items);
        return;
    }

    // ========= END — последняя строка =========
    if (e.key === "End") {
        e.preventDefault();
        highlightedIndex = total - 1;
        updateHighlight(items);
        return;
    }

    // ========= PAGE DOWN — +10 =========
    if (e.key === "PageDown") {
        e.preventDefault();

        const oldIndex = highlightedIndex;
        highlightedIndex = Math.min(highlightedIndex + 10, total - 1);

        // если осталось меньше 10 строк вниз → прыжок на последнюю
        if (highlightedIndex === oldIndex) {
            highlightedIndex = total - 1;
        }

        updateHighlight(items);
        return;
    }

    // ========= PAGE UP — −10 =========
    if (e.key === "PageUp") {
        e.preventDefault();

        const oldIndex = highlightedIndex;
        highlightedIndex = Math.max(highlightedIndex - 10, 0);

        // если сверху меньше 10 → прыжок на первую
        if (highlightedIndex === oldIndex) {
            highlightedIndex = 0;
        }

        updateHighlight(items);
        return;
    }

    // ========= ENTER =========
    if (e.key === "Enter") {
        e.preventDefault();

        let id = null;

        if (highlightedIndex >= 0 && highlightedIndex < filteredIds.length) {
            id = filteredIds[highlightedIndex];
        } else if (filteredIds.length > 0) {
            id = filteredIds[0];
        }

        if (id) selectId(id);
        return;
    }
});


// ===================================================
// Обновление визуальной подсветки
// ===================================================
function updateHighlight(items) {

    items.forEach((el, i) => {
        el.classList.toggle("active", i === highlightedIndex);
    });

    const activeEl = items[highlightedIndex];

    if (activeEl) {
        activeEl.scrollIntoView({
            block: "nearest",
            behavior: "auto"
        });
    }
}



    // ----------------------------------------
    // Поиск
    // ----------------------------------------
    pickerInput.addEventListener("input", function () {
        filterList(this.value);
    });

    // ----------------------------------------
    // Клик вне
    // ----------------------------------------
    document.addEventListener("mousedown", function(e) {
        if (picker.classList.contains("hidden")) return;
        if (picker.contains(e.target)) return;
        if (input.contains(e.target)) return;
        closePicker();
    });

    closeBtn.onclick = () => closePicker();

    // ----------------------------------------
    // Открытие пикера
    // ----------------------------------------
    input.addEventListener("focus", function () {
        openPicker();
        this.blur();
    });

    // ----------------------------------------
    // Восстановление значения
    // ----------------------------------------
    input.addEventListener("blur", function () {
        if (lastFoundId && ls[lastFoundId]) {
            this.value = ls[lastFoundId].kv;
        }
    });

    // ----------------------------------------
    // СИНХРОНИЗАЦИЯ текста input → pickerInput
    // ----------------------------------------
    input.addEventListener("input", function () {
        pickerInput.value = this.value;
        filterList(this.value);
    });
// ----------------------------------------
// ПЕРЕРАСЧЁТ ПОЗИЦИИ ПРИ ПЕРЕВОРОТЕ ЭКРАНА
// ----------------------------------------
window.addEventListener("resize", () => {
    if (!picker.classList.contains("hidden") && !isMobile()) {
        positionPicker();
    }
});

window.addEventListener("orientationchange", () => {
    // Небольшая задержка чтобы браузер успел перестроить layout
    setTimeout(() => {
        if (!picker.classList.contains("hidden") && !isMobile()) {
            positionPicker();
        }
    }, 100);
});
// Закрытие по кнопке "Назад" Android
window.addEventListener("popstate", () => {
    if (suppressPop) return; // если закрыли программно — игнорируем
    if (!picker.classList.contains("hidden") && backStateAdded) {
        closePicker();
    }
});

}






function initLS() {
  const isResidentMode = document.body.classList.contains("resident-mode");
  const accountKeys = Object.keys(ls || {}).filter(key => {
    const account = ls[key];
    return account && typeof account === "object" &&
      (String(account.kv == null ? "" : account.kv).trim() || String(account.ls == null ? "" : account.ls).trim());
  });
  if (!accountKeys.length) {
    document.getElementById("maincontainer").innerHTML =
      '<div class="gr-app"><p>У цьому будинку ще не заведено особові рахунки.</p></div>';
    return;
  }

  document.getElementById("maincontainer").innerHTML = `
<div id="ls-picker" class="ls-picker hidden">
    <div class="ls-picker-header">
        <input id="ls-picker-input" type="text">
        <button id="ls-picker-close">&times;</button>
    </div>

    <div id="picker-content" class="picker-content">
        <div id="ls-picker-list" class="ls-picker-list"></div>
    </div>
</div>

</div>
    <div id="header" class="header ${isResidentMode ? "resident-header" : ""}">
      <div id="account-print-title" class="account-print-title"></div>
      <div class="header-row">
        <div class="header-left">

          <div class="line line-address ${isResidentMode ? "line-with-icon" : ""}">
            ${isResidentMode ? '<span class="resident-line-icon" aria-hidden="true" data-lucide="map-pin"></span>' : ""}
            <span class="label">Адреса:</span>
            <span class="value">
              <a id="adr"></a>
              <input
                id="number"
                list="number-list"
                type="text"
                inputmode="search"
                autocomplete="off">
              <datalist id="number-list"></datalist>
            </span>
            ${isResidentMode ? '<span id="org-head" class="org-head-inline"></span>' : ""}
          </div>

          ${isResidentMode ? `
          <div class="line line-ls-head line-with-icon" id="line-ls-head">
            <span class="resident-line-icon" aria-hidden="true" data-lucide="wallet"></span>
            <span class="label">Особовий рахунок:</span>
            <span class="value" id="ls-head">—</span>
          </div>
          ` : ""}

          <div class="line ${isResidentMode ? "line-with-icon" : ""}">
            ${isResidentMode ? '<span class="resident-line-icon" aria-hidden="true" data-lucide="user-round"></span>' : ""}
            <span class="label">П.І.Б.:</span>
            <span class="value" id="fio"></span>
            ${isResidentMode ? '<button type="button" id="residentSaveAccessBtn" class="resident-save-access-btn"><span class="resident-save-access-btn-icon" aria-hidden="true" data-lucide="bookmark"></span><span>Зберегти доступ</span></button>' : ""}
          </div>

        </div>

        <div class="header-right">
          <div class="buttons-container">
            ${isResidentMode ? "" : '<div id="account-export-tools" style="display:contents">' + buttons + '</div><button type="button" class="xls-button" title="PDF відкритих років" onclick="exportDisplayedAccountPdf(this)">PDF</button>'}
          </div>
        </div>
      </div>
    </div>

    <div id="din"></div>
    <div id="datetime"></div>
  `;

  document.getElementById("adr").textContent = isResidentMode ? adr : (adr + " / ");
  const orgHead = document.getElementById("org-head");
  if (orgHead) orgHead.textContent = String(org || "");
  updateResidentAddressLayout();
  window.requestAnimationFrame(updateResidentAddressLayout);
  window.setTimeout(updateResidentAddressLayout, 80);
  window.setTimeout(updateResidentAddressLayout, 220);
  renderLucideIcons(document.getElementById("maincontainer"));
  bindResidentSaveAccessButton();
  document.title = org + " " + adr;
  ensureTopbarHistoryButton();

  const input = document.getElementById("number");
  const list  = document.getElementById("number-list");

  if (isResidentMode) {
    const allKeys = accountKeys;
    const fallbackId = allKeys[0] || null;
    const kvParam = getParam("kv");
    let ind = null;

    if (kvParam) {
      ind = allKeys.find(key => ls[key].kv === kvParam || ls[key].ls === kvParam) || null;
    }
    if (!ind) ind = fallbackId;
    if (!ind || !ls[ind]) return;

    if (input) {
      input.remove();
    }
    if (list) {
      list.remove();
    }

    const adrEl = document.getElementById("adr");
    if (adrEl) {
      const kvText = String(ls[ind].kv || "").trim();
      adrEl.textContent = kvText ? `${adr}\u00A0/\u00A0${kvText}` : String(adr || "");
    }

    addStuff(ind);
    if (ls[ind]?.kv) {
      setParam("kv", ls[ind].kv);
    }
    updateHeaderCompactState();
    return;
  }

  // ================================
  // datalist
  // ================================
  list.innerHTML = "";

  accountKeys.map(key => ls[key]).forEach(data => {
    const opt = document.createElement("option");
    opt.value = data.kv;       // подставляется в input
    opt.label = data.fio || ""; // подсказка
    list.appendChild(opt);
  });

  // ================================
  // состояние
  // ================================
  let lastFoundId = null;

  // ================================
  // поиск при вводе
  // ================================
  input.addEventListener("input", function () {
    const val = this.value.trim().toLowerCase();
    if (!val) {
      lastFoundId = null;
      return;
    }

    let foundId = null;

    Object.entries(ls).some(([accountId, data]) => {
      const kv  = String(data.kv);
      const fio = (data.fio || "").toLowerCase();

      if (kv === val) {
        foundId = accountId;
        return true; // точное совпадение — сразу
      }
      if (!foundId && kv.startsWith(val)) {
        foundId = accountId;
      }
      if (!foundId && fio.includes(val)) {
        foundId = accountId;
      }
    });

    if (foundId) {
      lastFoundId = foundId;
      addStuff(foundId);
      setParam("kv", ls[foundId].kv);
    }
  });

  // ================================
  // нормализация при выходе из поля
  // ================================
  input.addEventListener("blur", function () {
    if (lastFoundId && ls[lastFoundId]) {
      this.value = ls[lastFoundId].kv;
    } else {
      this.value = "";
    }
  });

  // Enter = зафиксировать значение
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      this.blur();
    }
  });

  // ================================
  // начальная инициализация
  // ================================
  let ind = getParam("kv");

  if (!ind) {
    ind = accountKeys[1] || accountKeys[0];
  } else {
    ind = accountKeys.find(key =>
      ls[key].kv === ind || ls[key].ls === ind
    );
    if (ind === undefined) {
      ind = accountKeys[1] || accountKeys[0];
    }
  }

  lastFoundId = ind;
  addStuff(ind);
  input.value = ls[ind]?.kv || "";
  updateHeaderCompactState();
initLSAutocomplete(input, ls);
}

function ensureTopbarHistoryButton() {
  const topbar = document.getElementById("topbar");
  if (!topbar) return;

  let btn = document.getElementById("topbarHistoryBtn");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "topbarHistoryBtn";
    btn.type = "button";
    btn.textContent = "Історія запитів";
    btn.style.marginLeft = "auto";
    btn.style.height = "32px";
    btn.style.padding = "0 10px";
    btn.style.border = "1px solid rgba(255,255,255,0.35)";
    btn.style.borderRadius = "6px";
    btn.style.background = "rgba(255,255,255,0.12)";
    btn.style.color = "#fff";
    btn.style.cursor = "pointer";
    btn.style.whiteSpace = "nowrap";
    topbar.appendChild(btn);
  }

  btn.onclick = () => {
    ShowHistory({
      accountId: null,
      myOnly: false,
      orgOnly: false,
      showFilters: true,
      title: "Історія запитів на зміну"
    });
  };
}



// script.js
function stripEmailFlags(email) {
  return String(email || "").replace(/^\s*-+/, "").trim();
}

function isEmailSubscribed(email) {
  const raw = String(email || "").trim();
  if (!raw) return false;
  return !raw.startsWith("-");
}

function hasNoKvit(noteText) {
  return /(^|\s)NoKvit(\s|$)/i.test(String(noteText || ""));
}

function applyNoKvitFlag(noteText, noPaperReceipt) {
  let value = String(noteText || "");
  value = value.replace(/(^|\s)NoKvit(?=\s|$)/gi, " ");
  value = value.replace(/\s{2,}/g, " ").trim();
  if (noPaperReceipt) {
    value = value ? `${value} NoKvit` : "NoKvit";
  }
  return value;
}

async function sendResidentChangeRequest(accountId, payload) {
  const token = String(getParam("rt") || "").trim();
  if (!token) {
    showMessage("Не знайдено токен доступу", "err");
    return false;
  }

  const rpcPayload = {
    p_token: token,
    p_fio: payload.fio || "",
    p_email: payload.email || "",
    p_tel: payload.tel || "",
    p_subscribed: !!payload.subscribed,
    p_paperless: !!payload.paperless
  };

  const loader = showLoader("Відправка даних...");
  try {
    const statusLabel = "очікує обробки";
    const { data, error } = await client.rpc("resident_submit_change", rpcPayload);
    loader.close();
    if (error) {
      showMessage("Помилка при відправці даних", "err");
      return false;
    }
    if (data && data.ok === false) {
      showMessage(data.message || "Зміни відсутні", "warn");
      return false;
    }

    // Resident-mode fix: force persisted status text in DB.
    try {
      const candidateId =
        Number(data?.id) ||
        Number(data?.change_id) ||
        Number(data?.correction_id) ||
        0;

      if (candidateId > 0) {
        await client
          .from("corrections")
          .update({ status: statusLabel })
          .eq("id", candidateId);
      } else {
        const sinceIso = new Date(Date.now() - 3 * 60 * 1000).toISOString();
        const { data: latestRows } = await client
          .from("corrections")
          .select("id,status,submitted_at")
          .eq("account_id", String(accountId))
          .gte("submitted_at", sinceIso)
          .order("submitted_at", { ascending: false })
          .limit(3);

        const badRow = Array.isArray(latestRows)
          ? latestRows.find(function (row) {
              const st = String(row?.status || "");
              return !st || /^\?+(\s+\?+)*$/.test(st) || st.toLowerCase() === "pending";
            })
          : null;

        if (badRow?.id) {
          await client
            .from("corrections")
            .update({ status: statusLabel })
            .eq("id", badRow.id);
        }
      }
    } catch (_) {
      // Ignore: this is a best-effort write fix, main request already succeeded.
    }

    // Email notification for resident-mode requests (same channel as regular mode).
    try {
      const current = ls[accountId] || {};
      const displayFio = String(payload.fio || current.fio || "").trim();
      const senderLabelRaw = displayFio || `ОР ${current.ls || accountId}`;
      const senderLabel = String(senderLabelRaw).replace(/^resident\s*:\s*/i, "").trim() || `ОР ${current.ls || accountId}`;
      const senderEmail = String(payload.email || "").trim();
      const oldFio = String(current.fio || "");
      const oldTel = String(current.tel || "");
      const oldEmail = stripEmailFlags(current.email || "");
      const oldNoPaper = hasNoKvit(current.note || "");
      const newNoPaper = !!payload.paperless;

      const changes = [];
      if (oldFio !== String(payload.fio || "")) changes.push(`ФІО: ${oldFio || "—"} → ${payload.fio || "—"}`);
      if (oldTel !== String(payload.tel || "")) changes.push(`Телефон: ${oldTel || "—"} → ${payload.tel || "—"}`);
      if (oldEmail !== String(payload.email || "")) changes.push(`Email: ${oldEmail || "—"} → ${payload.email || "—"}`);
      if (oldNoPaper !== newNoPaper) {
        changes.push(`Паперова квитанція: ${oldNoPaper ? "Відмова" : "Так"} → ${newNoPaper ? "Відмова" : "Так"}`);
      }
      if (changes.length === 0) {
        changes.push("Зміни передано через особистий кабінет.");
      }

      const templateParams = {
        name: senderLabel,
        from_name: senderLabel,
        sender: senderEmail ? `${senderLabel} (${senderEmail})` : senderLabel,
        subject: `Зміни по ${org || ""} (особистий кабінет)`,
        address: `${adr || ""}/${current.kv || ""}`,
        changes: changes.join("\r\n"),
        correction: "—",
        correctionText: "—",
        uvaga: ""
      };

      await emailjs.send("service_ed425wm", "template_vcrj80e", templateParams, "GieX-9pNBnKJ0Z2HK");
    } catch (mailErr) {
      console.error("Resident mail sending error:", mailErr);
    }

    showMessage("Запит успішно відправлено");

    if (ls[accountId]) {
      ls[accountId].email = payload.storedEmail;
      ls[accountId].tel = payload.tel;
      ls[accountId].note = payload.note;
    }
    addStuff(accountId);
    return true;
  } catch (e) {
    loader.close();
    showMessage("Не вдалося відправити дані", "err");
    return false;
  }
}

function handleResidentChangeRequest(accountId) {
  const data = ls[accountId] || {};
  const existingModal = document.getElementById("residentChangeModal");
  if (existingModal) existingModal.remove();

  const emailVisible = stripEmailFlags(data.email || "");
  const subscribedDefault = isEmailSubscribed(data.email || "");
  const noPaperDefault = hasNoKvit(data.note || "");

  const modal = document.createElement("div");
  modal.id = "residentChangeModal";
  modal.className = "modal-overlay";
  modal.addEventListener("click", function (e) {
    if (e.target === modal) modal.remove();
  });

  const container = document.createElement("div");
  container.className = "modal-container";
  container.innerHTML = `
    <h3>Повідомити про зміни</h3>
    <div class="modal-section">
      <div class="resident-change-form">
        <div class="resident-field">
          <label for="residentFio">П.І.Б.</label>
          <input type="text" id="residentFio" value="${data.fio || ""}">
        </div>
        <div class="resident-field">
          <label for="residentTel">Телефон</label>
          <input type="text" id="residentTel" value="${data.tel || ""}">
        </div>
        <div class="resident-field">
          <label for="residentEmail">E-mail</label>
          <input type="email" id="residentEmail" value="${emailVisible}">
        </div>
        <label class="resident-check">
          <input type="checkbox" id="residentSubscribed" ${subscribedDefault ? "checked" : ""}>
          <span>Отримувати e-mail розсилку</span>
        </label>
        <label class="resident-check">
          <input type="checkbox" id="residentNoPaper" ${noPaperDefault ? "checked" : ""}>
          <span>Відмовитись від паперової квитанції</span>
        </label>
        <div class="resident-change-note">
          Повідомлення буде передано для перевірки. Дані змінюються після підтвердження адміністратором.
        </div>
      </div>
    </div>
    <div class="form-actions">
      <div class="left-buttons">
        <button type="button" id="residentSaveBtn" class="primary">Надіслати заявку</button>
        <button type="button" id="residentCancelBtn" class="secondary">Скасувати</button>
      </div>
    </div>
  `;

  modal.appendChild(container);
  document.body.appendChild(modal);

  const cancelBtn = container.querySelector("#residentCancelBtn");
  if (cancelBtn) {
    cancelBtn.onclick = function () {
      modal.remove();
    };
  }

  const emailInput = container.querySelector("#residentEmail");
  const subscribedInput = container.querySelector("#residentSubscribed");
  const noPaperInput = container.querySelector("#residentNoPaper");
  const syncResidentEmailRequired = function () {
    if (!emailInput) return;
    const requiredNow = !!(subscribedInput?.checked);
    emailInput.required = requiredNow;
    emailInput.setAttribute("aria-required", requiredNow ? "true" : "false");
  };
  if (subscribedInput) subscribedInput.addEventListener("change", syncResidentEmailRequired);
  if (noPaperInput) noPaperInput.addEventListener("change", syncResidentEmailRequired);
  syncResidentEmailRequired();

  const saveBtn = container.querySelector("#residentSaveBtn");
  if (saveBtn) {
    saveBtn.onclick = async function () {
      const fio = String(container.querySelector("#residentFio")?.value || "").trim();
      const tel = String(container.querySelector("#residentTel")?.value || "").trim();
      const emailInput = container.querySelector("#residentEmail");
      const emailVisibleInput = stripEmailFlags(emailInput?.value || "");
      const subscribed = !!container.querySelector("#residentSubscribed")?.checked;
      const noPaper = !!container.querySelector("#residentNoPaper")?.checked;
      const emailRequired = subscribed;

      if (emailRequired && !emailVisibleInput) {
        showMessage("Вкажіть e-mail, якщо увімкнено e-mail розсилку", "warn");
        if (emailInput) emailInput.focus();
        return;
      }

      if (emailVisibleInput && emailInput && !emailInput.checkValidity()) {
        showMessage("Перевірте формат e-mail", "warn");
        emailInput.focus();
        return;
      }

      const storedEmail = emailVisibleInput
        ? (subscribed ? emailVisibleInput : `-${emailVisibleInput}`)
        : "";
      const noteOld = String(data.note || "");
      const noteNew = applyNoKvitFlag(noteOld, noPaper);

      const changed =
        fio !== String(data.fio || "").trim() ||
        tel !== String(data.tel || "").trim() ||
        storedEmail !== String(data.email || "").trim() ||
        noteNew !== String(data.note || "");

      if (!changed) {
        showMessage("Зміни відсутні", "warn");
        return;
      }

      const ok = await sendResidentChangeRequest(accountId, {
        fio: fio,
        tel: tel,
        email: emailVisibleInput,
        subscribed: subscribed,
        paperless: noPaper,
        storedEmail: storedEmail,
        note: noteNew
      });
      if (ok) modal.remove();
    };
  }
}

function handleChangeRequest(accountId) {
  const data = ls[accountId] || {};

  const existingModal = document.getElementById('changeModal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.id = 'changeModal';
  modal.className = 'modal-overlay';

  // Закрытие при клике за пределами модалки
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  const container = document.createElement('div');
  container.className = 'modal-container';

const today = new Date();
const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

// Локальный формат YYYY-MM-DD
const firstOfMonthStr = firstOfMonth.getFullYear() + '-' +
                        String(firstOfMonth.getMonth() + 1).padStart(2, '0') + '-' +
                        String(firstOfMonth.getDate()).padStart(2, '0');


  const monthStr = today.toISOString().slice(0,7);

  // ===== Блок 1 =====
  const block1 = document.createElement('div');
  block1.className = 'modal-section modal-block-1';
  block1.innerHTML = `
    <h4>Основні дані</h4>
    <div>Станом на</div>
    <div style="color: gray;">${today.toLocaleDateString()}</div>
    <div><input type="date" name="effectiveDate" value="${firstOfMonthStr}"></div>

    <div>П.І. по Б.</div>
    <div style="color: gray;">${data.fio || ''}</div>
    <div><input type="text" name="fio" value="${data.fio || ''}"></div>

    <div>Площа</div>
    <div style="color: gray;">${data.pl || ''}</div>
    <div><input type="number" name="pl" value="${data.pl || ''}" step="0.01"></div>

    <div>Мешканців</div>
    <div style="color: gray;">${data.pers || ''}</div>
    <div><input type="number" name="pers" value="${data.pers || ''}"></div>
  `;

  // ===== Блок 2 =====
  const block2 = document.createElement('div');
  block2.className = 'modal-section modal-block-2';
  block2.innerHTML = `
    <h4>Корекція(списаня/донарахування) по особовому рахунку</h4>
    <label>Місяць: <input type="month" name="correctionMonth" value="${monthStr}"></label>
    <label>Сума: <input type="number" name="correctionAmount" step="1" value=""></label>
    <label id="correctionTextLabel">Підстава для зміни боргу: <input type="text" name="correctionText"></label>
  `;
  block2.querySelector('input[name="correctionAmount"]').addEventListener('input', function() {
    const label = block2.querySelector('#correctionTextLabel');
    if (this.value && parseFloat(this.value) < 0) {
      label.innerHTML = 'Підстава для збільшення боргу: <input type="text" name="correctionText">';
    } else {
      label.innerHTML = 'Підстава для зменшення боргу: <input type="text" name="correctionText">';
    }
  });

  // ===== Блок 3 =====
  const block3 = document.createElement('div');
  block3.className = 'modal-section modal-block-3';
  block3.innerHTML = `
    <h4>Контактні дані</h4>
    <div><span class="label">Підїзд:</span><input type="number" name="pod" value="${data.pod || ''}"></div>
    <div><span class="label">Поверх:</span><input type="number" name="et" value="${data.et || ''}"></div>
    <div><span class="label">Електронна адреса:</span><input type="text" name="email" value="${data.email || ''}"></div>
    <div><span class="label">Номер телефону:</span><input type="text" name="tel" value="${data.tel || ''}"></div>
    <div id="noteField"><span class="label">Примітка:</span><textarea name="note">${data.note || ''}</textarea></div>
  `;

  container.appendChild(block1);
  container.appendChild(block2);
  container.appendChild(block3);

// Кнопки
const btnContainer = document.createElement('div');
btnContainer.style.marginTop = '15px';
btnContainer.style.display = 'flex';
btnContainer.style.justifyContent = 'space-between'; // две слева, одна справа
btnContainer.style.width = '100%';

btnContainer.innerHTML = `
  <div>
    <button type="submit" id="saveChanges">Повідомити про зміни</button>
    <button type="button" id="closeModal">Закрити</button>
  </div>
  <div>
    <button type="button" id="showHistoryBtn">Історія запитів</button>
  </div>
`;

container.appendChild(btnContainer);


  modal.appendChild(container);
  document.body.appendChild(modal);
// Вешаем обработчик
document.getElementById('showHistoryBtn').addEventListener('click', () => {
  ShowHistory(accountId);
});


  function closeModal() {
    modal.classList.add('fade-out');
    setTimeout(() => modal.remove(), 300);
  }

document.getElementById('saveChanges').onclick = async function () {
  const inputs = container.querySelectorAll('input, textarea');

  const trackedFields = ['fio','pl','pers','note','tel','email','pod','et'];
  const keyFields = ['fio','pl','pers'];

  function norm(v) {
    if (v === undefined || v === null) return '';
    const s = String(v).trim().toLowerCase();
    if (s === '0') return '';
    return s;
  }

  const payload = {};
  let keyChanged = false;

  trackedFields.forEach(name => {
    const oldRaw = data[name] ?? '';
    const newRaw = container.querySelector(`[name="${name}"]`)?.value ?? '';

    const oldNorm = norm(oldRaw);
    const newNorm = norm(newRaw);

    if (oldNorm !== newNorm) {
      payload[name + '_old'] = oldRaw ?? '';
      payload[name + '_new'] = newRaw ?? '';

      if (keyFields.includes(name)) keyChanged = true;
    }
  });

  // Коррекция долга
  const correctionAmount = parseFloat(
    container.querySelector(`[name="correctionAmount"]`)?.value || 0
  );

  if (correctionAmount) {
    payload.correctionAmount = correctionAmount;
    payload.correctionMonth = container.querySelector(`[name="correctionMonth"]`)?.value || '';
    payload.correctionText = container.querySelector(`[name="correctionText"]`)?.value || '';
  }

  // Effective date only if key data changed
  if (keyChanged) {
    payload.effectiveDate = container.querySelector(`[name="effectiveDate"]`)?.value || '';
  }

  // Базовые поля
  payload.accountId = accountId;
  payload.address = adr + ', ' + (ls[accountId]?.kv || '');
  payload.homeCode = getParam("homeCode");
  payload.org = org;

  try {
    const { data: { user }, error } = await client.auth.getUser();
    if (user) {
      const name = user.user_metadata?.full_name;
      const email = user.email || '';
      payload.sender = name ? `${name} (${email})` : email;
    }
  } catch {
    payload.sender = '';
  }

  if (Object.keys(payload).length <= 5) {
    //alert("Зміни відсутні");
    showMessage("Зміни відсутні","warn");
    //closeModal();
    return;
  }

  await sendCorrection(payload, accountId);

  console.log("Отправлено на почту:", payload);
  closeModal();
};



  document.getElementById('closeModal').onclick = closeModal;
}






// --- Отправка коррекции ---
async function sendCorrection(payload, accountId) {
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) {
    showMessage("Потрібно увійти в систему","err");
    return;
  }

  const senderName = user.user_metadata?.full_name || "";
  const senderEmail = user.email || "";
  const sender = senderName ? `${senderName} (${senderEmail})` : senderEmail;

  const finalData = {
    account_id: accountId,
    address: payload.address || "",
    home_code: payload.homeCode || "",
    org: payload.org || "",
    sender:sender || "",
    effective_date: payload.effectiveDate || null,
    fio_old: payload.fio_old || "",
    fio_new: payload.fio_new || "",
    pl_old: payload.pl_old || null,
    pl_new: payload.pl_new || null,
    pers_old: payload.pers_old || null,
    pers_new: payload.pers_new || null,
    pod_old: payload.pod_old || null,
    pod_new: payload.pod_new || null,
    et_old: payload.et_old || null,
    et_new: payload.et_new || null,
    email_old: payload.email_old || "",
    email_new: payload.email_new || "",
    tel_old: payload.tel_old || "",
    tel_new: payload.tel_new || "",
    note_old: payload.note_old || "",
    note_new: payload.note_new || "",
    correction_month: payload.correctionMonth ? new Date(payload.correctionMonth) : null,
    correction_amount: payload.correctionAmount || null,
    correction_text: payload.correctionText || "",
    submitted_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    status: "очікує обробки"
  };

  const loader = showLoader("Відправка даних...");
  try {
    const { data: insertedData, error: insertError } = await client
      .from('corrections')
      .insert([finalData]);

    loader.close();

    if (insertError) {
      console.error("Supabase insert error:", insertError);
      showMessage("Помилка при відправці даних.","err");
      return;
    }

    showMessage("Дані відправлено успішно!");
    console.log("Inserted row:", insertedData);

    // --- Формируем изменения как строку для EmailJS ---
    const changes = [];
    if (finalData.effective_date) changes.push(`Дата змін: ${formatDate(finalData.effective_date,"DD.MM.YYYY")}`);
    if (finalData.fio_old !== finalData.fio_new) changes.push(`ФІО: ${finalData.fio_old} → ${finalData.fio_new}`);
    if (finalData.pl_old !== finalData.pl_new) changes.push(`Площа: ${finalData.pl_old} → ${finalData.pl_new}`);
    if (finalData.pers_old !== finalData.pers_new) changes.push(`Мешканців: ${finalData.pers_old} → ${finalData.pers_new}`);
    if (finalData.pod_old !== finalData.pod_new) changes.push(`Під’їзд: ${finalData.pod_old} → ${finalData.pod_new}`);
    if (finalData.et_old !== finalData.et_new) changes.push(`Поверх: ${finalData.et_old} → ${finalData.et_new}`);
    if (finalData.email_old !== finalData.email_new) changes.push(`Email: ${finalData.email_old} → ${finalData.email_new}`);
    if (finalData.tel_old !== finalData.tel_new) changes.push(`Телефон: ${finalData.tel_old} → ${finalData.tel_new}`);
    if (finalData.note_old !== finalData.note_new) changes.push(`Примітка: ${finalData.note_old} → ${finalData.note_new}`);
    const changesStr = changes.join("\r\n");

    // --- Отправка через EmailJS ---
const isOlderThan90 = d => {
    if (!d) return false;                     // не задано
    const dt = new Date(d);
    if (isNaN(dt)) return false;              // некорректная дата
    const days = (Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24);
    return days > 90;
};

const uvaga =
    (typeof finalData !== "undefined" && isOlderThan90(finalData.effective_date))
        ? "УВАГА!!!"
        : "";

    try {
      const templateParams = {
        name: finalData.sender,
        sender: finalData.sender,
        subject: "Зміни по "+ payload.org,
        address: finalData.address,
        changes: changesStr || "—",
        correction: finalData.correction_amount ? formatDate(finalData.correction_month,"MM.YYYY")+"  "+finalData.correction_amount+" грн." : "—",
        correctionText: finalData.correction_text || "—",
        uvaga: uvaga
      };

      await emailjs.send("service_ed425wm", "template_vcrj80e", templateParams, "GieX-9pNBnKJ0Z2HK");
      console.log("Email sent successfully!");

    } catch (mailErr) {
      console.error("Mail sending error:", mailErr);
      alert("Не вдалося надіслати повідомлення на пошту.");
    }

  } catch (err) {
    loader.close();
    console.error("Помилка мережі:", err);
    showMessage("Не вдалося відправити дані.","err");
  }
}




function showLoader(message = "Завантаження...", cancelCallback) {
  let loaderModal = null;
  let timer = setTimeout(() => {
    loaderModal = document.createElement("div");
    loaderModal.className = "modal-overlay";
    loaderModal.style = `
      position:fixed;
      top:0; left:0; width:100%; height:100%;
      background: rgba(0,0,0,0.8);
      display:flex; justify-content:center; align-items:center;
      z-index:10000;
    `;
    loaderModal.innerHTML = `
      <div style="background:#fff; padding:30px 40px; border-radius:10px; text-align:center; position:relative;">
        <h3 style="margin-bottom:20px;">${message}</h3>
        <div id="spinner" style="margin:20px auto; width:50px; height:50px; border:6px solid #f3f3f3; border-top:6px solid #3498db; border-radius:50%; animation: spin 1s linear infinite;"></div>
        <button id="cancelBtn" style="margin-top:20px; padding:6px 12px; cursor:pointer;">Відмінити</button>
      </div>
      <style>
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        .modal-overlay * { font-family: sans-serif; }
      </style>
    `;
    document.body.appendChild(loaderModal);

    const cancelBtn = loaderModal.querySelector("#cancelBtn");
    cancelBtn.addEventListener("click", () => {
      if (cancelCallback) cancelCallback();
      loaderModal.remove();
    });
  }, 1000); // показываем только если прошло >1с

  return {
    close: () => {
      clearTimeout(timer);      // если запрос завершился раньше 1с, лоадер не покажется
      if (loaderModal) loaderModal.remove(); // если уже показался, удаляем
    },
    element: loaderModal
  };
}



// --- Получение истории из Supabase ---
async function fetchHistoryRows(params) {
  const accountId = params.accountId || null;
  const myOnly = !!params.myOnly;
  const orgOnly = !!params.orgOnly;
  const sender = params.sender || "";
  const activeHomeCode = params.activeHomeCode || "";
  const accessibleHomeCodes = Array.isArray(params.accessibleHomeCodes)
    ? params.accessibleHomeCodes.filter(Boolean)
    : [];

  let query = client
    .from('corrections')
    .select('*');

  if (accessibleHomeCodes.length > 0) {
    query = query.in('home_code', accessibleHomeCodes);
  }
  if (accountId) query = query.eq('account_id', accountId);
  if (myOnly) query = query.eq('sender', sender);
  if (orgOnly && activeHomeCode) {
    query = query.eq('home_code', activeHomeCode);
  } else if (orgOnly && typeof org !== "undefined" && org) {
    query = query.eq('org', org);
  }

  const { data, error } = await query.order('submitted_at', { ascending: false });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("Supabase returned data is not an array");
  return data;
}

async function ShowHistory(params = {}) {
  const isObjectParams = params && typeof params === "object" && !Array.isArray(params);
  const options = isObjectParams ? params : { accountId: params };
  const accountId = options.accountId || null;
  const myOnly = !!options.myOnly;
  const orgOnly = !!options.orgOnly;
  const showFilters = !!options.showFilters;
  const title = options.title || "Історія запитів на зміну";
  const activeHomeCode = String(getParam("homeCode") || "");
  let accessibleHomeCodes = Array.isArray(homes)
    ? homes.map(h => h && h.code).filter(Boolean)
    : [];
  if (accessibleHomeCodes.length === 0 && activeHomeCode) {
    accessibleHomeCodes = [activeHomeCode];
  }
  const showOrgFilter = accessibleHomeCodes.length > 1;
  const effectiveOrgOnly = showOrgFilter ? orgOnly : false;

  const { data: { user } } = await client.auth.getUser();
  if (!user) return showMessage("Потрібно увійти в систему","warn");

  const senderName = user?.user_metadata?.full_name || "";
  const senderEmail = user?.email || "";
  const sender = senderName ? `${senderName} (${senderEmail})` : senderEmail;

  const loader = showLoader("Завантаження історії...");
  try {
    const data = await fetchHistoryRows({
      accountId,
      myOnly,
      orgOnly: effectiveOrgOnly,
      sender,
      activeHomeCode,
      accessibleHomeCodes
    });
    loader.close();

    showHistoryModal(data, {
      sender,
      title,
      showFilters,
      showOrgFilter,
      filters: { myOnly, orgOnly: effectiveOrgOnly },
      onFilterChange: async nextFilters => {
        return fetchHistoryRows({
          accountId,
          myOnly: !!nextFilters?.myOnly,
          orgOnly: showOrgFilter ? !!nextFilters?.orgOnly : false,
          sender,
          activeHomeCode,
          accessibleHomeCodes
        });
      }
    });

  } catch (err) {
    loader.close();
    console.error(err);
    showMessage("Помилка отримання історії","err");
  }
}

function renderHistoryList(list, data) {
  list.innerHTML = "";

  if (!data || data.length === 0) {
    const emptyMsg = document.createElement("p");
    emptyMsg.textContent = "Запитів ще не було.";
    list.appendChild(emptyMsg);
    return;
  }

  const uniqueHomeCodes = Array.from(
    new Set((data || []).map(r => String(r?.home_code || "")).filter(Boolean))
  );
  const singleHomeMode = uniqueHomeCodes.length <= 1;

  const normalizeHistoryStatus = function (rawStatus) {
    const source = String(rawStatus || "").trim();
    const lower = source.toLowerCase();

    if (source === "+") return "Зміни внесено";
    if (source === "-") return "Відхилено";

    if (!source || /^\?+(\s+\?+)*$/.test(source) || lower === "pending" || lower === "unknown") {
      return "очікує обробки";
    }
    if (lower.includes("очіку")) return "очікує обробки";
    if (lower.includes("внесено")) return "Зміни внесено";
    if (lower.includes("відхил")) return "Відхилено";

    return source;
  };

  data.forEach(row => {
    row.status = normalizeHistoryStatus(row.status);

    const item = document.createElement("div");
    item.style = `
      border:1px solid #ccc;
      border-radius:6px;
      margin-bottom:10px;
      padding:10px;
      background:#fff;
      position:relative;
    `;

    if (String(row.status || "").toLowerCase().includes("очікує")) {
      const deleteBtn = document.createElement("button");
      deleteBtn.textContent = "✖";
      deleteBtn.style = `
        position:absolute;
        top:5px;
        right:5px;
        cursor:pointer;
        background:transparent;
        border:none;
        font-size:16px;
        color:red;
      `;
      deleteBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!confirm("Видалити запис?")) return;
        try {
          const { error } = await client
            .from('corrections')
            .delete()
            .eq('id', row.id);

          if (error) {
            console.error(error);
            alert("Помилка видалення запису");
          } else {
            item.remove();
          }
        } catch (err) {
          console.error(err);
          alert("Помилка мережі");
        }
      });
      item.appendChild(deleteBtn);
    }

    const contentDiv = document.createElement("div");

    const dateEntry = row.submitted_at ? new Date(row.submitted_at) : null;
    const dateChange = row.effective_date ? new Date(row.effective_date) : null;
    const dateDiv = document.createElement("div");
    dateDiv.style.fontWeight = "bold";

    const line1 = dateEntry ? row.sender + " " + dateEntry.toLocaleString("uk-UA") : "";
    const line2 = dateChange ? "зміни з: " + dateChange.toLocaleDateString("uk-UA") : "";

    dateDiv.innerHTML = [line1, line2].filter(x => x).join("<br>");
    contentDiv.appendChild(dateDiv);

    const addrDiv = document.createElement("div");
    const address = String(row.address || "").trim();
    if (singleHomeMode) {
      const lastPart = address.split(",").map(x => x.trim()).filter(Boolean).pop() || "";
      const looksLikeKv = /^(кв\.?\s*)?\d+[а-яa-z\-\/]*$/i.test(lastPart);
      const kvText = looksLikeKv ? lastPart.replace(/^кв\.?\s*/i, "") : (row.account_id || "");
      addrDiv.innerHTML = `кв.: <b>${kvText || "—"}</b>`;
    } else {
      addrDiv.innerHTML = `Адреса: <b>${address || "—"}</b>`;
    }
    contentDiv.appendChild(addrDiv);

    let statusColor = "#ffe79a";
    if (row.status?.toLowerCase().includes("внесено")) {
      statusColor = "#b6ffb3";
    } else if (row.status?.toLowerCase().includes("відхилено")) {
      statusColor = "#ffb3b3";
    }

    const fields = [
      { label: "ФІО", old: row.fio_old, new: row.fio_new },
      { label: "Площа", old: row.pl_old, new: row.pl_new },
      { label: "Мешканців", old: row.pers_old, new: row.pers_new },
      { label: "Під’їзд", old: row.pod_old, new: row.pod_new },
      { label: "Поверх", old: row.et_old, new: row.et_new },
      { label: "Email", old: row.email_old, new: row.email_new },
      { label: "Телефон", old: row.tel_old, new: row.tel_new },
      { label: "Примітка", old: row.note_old, new: row.note_new }
    ];

    fields.forEach(f => {
      if ((f.old || "") !== (f.new || "")) {
        const fDiv = document.createElement("div");
        fDiv.innerHTML = `${f.label}: <span style="color:#888">${f.old || "—"}</span> → <span style="background:#ffff99">${f.new || "—"}</span>`;
        contentDiv.appendChild(fDiv);
      }
    });

    if (row.correction_amount) {
      const corrDiv = document.createElement("div");
      corrDiv.innerHTML = `Корекція: ${row.correction_amount} за ${row.correction_month ? new Date(row.correction_month).toLocaleDateString("uk-UA", {
        month: "long",
        year: "numeric"
      }) : ""}<br>Підстава: ${row.correction_text || ""}`;
      contentDiv.appendChild(corrDiv);
    }

    const statusDiv = document.createElement("div");
    statusDiv.className = "modal-status";
    statusDiv.style.background = statusColor;

    statusDiv.textContent = row.status;
    contentDiv.appendChild(statusDiv);

    item.appendChild(contentDiv);
    list.appendChild(item);
  });
}

function showHistoryModal(data, options = {}) {
  const titleText = options.title || "Історія запитів на зміну";
  const showFilters = !!options.showFilters;
  const showOrgFilter = !!options.showOrgFilter;
  const filters = options.filters || { myOnly: false, orgOnly: false };
  const onFilterChange = typeof options.onFilterChange === "function" ? options.onFilterChange : null;

  let modal = document.getElementById("historyModalOverlay");
  let list;
  let statusLine;
  let titleEl;
  let mineInput;
  let orgInput;

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "historyModalOverlay";
    modal.className = "modal-overlay";
    modal.style = `
      position:fixed;
      top:0; left:0; width:100%; height:100%;
      background: rgba(0,0,0,0.8);
      display:flex; justify-content:center; align-items:flex-start;
      padding-top:40px;
      overflow-y:auto;
      z-index:10000;
    `;

    const modalWindow = document.createElement("div");
    modalWindow.className = "modal-window";
    modalWindow.style = `
      background:#fff;
      max-width:650px;
      width:90%;
      padding:20px;
      border-radius:10px;
      position:relative;
    `;

    titleEl = document.createElement("h3");
    titleEl.id = "historyModalTitle";

    const closeBtn = document.createElement("button");
    closeBtn.textContent = "✖";
    closeBtn.style = `
      position:absolute;
      top:15px;
      right:15px;
      cursor:pointer;
      background:transparent;
      border:none;
      font-size:18px;
    `;
    closeBtn.addEventListener("click", () => modal.remove());

    const filtersWrap = document.createElement("div");
    filtersWrap.id = "historyFiltersWrap";
    filtersWrap.style.marginTop = "8px";
    filtersWrap.style.marginBottom = "8px";
    filtersWrap.style.display = "none";
    filtersWrap.style.gap = "14px";
    filtersWrap.style.flexWrap = "wrap";

    const mineLabel = document.createElement("label");
    mineLabel.style.display = "inline-flex";
    mineLabel.style.alignItems = "center";
    mineLabel.style.gap = "6px";
    mineLabel.innerHTML = `<input type="checkbox" id="historyFilterMine"> Лише мої запити`;

    const orgLabel = document.createElement("label");
    orgLabel.id = "historyFilterOrgLabel";
    orgLabel.style.display = "inline-flex";
    orgLabel.style.alignItems = "center";
    orgLabel.style.gap = "6px";
    orgLabel.innerHTML = `<input type="checkbox" id="historyFilterOrg"> Лише по ${org || "активному дому"}`;

    filtersWrap.appendChild(mineLabel);
    filtersWrap.appendChild(orgLabel);

    statusLine = document.createElement("div");
    statusLine.id = "historyFilterStatus";
    statusLine.style.marginTop = "4px";
    statusLine.style.fontSize = "12px";
    statusLine.style.color = "#666";

    list = document.createElement("div");
    list.id = "historyList";
    list.style.marginTop = "20px";

    modalWindow.appendChild(titleEl);
    modalWindow.appendChild(closeBtn);
    modalWindow.appendChild(filtersWrap);
    modalWindow.appendChild(statusLine);
    modalWindow.appendChild(list);
    modal.appendChild(modalWindow);
    document.body.appendChild(modal);

    mineInput = mineLabel.querySelector("#historyFilterMine");
    orgInput = orgLabel.querySelector("#historyFilterOrg");

    const triggerFilterChange = async () => {
      const state = modal._historyState || {};
      if (!state.onFilterChange || state.updating) return;

      state.updating = true;
      statusLine.textContent = "Оновлення...";
      mineInput.disabled = true;
      orgInput.disabled = true;

      try {
        const newData = await state.onFilterChange({
          myOnly: mineInput.checked,
          orgOnly: orgInput.checked
        });
        renderHistoryList(list, newData);
      } catch (err) {
        console.error(err);
        showMessage("Помилка отримання історії","err");
      } finally {
        state.updating = false;
        statusLine.textContent = "";
        mineInput.disabled = false;
        orgInput.disabled = false;
      }
    };

    mineInput.addEventListener("change", triggerFilterChange);
    orgInput.addEventListener("change", triggerFilterChange);

    modal.addEventListener("click", e => {
      if (e.target === modal) modal.remove();
    });
  } else {
    titleEl = modal.querySelector("#historyModalTitle");
    list = modal.querySelector("#historyList");
    statusLine = modal.querySelector("#historyFilterStatus");
    mineInput = modal.querySelector("#historyFilterMine");
    orgInput = modal.querySelector("#historyFilterOrg");
  }

  const filtersWrap = modal.querySelector("#historyFiltersWrap");
  if (titleEl) titleEl.textContent = titleText;

  modal._historyState = {
    onFilterChange,
    updating: false
  };

  const orgLabel = modal.querySelector("#historyFilterOrgLabel");

  if (filtersWrap && mineInput && orgInput) {
    filtersWrap.style.display = showFilters ? "flex" : "none";
    if (orgLabel) orgLabel.style.display = showOrgFilter ? "inline-flex" : "none";
    mineInput.checked = !!filters.myOnly;
    orgInput.checked = !!filters.orgOnly;
    mineInput.disabled = !showFilters;
    orgInput.disabled = !showFilters || !showOrgFilter;
  }

  if (statusLine) statusLine.textContent = "";
  renderHistoryList(list, data);
}
let headerResizeObserver = null;
let isHeaderCompact = false;
let headerCompactLockUntil = 0;
let residentAddressLayoutBound = false;

function updateResidentAddressLayout() {
  if (!document.body.classList.contains("resident-mode")) return;
  const line = document.querySelector("#header .line-address");
  if (!line) return;

  const label = line.querySelector(".label");
  const value = line.querySelector(".value");
  const orgEl = line.querySelector("#org-head");
  const lineIcon = line.querySelector("svg.lucide");
  if (!label || !value || !orgEl) return;

  line.classList.remove("org-stacked");

  const measureTextWidth = function (sourceEl, text) {
    const probe = document.createElement("span");
    const cs = window.getComputedStyle(sourceEl);
    probe.style.position = "absolute";
    probe.style.left = "-99999px";
    probe.style.top = "-99999px";
    probe.style.visibility = "hidden";
    probe.style.whiteSpace = "nowrap";
    probe.style.font = cs.font;
    probe.style.fontWeight = cs.fontWeight;
    probe.style.letterSpacing = cs.letterSpacing;
    probe.textContent = String(text || "");
    document.body.appendChild(probe);
    const w = Math.ceil(probe.getBoundingClientRect().width);
    probe.remove();
    return w;
  };

  const lineStyles = window.getComputedStyle(line);
  const gap = parseFloat(lineStyles.columnGap || lineStyles.gap || "0") || 0;
  const available = Math.max(0, Math.floor(line.clientWidth));
  const labelWidth = measureTextWidth(label, label.textContent || "");
  const valueText = value.textContent || "";
  const valueWidth = measureTextWidth(value, valueText);
  const orgWidth = measureTextWidth(orgEl, orgEl.textContent || "");
  const iconWidth = lineIcon ? Math.ceil(lineIcon.getBoundingClientRect().width) : 0;
  const needed = labelWidth + valueWidth + orgWidth + iconWidth + gap * 3;

  const hasVisibleOverflow =
    (orgEl.scrollWidth > orgEl.clientWidth + 1) ||
    (value.scrollWidth > value.clientWidth + 1);

  const valueLineHeight = parseFloat(window.getComputedStyle(value).lineHeight || "0") || 0;
  const valueWrapped = valueLineHeight > 0 && value.getBoundingClientRect().height > (valueLineHeight * 1.35);

  if (needed > available + 2 || hasVisibleOverflow || valueWrapped) {
    line.classList.add("org-stacked");
  }

  if (!residentAddressLayoutBound) {
    residentAddressLayoutBound = true;
    window.addEventListener("resize", function () {
      window.requestAnimationFrame(updateResidentAddressLayout);
    });
    window.addEventListener("orientationchange", function () {
      window.requestAnimationFrame(updateResidentAddressLayout);
    });
  }
}

function renderLucideIcons(root) {
  try {
    if (!window.lucide || typeof window.lucide.createIcons !== "function") return;
    if (root && root.nodeType === 1) {
      window.lucide.createIcons({
        root: root,
        attrs: { "stroke-width": 1.9 }
      });
      return;
    }
    window.lucide.createIcons({
      attrs: { "stroke-width": 1.9 }
    });
  } catch (e) {
    // ignore icon render errors
  }
}

function updateHeaderCompactState() {
  const header = document.getElementById("header");
  if (!header) return;
  if (document.body.classList.contains("resident-mode")) {
    if (isHeaderCompact) {
      isHeaderCompact = false;
      header.classList.remove("header-compact");
    }
    return;
  }

  const now = Date.now();
  if (now < headerCompactLockUntil) return;

  const y = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
  const COMPACT_ON = 80;
  const COMPACT_OFF = 1;
  const compactNow = isHeaderCompact ? y > COMPACT_OFF : y > COMPACT_ON;
  if (compactNow === isHeaderCompact) return;

  isHeaderCompact = compactNow;
  header.classList.toggle("header-compact", compactNow);
  headerCompactLockUntil = now + 140;
  updateStickyTop();
}

function updateStickyTop() {
  const header = document.querySelector(".header-row");
  if (!header) return;

  const topbarOffset = document.body.classList.contains("resident-mode") ? 0 : 48;
  const rect = header.getBoundingClientRect();
  const stickyTop = Math.ceil(topbarOffset + rect.height);

  document.documentElement.style.setProperty(
    "--topbar-offset",
    `${topbarOffset}px`
  );

  document.documentElement.style.setProperty(
    "--header-height",
    `${stickyTop}px`
  );

  // Подключаем ResizeObserver ТОЛЬКО ОДИН РАЗ
  if ("ResizeObserver" in window && !headerResizeObserver) {
    headerResizeObserver = new ResizeObserver(() => {
      updateStickyTop();
      updateResidentAddressLayout();
    });
    headerResizeObserver.observe(header);
  }
}

// fallback
window.addEventListener("load", updateStickyTop);
window.addEventListener("resize", updateStickyTop);
window.addEventListener("load", updateHeaderCompactState);
window.addEventListener("resize", updateHeaderCompactState);
window.addEventListener("scroll", updateHeaderCompactState, { passive: true });
window.addEventListener("load", updateResidentAddressLayout);
window.addEventListener("resize", updateResidentAddressLayout);
document.addEventListener("click", function (e) {
    const rhdDetailBtn = e.target.closest(".rhd-detail-toggle");
    if (rhdDetailBtn) {
      const wrap = rhdDetailBtn.closest(".rhd-line-with-detail");
      const body = wrap ? wrap.querySelector(".rhd-line-detail") : null;
      if (!body) return;
      const isOpen = !body.hasAttribute("hidden");
      if (isOpen) {
        body.setAttribute("hidden", "");
        rhdDetailBtn.setAttribute("aria-expanded", "false");
      } else {
        body.removeAttribute("hidden");
        rhdDetailBtn.setAttribute("aria-expanded", "true");
      }
      return;
    }

    const detailBtn = e.target.closest(".mobile-line-detail-toggle");
    if (detailBtn) {
      const wrap = detailBtn.closest(".mobile-month-line-wrap-detail");
      const body = wrap ? wrap.querySelector(".mobile-line-detail-body") : null;
      if (!body) return;
      const isOpen = !body.hasAttribute("hidden");
      if (isOpen) {
        body.setAttribute("hidden", "");
        detailBtn.setAttribute("aria-expanded", "false");
      } else {
        body.removeAttribute("hidden");
        detailBtn.setAttribute("aria-expanded", "true");
      }
      return;
    }

    const label = e.target.closest("label[for^='block-']");
    if (!label) return;

    const id = label.getAttribute("for");
    const table = document.querySelector(`.year-table[data-id="${id}"]`);
    if (!table) return;

    // переключаем только ЭТУ таблицу
    table.classList.toggle("active");

    // (опционально) подсветка активной кнопки
    label.classList.toggle("active", table.classList.contains("active"));
});
