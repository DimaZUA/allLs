//var host='https://dimazua.github.io/allLs/data/';
function waitHtml2Canvas() {
    return new Promise(resolve => {
        if (typeof html2canvas === "function") {
            resolve();
            return;
        }

        // ждём появления html2canvas
        const interval = setInterval(() => {
            if (typeof html2canvas === "function") {
                clearInterval(interval);
                resolve();
            }
        }, 30);
    });
}

async function initButtons() {
    // 1. ждем библиотеку
    await waitHtml2Canvas();

    // 2. проверяем canvas
    const canvasOK = await testCanvasReady();
    console.log("canvasOK:", canvasOK);

    // 3. формируем переменную buttons
    buttons = buildButtonsHtml(canvasOK);
    const accountTools = document.getElementById("account-export-tools");
    if (accountTools) accountTools.innerHTML = buttons;
}

function testCanvasReady() {
    return new Promise(resolve => {
        const test = document.createElement("div");
        test.style.width = "30px";
        test.style.height = "15px";
        test.style.position = "absolute";
        test.style.left = "-9999px";
        test.innerText = "t";
        document.body.appendChild(test);

        html2canvas(test, { scale: 1 })
            .then(canvas => {
                document.body.removeChild(test);
                resolve(canvas instanceof HTMLCanvasElement);
            })
            .catch(() => {
                document.body.removeChild(test);
                resolve(false);
            });
    });
}


let CAN_SHARE_IMAGE = canShareImageFiles();

function canShareImageFiles() {
    if (!isMobile()) return false;
    if (!navigator.share || !navigator.canShare) return false;

    try {
        const testFile = new File(
            [new Blob(["x"], { type: "text/plain" })],
            "test.txt",
            { type: "text/plain" }
        );

        return navigator.canShare({ files: [testFile] });
    } catch (e) {
        return false;
    }
}



function buildButtonsHtml(canvasOK) {
    const mobile = isMobile();
    let thirdButton = "";

    if (canvasOK) {
        thirdButton =
            '  <button onclick="captureAndCopy()" class="xls-button" title="Скриншот">\n' +
            '    <img src="img/screenshot.png" class="xls-icon">\n' +
            '  </button>\n';
        if (mobile && CAN_SHARE_IMAGE) {
            thirdButton +=
                '  <button onclick="captureAndShare()" class="xls-button" title="Поделиться">\n' +
                '    <img src="img/share.png" class="xls-icon">\n' +
                '  </button>\n';
        }
    }

    const desktopButtons =
        '  <button onclick="exportTableToExcel(\'download\')" class="xls-button" title="Скачать в Excel">\n' +
        '    <img src="img/xlsdownload.png" class="xls-icon">\n' +
        '  </button>\n' +
        '  <button onclick="exportTableToExcel(\'clipboard\')" class="xls-button" title="Копировать">\n' +
        '    <img src="img/copy.svg" class="xls-icon">\n' +
        '  </button>\n';

    return (
        '\n<div class="buttons-container">\n' +
        (mobile ? "" : desktopButtons) +
        thirdButton +
        '</div>\n'
    );
}



var buttons = buildButtonsHtml(false);
initButtons();

host = "data/";
var monthNames = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек"
];
// ================================================
// УСТОЙЧИВАЯ ФУНКЦИЯ ПОЗИЦИОНИРОВАНИЯ TOOLTIP
// ================================================
function safePositionTooltip(event, tooltip) {
  const p = event.touches ? event.touches[0] : event;
  if (!p || p.clientX == null || p.clientY == null) return;

  const mouseX = p.clientX;
  const mouseY = p.clientY;

  requestAnimationFrame(() => {
    const rect = tooltip.getBoundingClientRect();
    const tw = rect.width;
    const th = rect.height;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const offset = 14; // используем только для “право+низ”

    let x, y;

    // --------------------------
    // 1. Определяем горизонталь
    // --------------------------
    const fitsRight = mouseX + tw < vw;
    if (fitsRight) {
      x = mouseX;                 // без смещения
    } else {
      x = mouseX - tw;            // слева
    }

    // --------------------------
    // 2. Определяем вертикаль
    // --------------------------
    const fitsBottom = mouseY + th < vh;
    if (fitsBottom) {
      y = mouseY;                 // без смещения
    } else {
      y = mouseY - th;            // сверху
    }

    // ----------------------------------------------
    // 3. Если мы в правом-нижнем секторе → смещаем
    // ----------------------------------------------
    if (fitsRight && fitsBottom) {
      x += offset;
      y += offset;
    }

    // ----------------------------------------------
    // 4. Страховка от выхода за края
    // ----------------------------------------------
    x = Math.max(4, Math.min(x, vw - tw - 4));
    y = Math.max(4, Math.min(y, vh - th - 4));

    tooltip.style.left = x + "px";
    tooltip.style.top  = y + "px";
  });
}






// ================================================
// ОСНОВНАЯ ФУНКЦИЯ
// ================================================
function initPosters() {
  const sidebar = document.querySelector(".sidebar");
  const HOVER_DELAY = 700;
  const LONGPRESS_DELAY = 750;

const isTouch =
  "ontouchstart" in window ||
  navigator.maxTouchPoints > 0;

  document.querySelectorAll(".poster").forEach(cell => {

    const tooltip = cell.querySelector(".descr");
    if (!tooltip) return;

    tooltip.addEventListener("click", e => e.stopPropagation());
    tooltip.addEventListener("mousedown", e => e.stopPropagation());

    let hoverTimer = null;
    let longPressTimer = null;
    let longPressFired = false;

    // =============================
    // DESKTOP MODE
    // =============================
    if (!isTouch) {

      cell.addEventListener("mouseenter", e => {
        if (isCursorOverSidebar(e, sidebar)) return;

        hoverTimer = setTimeout(() => {
          tooltip.style.display = "block";
          safePositionTooltip(e, tooltip);
          cell.style.cursor = "default";
        }, HOVER_DELAY);
      });

      cell.addEventListener("mousemove", e => {
        if (tooltip.style.display === "block") {
          //safePositionTooltip(e, tooltip);
        }
      });

      cell.addEventListener("mouseleave", () => {
        clearTimeout(hoverTimer);
        tooltip.style.display = "none";
        cell.style.cursor = "help";
      });

      return;
    }


    // =============================
    // TOUCH MODE
    // =============================

    // TAP + LONG PRESS
    cell.addEventListener("touchstart", e => {
      longPressFired = false;

      longPressTimer = setTimeout(() => {
        longPressFired = true;
        cell.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }, LONGPRESS_DELAY);

      tooltip.style.display = "block";
      cell.style.cursor = "default";
      // безопасное позиционирование
      safePositionTooltip(e, tooltip);

    }, { passive: true });



    cell.addEventListener("touchmove", () => {
      clearTimeout(longPressTimer);
    }, { passive: true });



    cell.addEventListener("touchend", () => {
      clearTimeout(longPressTimer);

      if (longPressFired) {
        tooltip.style.display = "none";
        cell.style.cursor = "help";
      }
    }, { passive: true });



    // TAP OUTSIDE
    document.addEventListener("touchstart", e => {
      if (!cell.contains(e.target)) {
        tooltip.style.display = "none";
        cell.style.cursor = "help";
      }
    }, { passive: true });

  });
}


// Функция для проверки, находится ли курсор над боковой панелью
function isCursorOverSidebar(event, sidebar) {
  if (!sidebar) return false;
  var _sidebar$getBoundingC = sidebar.getBoundingClientRect(),
    left = _sidebar$getBoundingC.left,
    top = _sidebar$getBoundingC.top,
    right = _sidebar$getBoundingC.right,
    bottom = _sidebar$getBoundingC.bottom;
  return (
    event.clientX >= left &&
    event.clientX <= right &&
    event.clientY >= top &&
    event.clientY <= bottom
  );
}


Number.prototype.toFixedWithComma = function () {
  var decimals =
    arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 2;
  return new Intl.NumberFormat("uk-UA", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(this);
};
function loadScriptFromHtml(scriptName, callback) {
  var preloader = document.getElementById("preloader");
  var hasLoaded = false; // Флаг для отслеживания успешной загрузки
  var preloaderTimeout;

  // Показываем прелоадер, если загрузка длится больше 1.5 секунд
  preloaderTimeout = setTimeout(function () {
    preloader.style.display = "flex";
  }, 1500);

  // Функция загрузки скрипта
  function loadScript() {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.type = "text/javascript";
      script.src = host + scriptName; // Формируем путь

      script.async = true;
      script.onload = function () {
        return resolve();
      }; // Успешная загрузка
      script.onerror = function () {
        return reject();
      }; // Ошибка загрузки

      document.head.appendChild(script);
    });
  }

  // Загружаем скрипт
  loadScript()
    .then(function () {
      if (hasLoaded) return; // Если скрипт уже загружен, ничего не делаем

      console.log(`Скрипт ${scriptName} успешно загружен с хоста: ${host}`);
      clearTimeout(preloaderTimeout); // Останавливаем прелоадер, если загрузка успешна
      preloader.style.display = "none"; // Скрываем прелоадер

      hasLoaded = true; // Устанавливаем флаг успешной загрузки

      if (callback) callback(); // Вызов коллбэка, если он был передан
    })
    ["catch"](function (error) {
      console.error("Ошибка при загрузке скрипта:", error);
      console.error("Сообщение ошибки:", error.message);
      console.error("Стек вызовов:", error.stack);
      clearTimeout(preloaderTimeout); // Останавливаем прелоадер, если произошла ошибка
      preloader.style.display = "none"; // Скрываем прелоадер
    });
}
// Функция для выбора правильной формы слова в зависимости от числа
function okon(number, form1, form2, form3) {
  var lastDigit = number % 10;
  var lastTwoDigits = number % 100;
  if (lastDigit === 1 && lastTwoDigits !== 11) {
    return form2; // Если заканчивается на 1 (кроме 11)
  } else if (
    lastDigit >= 2 &&
    lastDigit <= 4 &&
    (lastTwoDigits < 10 || lastTwoDigits >= 20)
  ) {
    return form3; // Если заканчивается на 2, 3 или 4 (кроме 12, 13, 14)
  } else {
    return form1; // Все остальные случаи (0, 5, 6, 7, 8, 9 и т.д.)
  }
}

// Функция для вычисления времени "сколько времени назад"
function timeAgo(dateString) {
  var now = new Date(); // Текущая дата и время
var iso = dateString.replace(
  /(\d{2})\.(\d{2})\.(\d{4}) (\d{1,2}):(\d{1,2}):(\d{1,2})/,
  (m, d, mo, y, h, mi, s) =>
    `${y}-${mo}-${d}T${h.padStart(2, "0")}:${mi.padStart(2, "0")}:${s.padStart(2, "0")}`
);

var pastDate = new Date(iso);

// Преобразуем строку в формат ISO 8601

  var diffInMs = now - pastDate; // Разница в миллисекундах
  var diffInSeconds = Math.floor(diffInMs / 1000); // Переводим в секунды
  var diffInMinutes = Math.floor(diffInSeconds / 60); // Переводим в минуты
  var diffInHours = Math.floor(diffInMinutes / 60); // Переводим в часы
  var diffInDays = Math.floor(diffInHours / 24); // Переводим в дни

  var result = "";

  // Используем функцию okon для выбора правильных окончаний
  if (diffInDays > 0) {
    result += `${diffInDays} ${okon(diffInDays, "днів", "день", "дні")} `;
  }
  if (diffInHours % 24 > 0) {
    result += `${diffInHours % 24} ${okon(diffInHours % 24, "годин", "годину", "години")} `;
  }
  if (diffInMinutes % 60 > 0) {
    result += `${diffInMinutes % 60} ${okon(diffInMinutes % 60, "хвилин", "хвилина", "хвилини")} `;
  }
  return result || "Меньш хвилини";
}
function setParam(paramName, paramValue) {
  // Извлекаем параметры URL
  var urlParams = new URLSearchParams(window.location.search);
  var isResidentMode = document.body && document.body.classList.contains("resident-mode");
  var isResidentLegacyParam = paramName === "homeCode" || paramName === "actionCode" || paramName === "kv";

  if (isResidentMode && isResidentLegacyParam) {
    urlParams["delete"](paramName);
    var cleanQuery = urlParams.toString();
    var cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}${window.location.hash || ""}`;
    history.replaceState(null, "", cleanUrl);
    localStorage.removeItem(`last_${paramName}`);
    return;
  }

  // Удаляем старый параметр, если он существует
  urlParams["delete"](paramName);

  // Добавляем новый параметр
  urlParams.append(paramName, paramValue);

  var newUrl = `${window.location.pathname}?${urlParams.toString()}`;

  // Обновляем адресную строку
  history.replaceState(null, "", newUrl);

  localStorage.setItem(`last_${paramName}`, paramValue);
}
function getParam(paramName) {
  var urlParams = new URLSearchParams(window.location.search);

  if (urlParams.has(paramName)) {
    return urlParams.get(paramName);
  }

  var storedValue = localStorage.getItem("last_" + paramName);
  if (storedValue) {
    return storedValue;
  }

  return null;
}

// Функция для преобразования номера месяца в название
function getMonthName(month) {
  var monthNames = [
    "Січень",
    "Лютий",
    "Березень",
    "Квітень",
    "Травень",
    "Червень",
    "Липень",
    "Серпень",
    "Вересень",
    "Жовтень",
    "Листопад",
    "Грудень"
  ];
  return monthNames[month - 1];
}
function formatDate(date, format = "YYYY-MM-DD") {

  if (!(date instanceof Date)) {
    date = new Date(date);
    if (isNaN(date)) return ""; // защита от мусора
  }

  const day = String(date.getDate());
  const month = String(date.getMonth() + 1);
  const year = date.getFullYear();
  const yearShort = String(year).slice(-2);

  return format
    .replace(/dd/g, day.padStart(2, "0"))
    .replace(/d/g, day)
    .replace(/mmmm/g, monthNames[month - 1])
    .replace(/mmm/g, monthNames[month * 1 + 11])
    .replace(/mm/g, month.padStart(2, "0"))
    .replace(/m/g, month)
    .replace(/yyyy/g, year)
    .replace(/yy/g, yearShort)
    .replace(/y/g, yearShort)
    .replace(/DD/g, day.padStart(2, "0"))
    .replace(/D/g, day)
    .replace(/MMMM/g, monthNames[month - 1])
    .replace(/MMM/g, monthNames[month * 1 + 11])
    .replace(/MM/g, month.padStart(2, "0"))
    .replace(/M/g, month)
    .replace(/YYYY/g, year)
    .replace(/YY/g, yearShort)
    .replace(/Y/g, yearShort);
}

function fillMissingDates(nach) {
  for (var id in nach) {
    var years = [];
    for (var key in nach[id]) {
      if (nach[id].hasOwnProperty(key)) {
        years.push(Number(key));
      }
    }
    years.sort(function (a, b) {
      return a - b;
    });
    var minYear = years[0];
    var maxYear = years[years.length - 1];

    // Найти последний заполненный месяц в последнем году
    var lastYearMonths = [];
    for (var monthKey in nach[id][maxYear]) {
      if (nach[id][maxYear].hasOwnProperty(monthKey)) {
        lastYearMonths.push(Number(monthKey));
      }
    }
    var lastMonth = Math.max.apply(null, lastYearMonths);

    // Пройтись по всем годам от минимального до последнего года
    for (var year = minYear; year <= maxYear; year++) {
      if (!nach[id][year]) {
        nach[id][year] = {};
      }

      // Пройтись по всем месяцам от 1 до 12
      var maxMonth = year === maxYear ? lastMonth : 12;
      for (var month = 1; month <= maxMonth; month++) {
        if (!nach[id][year][month]) {
          nach[id][year][month] = {
            1: 0
          };
        }
      }
    }

    // Убедиться, что ключи отсортированы
    var sortedNach = {};
    var sortedYears = Object.keys(nach[id]).sort(function (a, b) {
      return a - b;
    });
    for (var i = 0; i < sortedYears.length; i++) {
      var year = sortedYears[i];
      sortedNach[year] = {};
      var sortedMonths = Object.keys(nach[id][year]).sort(function (a, b) {
        return a - b;
      });
      for (var j = 0; j < sortedMonths.length; j++) {
        var month = sortedMonths[j];
        sortedNach[year][month] = nach[id][year][month];
      }
    }
    nach[id] = sortedNach;
  }
}
function isMonth(sdat, monthOffset) {
  monthOffset = typeof monthOffset === "undefined" ? 0 : monthOffset;
  var currentDate = new Date();

  // Получаем первый день текущего месяца
  var currentMonthStart = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  );

  // Если monthOffset не равен 0, сдвигаем текущий месяц на нужное количество месяцев
  var targetMonthStart = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + monthOffset,
    1
  );

  // Преобразуем sdat в первый день месяца той же даты
  var sdatStartOfMonth = new Date(sdat.getFullYear(), sdat.getMonth(), 1);

  // Проверяем, совпадает ли месяц и год с учетом сдвига
  return sdatStartOfMonth.getTime() === targetMonthStart.getTime();
}

// Функция для преобразования числа Год*12 + Месяц в дату (1-е число месяца)
function convertToDate(monthNumber) {
  if (!monthNumber) return 0;
  var year = Math.floor(monthNumber / 12); // Получаем год
  var month = monthNumber % 12; // Получаем месяц (от 0 до 11, поэтому добавим 1 для правильной даты)
  if (month === 0) {
    year -= 1;
    month = 12; // Январь следующего года
  }
  return new Date(year, month - 1, 1); // Возвращаем 1-е число месяца
}

// Дебаунс-функция для уменьшения количества вызовов
function debounce(func, delay) {
  var timeoutId;
  return function () {
    var _this = this;
    for (
      var _len = arguments.length, args = new Array(_len), _key = 0;
      _key < _len;
      _key++
    ) {
      args[_key] = arguments[_key];
    }
    clearTimeout(timeoutId);
    timeoutId = setTimeout(function () {
      return func.apply(_this, args);
    }, delay);
  };
}
function showMessage(text, type = "inf", duration = 15000, options = {}) {
  let container = document.getElementById("message-container");

  // === СОЗДАЁМ КОНТЕЙНЕР ===
  if (!container) {
    container = document.createElement("div");
    container.id = "message-container";

    container.style.position = "fixed";
    container.style.right = "20px";
    container.style.bottom = "20px";
    container.style.display = "flex";
    container.style.flexDirection = "column-reverse";
    container.style.gap = "8px";
    container.style.maxWidth = "min(460px, calc(100vw - 40px))";
    container.style.zIndex = "9999";
    container.style.pointerEvents = "none";

    document.body.appendChild(container);

    // === АВТО-АДАПТАЦИЯ ПОД МОБИЛЬНУЮ КЛАВИАТУРУ ===
    initToastKeyboardSafeArea(container);
  }

  // === СООБЩЕНИЕ ===
  const msg = document.createElement("div");
  msg.textContent = text;

  msg.style.position = "relative"; // нужно для крестика
  msg.style.padding = options.large ? "14px 36px 14px 18px" : "10px 28px 10px 14px"; // отступ справа под крестик
  msg.style.borderRadius = "6px";
  msg.style.color = "#fff";
  msg.style.fontSize = options.large ? "19px" : "14px";
  msg.style.lineHeight = options.large ? "1.4" : "normal";
  msg.style.whiteSpace = "pre-line";
  msg.style.boxShadow = "0 4px 12px rgba(0,0,0,0.25)";
  msg.style.maxWidth = "min(460px, calc(100vw - 40px))";

  msg.style.opacity = "0";
  msg.style.transform = "translateY(10px)";
  msg.style.transition = "opacity 0.3s ease, transform 0.3s ease";

  msg.style.pointerEvents = "auto"; // внутри тоста можно кликать

  // === ТИПЫ ===
  const colors = {
    inf:  "#333",
    suc:  "#2e7d32",
    warn: "#ed6c02",
    err:  "#d32f2f"
  };

  msg.style.background = colors[type] || colors.inf;

  // === КРЕСТИК ЗАКРЫТИЯ ===
  const close = document.createElement("span");
  close.textContent = "×";
  close.style.position = "absolute";
  close.style.top = "6px";
  close.style.right = "8px";
  close.style.cursor = "pointer";
  close.style.fontSize = "16px";
  close.style.lineHeight = "1";
  close.style.opacity = "0.8";
  close.style.userSelect = "none";

  close.onmouseenter = () => close.style.opacity = "1";
  close.onmouseleave = () => close.style.opacity = "0.8";
  close.onclick = () => hide();

  msg.appendChild(close);

  // === ДОБАВЛЯЕМ ===
  container.appendChild(msg);

  // Анимация появления
  requestAnimationFrame(() => {
    msg.style.opacity = "1";
    msg.style.transform = "translateY(0)";
  });

  let timer = setTimeout(hide, duration);

  // === ФУНКЦИЯ СКРЫТИЯ ===
  function hide() {
    clearTimeout(timer);
    msg.style.opacity = "0";
    msg.style.transform = "translateY(10px)";

    msg.addEventListener(
      "transitionend",
      () => {
        msg.remove();

        // если тостов больше нет — удаляем контейнер
        if (!container.children.length) {
          container.remove();
        }
      },
      { once: true }
    );
  }
}

function showConfirmDialog(options) {
  const opts = typeof options === "string" ? { message: options } : (options || {});
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "app-confirm-overlay";
    overlay.innerHTML = `
      <div class="app-confirm-modal" role="dialog" aria-modal="true">
        <div class="app-confirm-title"></div>
        <div class="app-confirm-message"></div>
        <div class="app-confirm-actions">
          <button type="button" class="app-confirm-btn app-confirm-cancel"></button>
          <button type="button" class="app-confirm-btn app-confirm-ok"></button>
        </div>
      </div>
    `;
    const title = overlay.querySelector(".app-confirm-title");
    const message = overlay.querySelector(".app-confirm-message");
    const cancel = overlay.querySelector(".app-confirm-cancel");
    const ok = overlay.querySelector(".app-confirm-ok");
    title.textContent = opts.title || "Підтвердження";
    message.textContent = opts.message || "";
    cancel.textContent = opts.cancelText || "Скасувати";
    ok.textContent = opts.okText || "OK";

    if (!document.getElementById("app-confirm-style")) {
      const style = document.createElement("style");
      style.id = "app-confirm-style";
      style.textContent = `
        .app-confirm-overlay{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.32)}
        .app-confirm-modal{width:min(420px,calc(100vw - 32px));border:1px solid #cfd6df;border-radius:10px;background:#fff;box-shadow:0 18px 42px rgba(15,23,42,.24);padding:16px;font-family:Arial,sans-serif;color:#111}
        .app-confirm-title{font-weight:700;font-size:17px;margin-bottom:8px}
        .app-confirm-message{font-size:14px;line-height:1.4;color:#333;white-space:pre-line;max-height:min(55vh,420px);overflow:auto}
        .app-confirm-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
        .app-confirm-btn{border:1px solid #c9ced6;background:#fff;border-radius:8px;padding:8px 14px;cursor:pointer;font:14px/1.2 Arial,sans-serif}
        .app-confirm-btn:hover{background:#edf4ff}
        .app-confirm-ok{border-color:#1f4b7a;background:#1f4b7a;color:#fff}
        .app-confirm-ok:hover{background:#173c63}
      `;
      document.head.appendChild(style);
    }

    function close(value) {
      overlay.remove();
      document.removeEventListener("keydown", onKeyDown);
      resolve(value);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") close(false);
      if (event.key === "Enter") close(true);
    }
    overlay.addEventListener("click", event => {
      if (event.target === overlay) close(false);
    });
    cancel.addEventListener("click", () => close(false));
    ok.addEventListener("click", () => close(true));
    document.addEventListener("keydown", onKeyDown);
    document.body.appendChild(overlay);
    ok.focus();
  });
}



// ======================================================
// ДИНАМИЧЕСКИЙ ПОДЪЁМ СООБЩЕНИЙ НАД МОБИЛЬНОЙ КЛАВИАТУРОЙ
// ======================================================
function initToastKeyboardSafeArea(container) {
  if (!window.visualViewport) return;

  const viewport = window.visualViewport;

  function adjust() {
    if (!container) return;

    // вычисляем нижний "врез" клавиатуры
    const bottomInset = Math.max(
      20,
      (window.innerHeight - viewport.height - viewport.offsetTop) + 20
    );

    container.style.bottom = bottomInset + "px";
    container.style.right = "20px";
  }

  viewport.addEventListener("resize", adjust);
  viewport.addEventListener("scroll", adjust);

  adjust(); // на случай, если клавиатура уже открыта
}




function copyToClipboard(text) {
  navigator.clipboard
    .writeText(text)
    .then(function () {
      // Показываем сообщение "Ключ скопирован"
      showMessage("Ключ скопирован в буфер обмена!");
    })
    ["catch"](function (err) {
      console.error("Ошибка при копировании: ", err);
    });
}
// Функция для форматирования чисел (с двумя знаками после запятой)
var formatNumber = function formatNumber(num) {
  return num.toFixed(2).replace(/\.00$/, "") * 1;
};



// Функция для получения месяца и года в формате ММ.ГГГГ
function getMonthYear(actionCode) {
  let year = "";
  let month = "";
  let ls="";
    if (actionCode === "accounts") {
const yearToggles = document.querySelectorAll(".toggle-box");

// Находим первый открытый (checked)
let firstOpenYear = null;
for (let toggle of yearToggles) {
  if (toggle.checked) {
    // id у тебя в формате "block-2023"
    firstOpenYear = toggle.id.slice(-2);
    break; // остановимся на первом
  }
}
     ls=firstOpenYear + "_кв." + document.getElementById('number').value;
  } else if (actionCode === "list") {
    const monthInput = document.getElementById("end-date");
    const dateValue = monthInput?.value;
    if (dateValue) {
      [year, month] = dateValue.split("-");
    }
  } else if (actionCode === "payments") {
    const selectMonth = document.getElementById("monthSelect");
    const selectedOption = selectMonth?.value;
    if (selectedOption) {
      [year, month] = selectedOption.split("-");
    }
  } else if (actionCode === "bank") {
    const dateInput = document.getElementById("toDate");
    const dateValue = dateInput?.value;
    if (dateValue) {
      year = dateValue.split("-")[0];
      month = dateValue.split("-")[1];
    }
  }

  if (year && month) {
    return year.slice(-2) + "_" + month.padStart(2, "0"); // YY_MM
  }
    if (year) {
    return year.slice(-2); // YY
  }
    if (ls) {
    return ls;
  }


  return "";
}


// Функция для генерации имени файла
function generateFileName(home, actionCode) {
  var name = home.org3+'_';

  // Добавляем код действия в имя файла
  var actionSuffix = "";
  if (actionCode === "list") {
    actionSuffix = document.getElementById("display-mode")?.value === "analiz-appendix" ? "_Анализ (Додаток)" : "_ЛС";
  } else if (actionCode === "payments") {
    actionSuffix = "_оплаты";
  } else if (actionCode === "bank") {
    actionSuffix = "_банк";
  }

  // Получаем месяц и год в нужном формате
  var monthYear = getMonthYear(actionCode);
  return `${name}${monthYear}${actionSuffix}.xlsx`;
}
function isElementVisible(el) {
  while (el) {
    var style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.opacity === "0"
    ) {
      return false;
    }
    el = el.parentElement;
  }
  return true;
}
function parseCellValue2(value) {
if (value === null || value === undefined) {
    return null; // Именно null скажет ExcelJS, что ячейка пустая
  }
  var rawValue = String(value).replace(/\u00A0/g, " ").trim();
  var compactValue = rawValue.replace(/[\s\u00A0\u202F]/g, "");
  var isDashOnly = rawValue === "-" || rawValue === "–" || rawValue === "—";
  var isZeroLike = /^[-+]?0+(?:[.,]0+)?$/.test(compactValue);
  if (rawValue === "" || isDashOnly || isZeroLike) {
    return null; // Именно null скажет ExcelJS, что ячейка пустая
  }
  var trimmedValue = rawValue;

  // Списки месяцев
  var monthNamesUA = [
    "Січень",
    "Лютий",
    "Березень",
    "Квітень",
    "Травень",
    "Червень",
    "Липень",
    "Серпень",
    "Вересень",
    "Жовтень",
    "Листопад",
    "Грудень"
  ];
  var monthNamesRU = [
    "Январь",
    "Февраль",
    "Март",
    "Апрель",
    "Май",
    "Июнь",
    "Июль",
    "Август",
    "Сентябрь",
    "Октябрь",
    "Ноябрь",
    "Декабрь"
  ];
  var monthShortRU = [
    "Янв",
    "Фев",
    "Мар",
    "Апр",
    "Май",
    "Июн",
    "Июл",
    "Авг",
    "Сен",
    "Окт",
    "Ноя",
    "Дек"
  ];

  // Проверка на формат "Месяц Год"
  var monthYearPattern =
    /^([\u0404\u0406\u0407\u0410-\u044F\u0454\u0456\u0457\u1C80-\u1C83\u1C85\u1C86]+)[\t-\r \xA0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]([0-9]{4})$/i;
  var match = trimmedValue.match(monthYearPattern);
  if (match) {
    var monthName = match[1].toLowerCase(); // Делаем регистр независимым
    var year = parseInt(match[2], 10);

    // Ищем месяц в списках
    var monthIndex = monthNamesUA.findIndex(function (m) {
      return m.toLowerCase() === monthName;
    });
    if (monthIndex === -1) {
      monthIndex = monthNamesRU.findIndex(function (m) {
        return m.toLowerCase() === monthName;
      });
    }
    if (monthIndex === -1) {
      monthIndex = monthShortRU.findIndex(function (m) {
        return m.toLowerCase() === monthName;
      });
    }
    if (monthIndex !== -1) {
      // Создаём дату в UTC
      return new Date(Date.UTC(year, monthIndex, 1));
    }
  }

  // Если это "0,00" или "0.00", возвращаем null
  if (
    trimmedValue === "0,00" ||
    trimmedValue === "0.00" ||
    trimmedValue === "0" ||
    trimmedValue === "0.0" ||
    trimmedValue === "0,0"
  ) {
    return 0;
  }

  // Проверка на числа
  var numberPattern = /^[+-]?\d{1,3}([ \u00A0\d]*)?([.,]\d+)?$/;
// Разрешаем начинаться с 0, если после него идет запятая или точка
var startsWithZeroValid = trimmedValue.startsWith("0") ? /^0[.,]/.test(trimmedValue) : true;

if (numberPattern.test(trimmedValue) && trimmedValue !== "0" && startsWithZeroValid) {
     var normalizedNumber = trimmedValue
      .replace(/[\s\u00A0]+/g, "")
      .replace(",", ".");
    var parsedNumber = parseFloat(normalizedNumber);
    if (!isNaN(parsedNumber)) return parsedNumber;
  }

  // Проверка на дату в формате DD.MM.YYYY
  var datePattern = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/;
  match = trimmedValue.match(datePattern);
  if (match) {
    var day = parseInt(match[1], 10);
    var month = parseInt(match[2], 10) - 1; // Месяцы начинаются с 0 (январь = 0)
    var _year3 = parseInt(match[3], 10);

    // Если год двухзначный, добавляем 2000
    if (_year3 < 100) {
      _year3 += 2000;
    }

    // Проверяем, что день существует в месяце (например, 31 февраля — это ошибка)
    var _date = new Date(_year3, month, day);

    // Если дата невалидна (например, 31 февраля), создаём некорректную дату
    if (
      _date.getDate() === day &&
      _date.getMonth() === month &&
      _date.getFullYear() === _year3
    ) {
      // Преобразуем в UTC
      return new Date(Date.UTC(_year3, month, day));
    }
  }
  // Проверка на дату с помощью конструктора Date (например, для форматов MM/DD/YYYY)
  var date = new Date(trimmedValue);
  if (!isNaN(date.getTime())) {
    // Преобразуем обычную дату в UTC и возвращаем
    return new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
    );
  }

  // Если это не дата и не число, возвращаем исходное значение
  return value;
}
function handleHeaders(tableCopy, ws, options = {}) {
  var thead = tableCopy.querySelector("thead");
  if (thead) {
    var headerRows = Array.from(thead.querySelectorAll("tr"));

    // Определяем, с какой строки начинать новый заголовок
    var startRowIndex = ws.rowCount + 1;

    // Добавляем пустую строку перед новым заголовком, если это не первая таблица
    if (ws.rowCount > 0 && !options.noLeadingBlank) {
      ws.addRow([]);
      startRowIndex++;
    }

    // Массив для отслеживания занятых ячеек по колонкам
    var occupiedCells = [];
    headerRows.forEach(function (row, rowIndex) {
      var cells = Array.from(row.querySelectorAll("td, th"));
      var currentColIndex = 0; // Индекс текущей колонки

      cells.forEach(function (cell) {
        // Пропускаем занятые ячейки
        while (
          occupiedCells[rowIndex] &&
          occupiedCells[rowIndex][currentColIndex]
        ) {
          currentColIndex++;
        }
        var colspan = parseInt(cell.getAttribute("colspan")) || 1;
        var rowspan = parseInt(cell.getAttribute("rowspan")) || 1;

        // Записываем значение в Excel
        var cellValue = cell.dataset.excelText || cell.innerText.trim();
        var excelCell = ws.getCell(
          startRowIndex + rowIndex,
          currentColIndex + 1
        );
        excelCell.value = cellValue;

        // Отмечаем занятые ячейки
        for (var spanRow = 0; spanRow < rowspan; spanRow++) {
          if (!occupiedCells[rowIndex + spanRow]) {
            occupiedCells[rowIndex + spanRow] = [];
          }
          for (var spanCol = 0; spanCol < colspan; spanCol++) {
            occupiedCells[rowIndex + spanRow][currentColIndex + spanCol] = true;
          }
        }

        // Объединяем ячейки одним прямоугольником, если есть colspan или rowspan.
        // ExcelJS не позволяет отдельно наложить горизонтальное и вертикальное merge
        // на одни и те же ячейки.
        if (colspan > 1 || rowspan > 1) {
          ws.mergeCells(
            startRowIndex + rowIndex,
            currentColIndex + 1,
            startRowIndex + rowIndex + rowspan - 1,
            currentColIndex + colspan
          );
        }

        // Двигаемся к следующей колонке
        currentColIndex++;
      });
    });
    return {
      startRow: startRowIndex,
      endRow: startRowIndex + headerRows.length - 1
    };
  }
  return null;
}
function addListExcelHeading(sheet, table) {
  const count = table.tHead.rows[0].cells.length;
  const selectedMode = document.getElementById("display-mode")?.selectedOptions[0]?.textContent || "Особові рахунки";
  const homeCode = getParam("homeCode");
  const home = typeof homes !== "undefined" ? homes.find(item => String(item.code) === String(homeCode)) : null;
  const organization = (typeof org !== "undefined" && org) || home?.name || document.getElementById("org")?.textContent || "";
  const from = document.getElementById("start-date")?.value;
  const to = document.getElementById("end-date")?.value;
  const month = value => value ? value.split("-").reverse().join(".") : "";
  const period = from === to ? month(from) : month(from) + " — " + month(to);
  for (const [text, size, bold] of [[organization, 16, true], ["Особові рахунки · " + selectedMode, 13, true], [period, 11, false]]) {
    if (!text) continue;
    const row = sheet.addRow([text]);
    sheet.mergeCells(row.number, 1, row.number, count);
    row.getCell(1).font = { name: "Arial", size, bold, color: { argb: "FF244461" } };
    row.getCell(1).alignment = { vertical: "middle", wrapText: true };
    row.height = size >= 13 ? 28 : 20;
  }
  sheet.addRow([]).height = 8;
}

function formatListExcelWorksheet(sheet, table, headers, dataStartRow) {
  const headingCells = [...table.tHead.rows[0].cells];
  const columnCount = headingCells.length;
  const dataRows = [...table.tBodies[0].rows];
  const moneyFormat = '#,##0.00;[Red]-#,##0.00;"—"';
  headingCells.forEach((header, index) => {
    const column = index + 1;
    const detail = header.classList.contains("list-detail-column");
    const total = header.classList.contains("list-total-column");
    sheet.getColumn(column).width = index === 1 ? 32 : index === 0 ? 12 : detail ? 14 : index === 3 ? 9 : 16;
    for (let rowNumber = headers.startRow; rowNumber <= sheet.rowCount; rowNumber++) {
      const cell = sheet.getCell(rowNumber, column);
      const isHeader = rowNumber <= headers.endRow;
      const sourceRow = dataRows[rowNumber - dataStartRow];
      const isTotal = sourceRow?.classList.contains("itog");
      const isSubtotal = sourceRow?.classList.contains("list-group-total");
      const isGroup = sourceRow?.classList.contains("list-group-row");
      const fill = isHeader ? (detail ? "E8EDF3" : "244461")
        : isTotal || isGroup ? "DCE8F3" : isSubtotal ? "EEF3F8" : detail ? "F3F5F8" : (rowNumber - dataStartRow) % 2 ? "F7FAFC" : "FFFFFF";
      cell.font = { name: "Arial", size: detail ? 10 : 11, bold: isHeader || isTotal || isSubtotal || isGroup || total,
        color: { argb: isHeader ? (detail ? "FF627286" : "FFFFFFFF") : detail ? "FF627286" : "FF20364B" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + fill } };
      cell.alignment = { vertical: "middle", horizontal: isHeader ? "center" : typeof cell.value === "number" ? "right" : "left", wrapText: true };
      cell.border = { bottom: { style: "hair", color: { argb: "FFD8E0E8" } },
        ...(isTotal || isSubtotal ? { top: { style: "thin", color: { argb: "FF8CA4BC" } } } : {}) };
      if (!isHeader && !isGroup && (typeof cell.value === "number" || cell.value === null)) cell.numFmt = header.dataset.columnKey === "base-0" || header.dataset.columnKey === "base-3" ? "0" : header.dataset.columnKey === "base-5" || header.dataset.columnKey === "debtMonths" ? "0.0" : moneyFormat;
    }
  });
  for (let row = headers.startRow; row <= headers.endRow; row++) sheet.getRow(row).height = 42;
  dataRows.forEach((row, index) => { sheet.getRow(dataStartRow + index).height = row.classList.contains("itog") || row.classList.contains("list-group-total") ? 26 : 22; });
  sheet.views = [{ state: "frozen", xSplit: 2, ySplit: headers.endRow, showGridLines: false }];
  const lastDataIndex = dataRows.findIndex(row => row.classList.contains("itog"));
  const lastDataRow = lastDataIndex < 0 ? sheet.rowCount : dataStartRow + lastDataIndex - 1;
  if (lastDataRow >= dataStartRow) sheet.autoFilter = { from: { row: headers.endRow, column: 1 }, to: { row: lastDataRow, column: columnCount } };
  sheet.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0,
    printTitlesRow: headers.startRow + ":" + headers.endRow, printArea: "A1:" + sheet.getColumn(columnCount).letter + sheet.rowCount };
}

async function exportTableToExcel(action = "download") {
    const mainContainer = document.getElementById("maincontainer");

    if (!mainContainer) {
        showMessage("Контейнер с id='maincontainer' не найден","err");
        return;
    }

    // Находим все видимые таблицы
    const tableSelectors = "#banktable, #paytable, .main, #main, .analiz-table";
    const allTables = [...mainContainer.querySelectorAll(tableSelectors)];

    const tables = allTables.filter(el => {
        let node = el;
        while (node) {
            const style = getComputedStyle(node);
            if (style.display === "none" ||
                style.visibility === "hidden" ||
                style.opacity === "0") {
                return false;
            }
            node = node.parentElement;
        }
        return true;
    });

    if (tables.length === 0) {
        showMessage("Нет видимых таблиц","warn");
        return;
    }

    const wb = new ExcelJS.Workbook();
    const analizMain = tables.find(table => typeof table._analizExportTables === "function");
    const exportSheets = action === "download" && analizMain ? analizMain._analizExportTables() : null;
    const appendixExport = document.getElementById("display-mode")?.value === "analiz-appendix" &&
      tables.some(table => table.classList.contains("main"));
    const ws = exportSheets ? null : wb.addWorksheet(appendixExport ? "Анализ (Додаток)" : "Sheet1");

    // Обрабатываем таблицы
    for (const entry of exportSheets || tables.map(table => ({ table }))) {
        const table = entry.table;
        const sheet = exportSheets ? wb.addWorksheet(entry.name) : ws;
        if (exportSheets && table.dataset.migrationView === "details" && table._migrationExportData) {
          exportAnalizDetailsToWorksheet(table, sheet);
          continue;
        }
        // Копия таблицы
        const tableCopy = table.cloneNode(true);
        tableCopy.querySelectorAll("tr[data-hidden-by-filter='1']").forEach(tr => tr.remove());
        tableCopy.querySelectorAll("tr").forEach(tr => {
            if (tr.classList.contains("tarif-note-row") || tr.querySelector(".tarif-note-line")) {
                tr.remove();
            }
        });

        // Удаляем .descr
        tableCopy.querySelectorAll(".descr").forEach(el => el.remove());
        tableCopy.querySelectorAll(".tarif-note-line").forEach(el => el.remove());
        prepareAccountTableForExcel(tableCopy);
        prepareAnalizTableForExcel(tableCopy);

        // Include lower-table totals and preserve their column positions.
        if (tableCopy.classList.contains("trajectory-table")) {
          tableCopy.querySelectorAll("tfoot tr").forEach(row => {
            Array.from(row.cells).forEach(cell => {
              const span = cell.colSpan;
              cell.colSpan = 1;
              for (let i = 1; i < span; i++) {
                cell.after(document.createElement("td"));
              }
            });
            tableCopy.querySelector("tbody").appendChild(row);
          });
        }

        if (isAccountExcelTable(tableCopy)) {
          exportAccountTableToWorksheet(tableCopy, sheet);
          continue;
        }

        // Обработка заголовков
        if (tableCopy.classList.contains("main")) tableCopy.querySelectorAll("thead .filter-row").forEach(row => row.remove());
        const formatList = action === "download" && tableCopy.classList.contains("main");
        if (formatList) {
          tableCopy.querySelectorAll(".header-row-clone, .footer-header-clone").forEach(row => row.remove());
          addListExcelHeading(sheet, tableCopy);
        }
        const headers = handleHeaders(tableCopy, sheet, { noLeadingBlank: formatList });

        // Обработка данных
        const dataStartRow = sheet.rowCount + 1;
        handleRows(tableCopy, sheet);
        if (formatList) formatListExcelWorksheet(sheet, tableCopy, headers, dataStartRow);
        if (tableCopy.classList.contains("trajectory-table") && tableCopy.dataset.migrationView === "details") {
          Array.from(tableCopy.querySelectorAll("tbody tr")).forEach((row, index) => {
            const color = row.classList.contains("analiz-debt-decreased") ? "FFE2F2E2"
              : row.classList.contains("analiz-debt-increased") ? "FFFBE3E3" : null;
            if (!color) return;
            const excelRow = sheet.getRow(dataStartRow + index);
            for (let column = 1; column <= row.cells.length; column++) {
              excelRow.getCell(column).fill = {
                type: "pattern", pattern: "solid", fgColor: { argb: color }
              };
            }
          });
        }
    }

    // === Скачивание файла ===
    if (action === "download") {
        const buffer = await wb.xlsx.writeBuffer();

        const blob = new Blob([buffer], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        });

        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);

        // имя файла
        const homeCode = getParam("homeCode");
        const actionCode = getParam("actionCode");
        const home = homes.find(h => h.code === homeCode);
        const fileName = generateFileName(home, actionCode);

        link.download = fileName;
        link.click();

        showMessage("Файл скачан. Ищите в загрузках.", "inf", 15000, { large: true });
        return;
    }

    // === Копирование в буфер обмена ===
    if (action === "clipboard") {
        let clipboardData = "";
        const rows = ws.getRows(1, ws.rowCount);

        for (const row of rows) {
            const rowData = [];

            row.eachCell((cell, colNumber) => {
                if (cell.isMerged) {
                    if (rowData[colNumber - 1] === undefined) {
                        rowData[colNumber - 1] = parseCellValue1(cell.text);
                    }
                } else {
                    rowData[colNumber - 1] = parseCellValue1(cell.text || "");
                }
            });

            clipboardData += rowData.join("\t") + "\n";
        }

        try {
            await navigator.clipboard.writeText(clipboardData);
            showMessage("Таблица скопирована\nДалее: Правка — Вставить", "inf", 15000, { large: true });
        } catch (e) {
            showMessage("Не удалось скопировать данные в буфер обмена.","err");
        }
    }
}

function exportAnalizDetailsToWorksheet(table, sheet) {
  const { rows, debtThreshold } = table._migrationExportData;
  const headers = Array.from(table.querySelectorAll("thead th"), cell =>
    cell.dataset.excelText || cell.textContent.trim());
  const sorted = [...rows].sort((a, b) => {
    const x = a[migrationSort.col], y = b[migrationSort.col];
    const order = typeof x === "string" ? x.localeCompare(y) : x - y;
    return migrationSort.desc ? -order : order;
  });
  const isDebtorAtStart = item => item.debtWas > 0.005 && item.ageWas > debtThreshold;
  const isDebtorAtEnd = item => item.debtNow > 0.005 && item.ageNow > debtThreshold;
  const groups = [
    { title: "ЗМЕНШИЛИ БОРГ", items: sorted.filter(item => item.diff < 0) },
    { title: "ПЕРЕЙШЛИ У СТАН БОРЖНИКІВ", items: sorted.filter(item => !isDebtorAtStart(item) && isDebtorAtEnd(item)) },
    { title: "ПРОДОВЖУЮТЬ ЗБІЛЬШУВАТИ БОРГИ", items: sorted.filter(item => isDebtorAtStart(item) && item.diff > 0) }
  ];
  const formatNumbers = row => {
    [3, 6, 7].forEach(column => { row.getCell(column).numFmt = "0.0"; });
    [4, 5, 8].forEach(column => { row.getCell(column).numFmt = "#,##0.00"; });
  };
  groups.forEach(({ title, items }, index) => {
    if (index) { sheet.addRow([]); sheet.addRow([]); }
    const titleRow = sheet.addRow([title]);
    sheet.mergeCells(titleRow.number, 1, titleRow.number, 8);
    titleRow.font = { bold: true, size: 12 };
    const header = sheet.addRow(headers);
    header.font = { bold: true };
    header.height = 45;
    header.eachCell(cell => {
      cell.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
    });
    items.forEach(item => {
      const row = sheet.addRow([item.kv, item.fio, item.ageWas, item.charged, item.paid, item.ageNow, item.diff, item.debtNow]);
      formatNumbers(row);
    });
    const sum = key => items.reduce((total, item) => total + item[key], 0);
    const total = sheet.addRow(["Разом", `Квартир: ${items.length}`, sum("ageWas"), sum("charged"), sum("paid"), sum("ageNow"), sum("diff"), sum("debtNow")]);
    total.font = { bold: true };
    formatNumbers(total);
    const payment = sheet.addRow(["Оплата, %", null, null, null, sum("charged") ? sum("paid") / sum("charged") : null]);
    payment.getCell(5).numFmt = "0.0%";
    const average = sheet.addRow(["Середній борг на квартиру", null, null, null, null, null, null, items.length ? sum("debtNow") / items.length : null]);
    sheet.mergeCells(average.number, 1, average.number, 7);
    average.getCell(8).numFmt = "#,##0.00";
  });
  [8, 42, 20, 16, 16, 20, 16, 22].forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
}

function prepareAccountTableForExcel(tableCopy) {
  if (!tableCopy || tableCopy.id !== "main" || getParam("actionCode") !== "accounts") return;
  var paymentHeader = Array.from(tableCopy.querySelectorAll("thead td, thead th")).find(function (cell) {
    return String(cell.innerText || "").indexOf("Оплачено в місяці") !== -1;
  });
  if (paymentHeader) {
    paymentHeader.setAttribute("colspan", "2");
    paymentHeader.innerHTML = "Оплачено в місяці<br>(дата, сума)";
    paymentHeader.dataset.excelText = "Оплачено в місяці\n(дата, сума)";
  }
  Array.from(tableCopy.querySelectorAll("thead td, thead th")).forEach(function (cell) {
    var text = String(cell.innerText || "").trim();
    if (text === "Борг(+) Переплата(-) на кінець місяця") {
      cell.innerHTML = "Борг(+)<br>Переплата(-)<br>на кінець місяця";
      cell.dataset.excelText = "Борг(+)\nПереплата(-)\nна кінець місяця";
    }
    if (text === "Компенсація") {
      cell.innerHTML = "Компен-<br>сація";
      cell.dataset.excelText = "Компен-\nсація";
    }
  });
}

function prepareAnalizTableForExcel(tableCopy) {
  if (!tableCopy || !tableCopy.classList || !tableCopy.classList.contains("analiz-table")) return;

  tableCopy.querySelectorAll("thead th").forEach(function (cell) {
    var threshold = cell.querySelector(".analiz-debt-threshold");
    if (threshold) {
      cell.dataset.excelText = "Борг понад " + String(threshold.value || "").trim() + " місяців";
      return;
    }
    var text = String(cell.innerText || cell.textContent || "").replace(/\s+/g, " ").trim();
    if (/^станом на \d{2}\.\d{4}$/i.test(text)) {
      cell.dataset.excelText = text;
    }
  });

  tableCopy.querySelectorAll("tbody tr").forEach(function (row) {
    var cells = Array.from(row.querySelectorAll("td"));
    cells.forEach(function (cell, index) {
      if (cell.dataset.analizChargeZero === "1") {
        cell.textContent = "0";
        delete cell.dataset.excelText;
        return;
      }
      var rawText = String(cell.innerText || cell.textContent || "").replace(/\u00A0/g, " ").trim();
      if (index === 0 && /^\d{2}\.\d{4}$/.test(rawText)) {
        cell.dataset.excelText = rawText;
      }
      var dual = cell.querySelector(".summary-dual");
      if (dual) {
        var sumText = String(dual.querySelector("span")?.textContent || "").replace(/\u00A0/g, " ").trim();
        var avgText = String(dual.querySelector("strong")?.textContent || "").replace(/\u00A0/g, " ").trim();
        cell.dataset.excelText = [sumText, avgText].filter(Boolean).join("\n");
      }
      if (tableCopy.classList.contains("trajectory-table") && tableCopy.dataset.migrationView !== "details" && (index === 3 || index === 4)) {
        cell.dataset.excelText = rawText;
      }
    });
  });
}

function isAccountExcelTable(tableCopy) {
  return !!tableCopy && tableCopy.id === "main" && getParam("actionCode") === "accounts";
}

function getExpandedColumnCount(row) {
  if (!row) return 0;
  return Array.from(row.querySelectorAll("td, th")).reduce(function (sum, cell) {
    return sum + (parseInt(cell.getAttribute("colspan"), 10) || 1);
  }, 0);
}

function getAccountExcelColumnCount(tableCopy) {
  var headerRow = tableCopy.querySelector("thead tr");
  if (headerRow) return getExpandedColumnCount(headerRow);
  return Math.max.apply(null, Array.from(tableCopy.querySelectorAll("tr")).map(getExpandedColumnCount));
}

function addAccountExcelTitle(ws, totalCols) {
  if (ws.rowCount > 0) return;
  var text = String(document.getElementById("account-print-title")?.textContent || "").trim();
  if (!text) {
    var address = String(document.getElementById("adr")?.textContent || "").replace(/\s*\/\s*$/, "").trim();
    var kv = String(document.getElementById("number")?.value || "").trim();
    var fio = String(document.getElementById("fio")?.textContent || "").trim();
    text = [address && kv ? address + " / " + kv : (address || kv), fio].filter(Boolean).join(", ");
  }
  if (!text) return;
  var row = ws.addRow([text]);
  ws.mergeCells(row.number, 1, row.number, totalCols);
  row.height = 18;
  var cell = ws.getCell(row.number, 1);
  cell.font = { bold: true, size: 12 };
  cell.alignment = { horizontal: "left", vertical: "middle" };
}

function splitAccountBalanceText(text) {
  var raw = String(text || "").replace(/\u00A0/g, " ").trim();
  var match = raw.match(/^(.+?:)\s*([+-]?\d[\d\s.,]*)$/);
  if (!match) return { label: raw, value: null };
  return {
    label: match[1].trim(),
    value: match[2].trim()
  };
}

function directCells(row) {
  return Array.from(row.children).filter(function (cell) {
    return cell && /^(TD|TH)$/i.test(cell.tagName || "");
  });
}

function exportAccountTableToWorksheet(tableCopy, ws) {
  var totalCols = getAccountExcelColumnCount(tableCopy);
  if (!Number.isFinite(totalCols) || totalCols <= 0) return;
  addAccountExcelTitle(ws, totalCols);

  if (ws.rowCount > 0) ws.addRow([]);
  var tableStartRow = ws.rowCount + 1;
  var headerRange = handleHeaders(tableCopy, ws, { noLeadingBlank: true });
  var headerEndRow = headerRange ? headerRange.endRow : ws.rowCount;
  var bodyStartRow = ws.rowCount + 1;
  var tbody = tableCopy.querySelector("tbody");
  var rowMeta = [];
  if (tbody) {
    var rows = Array.from(tbody.children).filter(function (row) {
      return row && row.tagName === "TR" &&
        row.closest("table") === tableCopy &&
        row.dataset.hiddenByFilter !== "1" &&
        !row.classList.contains("tarif-note-row") &&
        !row.querySelector(".tarif-note-line");
    });

    rows.forEach(function (row) {
      var cells = directCells(row);
      if (!cells.length) return;

      var balanceCell = cells.find(function (cell) { return cell.classList.contains("balance-info"); });
      if (balanceCell) {
        var balance = splitAccountBalanceText(balanceCell.innerText);
        var values = Array(totalCols).fill(null);
        values[0] = balance.label;
        values[totalCols - 1] = parseCellValue2(balance.value);
        var excelRow = ws.addRow(values);
        ws.mergeCells(excelRow.number, 1, excelRow.number, totalCols - 1);
        rowMeta.push({ rowNumber: excelRow.number, kind: "opening" });
        return;
      }

      var rowData = [];
      var merges = [];
      var extraPaymentRows = [];
      cells.forEach(function (cell) {
        var colspan = parseInt(cell.getAttribute("colspan"), 10) || 1;
        var paysubtable = cell.querySelector(".paysubtable");
        if (paysubtable) {
          var nestedRows = Array.from(paysubtable.querySelectorAll("tr"));
          var firstNestedCells = nestedRows[0] ? directCells(nestedRows[0]) : [];
          rowData.push(firstNestedCells[0] ? (firstNestedCells[0].dataset.paymentDate || firstNestedCells[0].innerText || "").trim() : null);
          rowData.push(firstNestedCells[1] ? firstNestedCells[1].innerText.trim() : null);
          var dateIndex = rowData.length - 2;
          var sumIndex = rowData.length - 1;
          nestedRows.slice(1).forEach(function (nestedRow) {
            var nestedCells = directCells(nestedRow);
            var nextRowData = Array(totalCols).fill(null);
            nextRowData[dateIndex] = nestedCells[0] ? (nestedCells[0].dataset.paymentDate || nestedCells[0].innerText || "").trim() : null;
            nextRowData[sumIndex] = nestedCells[1] ? nestedCells[1].innerText.trim() : null;
            extraPaymentRows.push(nextRowData);
          });
        } else if (cell.classList.contains("payment-cell")) {
          rowData.push(null);
          rowData.push(null);
        } else {
          var startCol = rowData.length + 1;
          rowData.push(cell.innerText.trim());
          for (var i = 1; i < colspan; i++) rowData.push(null);
          if (colspan > 1) merges.push({ startCol: startCol, endCol: startCol + colspan - 1 });
        }
      });

      if (row.classList.contains("itog") && rowData.length === totalCols - 1) {
        rowData.splice(rowData.length - 2, 0, null);
      }
      while (rowData.length < totalCols) rowData.push(null);
      rowData = rowData.slice(0, totalCols);

      var excelRow = ws.addRow(rowData.map(function (value, index) {
        return index === 0 ? (value == null ? null : String(value)) : parseCellValue2(value);
      }));
      merges.forEach(function (merge) {
        if (merge.endCol <= totalCols) ws.mergeCells(excelRow.number, merge.startCol, excelRow.number, merge.endCol);
      });
      rowMeta.push({
        rowNumber: excelRow.number,
        kind: row.classList.contains("itog") ? "total" : "regular"
      });
      extraPaymentRows.forEach(function (nextRowData) {
        var extraRow = ws.addRow(nextRowData.map(function (value, index) {
          return index === 0 ? (value == null ? null : String(value)) : parseCellValue2(value);
        }));
        rowMeta.push({ rowNumber: extraRow.number, kind: "payment-extra" });
      });
    });
  }
  styleAccountWorksheet(ws, {
    tableStartRow: tableStartRow,
    headerStartRow: headerRange ? headerRange.startRow : tableStartRow,
    headerEndRow: headerEndRow,
    bodyStartRow: bodyStartRow,
    tableEndRow: ws.rowCount,
    totalCols: totalCols,
    rowMeta: rowMeta
  });
  ws.pageSetup = {
    orientation: "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
    horizontalCentered: true
  };
  ws.pageMargins = {
    left: 0.25,
    right: 0.25,
    top: 0.35,
    bottom: 0.35,
    header: 0.1,
    footer: 0.1
  };
}

function styleAccountWorksheet(ws, info) {
  var totalCols = info.totalCols;
  if (!totalCols) return;
  var paymentDateCol = totalCols - 2;
  var paymentSumCol = totalCols - 1;
  var debtCol = totalCols;
  ws.getColumn(1).width = 18;
  for (var col = 2; col <= totalCols - 3; col++) ws.getColumn(col).width = 11;
  ws.getColumn(paymentDateCol).width = 10;
  ws.getColumn(paymentSumCol).width = 11;
  ws.getColumn(debtCol).width = 12;

  for (var rowNumber = info.tableStartRow; rowNumber <= info.tableEndRow; rowNumber++) {
    var row = ws.getRow(rowNumber);
    row.eachCell({ includeEmpty: true }, function (cell, colNumber) {
      if (colNumber > totalCols) return;
      cell.border = {
        top: { style: "thin", color: { argb: "FFD9D9D9" } },
        left: { style: "thin", color: { argb: "FFD9D9D9" } },
        bottom: { style: "thin", color: { argb: "FFD9D9D9" } },
        right: { style: "thin", color: { argb: "FFD9D9D9" } }
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber === 1 ? "left" : "right",
        wrapText: true
      };
      if (typeof cell.value === "number") {
        cell.numFmt = '#,##0.00';
      } else if (cell.value instanceof Date) {
        cell.numFmt = "dd.mm.yyyy";
        cell.alignment.horizontal = "center";
      }
    });
  }

  for (var headerRow = info.headerStartRow; headerRow <= info.headerEndRow; headerRow++) {
    ws.getRow(headerRow).eachCell({ includeEmpty: true }, function (cell, colNumber) {
      if (colNumber > totalCols) return;
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEAF2F8" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true, shrinkToFit: false };
    });
  }

  (info.rowMeta || []).forEach(function (meta) {
    var row = ws.getRow(meta.rowNumber);
    if (meta.kind === "opening" || meta.kind === "total") {
      row.eachCell({ includeEmpty: true }, function (cell, colNumber) {
        if (colNumber > totalCols) return;
        cell.font = { bold: true };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: meta.kind === "opening" ? "FFFFF3CD" : "FFEDEDED" } };
      });
    }
    var paymentSumCell = row.getCell(paymentSumCol);
    if (paymentSumCell.value !== null && paymentSumCell.value !== undefined && paymentSumCell.value !== "") {
      paymentSumCell.font = Object.assign({}, paymentSumCell.font || {}, { bold: true });
      paymentSumCell.numFmt = '#,##0.00';
    }
    var debtCell = row.getCell(debtCol);
    if (
      debtCell.value !== null &&
      debtCell.value !== undefined &&
      debtCell.value !== "" &&
      typeof debtCell.value === "number" &&
      debtCell.value > 0
    ) {
      debtCell.font = Object.assign({}, debtCell.font || {}, { bold: true, size: 11 });
    }
  });

  autoFitAccountColumns(ws, info);
  autoFitAccountRowHeights(ws, info);
}

function accountCellDisplayLength(cell) {
  if (!cell || cell.value === null || cell.value === undefined) return 0;
  if (cell.value instanceof Date) return 10;
  if (typeof cell.value === "number") {
    var abs = Math.abs(cell.value);
    var intLen = String(Math.floor(abs)).length;
    var groupSpaces = Math.max(0, Math.floor((intLen - 1) / 3));
    return intLen + groupSpaces + 3 + (cell.value < 0 ? 1 : 0);
  }
  return String(cell.text || cell.value || "").replace(/\s+/g, " ").trim().length;
}

function autoFitAccountColumns(ws, info) {
  var totalCols = info.totalCols;
  var maxLens = Array(totalCols + 1).fill(0);
  var metaByRow = {};
  (info.rowMeta || []).forEach(function (meta) {
    metaByRow[meta.rowNumber] = meta.kind;
  });

  for (var rowNumber = info.bodyStartRow; rowNumber <= info.tableEndRow; rowNumber++) {
    var kind = metaByRow[rowNumber] || "";
    var row = ws.getRow(rowNumber);
    row.eachCell({ includeEmpty: true }, function (cell, colNumber) {
      if (colNumber > totalCols) return;
      if ((kind === "opening" || kind === "total") && cell.isMerged && colNumber === 1) return;
      maxLens[colNumber] = Math.max(maxLens[colNumber], accountCellDisplayLength(cell));
    });
  }

  for (var col = 1; col <= totalCols; col++) {
    var minWidth = col === 1 ? 14 : 8;
    var maxWidth = col === 1 ? 21 : 12;
    if (col === totalCols - 2) {
      minWidth = 10;
      maxWidth = 11;
    }
    if (col === totalCols - 1 || col === totalCols) {
      minWidth = 10;
      maxWidth = 12;
    }
    var width = Math.min(maxWidth, Math.max(minWidth, maxLens[col] + 2));
    ws.getColumn(col).width = width;
  }
}

function estimateAccountCellLines(cell, width) {
  if (!cell || cell.value === null || cell.value === undefined) return 1;
  var text = cell.value instanceof Date
    ? "00.00.0000"
    : String(cell.text || cell.value || "");
  var hardLines = text.split(/\r?\n/);
  var usableWidth = Math.max(4, Number(width) || 10);
  return hardLines.reduce(function (sum, line) {
    var len = String(line || "").trim().length;
    return sum + Math.max(1, Math.ceil(len / usableWidth));
  }, 0);
}

function autoFitAccountRowHeights(ws, info) {
  for (var rowNumber = info.tableStartRow; rowNumber <= info.tableEndRow; rowNumber++) {
    var row = ws.getRow(rowNumber);
    var maxLines = 1;
    row.eachCell({ includeEmpty: false }, function (cell, colNumber) {
      if (colNumber > info.totalCols) return;
      if (cell.isMerged && cell.master && cell.address !== cell.master.address) return;
      var width = ws.getColumn(colNumber).width || 10;
      maxLines = Math.max(maxLines, estimateAccountCellLines(cell, width));
    });
    var firstCellText = String(row.getCell(1).text || row.getCell(1).value || "");
    if (firstCellText.indexOf("Нараховано за рік") !== -1) {
      maxLines = Math.max(maxLines, 2);
    }
    var baseHeight = rowNumber >= info.headerStartRow && rowNumber <= info.headerEndRow ? 15 : 14;
    row.height = Math.min(72, Math.max(baseHeight, maxLines * 15));
  }
}

function handleRows(tableCopy, ws) {
  var tbody = tableCopy.querySelector("tbody");
  if (tbody) {
  var keepFirstColumnAsText = tableCopy.id === "main" && getParam("actionCode") === "accounts";
  var rows = Array.from(tbody.querySelectorAll("tr")).filter(row =>
    row.dataset.hiddenByFilter !== "1" &&
    !row.classList.contains("tarif-note-row") &&
    !row.querySelector(".tarif-note-line")
  );


    var colorIndex = 0; // Индекс для смены цветов
    var colors = [
      "FFFF99",
      "99FF99",
      "99CCFF",
      "FF9999",
      "CC99FF",
      "FFCC99",
      "CCCCCC"
    ]; // Набор цветов
    var rowIndex = 0;
    rows.forEach(function (row) {
      if (row.classList.contains("list-group-row")) {
        var groupRow = ws.addRow([row.textContent.trim()]);
        ws.mergeCells(groupRow.number, 1, groupRow.number, tableCopy.tHead.rows[0].cells.length);
        return;
      }
      var rowData = []; // Данные текущей строки
      var nextRowDataArray = []; // Данные всех следующих строк .paysubtable

      // Перебираем все ячейки в строке
      var cells = Array.from(row.querySelectorAll("td"));
      cells.forEach(function (cell, cellIndex) {
        var paysubtable = cell.querySelector(".paysubtable"); // Находим .paysubtable в ячейке

        if (paysubtable) {
          var nestedRows = paysubtable.querySelectorAll("tr");
          if (nestedRows.length > 0) {
            // Добавляем первую строку вложенной таблицы в текущую строку
            var firstNestedRow = nestedRows[0];
            var firstNestedCells = firstNestedRow.querySelectorAll("td");
            rowData.push((firstNestedCells[0].dataset.paymentDate || firstNestedCells[0].innerText || "").trim());
            rowData.push(firstNestedCells[1].innerText.trim());

            // Запоминаем индекс столбца, куда вставили значение
            var paySubtableDateColumnIndex = rowData.length - 2;
            var paySubtableSumColumnIndex = rowData.length - 1;

            // Обрабатываем все строки кроме первой
            nestedRows.forEach(function (nestedRow, nestedRowIndex) {
              if (nestedRowIndex > 0) {
                var nestedCells = nestedRow.querySelectorAll("td");
                var nextRowData = Array(rowData.length).fill(null); // Заполняем пустыми ячейками
                nextRowData[paySubtableDateColumnIndex] =
                  (nestedCells[0].dataset.paymentDate || nestedCells[0].innerText || "").trim();
                nextRowData[paySubtableSumColumnIndex] =
                  nestedCells[1].innerText.trim();
                nextRowDataArray.push(nextRowData);
              }
            });
          }
        } else if (cell.classList.contains("payment-cell")) {
          rowData.push(null);
          rowData.push(null);
        } else {
          if (cell.closest(".paysubtable") == null) {
            if (cell.dataset.listNumber !== undefined) {
              rowData.push({ value: Number(cell.dataset.listNumber), asNumber: true });
            } else if (cell.dataset.excelText) {
              rowData.push({ value: cell.dataset.excelText, asText: true });
            } else {
              rowData.push(cell.innerText.trim());
            }
          }
        }
      });
      if (rowData.length) {
        // Обрабатываем основную строку
        var excelRow = rowData.map(function (cell, index) {
          if (cell && typeof cell === "object" && cell.asNumber) return cell.value;
          if (cell && typeof cell === "object" && cell.asText) return String(cell.value || "");
          return keepFirstColumnAsText && index === 0 ? (cell == null ? null : String(cell)) : parseCellValue2(cell);
        });
        var addedRow = ws.addRow(excelRow);
        rowData.forEach(function (cell, index) {
          if (cell && typeof cell === "object" && cell.asText && String(cell.value || "").indexOf("\n") !== -1) {
            addedRow.getCell(index + 1).alignment = { wrapText: true, vertical: "middle" };
          }
        });
        rowIndex++;

        // Обрабатываем все строки из nextRowDataArray
        nextRowDataArray.forEach(function (nextRowData) {
          var excelNextRowData = nextRowData.map(function (cell, index) {
            if (cell && typeof cell === "object" && cell.asText) return String(cell.value || "");
            return keepFirstColumnAsText && index === 0 ? (cell == null ? null : String(cell)) : parseCellValue2(cell);
          });
          var addedNextRow = ws.addRow(excelNextRowData);
          nextRowData.forEach(function (cell, index) {
            if (cell && typeof cell === "object" && cell.asText && String(cell.value || "").indexOf("\n") !== -1) {
              addedNextRow.getCell(index + 1).alignment = { wrapText: true, vertical: "middle" };
            }
          });
          rowIndex++;
        });
      }
    });
  }
}
function parseCellValue1(value) {
  if (value === null || value === undefined) return "";
  var rawValue = String(value).replace(/\u00A0/g, " ").trim();
  var compactValue = rawValue.replace(/[\s\u00A0\u202F]/g, "");
  var isDashOnly = rawValue === "-" || rawValue === "–" || rawValue === "—";
  var isZeroLike = /^[-+]?0+(?:[.,]0+)?$/.test(compactValue);
  if (rawValue === "" || isDashOnly || isZeroLike) return "";

  // Если значение является числом и не равно 0, пропускаем дальнейшую обработку
  if (typeof value === "number") {
    return value.toString().replace(".", ","); // Заменяем точку на запятую для чисел
  }

  // Проверяем, является ли значение числом (и не 0) для строковых значений
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)) {
    return value.replace(".", ","); // Заменяем точку на запятую только для чисел
  }

  // Проверка, является ли значение валидной датой
  var trimmedValue = rawValue;
  var date = new Date(trimmedValue);

  // Проверка на валидную дату
  if (!isNaN(date.getTime()) && isNaN(parseFloat(trimmedValue))) {
    var currentYear = new Date().getFullYear();
    var minYear = 2000;
    var maxYear = currentYear + 10;

    // Проверяем, что год в пределах от 2000 до текущего года + 10
    if (date.getUTCFullYear() >= minYear && date.getUTCFullYear() <= maxYear) {
      // Преобразуем в UTC и форматируем в DD.MM.YYYY
      var day = String(date.getUTCDate()).padStart(2, "0"); // Делаем день двузначным
      var month = String(date.getUTCMonth() + 1).padStart(2, "0"); // Месяцы начинаются с 0, поэтому +1
      var year = date.getUTCFullYear();

      // Возвращаем дату в формате DD.MM.YYYY
      return `${day}.${month}.${year}`;
    }
  }

  // Если не дата или дата вне диапазона, возвращаем исходное значение
  return value;
}


// ===================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =====================
function isMobile() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}




 function nocache(url) {
    return url + (url.includes("?") ? "&" : "?") + "t=" + Date.now();
}

async function loadHomeRoles() {
  // 1. Текущий пользователь
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) {
    console.error('User not authorized');
    return null;
  }

  // 2. Запрос только из user_homes
  const { data, error } = await client
    .from('user_homes')
    .select('home_code, role')
    .eq('user_id', user.id);

  if (error) {
    console.error('Failed to load user_homes:', error);
    return null;
  }

  // 3. Преобразование в объект { home_code: role }
  const homeRoles = {};

  for (const row of data) {
    homeRoles[row.home_code] = row.role;
  }

  return homeRoles;
}




function captureAndCopyOld() {
  console.log("Начинаем выполнение captureAndCopy");

  const mainContainer = document.getElementById("maincontainer");
  if (!mainContainer) {
    console.warn("maincontainer не найден");
    return;
  }

  // === ищем видимую таблицу ===
  const tables = Array.from(
    mainContainer.querySelectorAll("#banktable, #paytable, .main, #main")
  ).filter(el => {
    let cur = el;
    while (cur) {
      const cs = window.getComputedStyle(cur);
      if (
        cs.display === "none" ||
        cs.visibility === "hidden" ||
        cs.opacity === "0"
      ) {
        return false;
      }
      cur = cur.parentElement;
    }
    return true;
  });

  if (!tables.length) {
    console.warn("Нет таблиц для обработки");
    showMessage("Нет таблиц для обработки","warn")
    return;
  }

  const originalTable = tables[0];
  console.log("Найдена основная таблица", originalTable);

  // =========================================================
  // 1. СОЗДАЁМ ИЗОЛИРОВАННЫЙ WRAPPER (вне экрана)
  // =========================================================
  const wrapper = document.createElement("div");
  wrapper.style.position = "absolute";
  wrapper.style.left = "-100000px";
  wrapper.style.top = "-100000px";
  wrapper.style.background = "#fff";
  wrapper.style.margin = "0";
  wrapper.style.padding = "0";
  wrapper.style.display = "inline-block";

  // =========================================================
  // 2. ДОБАВЛЯЕМ ЗАГОЛОВОК (адрес + квартира + ФИО)
  // =========================================================
  if (getParam("actionCode") === "accounts") {
    const address = document.getElementById("adr")?.innerText || "";
    const sel = document.getElementById("number");
    const apartment =
      sel?.options?.[sel.selectedIndex]?.text || "";
    const fio = document.getElementById("fio")?.innerText || "";

    const title = document.createElement("div");
    title.textContent = `${address} ${apartment}, ${fio}`;
    title.style.fontWeight = "600";
    title.style.fontSize = "16px";
    title.style.margin = "0 0 6px 0";
    title.style.padding = "0";

    wrapper.appendChild(title);

    // временно скрываем label в оригинале
    document.querySelectorAll("label").forEach(l => {
      l.style.display = "none";
    });
  }

  // =========================================================
  // 3. КЛОНИРУЕМ ТАБЛИЦУ
  // =========================================================
const clone = originalTable.cloneNode(true);

// --- убираем sticky у THEAD ---
const thead = clone.querySelector("thead");
const tbody = clone.querySelector("tbody");

if (thead) {
  thead.style.display = "table-header-group";
  thead.style.position = "static";
  thead.style.top = "auto";

  thead.querySelectorAll("*").forEach(el => {
    el.style.position = "static";
    el.style.top = "auto";
  });
}

if (tbody) {
  tbody.style.display = "table-row-group";
}

// =========================================================
// УДАЛЯЕМ tr.grey И СОХРАНЯЕМ ЕГО
// =========================================================
let greyRow = null;

if (tbody) {
  const foundGrey = tbody.querySelector("tr.grey");
  if (foundGrey) {
    greyRow = foundGrey;   // сохраняем ссылку
    foundGrey.remove();   // удаляем из таблицы
  }
}


// =========================================================
// 4. НОРМАЛИЗАЦИЯ ИТОГОВ
//    переносим в tfoot ТОЛЬКО если итоги реально внизу
// =========================================================
const cloneTbody = clone.querySelector("tbody");

if (cloneTbody) {
  const rows = Array.from(cloneTbody.children);

  // индекс первой строки itog
  const firstItogIndex = rows.findIndex(r =>
    r.classList.contains("itog")
  );

  if (firstItogIndex !== -1) {
    // есть ли строки данных после итогов
    const hasRowsAfterItog = rows
      .slice(firstItogIndex + 1)
      .some(r => !r.classList.contains("itog"));

    // переносим ТОЛЬКО если итоги в самом низу
    if (!hasRowsAfterItog) {
      let cloneTfoot = clone.querySelector("tfoot");
      if (!cloneTfoot) {
        cloneTfoot = document.createElement("tfoot");
        clone.appendChild(cloneTfoot);
      }

      rows
        .slice(firstItogIndex)
        .forEach(tr => cloneTfoot.appendChild(tr));
    }
  }
}



  // =========================================================
  // 5. FLATTEN ROWSPAN В TFOOT (html2canvas)
  // =========================================================
  const tfoot = clone.querySelector("tfoot");

  if (tfoot) {
    const rows = Array.from(tfoot.querySelectorAll("tr"));

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const cells = Array.from(row.children);

      cells.forEach((cell, idx) => {
        const rs = parseInt(cell.getAttribute("rowspan") || "1", 10);
        if (rs > 1) {
          cell.removeAttribute("rowspan");

          for (let k = 1; k < rs; k++) {
            const target = rows[r + k];
            if (!target) continue;

            const filler = document.createElement("td");
            filler.innerHTML = "&nbsp;";
            filler.style.border = cell.style.border;
            filler.style.padding = cell.style.padding;
            filler.style.textAlign = cell.style.textAlign;

            target.insertBefore(
              filler,
              target.children[idx] || null
            );
          }
        }
      });
    }
  }

// =========================================================
// ЕСЛИ ЕСТЬ greyRow — ДОБАВЛЯЕМ ЕЁ В ОТДЕЛЬНУЮ ТАБЛИЦУ
// =========================================================

 
  // =========================================================
  // 6. ФИКСИРУЕМ ШИРИНУ
  // =========================================================
  clone.style.width = originalTable.scrollWidth + "px";
  clone.style.maxWidth = "none";
  clone.style.margin = "0";
  clone.style.padding = "0";
  wrapper.appendChild(clone);


if (greyRow) {
const columnWidths = extractColumnWidths(clone);

if (columnWidths.length) {
  const cg = buildColGroup(columnWidths);
  clone.insertBefore(cg, clone.firstChild);
}

function extractColumnWidths(table) {
  const row =
    table.querySelector("tbody tr:not(.itog):not(.balance-info)");

  if (!row) return [];

  return Array.from(row.children).map(td =>
    td.getBoundingClientRect().width
  );
}

function buildColGroup(widths) {
  const colgroup = document.createElement("colgroup");

  widths.forEach(w => {
    const col = document.createElement("col");
    col.style.width = w + "px";
    colgroup.appendChild(col);
  });

  return colgroup;
}

 const greyTable = document.createElement("table");
  const greyTbody = document.createElement("tbody");

  greyTbody.appendChild(greyRow);
  greyTable.appendChild(greyTbody);

  greyTable.style.width = clone.style.width;
  greyTable.style.maxWidth = "none";
  greyTable.style.borderCollapse = "collapse";
  greyTable.style.marginTop = "6px";


  // colgroup — тот же самый
  if (columnWidths.length) {
    const cg = buildColGroup(columnWidths);
    greyTable.insertBefore(cg, greyTable.firstChild);
  }

  wrapper.appendChild(greyTable);
 }



  document.body.appendChild(wrapper);

  // =========================================================
  // 7. КОПИРУЕМ СТИЛИ И ВЫРАВНИВАНИЯ
  // =========================================================
  applyBordersAndAlign(originalTable, clone);

  // =========================================================
  // 8. RENDER → CLIPBOARD
  // =========================================================
  html2canvas(wrapper, {
    backgroundColor: "#ffffff",
    scale: window.devicePixelRatio || 2
  }).then(canvas => {

    document.body.removeChild(wrapper);

    const canClipboard =
      navigator.clipboard && window.ClipboardItem;

    if (canClipboard) {
      canvas.toBlob(blob => {
        navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob })
        ]).then(() => {
          showMessage("Картинка скопирована\nДалее: клик правой кнопкой мыши — Вставить", "inf", 15000, { large: true });
        }).catch(err => {
          console.error("Clipboard error", err);
          fallbackDownload(canvas);
          showMessage("Не удалось скопировать, файл сохранён", "warn");
        });
      });
    } else {
      fallbackDownload(canvas);
      showMessage("Буфер обмена недоступен, файл сохранён", "warn");
    }

    // возвращаем label
    setTimeout(() => {
      document.querySelectorAll("label").forEach(l => {
        l.style.display = "";
      });
    }, 300);
  });

  // =========================================================
  // helpers
  // =========================================================




  function fallbackDownload(canvas) {
    const a = document.createElement("a");
    a.download = "screenshot.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
  }
}



function renderTableToCanvas() {
  if (getParam("actionCode") !== "accounts") return renderVisibleTableToCanvas();

  const container = document.getElementById("maincontainer");
  const year = Array.from(container.querySelectorAll(".year-table")).find(el => {
    for (let node = el; node; node = node.parentElement) {
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    }
    return true;
  });
  const target = year && (year.querySelector(".resident-desktop-history") || year.querySelector("table#main"));
  if (!target) return renderVisibleTableToCanvas();

  const address = document.getElementById("adr")?.innerText || "";
  const apartment = document.getElementById("number")?.value.trim() || "";
  const fio = document.getElementById("fio")?.innerText || "";

  return html2canvas(target, {
    scale: 2,
    backgroundColor: "#fff",
    useCORS: true,
    windowWidth: 1280,
    windowHeight: 900,
    scrollX: 0,
    scrollY: 0,
    onclone: (doc, clonedTarget) => {
      // Все изменения выполняются только в копии страницы для снимка.
      const host = doc.createElement("div");
      host.className = "box year-table";
      host.style.cssText = "display:block !important;visibility:visible !important;opacity:1 !important;position:absolute;left:0;top:0;width:1000px;height:auto;overflow:visible;background:#fff;padding:0;margin:0;";
      doc.body.appendChild(host);
      host.appendChild(clonedTarget);
      clonedTarget.style.setProperty("display", clonedTarget.tagName === "TABLE" ? "table" : "block", "important");
      clonedTarget.style.setProperty("width", "1000px", "important");
      clonedTarget.style.setProperty("max-width", "none", "important");
      clonedTarget.style.setProperty("margin", "0", "important");
      clonedTarget.style.setProperty("visibility", "visible", "important");
      clonedTarget.style.setProperty("opacity", "1", "important");
      // Закреплённая шапка при снимке перекрывает первые строки таблицы.
      clonedTarget.querySelectorAll("thead, thead *").forEach(el => {
        el.style.setProperty("position", "static", "important");
        el.style.setProperty("top", "auto", "important");
        el.style.setProperty("bottom", "auto", "important");
        el.style.setProperty("z-index", "auto", "important");
      });
      clonedTarget.querySelectorAll(".rhd-line-detail").forEach(el => { el.hidden = true; });
      clonedTarget.querySelectorAll(".rhd-detail-toggle").forEach(el => el.setAttribute("aria-expanded", "false"));

      const title = doc.createElement(clonedTarget.tagName === "TABLE" ? "caption" : "div");
      title.style.cssText = "caption-side:top;text-align:center;font-size:18px;font-weight:600;padding:8px 0 10px;line-height:1.3;";
      title.textContent = address + " " + apartment + ", " + fio;
      clonedTarget.insertBefore(title, clonedTarget.firstChild);
      if (clonedTarget.tagName === "TABLE") {
        clonedTarget.style.borderCollapse = "collapse";
        clonedTarget.querySelectorAll("td").forEach(td => {
          td.style.border = "2px solid black";
          td.style.padding = "4px";
        });
      }
    }
  });
}

function renderVisibleTableToCanvas() {
  return new Promise((resolve, reject) => {
    var mainContainer = document.getElementById("maincontainer");

    var tables = Array.from(
      mainContainer.querySelectorAll(
        ".year-table .mobile-history-cards, #banktable, #paytable, table#main, .main, #main"
      )
    ).filter(function (el) {
      while (el) {
        var style = window.getComputedStyle(el);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          style.opacity === "0"
        ) {
          return false;
        }
        el = el.parentElement;
      }
      return true;
    });

    if (tables.length === 0) {
      reject("Нет таблиц для обработки");
      return;
    }

    var mainTable = tables[0];

    if (mainTable.tagName === "TABLE") {
      applyBorders(mainTable);
    }

    if (mainTable.tagName === "TABLE") {
      mainTable.querySelectorAll("td[rowspan]").forEach(td => {
        td.style.position = "relative";
      });
    }

    // ===== временный caption / заголовок =====
    var tmpTitleNode = null;
    var monthCards = Array.from(mainTable.querySelectorAll("details.mobile-month-card"));
    var monthCardOpenStates = monthCards.map(function (card) { return !!card.open; });
    monthCards.forEach(function (card) { card.open = true; });
    var openedDetailBodies = Array.from(mainTable.querySelectorAll(".mobile-line-detail-body:not([hidden])"));
    openedDetailBodies.forEach(function (el) { el.setAttribute("hidden", ""); });
    var expandedDetailButtons = Array.from(mainTable.querySelectorAll(".mobile-line-detail-toggle[aria-expanded='true']"));
    expandedDetailButtons.forEach(function (btn) { btn.setAttribute("aria-expanded", "false"); });
    if (getParam("actionCode") == "accounts") {
      var address = document.getElementById("adr")?.innerText || "";
      var selectElement = document.getElementById("number");
      var apartmentNumber = selectElement ? selectElement.value.trim() : "";
      var fio = document.getElementById("fio")?.innerText || "";

      if (mainTable.tagName === "TABLE") {
        var caption = document.createElement("caption");
        caption.className = "tmp";
        caption.style.captionSide = "top";
        caption.style.textAlign = "center";
        caption.style.fontSize = "18px";
        caption.style.fontWeight = "600";
        caption.style.padding = "8px 0 10px";
        caption.style.lineHeight = "1.3";
        caption.innerText = address + " " + apartmentNumber + ", " + fio;
        mainTable.insertBefore(caption, mainTable.firstChild);
        tmpTitleNode = caption;
      } else {
        var header = document.createElement("div");
        header.className = "tmp";
        header.style.textAlign = "center";
        header.style.fontSize = "18px";
        header.style.fontWeight = "600";
        header.style.padding = "8px 0 10px";
        header.style.lineHeight = "1.3";
        header.innerText = address + " " + apartmentNumber + ", " + fio;
        mainTable.insertBefore(header, mainTable.firstChild);
        tmpTitleNode = header;
      }
    }

    html2canvas(mainTable, {
      scale: 2,
      backgroundColor: "#fff",
      useCORS: true
    }).then(canvas => {

console.log(
    "canvas px:",
    canvas.width,
    canvas.height,
    "CSS size:",
    canvas.style.width,
    canvas.style.height,
    "dpr:",
    window.devicePixelRatio
  );


      // очистка временных элементов
      if (tmpTitleNode && tmpTitleNode.parentNode) {
        tmpTitleNode.parentNode.removeChild(tmpTitleNode);
      }
      monthCards.forEach(function (card, idx) { card.open = monthCardOpenStates[idx]; });
      openedDetailBodies.forEach(function (el) { el.removeAttribute("hidden"); });
      expandedDetailButtons.forEach(function (btn) { btn.setAttribute("aria-expanded", "true"); });
      resolve(canvas);
    }).catch(err => {
      if (tmpTitleNode && tmpTitleNode.parentNode) {
        tmpTitleNode.parentNode.removeChild(tmpTitleNode);
      }
      monthCards.forEach(function (card, idx) { card.open = monthCardOpenStates[idx]; });
      openedDetailBodies.forEach(function (el) { el.removeAttribute("hidden"); });
      expandedDetailButtons.forEach(function (btn) { btn.setAttribute("aria-expanded", "true"); });
      reject(err);
    });
  });

function applyBorders(table) {
  // Устанавливаем стили для таблицы
  table.style.borderCollapse = "collapse";
  table.style.borderSpacing = "0";

  // Устанавливаем границы для всех ячеек
  table.querySelectorAll("td").forEach((td, index) => {
    td.style.border = "2px solid black";
    td.style.padding = "4px";

    // Если внутри есть вложенная таблица — просто логируем
    if (td.querySelector("table")) {
      console.log(
        `TD[${index}]: содержит вложенную таблицу, граница не применяется к вложенной`
      );
    }
  });
}

}
function canvasPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (!canvas.width || !canvas.height) {
      reject(new Error("Не вдалося створити зображення таблиці: порожній знімок"));
      return;
    }
    canvas.toBlob(blob => {
      if (!blob || !blob.size) reject(new Error("Не вдалося створити PNG таблиці"));
      else resolve(blob);
    }, "image/png");
  });
}

function captureAndCopy() {
  const canvasPromise = renderTableToCanvas();
  const blobPromise = canvasPromise.then(canvasPngBlob);
  if (!navigator.clipboard || !window.ClipboardItem) {
    blobPromise.then(() => canvasPromise).then(canvas => {
      fallbackDownload(canvas);
      showMessage("Буфер обмена недоступен, файл сохранён", "warn");
    }).catch(err => showMessage(String(err), "warn"));
    return;
  }
  // Запрашиваем запись сразу в обработчике клика, пока действует разрешение касания.
  try {
    navigator.clipboard.write([
      new ClipboardItem({ "image/png": blobPromise })
    ]).then(() => {
      showMessage("Картинка скопирована\nДалее: клик правой кнопкой мыши — Вставить", "inf", 15000, { large: true });
    }).catch(async err => {
      console.warn(err);
      try {
        await blobPromise;
        fallbackDownload(await canvasPromise);
        showMessage("Не удалось скопировать, файл сохранён", "warn");
      } catch (renderError) {
        showMessage(String(renderError), "warn");
      }
    });
  } catch (err) {
    blobPromise.then(() => canvasPromise).then(canvas => {
      fallbackDownload(canvas);
      showMessage("Не удалось скопировать, файл сохранён", "warn");
    }).catch(renderError => showMessage(String(renderError), "warn"));
  }
}
function captureAndShare() {
  if (!isMobile() || !navigator.share || !navigator.canShare) {
    captureAndCopy();
    return;
  }

  renderTableToCanvas()
    .then(canvasPngBlob)
    .then(async blob => {
        var file = new File([blob], "table.png", { type: "image/png" });

        if (!navigator.canShare({ files: [file] })) {
          fallbackDownload(await renderTableToCanvas());
          return;
        }

        try {
          await navigator.share({
            title: "Таблица",
            text: "Скриншот таблицы",
            files: [file]
          });
        } catch (e) {
          console.warn("Share cancelled", e);
        }
    })
    .catch(err => {
      console.warn(err);
      showMessage(err, "warn");
    });
}
function fallbackDownload(canvas) {
  var link = document.createElement("a");
  link.download = "screenshot.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function analyzeTypicalApartments(debug = false) {

  function median(arr) {
    const a = arr.slice().sort((x, y) => x - y);
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function quantile(arr, q) {
    const a = arr.slice().sort((x, y) => x - y);
    const pos = (a.length - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    return a[base + 1] !== undefined
      ? a[base] + rest * (a[base + 1] - a[base])
      : a[base];
  }

  function avg(arr) {
    return arr.reduce((s, v) => s + v, 0) / arr.length;
  }

  // 1. Сбор площадей
  const areas = Object.values(ls)
    .map(o => o.pl)
    .filter(v => typeof v === 'number' && v > 0)
    .sort((a, b) => a - b);

  if (areas.length < 5) {
    if (debug) {
      console.warn('Недостаточно данных для анализа');
    }
    return { types: [], outliers: [] };
  }

  // 2. Разницы между соседними значениями
  const diffs = [];
  for (let i = 1; i < areas.length; i++) {
    diffs.push(areas[i] - areas[i - 1]);
  }

  // 3. Адаптивный допуск (режим "комнатность")
  const q1 = quantile(diffs, 0.25);
  const q3 = quantile(diffs, 0.75);
  const iqr = q3 - q1;

  const medianArea = median(areas);
  const minThreshold = medianArea * 0.035;

  const THRESHOLD = Math.max(iqr * 3, minThreshold);

  // 4. Кластеризация
  const clusters = [];
  let current = [areas[0]];

  for (let i = 1; i < areas.length; i++) {
    if (areas[i] - areas[i - 1] <= THRESHOLD) {
      current.push(areas[i]);
    } else {
      clusters.push(current);
      current = [areas[i]];
    }
  }
  clusters.push(current);

  // 5. Отсев нетиповых
  const MIN_CLUSTER_SIZE = Math.max(3, Math.round(areas.length * 0.05));

  const typical = clusters.filter(c => c.length >= MIN_CLUSTER_SIZE);
  const outliers = clusters.filter(c => c.length < MIN_CLUSTER_SIZE);

  // 6. Формирование результата
  const types = typical.map((c, i) => ({
    type: i + 1,
    count: c.length,
    avg: +avg(c).toFixed(2),
    min: +c[0].toFixed(2),
    max: +c[c.length - 1].toFixed(2)
  }));

  // 7. Debug-вывод
  if (debug) {
    console.group('Анализ типовых квартир по площади');

    console.log('Всего квартир:', areas.length);
    console.log('Автоматический допуск (м²):', THRESHOLD.toFixed(2));
    console.log('Минимальный размер типового кластера:', MIN_CLUSTER_SIZE);

    console.group('Типовые квартиры');
    types.forEach(t => {
      console.log(
        `Тип ${t.type}:`,
        `квартир = ${t.count},`,
        `средняя = ${t.avg} м²,`,
        `диапазон = ${t.min} – ${t.max}`
      );
    });
    console.groupEnd();

    if (outliers.length) {
      console.group('Нетиповые / выбросы');
      outliers.forEach(c => {
        console.log(
          `квартир = ${c.length},`,
          `площади =`, c.map(v => v.toFixed(2)).join(', ')
        );
      });
      console.groupEnd();
    }

    console.groupEnd();
  }

  return {
    types,
    outliers
  };
}

// ===================== Общий выбор нескольких домов =====================
function multiHomePickerEscapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function multiHomePickerSortedHomes(list) {
  return Array.isArray(list)
    ? list.slice().sort((a, b) => String(a.name || a.code).localeCompare(String(b.name || b.code), "uk"))
    : [];
}

function multiHomePickerLabel(homesList, selectedCodes, allSelected, placeholder, allLabel) {
  const homeList = multiHomePickerSortedHomes(homesList);
  if (allSelected) return allLabel || "(Всі)";
  const selected = new Set((selectedCodes || []).map(String));
  const names = homeList.filter(h => selected.has(String(h.code))).map(h => h.name || h.code);
  if (names.length === 1) return names[0];
  if (names.length > 1) return `${names.length} буд.`;
  return placeholder || "Оберіть будинок…";
}

function renderMultiHomePicker(options) {
  const opts = options || {};
  const homeList = multiHomePickerSortedHomes(opts.homes);
  if (homeList.length <= 1) return "";
  const id = opts.id || "home-picker";
  const label = multiHomePickerLabel(homeList, opts.selectedCodes, opts.allSelected, opts.placeholder, opts.allLabel);
  return `
    <div class="gr-field gr-home-field">
      <label>${multiHomePickerEscapeHtml(opts.label || "Будинки")}</label>
      <div class="gr-combo mhp-combo" id="${multiHomePickerEscapeHtml(id)}">
        <button type="button" class="gr-combo-toggle mhp-toggle" id="${multiHomePickerEscapeHtml(id)}-toggle">${multiHomePickerEscapeHtml(label)}</button>
        <div class="gr-combo-panel mhp-panel" id="${multiHomePickerEscapeHtml(id)}-panel" hidden>
          <input type="search" class="gr-combo-search mhp-search" id="${multiHomePickerEscapeHtml(id)}-search" placeholder="${multiHomePickerEscapeHtml(opts.searchPlaceholder || "Пошук будинку…")}" autocomplete="off">
          <div class="gr-combo-list mhp-list" id="${multiHomePickerEscapeHtml(id)}-list"></div>
        </div>
      </div>
    </div>
  `;
}

function bindMultiHomePicker(options) {
  const opts = options || {};
  const id = opts.id || "home-picker";
  const combo = document.getElementById(id);
  if (!combo) return;
  const toggle = document.getElementById(`${id}-toggle`);
  const panel = document.getElementById(`${id}-panel`);
  const search = document.getElementById(`${id}-search`);
  const listEl = document.getElementById(`${id}-list`);
  if (!toggle || !panel || !search || !listEl) return;

  const getHomes = () => multiHomePickerSortedHomes(typeof opts.getHomes === "function" ? opts.getHomes() : opts.homes);
  const getSelection = () => {
    const value = typeof opts.getSelection === "function" ? opts.getSelection() : {};
    return {
      selectedCodes: (value.selectedCodes || []).map(String),
      allSelected: !!value.allSelected
    };
  };
  const setSelection = (selectedCodes, allSelected) => {
    if (typeof opts.setSelection === "function") opts.setSelection(selectedCodes, allSelected);
    if (typeof opts.onChange === "function") opts.onChange(selectedCodes, allSelected);
  };

  function wildcardSearchRegex(pattern) {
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

  function matchesWildcardSearch(value, pattern) {
    const re = wildcardSearchRegex(pattern);
    return !re || re.test(String(value || ""));
  }

  function fill(filterText) {
    const q = String(filterText || "").trim();
    const selection = getSelection();
    const selected = new Set(selection.selectedCodes.map(String));
    const visibleHomes = getHomes().filter(h => !q || matchesWildcardSearch([h.name, h.code, h.address].join(" "), q));
    const allChecked = selection.allSelected;
    const items = [
      { code: "__ALL__", name: opts.allLabel || "(Всі)", checked: allChecked }
    ].concat(visibleHomes.map(h => ({
      code: h.code,
      name: h.name || h.code,
      checked: !allChecked && selected.has(String(h.code))
    })));
    listEl.innerHTML = items.map(item => `
      <label class="gr-combo-item">
        <input type="checkbox" data-mhp-code="${multiHomePickerEscapeHtml(item.code)}" ${item.checked ? "checked" : ""}>
        <span>${multiHomePickerEscapeHtml(item.name)}</span>
      </label>
    `).join("");
  }

  function syncLabel() {
    const selection = getSelection();
    toggle.textContent = multiHomePickerLabel(getHomes(), selection.selectedCodes, selection.allSelected, opts.placeholder, opts.allLabel);
  }

  toggle.addEventListener("click", function (event) {
    event.stopPropagation();
    const open = panel.hasAttribute("hidden");
    if (open) {
      panel.removeAttribute("hidden");
      fill(search.value);
      search.focus();
    } else {
      panel.setAttribute("hidden", "");
    }
  });

  panel.addEventListener("click", event => event.stopPropagation());
  search.addEventListener("input", () => fill(search.value));

  listEl.addEventListener("change", function (event) {
    const input = event.target.closest("input[data-mhp-code]");
    if (!input) return;
    const code = input.getAttribute("data-mhp-code");
    const homeList = getHomes();
    if (code === "__ALL__") {
      setSelection(input.checked ? homeList.map(h => String(h.code)) : [], !!input.checked);
    } else {
      const selection = getSelection();
      const selected = new Set(selection.allSelected ? homeList.map(h => String(h.code)) : selection.selectedCodes);
      if (input.checked) selected.add(String(code));
      else selected.delete(String(code));
      const selectedCodes = Array.from(selected);
      setSelection(selectedCodes, selectedCodes.length === homeList.length);
    }
    fill(search.value);
    syncLabel();
  });

  document.addEventListener("click", function onDocClick(event) {
    if (!document.getElementById(id)) {
      document.removeEventListener("click", onDocClick);
      return;
    }
    if (!event.target.closest(`#${CSS.escape(id)}`)) panel.setAttribute("hidden", "");
  });

  fill("");
  syncLabel();
}

