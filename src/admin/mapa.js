// The panel map: where every visitor is.
//
// The sky-blue points come from the IP (an estimate) and the orange ones from
// the location the player shared by hand. The world is downloaded once and
// kept in memory; if there is no network, the map is drawn without a background.

import { fechaHora } from "./panel.js";

const MUNDO = "/src/data/world.geojson";
const COLOR_IP = "#56cfe1";
const COLOR_GPS = "#f4a261";

const estado = { mapa: null, capa: null, mundo: null };

function inicializarMapa(contenedor) {
  if (estado.mapa) return true;
  if (typeof window.L === "undefined") return false;
  const mapa = window.L.map(contenedor, {
    center: [20, 0],
    zoom: 2,
    minZoom: 2,
    maxZoom: 10,
    maxBounds: [[-85, -200], [85, 200]],
    maxBoundsViscosity: 0.8,
    worldCopyJump: false
  });
  mapa.attributionControl.setPrefix(false);
  mapa.attributionControl.addAttribution("Natural Earth · Leaflet");
  estado.mapa = mapa;
  estado.capa = window.L.layerGroup().addTo(mapa);
  return true;
}

async function cargarMundo() {
  if (estado.mundo) return estado.mundo;
  const respuesta = await fetch(MUNDO, { cache: "force-cache" });
  if (!respuesta.ok) throw new Error("Could not load the world map.");
  estado.mundo = await respuesta.json();
  return estado.mundo;
}

// "Mexico · Jalisco · Guadalajara", or whatever is known about the place.
export function lugarDe(visitante) {
  const partes = [visitante.country, visitante.region, visitante.city];
  const texto = partes.filter((parte) => parte && String(parte).trim()).join(" · ");
  return texto || "No place";
}

export function coordenadasDe(visitante) {
  if (typeof visitante.latitude !== "number" || typeof visitante.longitude !== "number") {
    return "No coordinates";
  }
  return visitante.latitude.toFixed(4) + ", " + visitante.longitude.toFixed(4);
}

function fechaDe(visitante) {
  const marca = Number(visitante.updated_at) * 1000;
  return marca ? fechaHora(marca) : "—";
}

function fichaDe(visitante) {
  const ficha = document.createElement("div");
  ficha.className = "ficha";
  const gps = visitante.source === "gps";
  const titulo = document.createElement("p");
  titulo.className = "nombre";
  titulo.textContent = (gps ? "GPS" : "IP") + " · " + visitante.visitor_id;
  ficha.appendChild(titulo);
  for (const linea of [
    "Source: " + (gps ? "shared location" : "IP estimate"),
    "Place: " + lugarDe(visitante),
    "Coordinates: " + coordenadasDe(visitante),
    "Updated: " + fechaDe(visitante)
  ]) {
    const parrafo = document.createElement("p");
    parrafo.textContent = linea;
    ficha.appendChild(parrafo);
  }
  return ficha;
}

// Draws the points. Returns { ok, mensaje } so that the page can warn.
export function pintarMapa(contenedor, visitantes) {
  if (!contenedor) return { ok: false, mensaje: "Could not prepare the map." };
  if (!inicializarMapa(contenedor)) {
    return { ok: false, mensaje: "Could not load the map library." };
  }
  const capa = estado.capa;
  capa.clearLayers();
  if (estado.mundo) {
    const fondo = window.L.geoJSON(estado.mundo, {
      interactive: false,
      style: { color: "#a69e88", weight: 0.6, fillColor: "#d9d2be", fillOpacity: 0.92 }
    });
    fondo.addTo(capa);
  }
  let pintados = 0;
  for (const visitante of visitantes || []) {
    if (typeof visitante.latitude !== "number" || typeof visitante.longitude !== "number") continue;
    const gps = visitante.source === "gps";
    const radio = 5 + Math.min(9, Math.sqrt(Math.max(1, visitante.location_count || 1)) * 2.5);
    const marcador = window.L.circleMarker([visitante.latitude, visitante.longitude], {
      radius: radio,
      color: "#ffffff",
      weight: 1.2,
      fillColor: gps ? COLOR_GPS : COLOR_IP,
      fillOpacity: 0.88
    });
    marcador.bindPopup(fichaDe(visitante), { minWidth: 220 });
    marcador.addTo(capa);
    pintados += 1;
  }
  return {
    ok: true,
    pintados,
    mensaje: pintados
      ? pintados + (pintados === 1 ? " point on the map." : " points on the map.")
      : "There is still no point on the map."
  };
}

// Loads the world and draws the points. Returns { ok, mensaje }.
export async function mostrarMapa(contenedor, visitantes) {
  if (!contenedor) return { ok: false, mensaje: "Could not prepare the map." };
  try {
    await cargarMundo();
  } catch (e) {
    // The world is the pretty part: without it, the points are drawn anyway.
    estado.mundo = null;
  }
  return pintarMapa(contenedor, visitantes);
}
