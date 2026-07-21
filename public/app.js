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
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText))))
  .then(() => {
    statusEl.textContent = "ONLINE";
  })
  .catch(() => {
    statusEl.textContent = "UNREACHABLE";
    statusEl.classList.add("is-error");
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
  if (!res.ok) throw new Error(body.error || res.statusText);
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
document.getElementById("form-flights").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const params = new URLSearchParams();
  for (const [k, v] of form.entries()) if (v) params.set(k, String(v).toUpperCase());
  const container = document.getElementById("results-flights");
  setState(container, "Scanning routes…", "loading");
  const btn = e.target.querySelector(".scan-btn");
  btn.disabled = true;
  try {
    const data = await fetchJSON(`/api/flights?${params}`);
    renderFlights(container, data);
  } catch (err) {
    setState(container, `Scan failed: ${err.message}`, "error");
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
