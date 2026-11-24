"use strict";

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function updateClock() {
  const now = new Date();
  const clock = document.getElementById("currentTime");
  if (!clock) return;

  clock.textContent = new Intl.DateTimeFormat("ar-MA", {
    hour: "numeric",
    minute: "2-digit"
  }).format(now);
}

function weatherIcon(code) {
  if (code === 0) return "fa-sun";
  if (code <= 3) return "fa-cloud-sun";
  if (code <= 48) return "fa-smog";
  if (code <= 67) return "fa-cloud-rain";
  if (code <= 77) return "fa-snowflake";
  if (code <= 82) return "fa-cloud-showers-heavy";
  if (code >= 95) return "fa-cloud-bolt";
  return "fa-cloud";
}

function weatherColor(code) {
  if (code === 0) return "#f4b400";
  if (code <= 3) return "#2196f3";
  if (code <= 48) return "#90a4ae";
  if (code <= 67) return "#2196f3";
  if (code <= 77) return "#29b6f6";
  if (code <= 82) return "#0288d1";
  if (code >= 95) return "#7e57c2";
  return "#2196f3";
}

async function updateWeather() {
  const weather = document.getElementById("weatherInfo");
  if (!weather) return;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(function () {
      controller.abort();
    }, 8000);

    const response = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=34.0209&longitude=-6.8416&current_weather=true&temperature_unit=celsius&timezone=Africa/Casablanca",
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);
    if (!response.ok) throw new Error("Weather request failed");

    const data = await response.json();
    if (!data.current_weather || typeof data.current_weather.temperature !== "number") {
      throw new Error("Weather data is unavailable");
    }

    const temperature = Math.round(data.current_weather.temperature);
    const icon = weatherIcon(data.current_weather.weathercode);

    weather.innerHTML =
      '<i class="fa-solid ' + icon + '" aria-hidden="true"></i>' +
      '<span id="temp">' + temperature + "°</span>";
    weather.querySelector("i").style.color = weatherColor(data.current_weather.weathercode);
    weather.title = "حالة الطقس في الرباط";
  } catch (error) {
    console.warn("تعذر جلب حالة الطقس:", error);
    weather.innerHTML =
      '<i class="fa-solid fa-temperature-half" aria-hidden="true"></i>' +
      '<span id="temp">--°</span>';
  }
}

function formatNewsContent(content) {
  return String(content || "")
    .split("\n")
    .map(function (line) {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (trimmed.startsWith("###")) {
        return "<h3>" + escapeHTML(trimmed.replace(/^#{3,}\s*/, "")) + "</h3>";
      }
      return "<p>" + escapeHTML(trimmed) + "</p>";
    })
    .join("");
}

document.addEventListener("DOMContentLoaded", function () {
  updateClock();
  setInterval(updateClock, 1000);
  updateWeather();
  setInterval(updateWeather, 1800000);

  const params = new URLSearchParams(window.location.search);
  const newsId = Number(params.get("id")) || 101;
  const newsData =
    window.MajalatiData && window.MajalatiData.news
      ? window.MajalatiData.news
      : [];
  const item = newsData.find(function (entry) {
    return Number(entry.id) === newsId;
  });

  if (!item) {
    document.getElementById("newsTitle").textContent = "الخبر غير موجود";
    document.getElementById("newsContent").innerHTML =
      '<p>عذراً، لم نتمكن من العثور على الخبر المطلوب.</p>';
    return;
  }

  document.title = item.title + " | مجلّتكم";
  document.getElementById("newsTitle").textContent = item.title;
  document.getElementById("newsDate").textContent = item.date;

  const image = document.getElementById("newsImage");
  image.src = item.image;
  image.alt = item.title;
  document.getElementById("newsContent").innerHTML =
    formatNewsContent(item.content);

  const ogTitle = document.querySelector('meta[property="og:title"]');
  const ogDescription = document.querySelector('meta[property="og:description"]');
  const ogImage = document.querySelector('meta[property="og:image"]');
  if (ogTitle) ogTitle.setAttribute("content", item.title);
  if (ogDescription) {
    ogDescription.setAttribute("content", item.excerpt || item.title);
  }
  if (ogImage && item.image) {
    try {
      ogImage.setAttribute("content", new URL(item.image, document.baseURI).href);
    } catch (error) {
      ogImage.setAttribute("content", item.image);
    }
  }
});
