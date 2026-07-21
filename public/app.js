// ---------- Tabs ----------
const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    panels.forEach((p) => {
      p.hidden = p.dataset.panel !== tab.dataset.tab;
    });
  });
});

// ---------- Default dates ----------
function isoDaysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
document.getElementById("f-depart").value = isoDaysFromNow(45);
document.getElementById("f-return").value = isoDaysFromNow(48);
document.getElementById("s-checkin").value = isoDaysFromNow(45);
document.getElementById("s-checkout").value = isoDaysFromNow(48);
document.getElementById("p-depart").value = isoDaysFromNow(45);
document.getElementById("p-return").value = isoDaysFromNow(48);

// ---------- Airport autocomplete ----------
function wireAirportAutocomplete(inputId, listId) {
  const input = document.getElementById(inputId);
  const list = document.getElementById(listId);
  let results = [];
  let activeIndex = -1;
  let debounceTimer;

  function hide() {
    list.hidden = true;
    list.innerHTML = "";
    activeIndex = -1;
  }

  function render() {
    if (!results.length) {
      hide();
      return;
    }
    list.innerHTML = results
      .map(
        (a, i) =>
          `<button type="button" class="autocomplete-option${i === activeIndex ? " is-active" : ""}" data-code="${a.code}">
            <span class="ac-code">${a.code}</span><span class="ac-name">${a.name} — ${a.city}, ${a.country}</span>
          </button>`
      )
      .join("");
    list.hidden = false;
  }

  input.addEventListener("input", () => {
    const query = input.value.trim();
    clearTimeout(debounceTimer);
    if (!query) {
      results = [];
      hide();
      return;
    }
    debounceTimer = setTimeout(async () => {
      try {
        results = await fetchJSON(`/api/airports?q=${encodeURIComponent(query)}`);
        activeIndex = -1;
        render();
      } catch {
        hide();
      }
    }, 120);
  });

  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".autocomplete-option");
    if (!btn) return;
    input.value = btn.dataset.code;
    hide();
    input.focus();
  });

  input.addEventListener("keydown", (e) => {
    if (list.hidden || !results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, results.length - 1);
      render();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      render();
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      input.value = results[activeIndex].code;
      hide();
    } else if (e.key === "Escape") {
      hide();
    }
  });

  input.addEventListener("blur", () => {
    // Let a click on an option register before the list disappears.
    setTimeout(hide, 150);
  });
}

wireAirportAutocomplete("f-origin", "f-origin-list");
wireAirportAutocomplete("p-origin", "p-origin-list");

// ---------- Destination autocomplete: "Anywhere" + popular/recent chips ----------
// Distinct from wireAirportAutocomplete above because the destination field
// mixes three kinds of rows (a pinned "Anywhere" action, quick-select chips,
// and normal text matches) instead of one flat result list, and typing
// "Anywhere" as literal input text is how anywhere-mode is selected on submit.
const RECENT_DESTINATIONS_KEY = "farehawk_recent_destinations";

function getRecentDestinations() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_DESTINATIONS_KEY) || "[]");
  } catch {
    return [];
  }
}

function pushRecentDestination(code) {
  if (!code || code.toUpperCase() === "ANYWHERE") return;
  const recent = getRecentDestinations().filter((c) => c !== code);
  recent.unshift(code);
  localStorage.setItem(RECENT_DESTINATIONS_KEY, JSON.stringify(recent.slice(0, 5)));
}

let popularDestinations = [];
fetchJSON("/api/cities")
  .then((cities) => {
    popularDestinations = cities;
  })
  .catch(() => {});

function wireDestinationAutocomplete(inputId, listId) {
  const input = document.getElementById(inputId);
  const list = document.getElementById(listId);
  let matches = [];
  let debounceTimer;

  const anywhereRow = `<button type="button" class="autocomplete-anywhere" data-code="Anywhere">✦ Anywhere — cheapest across every destination</button>`;

  function hide() {
    list.hidden = true;
    list.innerHTML = "";
  }

  function renderChipsAndAnywhere() {
    const recent = getRecentDestinations();
    const codes = [...new Set([...recent, ...popularDestinations.map((c) => c.code)])].slice(0, 8);
    const chipsHtml = codes.length
      ? `<div class="autocomplete-chips-label">${recent.length ? "Recent &amp; popular" : "Popular destinations"}</div>
         <div class="autocomplete-chips">${codes
           .map((code) => {
             const city = popularDestinations.find((c) => c.code === code);
             return `<button type="button" class="chip" data-code="${code}">${code}${city ? ` · ${city.name}` : ""}</button>`;
           })
           .join("")}</div>`
      : "";
    list.innerHTML = anywhereRow + chipsHtml;
    list.hidden = false;
  }

  function renderMatches() {
    list.innerHTML =
      anywhereRow +
      matches
        .map(
          (a) =>
            `<button type="button" class="autocomplete-option" data-code="${a.code}">
              <span class="ac-code">${a.code}</span><span class="ac-name">${a.name} — ${a.city}, ${a.country}</span>
            </button>`
        )
        .join("");
    list.hidden = false;
  }

  input.addEventListener("focus", () => {
    if (!input.value.trim()) renderChipsAndAnywhere();
  });

  input.addEventListener("input", () => {
    const query = input.value.trim();
    clearTimeout(debounceTimer);
    if (!query) {
      renderChipsAndAnywhere();
      return;
    }
    debounceTimer = setTimeout(async () => {
      try {
        matches = await fetchJSON(`/api/airports?q=${encodeURIComponent(query)}`);
        renderMatches();
      } catch {
        hide();
      }
    }, 120);
  });

  list.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-code]");
    if (!btn) return;
    input.value = btn.dataset.code;
    hide();
    input.focus();
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hide();
  });

  input.addEventListener("blur", () => {
    // Let a click on an option register before the list disappears.
    setTimeout(hide, 150);
  });
}

wireDestinationAutocomplete("f-destination", "f-destination-list");

// ---------- Packages: destination mode toggle ----------
const modeSelect = document.getElementById("p-mode");
const destField = document.getElementById("p-destination-field");
const countryField = document.getElementById("p-country-field");
modeSelect.addEventListener("change", () => {
  const isCountry = modeSelect.value === "country";
  destField.hidden = isCountry;
  countryField.hidden = !isCountry;
  document.getElementById("p-destination").required = !isCountry;
  document.getElementById("p-country").required = isCountry;
});

// ---------- API status ----------
const statusEl = document.getElementById("api-status");
fetch("/api/cities")
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
  .then(() => {
    statusEl.textContent = "ONLINE";
  })
  .catch((err) => {
    statusEl.textContent = `UNREACHABLE (${err.message})`;
    statusEl.classList.add("is-error");
    console.error("[farehawk] /api/cities health check failed:", err);
  });

// ---------- Helpers ----------
function fmtMoney(value, currency) {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  return `${Math.round(value).toLocaleString()}`;
}

function fmtTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

function setState(container, message, kind) {
  container.innerHTML = `<p class="state-msg ${kind ? `is-${kind}` : ""}">${message}</p>`;
}

async function fetchJSON(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // res.statusText is always "" on HTTP/2 (no reason phrase in the spec), so
    // it can't be the only fallback — status code always renders something.
    throw new Error(body.error || `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""} — ${url}`);
  }
  return body;
}

function personalItemTag(status) {
  if (status === "yes") return `<span class="tag ok">● personal item</span>`;
  if (status === "no") return `<span class="tag bad">● cabin bag req'd</span>`;
  return `<span class="tag warn">● unverified</span>`;
}

function genuinenessTag(flag) {
  if (flag === "verified") return `<span class="tag ok">verified</span>`;
  if (flag === "unverified") return `<span class="tag warn">low review count</span>`;
  return `<span class="tag warn">no review data</span>`;
}

// ---------- Flights ----------
const resultsFlightsEl = document.getElementById("results-flights");
const exploreFlightsEl = document.getElementById("explore-flights");

document.getElementById("form-flights").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const destinationRaw = String(form.get("destination") || "").trim();
  const isAnywhere = destinationRaw.toUpperCase() === "ANYWHERE";
  const btn = e.target.querySelector(".scan-btn");
  btn.disabled = true;

  if (isAnywhere) {
    resultsFlightsEl.hidden = true;
    exploreFlightsEl.hidden = false;
    const params = new URLSearchParams();
    params.set("origin", String(form.get("origin")).toUpperCase());
    params.set("departureDate", form.get("departureDate"));
    if (form.get("returnDate")) params.set("returnDate", form.get("returnDate"));
    showExploreLoading(true);
    try {
      const data = await fetchJSON(`/api/flights/anywhere?${params}`);
      renderExplore(data);
    } catch (err) {
      showExploreLoading(false);
      renderExploreError(err.message);
    } finally {
      btn.disabled = false;
    }
    return;
  }

  exploreFlightsEl.hidden = true;
  resultsFlightsEl.hidden = false;
  pushRecentDestination(destinationRaw.toUpperCase());
  const params = new URLSearchParams();
  for (const [k, v] of form.entries()) {
    if (!v) continue;
    params.set(k, String(v).toUpperCase());
  }
  setState(resultsFlightsEl, "Scanning routes…", "loading");
  try {
    const data = await fetchJSON(`/api/flights?${params}`);
    renderFlights(resultsFlightsEl, data);
  } catch (err) {
    setState(resultsFlightsEl, `Scan failed: ${err.message}`, "error");
  } finally {
    btn.disabled = false;
  }
});

function renderFlights(container, data) {
  if (!data.offers?.length) {
    setState(
      container,
      `No offers matched your filters (excluded ${data.excludedByBaggageFilter} for baggage, ${data.excludedByDepartureTimeFilter} for departure time). Try widening the search.`
    );
    return;
  }
  container.innerHTML = data.offers
    .map(
      (o, i) => `
    <article class="card-flight" style="animation-delay:${i * 40}ms">
      <div class="stub">
        <div class="route">${o.departureAirport}<span class="arrow">✈ ${o.stops === 0 ? "direct" : `${o.stops} stop`} →</span>${o.arrivalAirport}</div>
        <div class="meta">
          <span>${o.carrierName ?? o.carrierCode}</span>
          <span>dep ${fmtTime(o.departureTime)}</span>
          <span>arr ${fmtTime(o.arrivalTime)}</span>
        </div>
        <div class="meta">${personalItemTag(o.personalItemOnly)}</div>
      </div>
      <div class="price-block">
        <div class="price">${fmtMoney(o.price)}<span class="price-currency">${o.currency}</span></div>
      </div>
    </article>`
    )
    .join("");
}

// ---------- Explore anywhere: map + sortable list ----------
let exploreMap;
let exploreMarkers = [];
let currentExploreData = null;
let currentExploreSort = "price";

document.getElementById("explore-sort").addEventListener("change", (e) => {
  currentExploreSort = e.target.value;
  if (currentExploreData) renderExploreList(currentExploreData);
});

function showExploreLoading(isLoading) {
  document.getElementById("explore-map-loading").hidden = !isLoading;
}

function ensureExploreMap() {
  if (exploreMap) return exploreMap;
  exploreMap = L.map("explore-map", { zoomControl: true }).setView([48, 10], 4);
  // CARTO's free dark basemap — no API key, and matches the radar theme far
  // better than default OSM tiles would.
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19,
  }).addTo(exploreMap);
  return exploreMap;
}

function clearExploreMarkers() {
  exploreMarkers.forEach((m) => m.remove());
  exploreMarkers = [];
}

function durationMinutes(offer) {
  const dep = new Date(offer.departureTime).getTime();
  const arr = new Date(offer.arrivalTime).getTime();
  if (Number.isNaN(dep) || Number.isNaN(arr)) return Infinity;
  return (arr - dep) / 60000;
}

function fmtDuration(mins) {
  if (!Number.isFinite(mins)) return "—";
  return `${Math.floor(mins / 60)}h${String(Math.round(mins % 60)).padStart(2, "0")}m`;
}

function viewFullList(code) {
  document.getElementById("f-destination").value = code;
  document.getElementById("form-flights").requestSubmit();
}

function pinPopupHtml(d) {
  const o = d.cheapestOffer;
  return `
    <div class="pin-popup">
      <div class="pp-city">${d.cityName}${d.country ? `, ${d.country}` : ""}</div>
      <div class="pp-price">${fmtMoney(o.price)} ${o.currency}</div>
      <div class="pp-meta">
        ${o.carrierName ?? o.carrierCode} · ${o.stops === 0 ? "direct" : `${o.stops} stop`}<br />
        dep ${fmtTime(o.departureTime)}
      </div>
      <button type="button" class="pp-link" data-code="${d.code}">View full list →</button>
    </div>`;
}

function renderExplore(data) {
  showExploreLoading(false);
  currentExploreData = data;
  const pins = data.destinationPins ?? [];

  document.getElementById("explore-count").textContent = pins.length
    ? `${pins.length} destination${pins.length === 1 ? "" : "s"} from ${data.origin}`
    : "No destinations found";

  const map = ensureExploreMap();
  clearExploreMarkers();

  if (!pins.length) {
    document.getElementById("explore-list").innerHTML =
      `<p class="state-msg">No offers found across ${data.destinationsSearched?.length ?? 0} destinations. Try different dates.</p>`;
    return;
  }

  const cheapestPrice = Math.min(...pins.map((d) => d.cheapestOffer.price));
  pins.forEach((d) => {
    const icon = L.divIcon({
      className: "",
      html: `<div class="price-pin${d.cheapestOffer.price === cheapestPrice ? " is-cheapest" : ""}">${fmtMoney(d.cheapestOffer.price)} ${d.cheapestOffer.currency}</div>`,
      iconSize: null,
    });
    const marker = L.marker([d.lat, d.lon], { icon }).addTo(map);
    marker.bindPopup(pinPopupHtml(d));
    marker.on("popupopen", () => {
      const link = document.querySelector(`.leaflet-popup .pp-link[data-code="${d.code}"]`);
      if (link) link.addEventListener("click", () => viewFullList(d.code));
    });
    exploreMarkers.push(marker);
  });

  map.fitBounds(
    pins.map((d) => [d.lat, d.lon]),
    { padding: [30, 30] }
  );
  map.invalidateSize();

  renderExploreList(data);
}

function renderExploreList(data) {
  const pins = [...(data.destinationPins ?? [])];
  if (currentExploreSort === "stops") pins.sort((a, b) => a.cheapestOffer.stops - b.cheapestOffer.stops);
  else if (currentExploreSort === "duration") pins.sort((a, b) => durationMinutes(a.cheapestOffer) - durationMinutes(b.cheapestOffer));
  else pins.sort((a, b) => a.cheapestOffer.price - b.cheapestOffer.price);

  const list = document.getElementById("explore-list");
  list.innerHTML = pins
    .map((d, i) => {
      const o = d.cheapestOffer;
      return `
      <article class="explore-card" data-code="${d.code}" style="animation-delay:${i * 30}ms">
        <div>
          <div class="ec-dest">${d.cityName} <span style="color:var(--ink-dim); font-size:0.75rem;">${d.code}</span></div>
          <div class="ec-meta">${o.carrierName ?? o.carrierCode} · ${o.stops === 0 ? "direct" : `${o.stops} stop`} · ${fmtDuration(durationMinutes(o))} ${personalItemTag(o.personalItemOnly)}</div>
        </div>
        <div class="ec-price">${fmtMoney(o.price)}<small>${o.currency}</small></div>
      </article>`;
    })
    .join("");

  list.querySelectorAll(".explore-card").forEach((card) => {
    card.addEventListener("click", () => viewFullList(card.dataset.code));
  });
}

function renderExploreError(message) {
  document.getElementById("explore-count").textContent = "Error";
  document.getElementById("explore-list").innerHTML = `<p class="state-msg is-error">Scan failed: ${message}</p>`;
}

// ---------- Stays ----------
document.getElementById("form-stays").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const params = new URLSearchParams();
  params.set("cityCode", form.get("cityCode").toUpperCase());
  params.set("cityName", form.get("cityName"));
  params.set("checkIn", form.get("checkIn"));
  params.set("checkOut", form.get("checkOut"));
  const container = document.getElementById("results-stays");
  setState(container, "Scanning stays…", "loading");
  const btn = e.target.querySelector(".scan-btn");
  btn.disabled = true;
  try {
    const data = await fetchJSON(`/api/stays?${params}`);
    renderStays(container, data);
  } catch (err) {
    setState(container, `Scan failed: ${err.message}`, "error");
  } finally {
    btn.disabled = false;
  }
});

function renderStays(container, data) {
  if (!data.listings?.length) {
    setState(container, "No stays matched your filters. Try a lower minimum review score or wider price bracket in farehawk.config.json.");
    return;
  }
  const failed = data.sourcesFailed?.length
    ? `<p class="state-msg is-error">Sources failed: ${data.sourcesFailed.map((f) => `${f.source} — ${f.reason}`).join("; ")}</p>`
    : "";
  container.innerHTML =
    failed +
    data.listings
      .map((l, i) => {
        const pct = Math.round((l.valueScore ?? 0) * 100);
        return `
    <article class="card-stay" style="animation-delay:${i * 40}ms">
      <div class="score-ring" style="--pct:${pct}"><span>${pct}</span></div>
      <div>
        <p class="name">${l.name}</p>
        <div class="meta">
          <span>${l.source}</span>
          <span>${l.type}</span>
          <span>review ${l.reviewScore?.toFixed(1) ?? "n/a"}${l.reviewCount ? ` (${l.reviewCount})` : ""}</span>
          ${genuinenessTag(l.genuinenessFlag)}
          <span>${l.distanceToCentreKm !== undefined ? `${l.distanceToCentreKm.toFixed(1)}km to centre` : "distance unknown"}</span>
          <span>${l.airport?.transferMinutes ? `${l.airport.transferMinutes}min from ${l.airport.code}` : ""}</span>
        </div>
        <div class="meta"><a class="book-link" href="${l.bookingLink}" target="_blank" rel="noopener">view listing →</a></div>
      </div>
      <div class="price-col">
        <div class="price">${fmtMoney(l.totalPrice)}<span class="price-currency">${l.currency}</span></div>
        <div class="meta">${fmtMoney(l.nightlyPrice)}/night</div>
      </div>
    </article>`;
      })
      .join("");
}

// ---------- Packages ----------
document.getElementById("form-packages").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const params = new URLSearchParams();
  params.set("origin", form.get("origin").toUpperCase());
  params.set("departureDate", form.get("departureDate"));
  params.set("returnDate", form.get("returnDate"));
  params.set("travelers", form.get("travelers"));
  params.set("budget", form.get("budget"));
  params.set("currency", form.get("currency").toUpperCase());
  if (modeSelect.value === "country") {
    params.set("country", form.get("country"));
  } else {
    params.set("destination", form.get("destination").toUpperCase());
  }
  const container = document.getElementById("results-packages");
  setState(container, "Optimising packages…", "loading");
  const btn = e.target.querySelector(".scan-btn");
  btn.disabled = true;
  try {
    const data = await fetchJSON(`/api/packages?${params}`);
    renderPackages(container, data, Number(form.get("budget")));
  } catch (err) {
    setState(container, `Optimisation failed: ${err.message}`, "error");
  } finally {
    btn.disabled = false;
  }
});

function packageCard(pkg, currency, budget, delay) {
  const pct = Math.min(100, Math.round((pkg.totalCost / budget) * 100));
  return `
    <article class="card-package" style="animation-delay:${delay}ms">
      <div class="pkg-head">
        <span class="destination">${pkg.destinationCityName}</span>
        <span class="total">${fmtMoney(pkg.totalCost)} ${currency}</span>
      </div>
      <div class="pkg-rows">
        <div class="row"><span>Flight — ${pkg.flight.carrierName ?? pkg.flight.carrierCode}, ${personalItemTag(pkg.flight.personalItemOnly).replace(/<[^>]+>/g, "").trim()}</span><span>${fmtMoney(pkg.flightCostTotal)} ${currency}</span></div>
        <div class="row"><span>Stay — ${pkg.accommodation.name}</span><span>${fmtMoney(pkg.accommodationCost)} ${currency}</span></div>
        <div class="row"><span>Budget remaining</span><span>${fmtMoney(pkg.budgetRemaining)} ${currency}</span></div>
        <div class="row"><span>Package score</span><span>${pkg.packageScore.toFixed(2)}</span></div>
      </div>
      <div class="budget-bar"><div class="budget-bar-fill" style="width:${pct}%"></div></div>
    </article>`;
}

function renderPackages(container, data, budget) {
  if (data.mode === "fixed") {
    if (!data.packages?.length) {
      setState(container, "No flight+stay combination fit your budget. Try raising it or picking a different destination.");
      return;
    }
    container.innerHTML = data.packages.map((p, i) => packageCard(p, p.flight.currency, budget, i * 60)).join("");
    return;
  }
  if (!data.rankings?.length) {
    setState(container, "No destinations in that country had a combination fitting your budget.");
    return;
  }
  container.innerHTML = data.rankings
    .map((r, i) => packageCard(r.bestPackage, r.bestPackage.flight.currency, budget, i * 60))
    .join("");
}
