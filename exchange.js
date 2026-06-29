const EXCHANGE_KEY_STORAGE = "korea-exim-exchange-api-key-v1";

const exchangeApiKey = document.getElementById("exchangeApiKey");
const saveExchangeKeyBtn = document.getElementById("saveExchangeKeyBtn");
const clearExchangeKeyBtn = document.getElementById("clearExchangeKeyBtn");
const exchangeKeyStatus = document.getElementById("exchangeKeyStatus");
const exchangeBaseDate = document.getElementById("exchangeBaseDate");
const exchangeCompareDate = document.getElementById("exchangeCompareDate");
const exchangeCurrency = document.getElementById("exchangeCurrency");
const exchangeDirection = document.getElementById("exchangeDirection");
const exchangeAmount = document.getElementById("exchangeAmount");
const calculateExchangeBtn = document.getElementById("calculateExchangeBtn");
const exchangeBaseResult = document.getElementById("exchangeBaseResult");
const exchangeCompareResult = document.getElementById("exchangeCompareResult");
const exchangeDiffResult = document.getElementById("exchangeDiffResult");
const exchangeBaseRate = document.getElementById("exchangeBaseRate");
const exchangeCompareRate = document.getElementById("exchangeCompareRate");
const exchangeDiffRate = document.getElementById("exchangeDiffRate");
const exchangeTableBody = document.getElementById("exchangeTableBody");
const exchangeStatus = document.getElementById("exchangeStatus");

const exchangeCurrencyMeta = {
  USD: { label: "달러", units: ["USD"], symbol: "USD" },
  JPY: { label: "엔화", units: ["JPY(100)", "JPY"], symbol: "JPY" },
  CNY: { label: "위안화", units: ["CNH", "CNY"], symbol: "CNY" },
  EUR: { label: "유로", units: ["EUR"], symbol: "EUR" }
};

function initExchangeApp() {
  const savedKey = localStorage.getItem(EXCHANGE_KEY_STORAGE) || "";
  exchangeApiKey.value = savedKey;
  updateExchangeKeyStatus();

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  exchangeBaseDate.value = toExchangeDateInput(yesterday);
  exchangeCompareDate.value = toExchangeDateInput(today);

  saveExchangeKeyBtn.addEventListener("click", saveExchangeApiKey);
  clearExchangeKeyBtn.addEventListener("click", clearExchangeApiKey);
  calculateExchangeBtn.addEventListener("click", calculateExchange);
}

function toExchangeDateInput(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toExchangeApiDate(value) {
  return String(value || "").replaceAll("-", "");
}

function saveExchangeApiKey() {
  const key = exchangeApiKey.value.trim();
  if (!key) {
    setExchangeStatus("API Key를 입력해주세요.", true);
    return;
  }

  localStorage.setItem(EXCHANGE_KEY_STORAGE, key);
  updateExchangeKeyStatus();
  setExchangeStatus("API Key를 브라우저 LocalStorage에 저장했습니다.");
}

function clearExchangeApiKey() {
  localStorage.removeItem(EXCHANGE_KEY_STORAGE);
  exchangeApiKey.value = "";
  updateExchangeKeyStatus();
  setExchangeStatus("저장된 API Key를 삭제했습니다.");
}

function updateExchangeKeyStatus() {
  const hasKey = Boolean(localStorage.getItem(EXCHANGE_KEY_STORAGE) || exchangeApiKey.value.trim());
  exchangeKeyStatus.textContent = hasKey ? "API Key 설정됨" : "API Key 미설정";
}

async function calculateExchange() {
  const key = exchangeApiKey.value.trim() || localStorage.getItem(EXCHANGE_KEY_STORAGE);
  const baseDate = exchangeBaseDate.value;
  const compareDate = exchangeCompareDate.value;
  const amount = Number(exchangeAmount.value);

  if (!key) {
    setExchangeStatus("한국수출입은행 API Key를 입력해주세요.", true);
    return;
  }

  if (!baseDate || !compareDate) {
    setExchangeStatus("기준 날짜와 비교 날짜를 모두 선택해주세요.", true);
    return;
  }

  if (!amount || amount <= 0) {
    setExchangeStatus("계산할 금액을 0보다 크게 입력해주세요.", true);
    return;
  }

  setExchangeStatus("환율 데이터를 불러오는 중입니다.");

  try {
    const [baseRates, compareRates] = await Promise.all([
      fetchExchangeRates(key, baseDate),
      fetchExchangeRates(key, compareDate)
    ]);

    const selectedCode = exchangeCurrency.value;
    const baseRate = findCurrencyRate(baseRates, selectedCode);
    const compareRate = findCurrencyRate(compareRates, selectedCode);

    if (!baseRate || !compareRate) {
      throw new Error("선택한 통화의 환율 데이터를 찾지 못했습니다.");
    }

    const baseValue = convertExchangeAmount(amount, baseRate, exchangeDirection.value);
    const compareValue = convertExchangeAmount(amount, compareRate, exchangeDirection.value);
    const diff = compareValue - baseValue;
    const diffPercent = baseValue === 0 ? 0 : (diff / baseValue) * 100;

    renderExchangeMainResult(amount, baseRate, compareRate, baseValue, compareValue, diff, diffPercent);
    renderExchangeTable(baseRates, compareRates);
    setExchangeStatus("환율 계산이 완료되었습니다. 주말/공휴일은 데이터가 없을 수 있습니다.");
  } catch (error) {
    console.error(error);
    setExchangeStatus(error.message || "환율 데이터를 불러오지 못했습니다.", true);
  }
}

async function fetchExchangeRates(apiKey, dateValue) {
  const params = new URLSearchParams({
    authkey: apiKey,
    searchdate: toExchangeApiDate(dateValue),
    data: "AP01"
  });

  const url = `https://oapi.koreaexim.go.kr/site/program/financial/exchangeJSON?${params.toString()}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`환율 API 요청 실패: ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`${dateValue} 환율 데이터가 없습니다. 영업일 날짜를 선택해보세요.`);
  }

  if (data[0]?.result && String(data[0].result) !== "1") {
    throw new Error(`API 응답 오류 코드: ${data[0].result}`);
  }

  return data;
}

function findCurrencyRate(rates, code) {
  const meta = exchangeCurrencyMeta[code];
  return rates.find((rate) => meta.units.includes(rate.cur_unit));
}

function normalizeRate(rate) {
  const raw = String(rate.deal_bas_r || rate.ttb || rate.tts || "0").replaceAll(",", "");
  return Number(raw);
}

function currencyUnitFactor(rate) {
  return String(rate.cur_unit || "").includes("(100)") ? 100 : 1;
}

function convertExchangeAmount(amount, rate, direction) {
  const krwPerCurrencyUnit = normalizeRate(rate) / currencyUnitFactor(rate);

  if (direction === "krw-to-foreign") {
    return amount / krwPerCurrencyUnit;
  }

  return amount * krwPerCurrencyUnit;
}

function renderExchangeMainResult(amount, baseRate, compareRate, baseValue, compareValue, diff, diffPercent) {
  const selectedCode = exchangeCurrency.value;
  const outputUnit = exchangeDirection.value === "krw-to-foreign" ? selectedCode : "KRW";

  exchangeBaseResult.textContent = formatExchangeMoney(baseValue, outputUnit);
  exchangeCompareResult.textContent = formatExchangeMoney(compareValue, outputUnit);
  exchangeDiffResult.textContent = `${diff >= 0 ? "+" : ""}${formatExchangeMoney(diff, outputUnit)}`;

  exchangeBaseRate.textContent = `${exchangeBaseDate.value} · ${rateText(baseRate)}`;
  exchangeCompareRate.textContent = `${exchangeCompareDate.value} · ${rateText(compareRate)}`;
  exchangeDiffRate.textContent = `${diffPercent >= 0 ? "+" : ""}${diffPercent.toFixed(2)}%`;
}

function renderExchangeTable(baseRates, compareRates) {
  const rows = Object.keys(exchangeCurrencyMeta).map((code) => {
    const baseRate = findCurrencyRate(baseRates, code);
    const compareRate = findCurrencyRate(compareRates, code);

    if (!baseRate || !compareRate) {
      return `
        <tr>
          <td>${exchangeCurrencyMeta[code].label} ${code}</td>
          <td colspan="4">데이터 없음</td>
        </tr>
      `;
    }

    const baseKrw = normalizeRate(baseRate) / currencyUnitFactor(baseRate);
    const compareKrw = normalizeRate(compareRate) / currencyUnitFactor(compareRate);
    const change = compareKrw - baseKrw;
    const changePercent = baseKrw === 0 ? 0 : (change / baseKrw) * 100;
    const krw100k = 100000 / compareKrw;

    return `
      <tr>
        <td><strong>${exchangeCurrencyMeta[code].label}</strong><br><span class="hint">${baseRate.cur_unit}</span></td>
        <td>${rateText(baseRate)}</td>
        <td>${rateText(compareRate)}</td>
        <td>${change >= 0 ? "+" : ""}${change.toFixed(2)} KRW · ${changePercent >= 0 ? "+" : ""}${changePercent.toFixed(2)}%</td>
        <td>${formatExchangeMoney(krw100k, code)}</td>
      </tr>
    `;
  }).join("");

  exchangeTableBody.innerHTML = rows;
}

function rateText(rate) {
  const factor = currencyUnitFactor(rate);
  const unitLabel = factor === 100 ? `100 ${rate.cur_unit.replace("(100)", "")}` : `1 ${rate.cur_unit}`;
  return `${unitLabel} = ${formatExchangeMoney(normalizeRate(rate), "KRW")}`;
}

function formatExchangeMoney(value, unit) {
  const absValue = Math.abs(Number(value));
  const fraction = unit === "KRW" ? 0 : 2;
  const formatted = absValue.toLocaleString("ko-KR", {
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction
  });

  const sign = Number(value) < 0 ? "-" : "";
  return `${sign}${formatted} ${unit}`;
}

function setExchangeStatus(message, isError = false) {
  exchangeStatus.textContent = message;
  exchangeStatus.classList.toggle("error", isError);
}

initExchangeApp();
