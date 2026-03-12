const CONFIG = {
  refreshMs: 7000,
  routeRefreshMs: 90000,
  maxListItems: 250,
  listPreviewCount: 12,
  stationFile: "data/estaciones.geojson",
  renfeEndpoint: "https://tiempo-real.largorecorrido.renfe.com/renfe-visor/flotaLD.json",
  renfeRoutesEndpoint: "https://tiempo-real.largorecorrido.renfe.com/renfe-visor/trenesConEstacionesLD.json",
  spainBounds: [[27.2, -18.8], [44.6, 5.1]],
  initialCenter: [40.2, -3.7],
  initialZoom: 6
};

function isRenfeHost() {
  return window.location.hostname.toLowerCase().includes("tiempo-real.largorecorrido.renfe.com");
}

function resolveCustomProxyBase() {
  const fromWindow = typeof window.__RENFE_PROXY_BASE__ === "string"
    ? window.__RENFE_PROXY_BASE__.trim()
    : "";

  if (fromWindow) {
    return fromWindow;
  }

  const meta = document.querySelector('meta[name="renfe-proxy"]');
  return typeof meta?.content === "string" ? meta.content.trim() : "";
}

function buildCustomProxyUrl(targetUrl) {
  const base = resolveCustomProxyBase();
  if (!base) {
    return null;
  }

  if (base.includes("{url}")) {
    return base.replace("{url}", encodeURIComponent(targetUrl));
  }

  if (base.endsWith("=") || base.endsWith("/")) {
    return `${base}${encodeURIComponent(targetUrl)}`;
  }

  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}url=${encodeURIComponent(targetUrl)}`;
}

const SOURCES = [
  {
    id: "proxy_propio",
    label: "Proxy propio",
    isEnabled: () => Boolean(resolveCustomProxyBase()),
    buildUrl: (targetUrl) => buildCustomProxyUrl(targetUrl),
    parseMode: "json"
  },
  {
    id: "directo",
    label: "Renfe directo",
    isEnabled: () => isRenfeHost(),
    buildUrl: (targetUrl) => targetUrl,
    parseMode: "json"
  }
];

function sourceIndexById(sourceId) {
  const index = SOURCES.findIndex((source) => source.id === sourceId);
  return index >= 0 ? index : 0;
}

function getInitialSourceIndex() {
  if (resolveCustomProxyBase()) {
    return sourceIndexById("proxy_propio");
  }

  if (isRenfeHost()) {
    return sourceIndexById("directo");
  }

  return sourceIndexById("proxy_propio");
}

const TRAIN_PRODUCTS = [
  { codProduct: 0, type: "-", desProduct: "Movimientos", siglas: "MV" },
  { codProduct: 2, type: "AV", desProduct: "Alta Velocidad", siglas: "AVE" },
  { codProduct: 3, type: "AV-MD", desProduct: "Avant", siglas: "AVN" },
  { codProduct: 4, type: "LD", desProduct: "Talgo", siglas: "TA" },
  { codProduct: 5, type: "LD", desProduct: "Altaria", siglas: "AT" },
  { codProduct: 7, type: "LD", desProduct: "Diurno", siglas: "DI" },
  { codProduct: 8, type: "LD", desProduct: "Estrella", siglas: "ES" },
  { codProduct: 9, type: "LD", desProduct: "Tren Hotel", siglas: "TH" },
  { codProduct: 10, type: "LD", desProduct: "Euromed", siglas: "EU" },
  { codProduct: 11, type: "LD", desProduct: "Alvia", siglas: "ALV" },
  { codProduct: 13, type: "LD", desProduct: "Intercity", siglas: "IC" },
  { codProduct: 14, type: "MD", desProduct: "Andalucia Express", siglas: "AX" },
  { codProduct: 15, type: "MD", desProduct: "Catalunya Express", siglas: "CX" },
  { codProduct: 16, type: "MD", desProduct: "Media Distancia", siglas: "MD" },
  { codProduct: 18, type: "MD", desProduct: "Regional", siglas: "R" },
  { codProduct: 19, type: "MD", desProduct: "Regional Express", siglas: "RE" },
  { codProduct: 20, type: "MD", desProduct: "TRD", siglas: "TRD" },
  { codProduct: 21, type: "-", desProduct: "Cercanias", siglas: "CE" },
  { codProduct: 22, type: "OTROS", desProduct: "Trenes Historicos", siglas: "TH" },
  { codProduct: 23, type: "OTROS", desProduct: "Trenes Turisticos", siglas: "TT" },
  { codProduct: 24, type: "LD", desProduct: "AV City", siglas: "AVC" },
  { codProduct: 25, type: "AV", desProduct: "Ave Tgv", siglas: "ATG" },
  { codProduct: 26, type: "-", desProduct: "Tranvia", siglas: "TR" },
  { codProduct: 27, type: "MD", desProduct: "Euskotren", siglas: "EKT" },
  { codProduct: 28, type: "AVLO", desProduct: "Avlo", siglas: "AVLO" },
  { codProduct: 29, type: "OTROS", desProduct: "Trenes Tematicos", siglas: "TM" }
];

const TYPE_CONFIG = [
  { code: "AV", label: "AVE", color: "#ac3a8d" },
  { code: "AVLO", label: "Avlo", color: "#00d0ca" },
  { code: "LD", label: "Larga Distancia", color: "#003366" },
  { code: "AV-MD", label: "Alta Velocidad", color: "#f3b68f" },
  { code: "MD", label: "Media Distancia", color: "#f57607" },
  { code: "OTROS", label: "Otros", color: "#d4af37" }
];

const productByCode = new Map(TRAIN_PRODUCTS.map((p) => [p.codProduct, p]));
const typeByCode = new Map(TYPE_CONFIG.map((t) => [t.code, t]));

const state = {
  sourceIndex: getInitialSourceIndex(),
  sourceLabel: "-",
  autoRefresh: true,
  timerId: null,
  nextRefreshAt: null,
  countdownTicker: null,
  fetchInFlight: false,
  trains: [],
  filteredTrains: [],
  trainById: new Map(),
  markers: new Map(),
  selectedTrainId: null,
  stationByCode: new Map(),
  stationLayer: null,
  stationLayerBuilt: false,
  stationVisible: false,
  searchText: "",
  minDelay: 0,
  onlyAccessible: false,
  activeTypeFilters: new Set(TYPE_CONFIG.map((t) => t.code)),
  lastUpdatedRaw: null,
  routesByTrainId: new Map(),
  routesFetchedAt: 0,
  routesFetchPromise: null,
  routeDrawToken: 0,
  showAllTrains: false,
  showAllRoutesInMap: true,
  routeBoundsByTrainId: new Map(),
  consecutiveFetchErrors: 0,
  proxyRetryAt: 0
};

const els = {
  statActive: document.getElementById("statActive"),
  statDelayed: document.getElementById("statDelayed"),
  statAvgDelay: document.getElementById("statAvgDelay"),
  searchTrain: document.getElementById("searchTrain"),
  onlyAccessible: document.getElementById("onlyAccessible"),
  showStations: document.getElementById("showStations"),
  minDelay: document.getElementById("minDelay"),
  minDelayValue: document.getElementById("minDelayValue"),
  typeChips: document.getElementById("typeChips"),
  trainList: document.getElementById("trainList"),
  listCounter: document.getElementById("listCounter"),
  routeCounter: document.getElementById("routeCounter"),
  lastUpdated: document.getElementById("lastUpdated"),
  nextRefresh: document.getElementById("nextRefresh"),
  activeSource: document.getElementById("activeSource"),
  selectedTrainCard: document.getElementById("selectedTrainCard"),
  toast: document.getElementById("toast"),
  btnRefresh: document.getElementById("btnRefresh"),
  btnAuto: document.getElementById("btnAuto"),
  btnCenterSpain: document.getElementById("btnCenterSpain"),
  btnLocate: document.getElementById("btnLocate"),
  btnBaseLayer: document.getElementById("btnBaseLayer"),
  btnShowAllRoutes: document.getElementById("btnShowAllRoutes"),
  routeList: document.getElementById("routeList"),
  btnToggleTrainList: document.getElementById("btnToggleTrainList"),
  sidePanel: document.getElementById("sidePanel"),
  btnPanelToggle: document.getElementById("btnPanelToggle"),
  btnPanelClose: document.getElementById("btnPanelClose")
};

let toastTimeoutId = null;
let map = null;
let trainCluster = null;
let baseLight = null;
let baseSatellite = null;
let currentBase = "light";
let selectedRouteLayer = null;
let allRoutesLayer = null;

function initMap() {
  map = L.map("map", {
    zoomControl: false,
    minZoom: 5,
    maxZoom: 18,
    maxBounds: CONFIG.spainBounds,
    maxBoundsViscosity: 0.8
  }).setView(CONFIG.initialCenter, CONFIG.initialZoom);

  map.createPane("routesPane");
  map.getPane("routesPane").style.zIndex = "360";
  map.createPane("selectedRoutePane");
  map.getPane("selectedRoutePane").style.zIndex = "420";

  L.control.zoom({ position: "bottomright" }).addTo(map);

  baseLight = L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    attribution: "&copy; OpenStreetMap contributors &copy; CARTO"
  });

  baseSatellite = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    attribution: "Tiles &copy; Esri"
  });

  baseLight.addTo(map);

  trainCluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 50,
    disableClusteringAtZoom: 10,
    iconCreateFunction: (cluster) => {
      const count = cluster.getChildCount();
      return L.divIcon({
        className: "",
        html: `<div class="cluster-badge">${count}</div>`,
        iconSize: [40, 40]
      });
    }
  });

  map.addLayer(trainCluster);
}

function bindEvents() {
  els.btnRefresh.addEventListener("click", async () => {
    await refreshFleetData();
    scheduleRefresh();
  });

  els.btnAuto.addEventListener("click", () => {
    state.autoRefresh = !state.autoRefresh;
    applyAutoButtonState();
    scheduleRefresh();
  });

  els.searchTrain.addEventListener("input", (event) => {
    state.searchText = normalizeText(event.target.value);
    renderAll();
  });

  els.onlyAccessible.addEventListener("change", (event) => {
    state.onlyAccessible = event.target.checked;
    renderAll();
  });

  els.showStations.addEventListener("change", async (event) => {
    state.stationVisible = event.target.checked;
    await updateStationLayerVisibility();
  });

  els.minDelay.addEventListener("input", (event) => {
    state.minDelay = Number.parseInt(event.target.value, 10) || 0;
    els.minDelayValue.textContent = String(state.minDelay);
    renderAll();
  });

  els.btnToggleTrainList.addEventListener("click", () => {
    state.showAllTrains = !state.showAllTrains;
    renderTrainList();
  });

  els.btnShowAllRoutes.addEventListener("click", async () => {
    state.selectedTrainId = null;
    state.showAllRoutesInMap = true;
    clearSelectedRoute();
    renderAll();
    await refreshActiveRoutesOverlay(true);
  });

  els.btnCenterSpain.addEventListener("click", () => {
    map.fitBounds(CONFIG.spainBounds, { padding: [20, 20] });
  });

  els.btnLocate.addEventListener("click", locateUser);

  els.btnBaseLayer.addEventListener("click", toggleBaseLayer);

  els.btnPanelToggle.addEventListener("click", () => {
    els.sidePanel.classList.add("open");
    setTimeout(() => map.invalidateSize(), 260);
  });

  els.btnPanelClose.addEventListener("click", () => {
    els.sidePanel.classList.remove("open");
    setTimeout(() => map.invalidateSize(), 260);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 1024) {
      els.sidePanel.classList.remove("open");
    }
    map.invalidateSize();
  });
}

function applyAutoButtonState() {
  els.btnAuto.textContent = `Auto: ${state.autoRefresh ? "ON" : "OFF"}`;
  els.btnAuto.setAttribute("aria-pressed", state.autoRefresh ? "true" : "false");
}

function toggleBaseLayer() {
  if (currentBase === "light") {
    map.removeLayer(baseLight);
    baseSatellite.addTo(map);
    currentBase = "satellite";
    els.btnBaseLayer.textContent = "Base: Satelite";
    return;
  }

  map.removeLayer(baseSatellite);
  baseLight.addTo(map);
  currentBase = "light";
  els.btnBaseLayer.textContent = "Base: Claro";
}

async function locateUser() {
  if (!navigator.geolocation) {
    showToast("El navegador no permite geolocalización.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const latlng = [position.coords.latitude, position.coords.longitude];
      map.flyTo(latlng, 11, { duration: 0.8 });
      L.circleMarker(latlng, {
        radius: 8,
        color: "#ffffff",
        fillColor: "#0ea5e9",
        fillOpacity: 0.9,
        weight: 2
      }).addTo(map).bindPopup("Tu ubicación").openPopup();
    },
    () => {
      showToast("No se pudo obtener tu ubicación.");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function scheduleRefresh() {
  if (state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }

  if (!state.autoRefresh) {
    state.nextRefreshAt = null;
    updateNextRefreshLabel();
    return;
  }

  state.nextRefreshAt = Date.now() + CONFIG.refreshMs;
  updateNextRefreshLabel();

  state.timerId = setTimeout(async () => {
    await refreshFleetData();
    scheduleRefresh();
  }, CONFIG.refreshMs);
}

function startCountdownTicker() {
  if (state.countdownTicker) {
    clearInterval(state.countdownTicker);
  }

  state.countdownTicker = setInterval(() => {
    updateNextRefreshLabel();
  }, 1000);
}

function updateNextRefreshLabel() {
  if (!state.autoRefresh || !state.nextRefreshAt) {
    els.nextRefresh.textContent = "Pausado";
    return;
  }

  const leftMs = Math.max(0, state.nextRefreshAt - Date.now());
  const secs = Math.ceil(leftMs / 1000);
  els.nextRefresh.textContent = `${secs}s`;
}

async function refreshFleetData() {
  if (state.fetchInFlight) {
    return;
  }

  state.fetchInFlight = true;

  try {
    const fleetData = await fetchFleetData();
    state.consecutiveFetchErrors = 0;
    processFleetData(fleetData);
  } catch (error) {
    state.consecutiveFetchErrors += 1;
    console.warn("[Trenes] Error al actualizar datos:", error);

    if (state.consecutiveFetchErrors >= 3 && state.autoRefresh) {
      state.autoRefresh = false;
      applyAutoButtonState();
      scheduleRefresh();
      showToast("Auto: OFF por errores de red seguidos. Revisa la conectividad del proxy.");
      return;
    }

    showToast("No se pudieron cargar datos en vivo. Revisa el proxy.");
  } finally {
    state.fetchInFlight = false;
  }
}

async function fetchFleetData() {
  const renfeUrl = `${CONFIG.renfeEndpoint}?v=${Date.now()}`;
  const result = await fetchEndpointData(renfeUrl, (data) => Array.isArray(data?.trenes), 12000);
  state.sourceIndex = result.sourceIndex;
  state.sourceLabel = result.sourceLabel;
  return result.data;
}

async function fetchRoutesData() {
  const routeUrl = `${CONFIG.renfeRoutesEndpoint}?v=${Date.now()}`;
  const result = await fetchEndpointData(routeUrl, (data) => Array.isArray(data?.trenes), 25000);
  return result.data;
}

async function fetchEndpointData(targetUrl, validator, timeoutMs) {
  const order = buildSourceOrder();
  const failures = [];

  for (const sourceIndex of order) {
    const source = SOURCES[sourceIndex];
    if (source.isEnabled && !source.isEnabled()) {
      continue;
    }

    const sourceUrl = source.buildUrl(targetUrl);
    if (!sourceUrl) {
      continue;
    }

    try {
      const payload = await fetchJsonWithTimeout(sourceUrl, timeoutMs);
      const data = parseSourcePayload(payload, source.parseMode);
      if (!validator(data)) {
        throw new Error("respuesta sin formato valido");
      }

      if (source.id === "proxy_propio") {
        state.proxyRetryAt = 0;
      }

      return {
        data,
        sourceIndex,
        sourceLabel: source.label
      };
    } catch (error) {
      if (source.id === "proxy_propio") {
        state.proxyRetryAt = Date.now() + 60000;
      }
      failures.push(`${source.label}: ${error.message}`);
    }
  }

  throw new Error(failures.join(" | "));
}

function buildSourceOrder() {
  const enabledIndexes = SOURCES
    .map((_, index) => index)
    .filter((index) => !(SOURCES[index].isEnabled) || SOURCES[index].isEnabled());

  if (enabledIndexes.length === 0) {
    return [];
  }

  const proxyIndex = sourceIndexById("proxy_propio");
  if (enabledIndexes.includes(proxyIndex) && Date.now() >= state.proxyRetryAt) {
    const ordered = [proxyIndex];
    const directIndex = sourceIndexById("directo");

    if (enabledIndexes.includes(directIndex)) {
      ordered.push(directIndex);
    }

    for (const index of enabledIndexes) {
      if (!ordered.includes(index)) {
        ordered.push(index);
      }
    }

    return ordered;
  }

  const preferred = enabledIndexes.includes(state.sourceIndex) ? state.sourceIndex : enabledIndexes[0];
  const others = enabledIndexes.filter((index) => index !== preferred);
  return [preferred, ...others];
}

async function fetchJsonWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const rawText = await response.text();
    if (!rawText) {
      throw new Error("respuesta vacia");
    }

    return JSON.parse(rawText);
  } finally {
    clearTimeout(timeoutId);
  }
}

function parseSourcePayload(payload, parseMode) {
  if (parseMode !== "json") {
    throw new Error("modo de parseo no soportado");
  }

  return payload;
}

function processFleetData(data) {
  state.lastUpdatedRaw = data.fechaActualizacion || null;
  state.trains = (data.trenes || []).filter((train) => isValidCoord(train.latitud, train.longitud));
  state.trainById = new Map(state.trains.map((train) => [String(train.codComercial), train]));

  if (state.selectedTrainId && !state.trainById.has(state.selectedTrainId)) {
    state.selectedTrainId = null;
    clearSelectedRoute();
    state.showAllRoutesInMap = true;
  }

  syncMarkers(state.trains);
  renderAll();
  updateMeta();

  if (state.selectedTrainId) {
    void renderSelectedTrainRoute(false, false);
  } else {
    void refreshActiveRoutesOverlay();
  }
}

async function ensureRoutesData(force = false) {
  const hasFreshData = state.routesByTrainId.size > 0 && Date.now() - state.routesFetchedAt < CONFIG.routeRefreshMs;
  if (!force && hasFreshData) {
    return;
  }

  if (state.routesFetchPromise) {
    await state.routesFetchPromise;
    return;
  }

  state.routesFetchPromise = (async () => {
    const data = await fetchRoutesData();
    processRoutesData(data);
  })();

  try {
    await state.routesFetchPromise;
  } finally {
    state.routesFetchPromise = null;
  }
}

function processRoutesData(data) {
  const routeMap = new Map();
  for (const route of data.trenes || []) {
    const routeId = String(route.idTren || "").trim();
    if (!routeId) {
      continue;
    }
    routeMap.set(routeId, route);
  }

  state.routesByTrainId = routeMap;
  state.routesFetchedAt = Date.now();
}

async function refreshActiveRoutesOverlay(notifyErrors = false) {
  try {
    await ensureRoutesData(false);
    drawAllRoutesLayer();
    renderRouteList();
  } catch (error) {
    if (notifyErrors) {
      showToast(`No se pudieron cargar las rutas activas: ${error.message}`);
    }
  }
}

async function renderSelectedTrainRoute(fitToRoute, notifyOnFailure) {
  const selectedTrainId = state.selectedTrainId;
  if (!selectedTrainId) {
    clearSelectedRoute();
    return;
  }

  state.routeDrawToken += 1;
  const currentToken = state.routeDrawToken;

  const routesAreStale = Date.now() - state.routesFetchedAt >= CONFIG.routeRefreshMs;
  if (!state.routesByTrainId.has(selectedTrainId) || routesAreStale) {
    try {
      await ensureRoutesData(false);
    } catch (error) {
      if (notifyOnFailure) {
        showToast(`No se pudo cargar la ruta del tren: ${error.message}`);
      }
      return;
    }
  }

  if (currentToken !== state.routeDrawToken || selectedTrainId !== state.selectedTrainId) {
    return;
  }

  const routeData = state.routesByTrainId.get(selectedTrainId);
  if (!routeData) {
    clearSelectedRoute();
    if (notifyOnFailure) {
      showToast("Ruta no disponible para este tren.");
    }
    return;
  }

  state.showAllRoutesInMap = false;
  clearAllRoutesLayer();
  const train = state.trainById.get(selectedTrainId);
  const bounds = drawRoute(routeData, train);
  renderSelectedCard();
  renderRouteList();
  if (bounds && fitToRoute) {
    map.fitBounds(bounds, {
      padding: [60, 60],
      maxZoom: 10
    });
  }
}

function drawRoute(routeData, train) {
  clearSelectedRoute();

  const path = (routeData.secuencia || [])
    .filter((point) => isValidCoord(point.lat, point.lon))
    .map((point) => [Number(point.lat), Number(point.lon)]);

  if (path.length < 2) {
    return null;
  }

  const type = train ? resolveType(train.codProduct) : typeByCode.get("OTROS") || { color: "#0ea5e9" };
  const shadow = L.polyline(path, {
    pane: "selectedRoutePane",
    color: "rgba(2, 6, 23, 0.92)",
    weight: 8,
    opacity: 0.85,
    lineCap: "round",
    lineJoin: "round"
  });

  const main = L.polyline(path, {
    pane: "selectedRoutePane",
    color: type.color,
    weight: 4,
    opacity: 0.95,
    dashArray: "10 8",
    lineCap: "round",
    lineJoin: "round"
  });

  const routeIndex = new Map();
  for (const point of routeData.secuencia || []) {
    const code = String(point.c || "").trim();
    if (code && isValidCoord(point.lat, point.lon) && !routeIndex.has(code)) {
      routeIndex.set(code, [Number(point.lat), Number(point.lon)]);
    }
  }

  const stopLayers = [];
  for (const stop of routeData.estaciones || []) {
    const stopCode = String(stop.p || "").trim();
    if (!stopCode) {
      continue;
    }

    const station = state.stationByCode.get(stopCode);
    const latlng = station ? [station.lat, station.lng] : routeIndex.get(stopCode);
    if (!latlng || !isValidCoord(latlng[0], latlng[1])) {
      continue;
    }

    const marker = L.circleMarker(latlng, {
      pane: "selectedRoutePane",
      radius: 4,
      color: "#f8fafc",
      weight: 1.5,
      fillColor: "#0f172a",
      fillOpacity: 0.95
    });

    const stationLabel = station?.name || stopCode;
    marker.bindTooltip(`${escapeHtml(stationLabel)} (${escapeHtml(stop.h || "--:--")})`, {
      direction: "top",
      opacity: 0.95,
      offset: [0, -6]
    });
    stopLayers.push(marker);
  }

  selectedRouteLayer = L.layerGroup([shadow, main, ...stopLayers]).addTo(map);
  return main.getBounds();
}

function clearSelectedRoute() {
  if (selectedRouteLayer && map.hasLayer(selectedRouteLayer)) {
    map.removeLayer(selectedRouteLayer);
  }
  selectedRouteLayer = null;
}

function clearAllRoutesLayer() {
  if (allRoutesLayer && map.hasLayer(allRoutesLayer)) {
    map.removeLayer(allRoutesLayer);
  }
  allRoutesLayer = null;
}

function drawAllRoutesLayer() {
  clearAllRoutesLayer();
  state.routeBoundsByTrainId = new Map();

  if (!state.showAllRoutesInMap) {
    return;
  }

  const layers = [];
  for (const train of state.trains) {
    const trainId = String(train.codComercial || "");
    const routeData = state.routesByTrainId.get(trainId);
    if (!routeData) {
      continue;
    }

    const path = (routeData.secuencia || [])
      .filter((point) => isValidCoord(point.lat, point.lon))
      .map((point) => [Number(point.lat), Number(point.lon)]);

    if (path.length < 2) {
      continue;
    }

    const type = resolveType(train.codProduct);
    const polyline = L.polyline(path, {
      pane: "routesPane",
      color: type.color,
      weight: 2,
      opacity: 0.28
    });

    polyline.on("click", () => {
      selectTrain(trainId, true, true);
    });

    layers.push(polyline);
    state.routeBoundsByTrainId.set(trainId, polyline.getBounds());
  }

  if (layers.length > 0) {
    allRoutesLayer = L.layerGroup(layers).addTo(map);
  }
}

function syncMarkers(trains) {
  const activeIds = new Set();

  for (const train of trains) {
    const trainId = String(train.codComercial || "");
    if (!trainId) {
      continue;
    }

    activeIds.add(trainId);
    let marker = state.markers.get(trainId);
    const latlng = [Number(train.latitud), Number(train.longitud)];

    if (!marker) {
      marker = L.marker(latlng, { icon: buildTrainIcon(train, false), keyboard: true });
      marker.bindPopup(buildPopupHtml(train), { maxWidth: 320 });
      marker.on("click", () => {
        selectTrain(trainId, true, false);
      });
      state.markers.set(trainId, marker);
    } else {
      marker.setLatLng(latlng);
    }

    marker.trainData = train;
    marker.setPopupContent(buildPopupHtml(train));
  }

  for (const [trainId, marker] of state.markers.entries()) {
    if (activeIds.has(trainId)) {
      continue;
    }

    trainCluster.removeLayer(marker);
    state.markers.delete(trainId);
  }
}

function renderAll() {
  state.filteredTrains = state.trains.filter((train) => filterTrain(train));

  renderStats();
  renderTypeChips();
  renderTrainList();
  renderRouteList();
  renderMapLayer();
  renderSelectedCard();
}

function renderStats() {
  const total = state.trains.length;
  const delayed = state.trains.filter((train) => toDelay(train.ultRetraso) > 0).length;
  const avgDelay = total === 0 ? 0 : Math.round(state.trains.reduce((sum, train) => sum + toDelay(train.ultRetraso), 0) / total);

  els.statActive.textContent = String(total);
  els.statDelayed.textContent = String(delayed);
  els.statAvgDelay.textContent = `${avgDelay} min`;
}

function renderTypeChips() {
  const currentCounts = countByType(state.trains);
  const fragment = document.createDocumentFragment();

  for (const type of TYPE_CONFIG) {
    const isActive = state.activeTypeFilters.has(type.code);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `chip${isActive ? " active" : ""}`;
    chip.style.borderColor = `${hexToRgba(type.color, 0.55)}`;
    chip.innerHTML = `${escapeHtml(type.label)} <span>${currentCounts.get(type.code) || 0}</span>`;

    chip.addEventListener("click", () => {
      if (state.activeTypeFilters.has(type.code)) {
        state.activeTypeFilters.delete(type.code);
      } else {
        state.activeTypeFilters.add(type.code);
      }

      if (state.activeTypeFilters.size === 0) {
        for (const fallbackType of TYPE_CONFIG) {
          state.activeTypeFilters.add(fallbackType.code);
        }
      }

      renderAll();
    });

    fragment.appendChild(chip);
  }

  els.typeChips.innerHTML = "";
  els.typeChips.appendChild(fragment);
}

function renderTrainList() {
  const sorted = [...state.filteredTrains].sort((a, b) => {
    const selectedBoostA = String(a.codComercial) === state.selectedTrainId ? 1 : 0;
    const selectedBoostB = String(b.codComercial) === state.selectedTrainId ? 1 : 0;
    if (selectedBoostA !== selectedBoostB) {
      return selectedBoostB - selectedBoostA;
    }

    const delayDiff = toDelay(b.ultRetraso) - toDelay(a.ultRetraso);
    if (delayDiff !== 0) {
      return delayDiff;
    }

    return String(a.codComercial).localeCompare(String(b.codComercial), "es");
  });

  els.listCounter.textContent = `${sorted.length}/${state.trains.length}`;
  els.trainList.innerHTML = "";

  const fragment = document.createDocumentFragment();
  const listLimit = state.showAllTrains ? CONFIG.maxListItems : CONFIG.listPreviewCount;

  for (const train of sorted.slice(0, listLimit)) {
    const trainId = String(train.codComercial);
    const typeData = resolveType(train.codProduct);
    const delay = toDelay(train.ultRetraso);
    const item = document.createElement("li");
    item.className = `train-item${state.selectedTrainId === trainId ? " active" : ""}`;
    item.tabIndex = 0;
    item.setAttribute("role", "button");

    item.innerHTML = `
      <div class="top">
        <strong>${escapeHtml(typeData.siglas)}-${escapeHtml(trainId)}</strong>
        <span class="delay-badge ${delayToBadgeClass(delay)}">${formatDelay(delay)}</span>
      </div>
      <div class="route">${escapeHtml(routeLabel(train))}</div>
    `;

    const openTrain = () => {
      selectTrain(trainId, true, true);
      els.sidePanel.classList.remove("open");
    };

    item.addEventListener("click", openTrain);
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openTrain();
      }
    });

    fragment.appendChild(item);
  }

  if (sorted.length === 0) {
    const empty = document.createElement("li");
    empty.className = "train-item";
    empty.innerHTML = "<div class='route'>No hay trenes con los filtros actuales.</div>";
    fragment.appendChild(empty);
  }

  els.trainList.appendChild(fragment);
  const hiddenCount = Math.max(0, sorted.length - listLimit);
  els.sidePanel.classList.toggle("expanded-trains", state.showAllTrains && sorted.length > CONFIG.listPreviewCount);
  if (hiddenCount > 0) {
    els.btnToggleTrainList.textContent = state.showAllTrains ? "Mostrar menos trenes" : `Ver todos los trenes (${hiddenCount} más)`;
    els.btnToggleTrainList.classList.remove("hidden");
  } else {
    els.btnToggleTrainList.classList.add("hidden");
  }
}

function renderRouteList() {
  const routeItems = [];
  for (const train of state.trains) {
    const trainId = String(train.codComercial || "");
    if (!trainId || !state.routesByTrainId.has(trainId)) {
      continue;
    }

    routeItems.push({
      trainId,
      routeLabel: routeLabel(train),
      delay: toDelay(train.ultRetraso),
      type: resolveType(train.codProduct).siglas
    });
  }

  routeItems.sort((a, b) => {
    if (a.trainId === state.selectedTrainId) {
      return -1;
    }
    if (b.trainId === state.selectedTrainId) {
      return 1;
    }
    return b.delay - a.delay;
  });

  els.routeCounter.textContent = String(routeItems.length);
  els.routeList.innerHTML = "";
  const fragment = document.createDocumentFragment();
  for (const item of routeItems) {
    const li = document.createElement("li");
    li.className = `route-item${item.trainId === state.selectedTrainId ? " active" : ""}`;
    li.tabIndex = 0;
    li.setAttribute("role", "button");
    li.innerHTML = `<strong>${escapeHtml(item.type)}-${escapeHtml(item.trainId)}</strong><span>${escapeHtml(item.routeLabel)}</span>`;
    const onSelect = () => selectTrain(item.trainId, true, true);
    li.addEventListener("click", onSelect);
    li.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect();
      }
    });
    fragment.appendChild(li);
  }

  if (routeItems.length === 0) {
    const empty = document.createElement("li");
    empty.className = "route-item";
    empty.textContent = "Rutas aun no disponibles.";
    fragment.appendChild(empty);
  }

  els.routeList.appendChild(fragment);
  if (state.selectedTrainId) {
    els.btnShowAllRoutes.textContent = "Mostrar todas las rutas";
  } else {
    els.btnShowAllRoutes.textContent = `Mostrar todas las rutas (${routeItems.length})`;
  }
}

function renderMapLayer() {
  trainCluster.clearLayers();

  for (const train of state.filteredTrains) {
    const trainId = String(train.codComercial);
    const marker = state.markers.get(trainId);
    if (!marker) {
      continue;
    }

    marker.setIcon(buildTrainIcon(train, trainId === state.selectedTrainId));
    marker.setPopupContent(buildPopupHtml(train));
    trainCluster.addLayer(marker);
  }
}

function renderSelectedCard() {
  if (!state.selectedTrainId) {
    els.selectedTrainCard.classList.add("hidden");
    els.selectedTrainCard.innerHTML = "";
    return;
  }

  const train = state.trainById.get(state.selectedTrainId);
  if (!train) {
    els.selectedTrainCard.classList.add("hidden");
    els.selectedTrainCard.innerHTML = "";
    return;
  }

  const typeData = resolveType(train.codProduct);
  const delay = toDelay(train.ultRetraso);
  const routeData = state.routesByTrainId.get(state.selectedTrainId);
  const routeStops = Array.isArray(routeData?.estaciones) ? routeData.estaciones.length : 0;

  els.selectedTrainCard.classList.remove("hidden");
  els.selectedTrainCard.innerHTML = `
    <h3>${escapeHtml(typeData.desProduct)} - ${escapeHtml(String(train.codComercial))}</h3>
    <p>${escapeHtml(routeLabel(train))}</p>
    <div class="grid">
      <div><span>Origen</span><strong>${escapeHtml(stationName(train.codOrigen))}</strong></div>
      <div><span>Destino</span><strong>${escapeHtml(stationName(train.codDestino))}</strong></div>
      <div><span>Próxima parada</span><strong>${escapeHtml(stationName(train.codEstSig))}</strong></div>
      <div><span>Llegada prevista</span><strong>${escapeHtml(formatDateValue(train.horaLlegadaSigEst))}</strong></div>
      <div><span>Retraso</span><strong>${escapeHtml(formatDelay(delay))}</strong></div>
      <div><span>Accesible</span><strong>${train.accesible ? "Si" : "No"}</strong></div>
      <div><span>Ruta</span><strong>${routeStops > 0 ? `${routeStops} paradas` : "Sin cargar"}</strong></div>
      <div><span>Corredor</span><strong>${escapeHtml(train.desCorridor || "-")}</strong></div>
    </div>
  `;
}
function selectTrain(trainId, centerMap, openPopup) {
  if (!state.trainById.has(trainId)) {
    return;
  }

  state.showAllRoutesInMap = false;
  state.selectedTrainId = trainId;
  renderAll();
  void renderSelectedTrainRoute(centerMap, true);

  const marker = state.markers.get(trainId);
  if (!marker) {
    return;
  }

  if (centerMap && !state.routesByTrainId.has(trainId)) {
    map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 8), { duration: 0.6 });
  }

  if (openPopup) {
    marker.openPopup();
  }
}
function updateMeta() {
  els.lastUpdated.textContent = formatDateValue(state.lastUpdatedRaw) || "-";
  els.activeSource.textContent = state.sourceLabel;
}

function filterTrain(train) {
  const typeData = resolveType(train.codProduct);
  if (!state.activeTypeFilters.has(typeData.type)) {
    return false;
  }

  if (state.onlyAccessible && !Boolean(train.accesible)) {
    return false;
  }

  const delay = toDelay(train.ultRetraso);
  if (delay < state.minDelay) {
    return false;
  }

  if (!state.searchText) {
    return true;
  }

  const haystack = normalizeText([
    train.codComercial,
    train.desCorridor,
    stationName(train.codOrigen),
    stationName(train.codDestino),
    stationName(train.codEstAnt),
    stationName(train.codEstSig)
  ].join(" "));

  return haystack.includes(state.searchText);
}

function routeLabel(train) {
  const source = stationName(train.codOrigen);
  const target = stationName(train.codDestino);
  return `${source} -> ${target}`;
}

function stationName(code) {
  const normalizedCode = String(code ?? "").trim();
  if (!normalizedCode) {
    return "-";
  }

  const station = state.stationByCode.get(normalizedCode);
  return station?.name || normalizedCode;
}

function resolveType(codProduct) {
  const product = productByCode.get(Number(codProduct)) || { type: "OTROS", desProduct: "Servicio", siglas: "TR" };
  const normalizedType = typeByCode.has(product.type) ? product.type : "OTROS";
  const type = typeByCode.get(normalizedType) || TYPE_CONFIG[TYPE_CONFIG.length - 1];
  return { ...product, type: normalizedType, color: type.color };
}

function countByType(trains) {
  const mapCount = new Map(TYPE_CONFIG.map((type) => [type.code, 0]));
  for (const train of trains) {
    const typeCode = resolveType(train.codProduct).type;
    mapCount.set(typeCode, (mapCount.get(typeCode) || 0) + 1);
  }
  return mapCount;
}

function buildTrainIcon(train, selected) {
  const type = resolveType(train.codProduct);
  const delayColor = delayToColor(toDelay(train.ultRetraso));
  const siglas = escapeHtml(type.siglas || "TR");

  return L.divIcon({
    className: "train-marker-wrap",
    html: `<div class="train-marker${selected ? " is-selected" : ""}" style="--train-color:${type.color};--delay-color:${delayColor};">${siglas}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -12]
  });
}

function buildPopupHtml(train) {
  const type = resolveType(train.codProduct);
  const delay = toDelay(train.ultRetraso);
  return `
    <div class="popup-card">
      <h3>${escapeHtml(type.desProduct)} - ${escapeHtml(String(train.codComercial))}</h3>
      <p>${escapeHtml(routeLabel(train))}</p>
      <p>${escapeHtml(train.desCorridor || "Corredor sin descripcion")}</p>
      <div class="popup-grid">
        <div><span>Origen</span><strong>${escapeHtml(stationName(train.codOrigen))}</strong></div>
        <div><span>Destino</span><strong>${escapeHtml(stationName(train.codDestino))}</strong></div>
        <div><span>Parada anterior</span><strong>${escapeHtml(stationName(train.codEstAnt))}</strong></div>
        <div><span>Próxima parada</span><strong>${escapeHtml(stationName(train.codEstSig))}</strong></div>
        <div><span>Llegada prevista</span><strong>${escapeHtml(formatDateValue(train.horaLlegadaSigEst))}</strong></div>
        <div><span>Retraso</span><strong>${escapeHtml(formatDelay(delay))}</strong></div>
      </div>
    </div>
  `;
}

async function loadStationsIndex() {
  let geojson = null;
  try {
    const response = await fetch(CONFIG.stationFile, { cache: "force-cache" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    geojson = await response.json();
  } catch (error) {
    showToast(`No se pudo cargar estaciones: ${error?.message || "error desconocido"}`);
    return;
  }

  const features = geojson.features || [];
  for (const feature of features) {
    const props = feature.properties || {};
    const code = String(props.CODIGO || "").trim();
    const name = String(props.NOMBRE || "").trim();
    const coordinates = feature.geometry?.coordinates;

    if (!code || !Array.isArray(coordinates)) {
      continue;
    }

    state.stationByCode.set(code, {
      name: name || code,
      lat: Number(coordinates[1]),
      lng: Number(coordinates[0])
    });
  }
}

async function updateStationLayerVisibility() {
  if (!state.stationVisible) {
    if (state.stationLayer) {
      map.removeLayer(state.stationLayer);
    }
    return;
  }

  if (!state.stationLayerBuilt) {
    const layers = [];
    for (const station of state.stationByCode.values()) {
      const marker = L.circleMarker([station.lat, station.lng], {
        radius: 3,
        color: "#e2e8f0",
        weight: 1,
        fillColor: "#0ea5e9",
        fillOpacity: 0.8
      });
      marker.bindTooltip(escapeHtml(station.name), {
        direction: "top",
        opacity: 0.9
      });
      layers.push(marker);
    }
    state.stationLayer = L.layerGroup(layers);
    state.stationLayerBuilt = true;
  }

  if (state.stationLayer && !map.hasLayer(state.stationLayer)) {
    map.addLayer(state.stationLayer);
  }
}

function toDelay(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDelay(delay) {
  if (delay <= 0) {
    return "En hora";
  }
  return `+${delay} min`;
}

function delayToColor(delay) {
  if (delay <= 5) {
    return "rgba(34, 197, 94, 0.82)";
  }
  if (delay <= 15) {
    return "rgba(245, 158, 11, 0.82)";
  }
  return "rgba(239, 68, 68, 0.86)";
}

function delayToBadgeClass(delay) {
  if (delay <= 5) {
    return "delay-ok";
  }
  if (delay <= 15) {
    return "delay-warn";
  }
  return "delay-alert";
}

function formatDateValue(value) {
  if (!value) {
    return "-";
  }

  let isoString = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(isoString)) {
    isoString += ":00";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }

  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function isValidCoord(lat, lng) {
  return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");

  if (toastTimeoutId) {
    clearTimeout(toastTimeoutId);
  }

  toastTimeoutId = setTimeout(() => {
    els.toast.classList.add("hidden");
    toastTimeoutId = null;
  }, 5200);
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#39;");
}

function hexToRgba(hex, alpha) {
  const normalized = hex.replace("#", "");
  const full = normalized.length === 3 ? normalized.split("").map((v) => v + v).join("") : normalized;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

async function waitForMapLibraries(maxWaitMs = 10000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < maxWaitMs) {
    const hasLeaflet = typeof window.L !== "undefined";
    const hasMarkerCluster = hasLeaflet && typeof window.L.markerClusterGroup === "function";

    if (hasLeaflet && hasMarkerCluster) {
      return;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  }

  if (typeof window.L === "undefined") {
    throw new Error("Leaflet no se ha cargado.");
  }

  throw new Error("Leaflet MarkerCluster no se ha cargado.");
}

async function init() {
  await waitForMapLibraries();
  initMap();
  bindEvents();
  applyAutoButtonState();
  setTimeout(() => map.invalidateSize(), 0);
  await loadStationsIndex();
  renderTypeChips();
  await refreshFleetData();
  scheduleRefresh();
  startCountdownTicker();
}

init().catch((error) => {
  showToast(`Error de inicializacion: ${error.message}`);
});


