/* Interactive Gemini Tour Guide chatbot widget. */
(function () {
  "use strict";

  const fab = document.getElementById("chat-fab");
  const fabLabel = document.getElementById("chat-fab-label");
  const drawer = document.getElementById("chat-drawer");
  const titleEl = document.getElementById("chat-title");
  const subtitleEl = document.getElementById("chat-subtitle");
  const clearBtn = document.getElementById("chat-clear");
  const closeBtn = document.getElementById("chat-close");
  const messagesEl = document.getElementById("chat-messages");
  const startersEl = document.getElementById("chat-starters");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send");

  const COPY = {
    en: {
      fab: "Ask Gemini Guide",
      title: "Gemini Tour Guide",
      subtitle: "Chat to decide a place & jump to directions",
      clearTitle: "Clear conversation",
      closeLabel: "Close chat",
      placeholder: "e.g. Suggest a fish restaurant in Sultanahmet...",
      send: "Send",
      welcome: "Hi! Tell me what you feel like doing or where you want to go in Türkiye. Once you decide, you can select the venue right on screen and jump straight to walking directions.",
      thinking: "Gemini is thinking…",
      errorPrefix: "Could not reach Gemini: ",
      selectBtn: "Select on screen",
      directionsBtn: "Select & go to directions",
      selecting: "Finding place…",
      notFound: "Could not find this place on Google Maps. Try giving a neighborhood or city.",
      selectedDone: "Selected on screen",
      openMapsNow: "Open directions in Google Maps",
      starters: [
        "Suggest a good fish restaurant in Sultanahmet",
        "Recommend a quiet cafe nearby",
        "What should I visit around here?"
      ],
      categories: { eat: "Eat", shop: "Shop", visit: "Visit" }
    },
    tr: {
      fab: "Gemini Rehber",
      title: "Gemini Gezi Rehberi",
      subtitle: "Sohbet et, karar ver ve direkt yol tarifine geç",
      clearTitle: "Sohbeti temizle",
      closeLabel: "Sohbeti kapat",
      placeholder: "Örn. Sultanahmet'te güzel bir balıkçı öner...",
      send: "Gönder",
      welcome: "Merhaba! Ne yapmak istediğini ya da nereye gitmek istediğini yaz. Karar verdiğin mekânı tek tıkla ekranda seçip hemen detaylara ve yürüyüş yol tarifine geçebilirsin.",
      thinking: "Gemini yazıyor…",
      errorPrefix: "Gemini'ye ulaşılamadı: ",
      selectBtn: "Ekranda seç",
      directionsBtn: "Seç & yol tarifine geç",
      selecting: "Mekân bulunuyor…",
      notFound: "Bu mekân Google Maps'te bulunamadı. Semt veya şehir ekleyerek tekrar sorabilirsin.",
      selectedDone: "Ekranda seçildi",
      openMapsNow: "Google Maps yol tarifini aç",
      starters: [
        "Sultanahmet'te güzel bir balıkçı öner",
        "Yakınımda sakin bir kafe önerir misin?",
        "Çevrede gezilecek en iyi yer neresi?"
      ],
      categories: { eat: "Yeme & İçme", shop: "Alışveriş", visit: "Gezi" }
    }
  };

  const CHAT_STORAGE_KEY = "ltg_chat_history";
  const MAX_STORED_MESSAGES = 30;

  function loadHistory() {
    try {
      const raw = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(item => item && (item.role === "user" || item.role === "model") && typeof item.text === "string")
        .slice(-MAX_STORED_MESSAGES);
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      const clean = history
        .filter(item => !item.isError)
        .slice(-MAX_STORED_MESSAGES);
      window.sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage errors
    }
  }

  let lang = "en";
  let history = loadHistory(); // { role: "user" | "model", text: string, recommendations?: [], isError?: boolean }
  let pending = false;
  let activeRequest = null;

  function c() {
    return COPY[lang] || COPY.en;
  }

  function esc(text) {
    return String(text).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function applyCopy() {
    const t = c();
    fabLabel.textContent = t.fab;
    titleEl.textContent = t.title;
    subtitleEl.textContent = t.subtitle;
    clearBtn.title = t.clearTitle;
    clearBtn.setAttribute("aria-label", t.clearTitle);
    closeBtn.setAttribute("aria-label", t.closeLabel);
    input.placeholder = t.placeholder;
    sendBtn.textContent = t.send;
    renderStarters();
    renderMessages();
  }

  function renderStarters() {
    if (history.length > 0) {
      startersEl.innerHTML = "";
      startersEl.hidden = true;
      return;
    }
    startersEl.hidden = false;
    startersEl.innerHTML = c().starters.map(text => (
      '<button type="button" class="chat-starter" data-prompt="' + esc(text) + '">' + esc(text) + "</button>"
    )).join("");
  }

  function renderMessages() {
    const t = c();
    let html =
      '<div class="chat-bubble model welcome">' +
      "<p>" + esc(t.welcome) + "</p>" +
      "</div>";

    history.forEach((entry, msgIndex) => {
      const cls = "chat-bubble " + entry.role + (entry.isError ? " error" : "");
      html += '<div class="' + cls + '"><p>' + esc(entry.text) + "</p>";
      if (Array.isArray(entry.recommendations) && entry.recommendations.length) {
        html += '<div class="chat-recs">';
        entry.recommendations.forEach((rec, recIndex) => {
          const catLabel = rec.category && t.categories[rec.category] ? t.categories[rec.category] : "";
          html +=
            '<div class="chat-rec-card" data-msg="' + msgIndex + '" data-rec="' + recIndex + '">' +
            '<div class="chat-rec-head">' +
            '<strong class="chat-rec-name">' + esc(rec.name) + "</strong>" +
            (catLabel ? '<span class="chat-rec-tag cat-' + esc(rec.category) + '">' + esc(catLabel) + "</span>" : "") +
            "</div>" +
            (rec.reason ? '<p class="chat-rec-reason">' + esc(rec.reason) + "</p>" : "") +
            '<div class="chat-rec-actions">' +
            '<button type="button" class="btn btn-sm btn-outline-dark chat-rec-select" data-mode="select">' +
            esc(t.selectBtn) + "</button>" +
            '<button type="button" class="btn btn-sm btn-accent chat-rec-select" data-mode="directions">' +
            esc(t.directionsBtn) + "</button>" +
            "</div>" +
            '<div class="chat-rec-status" role="status"></div>' +
            "</div>";
        });
        html += "</div>";
      }
      html += "</div>";
    });

    if (pending) {
      html += '<div class="chat-bubble model typing"><p>' + esc(t.thinking) + "</p></div>";
    }

    messagesEl.innerHTML = html;
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function openDrawer() {
    drawer.hidden = false;
    fab.setAttribute("aria-expanded", "true");
    fab.classList.add("open");
    renderStarters();
    renderMessages();
    setTimeout(() => input.focus(), 50);
  }

  function closeDrawer() {
    drawer.hidden = true;
    fab.setAttribute("aria-expanded", "false");
    fab.classList.remove("open");
  }

  async function sendMessage(rawText) {
    const text = rawText.trim();
    if (!text || pending) return;

    history.push({ role: "user", text });
    saveHistory();
    input.value = "";
    pending = true;
    sendBtn.disabled = true;
    renderStarters();
    renderMessages();

    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;

    const appContext = window.TourApp?.getChatContext ? window.TourApp.getChatContext() : { lang };
    const payload = {
      messages: history
        .filter(item => !item.isError)
        .slice(-20)
        .map(item => ({ role: item.role, text: item.text })),
      lang: appContext.lang || lang,
      origin: appContext.origin || null,
      visit_at: appContext.visit_at || null,
      category: appContext.category || null,
      places: appContext.places || [],
      visited_places: appContext.visited_places || []
    };

    try {
      const response = await window.TourData.sendChat(payload, request.signal);
      if (request.signal.aborted) return;
      history.push({
        role: "model",
        text: response.reply || "",
        recommendations: Array.isArray(response.recommendations) ? response.recommendations : []
      });
      saveHistory();
    } catch (error) {
      if (request.signal.aborted) return;
      history.push({
        role: "model",
        text: c().errorPrefix + (error?.message || ""),
        isError: true
      });
    } finally {
      if (!request.signal.aborted) {
        pending = false;
        sendBtn.disabled = false;
        renderMessages();
      }
    }
  }

  async function handleRecommendationClick(button) {
    const card = button.closest(".chat-rec-card");
    if (!card || !window.TourApp?.selectFromChat) return;
    const msgIdx = Number(card.getAttribute("data-msg"));
    const recIdx = Number(card.getAttribute("data-rec"));
    const rec = history[msgIdx]?.recommendations?.[recIdx];
    if (!rec) return;

    const focusDirections = button.getAttribute("data-mode") === "directions";
    const statusEl = card.querySelector(".chat-rec-status");
    const buttons = card.querySelectorAll(".chat-rec-select");
    buttons.forEach(btn => { btn.disabled = true; });
    statusEl.textContent = c().selecting;
    statusEl.className = "chat-rec-status";

    try {
      const outcome = await window.TourApp.selectFromChat(rec, { focusDirections });
      if (!outcome) {
        statusEl.textContent = c().notFound;
        statusEl.className = "chat-rec-status warn";
        return;
      }
      statusEl.className = "chat-rec-status ok";
      statusEl.innerHTML =
        esc(c().selectedDone) + " · " +
        '<a href="' + esc(outcome.directionsUrl) + '" target="_blank" rel="noopener">' +
        esc(c().openMapsNow) + "</a>";
      if (window.matchMedia("(max-width: 991.98px)").matches) {
        closeDrawer();
      }
    } catch (error) {
      if (error.name === "AbortError") {
        statusEl.textContent = "";
        return;
      }
      statusEl.textContent = error?.message || c().notFound;
      statusEl.className = "chat-rec-status warn";
    } finally {
      buttons.forEach(btn => { btn.disabled = false; });
    }
  }

  fab.addEventListener("click", () => {
    if (drawer.hidden) openDrawer();
    else closeDrawer();
  });

  closeBtn.addEventListener("click", closeDrawer);

  clearBtn.addEventListener("click", () => {
    activeRequest?.abort();
    pending = false;
    sendBtn.disabled = false;
    history = [];
    try { window.sessionStorage.removeItem(CHAT_STORAGE_KEY); } catch { /* ignore */ }
    renderStarters();
    renderMessages();
    input.focus();
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    sendMessage(input.value);
  });

  startersEl.addEventListener("click", event => {
    const btn = event.target.closest(".chat-starter");
    if (!btn) return;
    sendMessage(btn.getAttribute("data-prompt") || "");
  });

  messagesEl.addEventListener("click", event => {
    const btn = event.target.closest(".chat-rec-select");
    if (!btn) return;
    handleRecommendationClick(btn);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !drawer.hidden) {
      closeDrawer();
    }
  });

  window.TourChat = {
    setLanguage(nextLang) {
      lang = COPY[nextLang] ? nextLang : "en";
      applyCopy();
    },
    open: openDrawer,
    close: closeDrawer
  };

  applyCopy();
})();
