const WEATHER_REFRESH_MS = 5 * 60 * 1000;

const seoulDistricts = [
  { name: "도봉구", lat: 37.6688, lon: 127.0471 },
  { name: "노원구", lat: 37.6542, lon: 127.0568 },
  { name: "강북구", lat: 37.6396, lon: 127.0257 },
  { name: "은평구", lat: 37.6027, lon: 126.9291 },
  { name: "성북구", lat: 37.5894, lon: 127.0167 },
  { name: "중랑구", lat: 37.6063, lon: 127.0927 },
  { name: "종로구", lat: 37.5735, lon: 126.9788 },
  { name: "동대문구", lat: 37.5744, lon: 127.0396 },
  { name: "서대문구", lat: 37.5791, lon: 126.9368 },
  { name: "중구", lat: 37.5636, lon: 126.9976 },
  { name: "성동구", lat: 37.5633, lon: 127.0369 },
  { name: "광진구", lat: 37.5384, lon: 127.0822 },
  { name: "마포구", lat: 37.5663, lon: 126.9019 },
  { name: "용산구", lat: 37.5326, lon: 126.9905 },
  { name: "강동구", lat: 37.5301, lon: 127.1238 },
  { name: "강서구", lat: 37.5509, lon: 126.8495 },
  { name: "양천구", lat: 37.5169, lon: 126.8664 },
  { name: "영등포구", lat: 37.5264, lon: 126.8963 },
  { name: "동작구", lat: 37.5124, lon: 126.9393 },
  { name: "서초구", lat: 37.4837, lon: 127.0324 },
  { name: "송파구", lat: 37.5145, lon: 127.1059 },
  { name: "구로구", lat: 37.4955, lon: 126.8876 },
  { name: "금천구", lat: 37.4569, lon: 126.8955 },
  { name: "관악구", lat: 37.4784, lon: 126.9516 },
  { name: "강남구", lat: 37.5172, lon: 127.0473 }
];

const weatherState = {
  selectedDistrict: "중구",
  data: {},
  map: null,
  markers: {},
  refreshTimerId: null
};

const seoulMap = document.getElementById("seoulMap");
const refreshWeatherBtn = document.getElementById("refreshWeatherBtn");
const weatherUpdatedAt = document.getElementById("weatherUpdatedAt");
const weatherStatus = document.getElementById("weatherStatus");
const selectedDistrictName = document.getElementById("selectedDistrictName");
const selectedTemperature = document.getElementById("selectedTemperature");
const selectedWeather = document.getElementById("selectedWeather");
const selectedPm10 = document.getElementById("selectedPm10");
const selectedPm25 = document.getElementById("selectedPm25");
const weatherDetailTitle = document.getElementById("weatherDetailTitle");
const weatherDetailBody = document.getElementById("weatherDetailBody");

function initWeatherApp() {
  initOpenStreetMap();
  renderWeatherMarkers();
  refreshWeatherData();

  if (weatherState.refreshTimerId) {
    window.clearInterval(weatherState.refreshTimerId);
  }

  weatherState.refreshTimerId = window.setInterval(refreshWeatherData, WEATHER_REFRESH_MS);
}

function initOpenStreetMap() {
  if (typeof L === "undefined") {
    seoulMap.innerHTML = `<div class="empty">OpenStreetMap 지도 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해주세요.</div>`;
    return;
  }

  weatherState.map = L.map("seoulMap", {
    center: [37.5665, 126.9780],
    zoom: 11,
    minZoom: 10,
    maxZoom: 15,
    scrollWheelZoom: true
  });

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(weatherState.map);

  const seoulBounds = L.latLngBounds(
    [37.4133, 126.7341],
    [37.7151, 127.2693]
  );
  weatherState.map.fitBounds(seoulBounds, { padding: [20, 20] });

  const legend = L.control({ position: "bottomleft" });
  legend.onAdd = function () {
    const div = L.DomUtil.create("div", "weather-legend leaflet-control");
    div.innerHTML = `
      <span class="weather-live-badge">실시간 표시</span>
      <span><i style="color: rgba(84, 170, 98, 0.95)"></i>PM10 좋음</span>
      <span><i style="color: rgba(245, 200, 75, 0.95)"></i>PM10 보통</span>
      <span><i style="color: rgba(226, 127, 62, 0.95)"></i>PM10 나쁨</span>
      <span><i style="color: rgba(184, 90, 43, 0.95)"></i>PM10 매우 나쁨</span>
    `;
    return div;
  };
  legend.addTo(weatherState.map);
}

function renderWeatherMarkers() {
  if (!weatherState.map || typeof L === "undefined") return;

  seoulDistricts.forEach((district) => {
    const item = weatherState.data[district.name];
    const icon = createDistrictIcon(district, item);

    if (weatherState.markers[district.name]) {
      weatherState.markers[district.name].setIcon(icon);
      weatherState.markers[district.name].setPopupContent(createPopupContent(district, item));
      return;
    }

    const marker = L.marker([district.lat, district.lon], { icon })
      .addTo(weatherState.map)
      .bindPopup(createPopupContent(district, item));

    marker.on("click", () => {
      weatherState.selectedDistrict = district.name;
      renderWeatherMarkers();
      renderWeatherDetail();
    });

    weatherState.markers[district.name] = marker;
  });
}

function createDistrictIcon(district, item) {
  const dustClass = item ? getDustClass(item.pm10) : "";
  const isActive = weatherState.selectedDistrict === district.name;
  const tempText = item?.temperature !== undefined ? `${Math.round(item.temperature)}℃` : "-℃";
  const pm10Text = item?.pm10 !== undefined ? `PM10 ${Math.round(item.pm10)}` : "PM10 -";
  const weatherText = item ? weatherCodeToText(item.weatherCode) : "-";

  return L.divIcon({
    className: "",
    html: `
      <div class="weather-map-marker ${isActive ? "active" : ""} ${dustClass}">
        <span class="district-name">${district.name}</span>
        <span class="district-temp">${tempText}</span>
        <span class="district-weather">${weatherText}</span>
        <span class="district-dust">${pm10Text}</span>
      </div>
    `,
    iconSize: [100, 78],
    iconAnchor: [50, 39],
    popupAnchor: [0, -35]
  });
}

function createPopupContent(district, item) {
  if (!item) {
    return `<strong>${district.name}</strong><br>Open-Meteo 데이터를 불러오는 중입니다.`;
  }

  return `
    <strong>${district.name}</strong><br>
    기온: ${formatValue(item.temperature, "℃")}<br>
    날씨: ${weatherCodeToText(item.weatherCode)}<br>
    습도: ${formatValue(item.humidity, "%")}<br>
    미세먼지 PM10: ${formatValue(item.pm10, "㎍/㎥")} · ${dustLevel(item.pm10)}<br>
    초미세먼지 PM2.5: ${formatValue(item.pm25, "㎍/㎥")} · ${ultraDustLevel(item.pm25)}<br>
    데이터 시각: ${item.weatherTime || item.airTime || "-"}
  `;
}

async function refreshWeatherData() {
  setWeatherStatus("Open-Meteo 날씨/대기질 데이터를 불러오는 중입니다.");

  try {
    const results = await Promise.all(
      seoulDistricts.map(async (district) => {
        const [weather, air] = await Promise.all([
          fetchCurrentWeather(district),
          fetchAirQuality(district)
        ]);

        return [
          district.name,
          {
            ...district,
            temperature: weather.current?.temperature_2m,
            humidity: weather.current?.relative_humidity_2m,
            windSpeed: weather.current?.wind_speed_10m,
            weatherCode: weather.current?.weather_code,
            weatherTime: weather.current?.time,
            pm10: air.current?.pm10,
            pm25: air.current?.pm2_5,
            usAqi: air.current?.us_aqi,
            airTime: air.current?.time
          }
        ];
      })
    );

    weatherState.data = Object.fromEntries(results);
    weatherUpdatedAt.textContent = `최근 갱신: ${new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}`;
    setWeatherStatus("OpenStreetMap 서울 지도 위 정보가 5분마다 자동 갱신됩니다.");
    renderWeatherMarkers();
    renderWeatherDetail();
  } catch (error) {
    console.error(error);
    setWeatherStatus("정보를 불러오지 못했습니다. 인터넷 연결 또는 Open-Meteo API 응답을 확인해주세요.", true);
  }
}

async function fetchCurrentWeather(district) {
  const params = new URLSearchParams({
    latitude: district.lat,
    longitude: district.lon,
    current: "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
    timezone: "Asia/Seoul"
  });

  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!response.ok) throw new Error(`Open-Meteo Forecast API error: ${response.status}`);
  return response.json();
}

async function fetchAirQuality(district) {
  const params = new URLSearchParams({
    latitude: district.lat,
    longitude: district.lon,
    current: "pm10,pm2_5,us_aqi",
    timezone: "Asia/Seoul"
  });

  const response = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`);
  if (!response.ok) throw new Error(`Open-Meteo Air Quality API error: ${response.status}`);
  return response.json();
}

function renderWeatherDetail() {
  const item = weatherState.data[weatherState.selectedDistrict];

  selectedDistrictName.textContent = weatherState.selectedDistrict;
  weatherDetailTitle.textContent = `${weatherState.selectedDistrict} 실시간 정보`;

  if (!item) {
    selectedTemperature.textContent = "-";
    selectedWeather.textContent = "-";
    selectedPm10.textContent = "-";
    selectedPm25.textContent = "-";
    weatherDetailBody.innerHTML = "아직 데이터가 없습니다. 잠시 후 다시 시도해주세요.";
    return;
  }

  selectedTemperature.textContent = formatValue(item.temperature, "℃");
  selectedWeather.textContent = weatherCodeToText(item.weatherCode);
  selectedPm10.textContent = `${formatValue(item.pm10, "㎍/㎥")} · ${dustLevel(item.pm10)}`;
  selectedPm25.textContent = `${formatValue(item.pm25, "㎍/㎥")} · ${ultraDustLevel(item.pm25)}`;

  weatherDetailBody.innerHTML = `
    <div class="weather-metric"><span>기온</span><strong>${formatValue(item.temperature, "℃")}</strong></div>
    <div class="weather-metric"><span>날씨</span><strong>${weatherCodeToText(item.weatherCode)}</strong></div>
    <div class="weather-metric"><span>습도</span><strong>${formatValue(item.humidity, "%")}</strong></div>
    <div class="weather-metric"><span>풍속</span><strong>${formatValue(item.windSpeed, "km/h")}</strong></div>
    <div class="weather-metric"><span>미세먼지 PM10</span><strong>${formatValue(item.pm10, "㎍/㎥")} · ${dustLevel(item.pm10)}</strong></div>
    <div class="weather-metric"><span>초미세먼지 PM2.5</span><strong>${formatValue(item.pm25, "㎍/㎥")} · ${ultraDustLevel(item.pm25)}</strong></div>
    <div class="weather-metric"><span>미국 AQI</span><strong>${item.usAqi ?? "-"}</strong></div>
    <div class="weather-metric"><span>데이터 시각</span><strong>${item.weatherTime || item.airTime || "-"}</strong></div>
  `;
}

function setWeatherStatus(message, isError = false) {
  weatherStatus.textContent = message;
  weatherStatus.style.color = isError ? "var(--danger)" : "var(--muted)";
}

function formatValue(value, unit) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return "-";
  return `${Math.round(Number(value) * 10) / 10}${unit}`;
}

function getDustClass(pm10) {
  if (pm10 === undefined || pm10 === null) return "";
  if (pm10 <= 30) return "good";
  if (pm10 <= 80) return "normal";
  if (pm10 <= 150) return "bad";
  return "very-bad";
}

function dustLevel(pm10) {
  if (pm10 === undefined || pm10 === null) return "-";
  if (pm10 <= 30) return "좋음";
  if (pm10 <= 80) return "보통";
  if (pm10 <= 150) return "나쁨";
  return "매우 나쁨";
}

function ultraDustLevel(pm25) {
  if (pm25 === undefined || pm25 === null) return "-";
  if (pm25 <= 15) return "좋음";
  if (pm25 <= 35) return "보통";
  if (pm25 <= 75) return "나쁨";
  return "매우 나쁨";
}

function weatherCodeToText(code) {
  const weatherMap = {
    0: "맑음",
    1: "대체로 맑음",
    2: "부분적으로 흐림",
    3: "흐림",
    45: "안개",
    48: "상고대 안개",
    51: "약한 이슬비",
    53: "이슬비",
    55: "강한 이슬비",
    56: "약한 어는 이슬비",
    57: "강한 어는 이슬비",
    61: "약한 비",
    63: "비",
    65: "강한 비",
    66: "약한 어는 비",
    67: "강한 어는 비",
    71: "약한 눈",
    73: "눈",
    75: "강한 눈",
    77: "싸락눈",
    80: "약한 소나기",
    81: "소나기",
    82: "강한 소나기",
    85: "약한 눈 소나기",
    86: "강한 눈 소나기",
    95: "뇌우",
    96: "우박 동반 뇌우",
    99: "강한 우박 동반 뇌우"
  };

  return weatherMap[code] || `코드 ${code ?? "-"}`;
}

refreshWeatherBtn.addEventListener("click", refreshWeatherData);

initWeatherApp();
