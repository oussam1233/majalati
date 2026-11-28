
/* search.js */
(function () {
	"use strict";

	function normalize(value) {
		return String(value || "").trim().toLocaleLowerCase();
	}

	function matches(item, query) {
		const needle = normalize(query);
		if (!needle) return true;
		return [item.title, item.excerpt, item.category].some(function (value) {
			return normalize(value).includes(needle);
		});
	}

	window.MajalatiSearch = {
		normalize: normalize,
		filter: function (items, query) {
			return (Array.isArray(items) ? items : []).filter(function (item) {
				return matches(item, query);
			});
		}
	};
})();

/* theme.js */
(function () {
	"use strict";

	const storageKey = "majalati-theme";

	function getTheme() {
		return document.body.classList.contains("dark") ? "dark" : "light";
	}

	function setTheme(theme) {
		const nextTheme = theme === "dark" ? "dark" : "light";
		document.body.classList.toggle("dark", nextTheme === "dark");
		localStorage.setItem(storageKey, nextTheme);
		return nextTheme;
	}

	window.MajalatiTheme = {
		get: getTheme,
		set: setTheme,
		toggle: function () {
			return setTheme(getTheme() === "dark" ? "light" : "dark");
		}
	};
})();

/* app.js */
"use strict";

// استخراج البيانات من window.MajalatiData
const articles = (window.MajalatiData && window.MajalatiData.articles) || [];
const news = (window.MajalatiData && window.MajalatiData.news) || [];
const categories = (window.MajalatiData && window.MajalatiData.categories) || [];

/* =========================================================
   HELPERS
========================================================= */

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString + "T12:00:00");
  if (isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ar-MA", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(date);
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/* =========================================================
   FAVORITES & HISTORY
========================================================= */

function saveLastRead(id) {
  try {
    localStorage.setItem("lastReadArticle", String(id));
  } catch (e) { /* تجاهل */ }
}

function addToHistory(id, type) {
  try {
    let history = JSON.parse(localStorage.getItem("history")) || [];
    history = history.filter(function(item) { return item.id !== id; });
    history.unshift({ id: id, type: type, date: new Date().toISOString() });
    if (history.length > 20) history = history.slice(0, 20);
    localStorage.setItem("history", JSON.stringify(history));
  } catch (e) { /* تجاهل */ }
}

function toggleFavorite(id) {
  try {
    let favorites = JSON.parse(localStorage.getItem("favorites")) || [];
    const index = favorites.indexOf(id);
    if (index > -1) {
      favorites.splice(index, 1);
    } else {
      favorites.push(id);
    }
    localStorage.setItem("favorites", JSON.stringify(favorites));
  } catch (e) { /* تجاهل */ }
}

function isFavorite(id) {
  try {
    const favorites = JSON.parse(localStorage.getItem("favorites")) || [];
    return favorites.includes(id);
  } catch (e) {
    return false;
  }
}

/* =========================================================
   THEME
========================================================= */

function initializeTheme() {
  const saved = localStorage.getItem("majalati-theme");
  if (saved === "dark") document.body.classList.add("dark");
  updateThemeButton();
}

function updateThemeButton() {
  const btn = document.getElementById("themeToggle");
  if (!btn) return;
  const dark = document.body.classList.contains("dark");
  btn.textContent = dark ? "☀️" : "🌙";
  btn.setAttribute("aria-label", dark ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن");
}

function setupTheme() {
  const btn = document.getElementById("themeToggle");
  if (!btn) return;
  btn.addEventListener("click", function() {
    document.body.classList.toggle("dark");
    localStorage.setItem("majalati-theme", document.body.classList.contains("dark") ? "dark" : "light");
    updateThemeButton();
  });
}

/* =========================================================
   NAVIGATION
========================================================= */

function setupNavigation() {
  const nav = document.querySelector(".main-nav");
  if (!nav) return;

  const page = document.body.dataset.page || "home";
  const links = [
    { label: "🏠 الرئيسية", href: "index.html", page: "home" },
    { label: "📰 الأخبار", href: "news.html", page: "news" },
    { label: "📚 المقالات", href: "articles.html", page: "articles" }
  ];

  nav.innerHTML = links.map(function(item) {
    const active = item.page === page ? "active" : "";
    return `<a class="nav-link ${active}" href="${item.href}">${item.label}</a>`;
  }).join("");
}

/* =========================================================
   MOBILE MENU
========================================================= */

function setupMobileMenu() {
  const btn = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  if (!btn || !nav) return;

  btn.addEventListener("click", function() {
    const open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "✕" : "☰";
  });

  nav.querySelectorAll("a").forEach(function(link) {
    link.addEventListener("click", function() {
      nav.classList.remove("open");
      btn.setAttribute("aria-expanded", "false");
      btn.textContent = "☰";
    });
  });
}

/* =========================================================
   SEARCH
========================================================= */

function setupSearch() {
  const input = document.getElementById("searchInput");
  const dropdown = document.getElementById("searchDropdown");
  if (!input || !dropdown) return;

  const allItems = [
    ...articles.map(function(item) { return { ...item, type: "article" }; }),
    ...news.map(function(item) { return { ...item, type: "news" }; })
  ];

  input.addEventListener("input", function() {
    const query = input.value.trim().toLowerCase();
    if (!query) {
      dropdown.innerHTML = "";
      dropdown.classList.remove("visible");
      return;
    }

    const results = allItems.filter(function(item) {
      return item.title.toLowerCase().includes(query) ||
             item.excerpt.toLowerCase().includes(query) ||
             item.category.toLowerCase().includes(query);
    }).slice(0, 8);

    if (!results.length) {
      dropdown.innerHTML = `<div class="search-item"><strong>لا توجد نتائج</strong></div>`;
      dropdown.classList.add("visible");
      return;
    }

    dropdown.innerHTML = results.map(function(item) {
      const url = `news-article.html?id=${item.id}`;
      return `<a href="${url}" class="search-item"><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.category)} · ${formatDate(item.date)}</small></a>`;
    }).join("");

    dropdown.classList.add("visible");
  });

  document.addEventListener("click", function(e) {
    if (!e.target.closest(".search-shell")) dropdown.classList.remove("visible");
  });
}

/* =========================================================
   CARD HTML
========================================================= */

function createCard(item, type) {
  const url = `news-article.html?id=${item.id}`;
  const historyType = type === "article" ? "article" : "news";
  const isFav = isFavorite(item.id);

  const timeHtml = item.time ? `<span>🕐 ${escapeHTML(item.time)}</span>` : "";
  const authorHtml = type === "article"
    ? `<span>✍️ ${escapeHTML(item.author || "التحرير")}</span>`
    : "";

  return `
    <article class="article-card">
      <a href="${url}" onclick="saveLastRead(${item.id}); addToHistory(${item.id}, '${historyType}');" aria-label="${escapeHTML(item.title)}">
        <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}" loading="lazy">
      </a>
      <div class="article-body">
        <span class="eyebrow">${escapeHTML(item.category)}</span>
        <div class="meta-row">
          <span>📅 ${formatDate(item.date)}</span>
          ${timeHtml}
          ${authorHtml}
        </div>
        <h3><a href="${url}" onclick="saveLastRead(${item.id}); addToHistory(${item.id}, '${historyType}');">${escapeHTML(item.title)}</a></h3>
        <p>${escapeHTML(item.excerpt)}</p>
        <div class="card-actions">
          <button class="fav-btn ${isFav ? "active" : ""}" data-id="${item.id}"
                  onclick="toggleFavorite(${item.id}); this.classList.toggle('active'); this.innerHTML = isFavorite(${item.id}) ? '❤️' : '🤍';">
            ${isFav ? "❤️" : "🤍"}
          </button>
          <a class="read-more" href="${url}" onclick="saveLastRead(${item.id}); addToHistory(${item.id}, '${historyType}');">
            ${type === "article" ? "قراءة المقال" : "قراءة الخبر"} ←
          </a>
        </div>
      </div>
    </article>
  `;
}

/* =========================================================
   HOME
========================================================= */

function initializeHome() {
  const hero = document.getElementById("heroFeatured");
  const latestArticles = document.getElementById("latestArticles");
  const latestNews = document.getElementById("latestNews");
  const categoryHighlights = document.getElementById("categoryHighlights");

  if (hero) createHero(hero);

  if (latestArticles) {
    latestArticles.innerHTML = articles.map(function(item) {
      return createCard(item, "article");
    }).join("");
  }

  if (latestNews) {
    latestNews.innerHTML = news.map(function(item) {
      return createCard(item, "news");
    }).join("");
  }

  if (categoryHighlights) {
    categoryHighlights.innerHTML = categories.map(function(cat) {
      const count = articles.filter(function(a) { return a.category === cat.name; }).length +
                    news.filter(function(n) { return n.category === cat.name; }).length;
      return `
        <a href="articles.html?category=${encodeURIComponent(cat.name)}" class="category-card">
          <div class="category-icon">${cat.icon}</div>
          <h3>${escapeHTML(cat.name)}</h3>
          <p>${escapeHTML(cat.description)} · ${count} محتوى</p>
        </a>
      `;
    }).join("");
  }
}

/* =========================================================
   HERO SLIDER (بدون حدود ♾️)
========================================================= */

let heroIndex = 0;
let heroTimer = null;
const AUTO_SLIDE_INTERVAL = 5000;

function createHero(container) {
  if (!container || !articles.length) return;

  const heroList = articles;
  const total = heroList.length;

  function render() {
    if (heroIndex >= total) heroIndex = 0;
    if (heroIndex < 0) heroIndex = total - 1;

    const item = heroList[heroIndex];

    let dotsHtml = "";
    for (let i = 0; i < total; i++) {
      dotsHtml += `<span class="hero-dot ${i === heroIndex ? "active" : ""}" onclick="goToHero(${i})"></span>`;
    }

    container.innerHTML = `
      <div class="feature-card">
        <a href="news-article.html?id=${item.id}" onclick="saveLastRead(${item.id}); addToHistory(${item.id}, 'article');">
          <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}">
        </a>
        <div class="feature-content">
          <span class="eyebrow">${escapeHTML(item.category)}</span>
          <h2><a href="news-article.html?id=${item.id}" onclick="saveLastRead(${item.id}); addToHistory(${item.id}, 'article');">${escapeHTML(item.title)}</a></h2>
          <p>${escapeHTML(item.excerpt)}</p>
          <div class="meta-row">📅 ${formatDate(item.date)} · ✍️ ${escapeHTML(item.author)}</div>
          <div class="hero-dots-wrapper">
            <button class="hero-arrow" onclick="changeHero(-1)">❮</button>
            <div class="hero-dots">${dotsHtml}</div>
            <button class="hero-arrow" onclick="changeHero(1)">❯</button>
          </div>
        </div>
      </div>
    `;
  }

  window.changeHero = function(direction) {
    heroIndex += direction;
    if (heroIndex < 0) heroIndex = total - 1;
    if (heroIndex >= total) heroIndex = 0;
    render();
    resetHeroTimer();
  };

  window.goToHero = function(index) {
    heroIndex = index;
    render();
    resetHeroTimer();
  };

  function startHeroTimer() {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = setInterval(function() {
      heroIndex++;
      if (heroIndex >= total) heroIndex = 0;
      render();
    }, AUTO_SLIDE_INTERVAL);
  }

  function resetHeroTimer() {
    if (heroTimer) {
      clearInterval(heroTimer);
      startHeroTimer();
    }
  }

  render();
  startHeroTimer();

  container.addEventListener("mouseenter", function() {
    if (heroTimer) clearInterval(heroTimer);
  });

  container.addEventListener("mouseleave", function() {
    startHeroTimer();
  });
}

/* =========================================================
   ARTICLES PAGE
========================================================= */

let currentCategory = "الكل";
let currentArticlePage = 1;
const articlesPerPage = 6;

function getFilteredArticles() {
  if (currentCategory === "الكل") return [...articles];
  return articles.filter(function(a) { return a.category === currentCategory; });
}

function renderCategoryFilter() {
  const container = document.getElementById("categoryFilter");
  if (!container) return;

  const allCategories = [
    { name: "الكل", icon: "🗂️" },
    ...categories
  ];
  container.innerHTML = allCategories.map(function(cat) {
    const active = cat.name === currentCategory ? "active" : "";
    return `<button type="button" class="filter-chip ${active}" data-category="${escapeHTML(cat.name)}"><span class="filter-chip-icon" aria-hidden="true">${escapeHTML(cat.icon || "")}</span><span>${escapeHTML(cat.name)}</span></button>`;
  }).join("");

  container.querySelectorAll(".filter-chip").forEach(function(btn) {
    btn.addEventListener("click", function() {
      currentCategory = btn.dataset.category;
      currentArticlePage = 1;
      renderCategoryFilter();
      renderArticlesPage();
    });
  });
}

function renderArticlesPage() {
  const container = document.getElementById("articlesList");
  if (!container) return;

  const filtered = getFilteredArticles();
  const start = (currentArticlePage - 1) * articlesPerPage;
  const pageArticles = filtered.slice(start, start + articlesPerPage);

  if (!pageArticles.length) {
    container.innerHTML = `<div class="empty-state">لا توجد مقالات في هذا القسم.</div>`;
    renderPagination(0);
    return;
  }

  container.innerHTML = pageArticles.map(function(item) { return createCard(item, "article"); }).join("");
  renderPagination(Math.ceil(filtered.length / articlesPerPage));
}

function renderPagination(totalPages) {
  const container = document.getElementById("pagination");
  if (!container) return;
  if (totalPages <= 1) { container.innerHTML = ""; return; }

  let html = `
    <button type="button" ${currentArticlePage === 1 ? "disabled" : ""} data-page="${currentArticlePage - 1}">‹</button>
  `;

  for (let i = 1; i <= totalPages; i++) {
    html += `<button type="button" class="${i === currentArticlePage ? "active" : ""}" data-page="${i}">${i}</button>`;
  }

  html += `
    <button type="button" ${currentArticlePage === totalPages ? "disabled" : ""} data-page="${currentArticlePage + 1}">›</button>
  `;

  container.innerHTML = html;

  container.querySelectorAll("button").forEach(function(btn) {
    btn.addEventListener("click", function() {
      if (btn.disabled) return;
      const page = Number(btn.dataset.page);
      if (page >= 1 && page <= totalPages) {
        currentArticlePage = page;
        renderArticlesPage();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  });
}

function loadCategoryFromURL() {
  const category = getQueryParam("category");
  if (!category) return;
  const exists = categories.some(function(item) { return item.name === category; });
  if (exists) currentCategory = category;
}

/* =========================================================
   NEWS PAGE
========================================================= */

let currentNewsCategory = "all";

function getFilteredNews() {
  if (currentNewsCategory === "all" || currentNewsCategory === "الكل") return [...news];
  return news.filter(function(item) { return item.category === currentNewsCategory; });
}

function renderNewsPage() {
  const container = document.getElementById("newsGrid");
  if (!container) return;

  const empty = document.getElementById("newsEmpty");
  const count = document.getElementById("newsCount");
  const filtered = getFilteredNews();

  if (count) count.textContent = filtered.length + " خبر";

  if (!filtered.length) {
    container.innerHTML = "";
    if (empty) empty.hidden = false;
    return;
  }

  if (empty) empty.hidden = true;
  container.innerHTML = filtered.slice().sort(function(a, b) {
    return new Date(b.date) - new Date(a.date);
  }).map(function(item) { return createCard(item, "news"); }).join("");
}

function setupNewsFilters() {
  const container = document.getElementById("newsCategoryFilter");
  if (!container) return;

  const urlCategory = getQueryParam("category");
  if (urlCategory) currentNewsCategory = urlCategory;

  const buttons = container.querySelectorAll(".filter-chip");
  buttons.forEach(function(btn) {
    const category = btn.dataset.category;
    if (category === currentNewsCategory) btn.classList.add("active");
    else btn.classList.remove("active");

    btn.addEventListener("click", function() {
      currentNewsCategory = btn.dataset.category;
      buttons.forEach(function(b) { b.classList.remove("active"); });
      btn.classList.add("active");
      renderNewsPage();
    });
  });
}

function handleNewsQuery() {
  const id = Number(getQueryParam("id"));
  if (!id) return;
  const item = news.find(function(n) { return Number(n.id) === id; });
  if (!item) return;
  // إذا كان المستخدم في news.html?id=X، وجّهه لصفحة الخبر
  window.location.href = `news-article.html?id=${id}`;
}

/* =========================================================
   ARTICLE DETAILS
========================================================= */

function initializeArticleDetails() {
  const container = document.getElementById("articleDetails");
  if (!container) return;

  const id = Number(getQueryParam("id"));
  const item = articles.find(function(a) { return a.id === id; });

  if (!item) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>المقال غير موجود</h2>
        <p>عذراً، لم نتمكن من العثور على المقال المطلوب.</p>
        <a class="article-back" href="articles.html">العودة إلى المقالات</a>
      </div>
    `;
    return;
  }

  document.title = item.title + " | مجلّتكم";
  saveLastRead(item.id);
  addToHistory(item.id, "article");

  container.innerHTML = `
    <article class="article-detail">
      <img class="article-detail-image" src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}">
      <div class="article-detail-content">
        <span class="eyebrow">${escapeHTML(item.category)}</span>
        <div class="meta-row">
          <span>📅 ${formatDate(item.date)}</span>
          <span>✍️ ${escapeHTML(item.author)}</span>
        </div>
        <h1>${escapeHTML(item.title)}</h1>
        <div class="article-lead">${escapeHTML(item.excerpt)}</div>
        <div class="article-text">${item.content.split("\n").map(function(p) { return p.trim() ? "<p>" + escapeHTML(p) + "</p>" : ""; }).join("")}</div>
        <a class="article-back" href="articles.html">← العودة إلى المقالات</a>
      </div>
    </article>
  `;
}

/* =========================================================
   NEWS DETAILS
========================================================= */

function initializeNewsDetails() {
  const container = document.getElementById("newsArticleDetails");
  if (!container) return;

  const id = Number(getQueryParam("id"));
  const item = news.find(function(n) { return n.id === id; });

  if (!item) {
    container.innerHTML = `
      <div class="empty-state">
        <h2>الخبر غير موجود</h2>
        <p>عذراً، لم نتمكن من العثور على الخبر المطلوب.</p>
        <a class="article-back" href="news.html">العودة إلى الأخبار</a>
      </div>
    `;
    return;
  }

  document.title = item.title + " | مجلّتكم";
  saveLastRead(item.id);
  addToHistory(item.id, "news");

  const timeHtml = item.time
    ? `<span>🕐 ${escapeHTML(item.time)}</span>`
    : "";

  container.innerHTML = `
    <article class="article-detail">
      <img class="article-detail-image" src="${escapeHTML(item.image)}" alt="${escapeHTML(item.title)}">
      <div class="article-detail-content">
        <span class="eyebrow">${escapeHTML(item.category)}</span>
        <div class="meta-row">
          <span>📅 ${formatDate(item.date)}</span>
          ${timeHtml}
        </div>
        <h1>${escapeHTML(item.title)}</h1>
        <div class="article-lead">${escapeHTML(item.excerpt)}</div>
        <div class="article-text">${item.content.split("\n").map(function(p) { return p.trim() ? "<p>" + escapeHTML(p) + "</p>" : ""; }).join("")}</div>
        <a class="article-back" href="news.html">← العودة إلى الأخبار</a>
      </div>
    </article>
  `;
}

/* =========================================================
   NEWSLETTER
========================================================= */

function setupNewsletter() {
  const form = document.getElementById("newsletterForm");
  if (!form) return;

  form.addEventListener("submit", function(e) {
    e.preventDefault();
    const input = form.querySelector("input");
    if (!input || !input.value.trim()) return;
    alert("✅ تم تسجيل بريدك الإلكتروني بنجاح.");
    input.value = "";
  });
}

/* =========================================================
   INITIALIZATION
========================================================= */

document.addEventListener("DOMContentLoaded", function() {
  if (typeof articles === "undefined" || typeof news === "undefined") {
    console.error("❌ البيانات غير متوفرة — تأكد من تحميل js/articles.js و js/news.js قبل app.js");
    return;
  }

  initializeTheme();
  setupTheme();
  setupNavigation();
  setupMobileMenu();
  setupSearch();
  setupNewsletter();

  const page = document.body.dataset.page || "home";

  if (page === "home") {
    initializeHome();
  } else if (page === "articles") {
    loadCategoryFromURL();
    renderCategoryFilter();
    renderArticlesPage();
  } else if (page === "article") {
    initializeArticleDetails();
  } else if (page === "news") {
    setupNewsFilters();
    renderNewsPage();
    handleNewsQuery();
  } else if (page === "news-article") {
    initializeNewsDetails();
  }

  console.log("✅ تم تحميل مجلّتكم بنجاح");
  console.log("📚 عدد المقالات:", articles.length);
  console.log("📰 عدد الأخبار:", news.length);
});

/* sharing.js */
(function () {
    "use strict";

    // نسخ الرابط
    async function copyURL(url) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(url);
                return true;
            } catch (error) {
                // استخدام الحل الاحتياطي
            }
        }

        try {
            const textarea = document.createElement("textarea");
            textarea.value = url;
            textarea.setAttribute("readonly", "");
            textarea.style.position = "fixed";
            textarea.style.left = "-9999px";

            document.body.appendChild(textarea);
            textarea.select();

            const copied = document.execCommand("copy");
            textarea.remove();

            return copied;
        } catch (error) {
            return false;
        }
    }

    // تنزيل الصورة
    function downloadImage(file) {
        if (!file) return false;

        try {
            const objectURL = URL.createObjectURL(file);
            const link = document.createElement("a");

            link.href = objectURL;
            link.download = file.name || "article-image.jpg";

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(function () {
                URL.revokeObjectURL(objectURL);
            }, 1000);

            return true;
        } catch (error) {
            return false;
        }
    }

    // مشاركة المحتوى
    async function share(details) {
        const data = {
            title: details.title || document.title,
            text: details.text || "",
            url: details.url || window.location.href
        };
        const shareText = [data.text, data.url].filter(Boolean).join("\n");

        if (navigator.share && details.imageFile && navigator.canShare) {
            const imageShareData = {
                title: data.title,
                text: shareText,
                files: [details.imageFile]
            };

            try {
                if (navigator.canShare(imageShareData)) {
                    await navigator.share(imageShareData);
                    return "shared-with-image";
                }
            } catch (error) {
                if (error.name === "AbortError") {
                    return "cancelled";
                }
                console.warn("تعذرت مشاركة صورة الخبر:", error);
            }
        }

        if (navigator.share) {
            try {
                await navigator.share({
                    title: data.title,
                    text: shareText,
                    url: data.url
                });
                return "shared-without-image";
            } catch (error) {
                if (error.name === "AbortError") {
                    return "cancelled";
                }
                console.warn("تعذرت مشاركة الخبر:", error);
            }
        }

        return "unsupported";
    }

    window.MajalatiSharing = {
        share: share,
        copyURL: copyURL,
        downloadImage: downloadImage
    };

    document.addEventListener("DOMContentLoaded", function () {

        const button = document.getElementById("shareArticle");
        const feedback = document.getElementById("shareFeedback");
        const page = document.body.dataset.page || "";

        let itemId = null;

        try {
            const params = new URLSearchParams(window.location.search);
            const id = params.get("id");

            if (id !== null && id !== "") {
                itemId = Number(id);
            }
        } catch (error) {
            itemId = null;
        }

        const items = page === "news-article"
            ? [
                ...(window.MajalatiData?.news || []),
                ...(window.MajalatiData?.articles || [])
            ]
            : (window.MajalatiData?.articles || []);

        const item = items.find(function (entry) {
            return Number(entry.id) === itemId;
        });

        const articleURL = window.location.href;

        const title =
            item?.title ||
            document.querySelector('meta[property="og:title"]')?.content ||
            document.title ||
            "مجلة تي";

        const text =
            item?.excerpt ||
            document.querySelector('meta[property="og:description"]')?.content ||
            "";

        let image = "";

        if (item?.image) {
            try {
                image = new URL(item.image, document.baseURI).href;
            } catch (error) {
                image = "";
            }
        }

        let shareURL = articleURL;
        if (page === "news-article" && item && /^https?:$/.test(window.location.protocol)) {
            const metadataURL = new URL("/share", window.location.origin);
            metadataURL.searchParams.set("id", String(item.id));
            metadataURL.searchParams.set("title", title);
            metadataURL.searchParams.set("description", text);
            if (image) metadataURL.searchParams.set("image", image);
            shareURL = metadataURL.href;
        }

        let imageFile = null;
        let imagePromise = Promise.resolve(null);

        // تجهيز الصورة في الخلفية دون تعطيل زر المشاركة
        async function prepareImage() {
            if (!image) return null;

            try {
                const response = await fetch(image, {
                    mode: "cors",
                    credentials: "omit"
                });

                if (!response.ok) {
                    throw new Error("Image could not be loaded");
                }

                const blob = await response.blob();
                const mimeType = blob.type || "image/jpeg";

                let extension = "jpg";

                if (mimeType === "image/png") extension = "png";
                else if (mimeType === "image/webp") extension = "webp";
                else if (mimeType === "image/gif") extension = "gif";

                imageFile = new File(
                    [blob],
                    "article-image." + extension,
                    { type: mimeType }
                );

                return imageFile;

            } catch (error) {
                console.warn("تعذر تجهيز صورة المقال:", error);
                imageFile = null;
                return null;
            }
        }

        if (image) {
            if (button) {
                button.disabled = true;
                button.setAttribute("aria-busy", "true");
            }
            if (feedback) feedback.textContent = "جارٍ تجهيز صورة الخبر للمشاركة...";
            imagePromise = prepareImage();
            imagePromise.then(function (file) {
                if (button) {
                    button.disabled = false;
                    button.removeAttribute("aria-busy");
                }
                if (feedback) {
                    feedback.textContent = file
                        ? ""
                        : "تعذر تجهيز الصورة؛ ستُشارك بيانات الخبر فقط.";
                }
            });
        }

        // روابط شبكات التواصل
        const encodedURL = encodeURIComponent(shareURL);
        const encodedXText = encodeURIComponent(
            title + (text ? "\n" + text : "")
        );

        const encodedWhatsAppText = encodeURIComponent(
            title + (text ? "\n" + text : "") + "\n" + shareURL
        );

        const targets = {
            whatsapp:
                "https://wa.me/?text=" + encodedWhatsAppText,

            facebook:
                "https://www.facebook.com/sharer/sharer.php?u=" + encodedURL,

            x:
                "https://twitter.com/intent/tweet?text=" +
                encodedXText + "&url=" + encodedURL,

            tiktok:
                "https://www.tiktok.com/"
        };

        // تجهيز أزرار المشاركة
        document.querySelectorAll("[data-share-network]").forEach(function (link) {

            const network = link.dataset.shareNetwork;

            if (network === "native") {
                link.addEventListener("click", async function (event) {
                    event.preventDefault();
                    await handleShare(link);
                });

                return;
            }

            if (network === "tiktok") {
                link.href = targets.tiktok;
                link.target = "_blank";
                link.rel = "noopener noreferrer";

                link.addEventListener("click", async function () {
                    const copied = await copyURL(shareURL);
                    if (feedback) {
                        feedback.textContent = copied
                            ? "نُسخ رابط الخبر؛ الصقه في TikTok للمشاركة."
                            : "تعذر نسخ الرابط. يمكنك نسخه من شريط العنوان.";
                    }
                });

                return;
            }

            if (targets[network]) {
                link.href = targets[network];
                link.target = "_blank";
                link.rel = "noopener noreferrer";
            }
        });

        // التعامل مع زر المشاركة
        async function handleShare() {
            try {
                const result = await share({
                    title: title,
                    text: text,
                    url: shareURL,
                    imageFile: imageFile
                });

                const messages = {
                    "shared-with-image": "تمت مشاركة الخبر بعنوانه ووصفه وصورته.",
                    "shared-without-image": "تمت مشاركة العنوان والوصف والرابط؛ لا يدعم الجهاز إرفاق الصورة.",
                    cancelled: "تم إلغاء المشاركة",
                    unsupported: "المتصفح لا يدعم المشاركة المباشرة؛ استخدم أزرار المنصات.",
                    failed: "تعذرت المشاركة"
                };

                if (feedback) feedback.textContent = messages[result] || "تعذرت المشاركة";

            } catch (error) {
                console.warn("Share failed:", error);
                if (feedback) feedback.textContent = "تعذرت المشاركة.";
            }
        }

        if (button) {
            button.addEventListener("click", async function () {
                await handleShare();
            });
        }
    });

})();

/* pagination.js */
(function () {
	"use strict";

	function render(container, currentPage, totalPages, onChange) {
		if (!container) return;
		const total = Math.max(0, Number(totalPages) || 0);
		const current = Math.min(Math.max(1, Number(currentPage) || 1), Math.max(1, total));

		if (total <= 1) {
			container.replaceChildren();
			return;
		}

		const fragment = document.createDocumentFragment();
		for (let page = 1; page <= total; page += 1) {
			const button = document.createElement("button");
			button.type = "button";
			button.textContent = String(page);
			button.className = page === current ? "active" : "";
			button.setAttribute("aria-label", "الصفحة " + page);
			button.setAttribute("aria-current", page === current ? "page" : "false");
			button.addEventListener("click", function () {
				if (typeof onChange === "function") onChange(page);
			});
			fragment.appendChild(button);
		}
		container.replaceChildren(fragment);
	}

	window.MajalatiPagination = { render: render };
})();

/* news-article.js */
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

  const formattedTime = new Intl.DateTimeFormat("ar-MA", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(now);
  clock.textContent = formattedTime + " (GMT)";
  clock.dir = "ltr";
  clock.title = "توقيت غرينتش (GMT)";
  clock.setAttribute("aria-label", "الوقت بتوقيت غرينتش (GMT)");
}

function weatherIcon(code, isDay) {
  if (code === 0) return isDay ? "fa-sun" : "fa-moon";
  if (code <= 3) return isDay ? "fa-cloud-sun" : "fa-cloud-moon";
  if (code <= 48) return "fa-smog";
  if (code <= 67) return "fa-cloud-rain";
  if (code <= 77) return "fa-snowflake";
  if (code <= 82) return "fa-cloud-showers-heavy";
  if (code === 85 || code === 86) return "fa-snowflake";
  if (code >= 95) return "fa-cloud-bolt";
  return "fa-cloud";
}

function weatherColor(code, isDay) {
  if (code === 0) return isDay ? "#f4b400" : "#b3c7ff";
  if (code <= 3) return isDay ? "#2196f3" : "#90a4ae";
  if (code <= 48) return "#90a4ae";
  if (code <= 67) return "#2196f3";
  if (code <= 77) return "#29b6f6";
  if (code <= 82) return "#0288d1";
  if (code === 85 || code === 86) return "#29b6f6";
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
    const isDay = data.current_weather.is_day !== 0;
    const icon = weatherIcon(data.current_weather.weathercode, isDay);

    weather.innerHTML =
      '<i class="fa-solid ' + icon + '" aria-hidden="true"></i>' +
      '<span id="temp">' + temperature + "°</span>";
    weather.querySelector("i").style.color = weatherColor(data.current_weather.weathercode, isDay);
    weather.title = "حالة الطقس في الرباط";
  } catch (error) {
    console.warn("تعذر جلب حالة الطقس:", error);
    weather.innerHTML =
      '<i class="fa-solid fa-temperature-half" aria-hidden="true"></i>' +
      '<span id="temp">--°</span>';
  }
}

function formatNewsContent(content) {
  const source = String(content || "");
  const hasHTMLFragments = /<\/?(?:p|h[1-6]|ul|ol|li|blockquote|div|section|article|strong|b|em|i|u|s|del|mark|code|pre|br|span|a)\b[^>]*>/i.test(source);

  if (hasHTMLFragments) {
    // Parse in an inert template, then serialize only safe tags and escaped text.
    const template = document.createElement("template");
    template.innerHTML = source;

    const allowedTags = new Set([
      "p", "strong", "b", "em", "i", "u", "s", "del", "mark",
      "code", "pre", "ul", "ol", "li", "blockquote", "br"
    ]);
    const discardedTags = new Set([
      "script", "style", "iframe", "object", "embed", "svg", "math",
      "template", "noscript"
    ]);

    function serializeSafeNode(node) {
      if (node.nodeType === 3) {
        return escapeHTML(node.nodeValue);
      }
      if (node.nodeType !== 1) return "";

      const tag = node.tagName.toLowerCase();
      if (discardedTags.has(tag)) return "";

      const children = Array.from(node.childNodes).map(serializeSafeNode).join("");
      const heading = tag.match(/^h[1-6]$/);
      if (heading) {
        const safeHeading = Number(tag[1]) <= 2 ? "h2" : "h3";
        return "<" + safeHeading + ">" + children + "</" + safeHeading + ">";
      }
      if (tag === "br") return "<br>";
      if (allowedTags.has(tag)) {
        return "<" + tag + ">" + children + "</" + tag + ">";
      }

      // Unwrap unknown formatting elements; never copy their attributes or markup.
      return children;
    }

    return Array.from(template.content.childNodes).map(serializeSafeNode).join("");
  }

  return source
    .split("\n")
    .map(function (line) {
      const trimmed = line.trim();
      if (!trimmed) return "";
      const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        const tag = heading[1].length <= 2 ? "h2" : "h3";
        return "<" + tag + ">" + escapeHTML(heading[2]) + "</" + tag + ">";
      }
      return "<p>" + escapeHTML(trimmed) + "</p>";
    })
    .join("");
}

function updateReadingProgress() {
  const progress = document.getElementById("readingProgress");
  const backToTop = document.getElementById("backToTop");
  if (!progress) return;

  const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
  const percent = scrollableHeight > 0
    ? Math.min(100, Math.max(0, Math.round((window.scrollY / scrollableHeight) * 100)))
    : 100;

  progress.setAttribute("aria-valuenow", String(percent));
  progress.setAttribute("aria-valuetext", percent + "٪");
  progress.querySelector(".reading-progress-bar").style.transform =
    "scaleX(" + percent / 100 + ")";

  if (backToTop) backToTop.hidden = window.scrollY < 400;
}

// ===== دالة تحميل المقالات ذات الصلة =====
function loadRelatedArticles(currentId, currentCategory) {
  const relatedSection = document.getElementById('relatedArticles');
  const relatedGrid = document.getElementById('relatedGrid');
  if (!relatedSection || !relatedGrid) return;

  // جلب الأخبار والمقالات من مصدري البيانات
  const data = window.MajalatiData || {};
  const allNews = (data.news || []).concat(data.articles || []);

  if (allNews.length === 0) {
    relatedSection.style.display = 'none';
    return;
  }

  // فلترة الأخبار: نفس التصنيف + استثناء الخبر الحالي
  let related = allNews.filter(function (a) {
    return Number(a.id) !== Number(currentId) && a.category === currentCategory;
  });

  // إذا لم توجد أخبار كافية من نفس القسم، أكمل من باقي الأقسام
  if (related.length < 3) {
    const others = allNews.filter(function (a) {
      return Number(a.id) !== Number(currentId) && a.category !== currentCategory;
    });
    related = related.concat(others);
  }

  // أخذ أول 3 مقالات فقط
  related = related.slice(0, 3);

  if (related.length === 0) {
    relatedSection.style.display = 'none';
    return;
  }

  // توليد البطاقات
  relatedGrid.innerHTML = related.map(function (article) {
    return '<div class="related-card">' +
      '<a href="news-article.html?id=' + article.id + '">' +
      '<img src="' + escapeHTML(article.image) + '" alt="' + escapeHTML(article.title) + '" loading="lazy">' +
      '<h4>' + escapeHTML(article.title) + '</h4>' +
      '</a>' +
      '</div>';
  }).join('');

  // إظهار القسم
  relatedSection.style.display = 'block';
}

document.addEventListener("DOMContentLoaded", function () {
  if (document.body.dataset.page !== "news-article") return;

  updateClock();
  setInterval(updateClock, 1000);
  updateWeather();
  setInterval(updateWeather, 1800000);

  const params = new URLSearchParams(window.location.search);
  const newsId = Number(params.get("id")) || 101;
  const data = window.MajalatiData || {};
  const allItems = (data.news || []).concat(data.articles || []);
  const item = allItems.find(function (entry) {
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
  const articleContent = document.getElementById("newsContent");
  articleContent.innerHTML = formatNewsContent(item.content);

  const wordCount = articleContent.innerText.trim().split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));
  document.getElementById("readingTime").textContent =
    "مدة القراءة: " + readingMinutes + " " + (readingMinutes === 1 ? "دقيقة" : "دقائق");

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

  // ✅ استدعاء دالة المقالات ذات الصلة
  loadRelatedArticles(item.id, item.category);

  const backToTop = document.getElementById("backToTop");
  if (backToTop) {
    backToTop.addEventListener("click", function () {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth"
      });
    });
  }

  let progressFrame = null;
  function scheduleProgressUpdate() {
    if (progressFrame !== null) return;
    progressFrame = window.requestAnimationFrame(function () {
      progressFrame = null;
      updateReadingProgress();
    });
  }

  window.addEventListener("scroll", scheduleProgressUpdate, { passive: true });
  window.addEventListener("resize", scheduleProgressUpdate);
  updateReadingProgress();
});
