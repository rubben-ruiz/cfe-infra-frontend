"use client";

import { useState, useEffect, useCallback, useRef, JSX } from "react";
import Image from "next/image";
import {
  MapPin,
  AlertCircle,
  Navigation,
  Home,
  Wrench,
  ZoomIn,
  ZoomOut,
  MousePointer2,
  Camera,
  X,
} from "lucide-react";
import type {
  Inmueble,
  Reporte,
  Coordenadas,
  MapType,
  TabType,
  SelectedItem,
  Ruta,
  GeocodeResponse,
  RouteResponse,
  TipoInmueble,
  Prioridad,
} from "../types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4500/api";

const NIVELES_ZOOM = {
  MINIMO: 1,
  MAXIMO: 20,
  PREDETERMINADO: 15,
  EVIDENCIA: 18,
} as const;

const INMUEBLES_INICIALES: Inmueble[] = [
  {
    id: 1,
    nombre: "CFE - STD - GTI (Sede Principal)",
    direccion: "Cda. de Avenida Toluca 60, Olivar de los Padres, Álvaro Obregón, 01780 CDMX",
    tipo: "oficina",
    coords: null,
  },
  {
    id: 2,
    nombre: "Subestación Mixcoac",
    direccion: "Insurgentes Sur 1605, Mixcoac, Benito Juárez, 03910 CDMX",
    tipo: "subestacion",
    coords: null,
  },
];

const REPORTES_INICIALES: (Reporte & { inmuebleId: number })[] = [
  {
    id: 101,
    inmuebleId: 1,
    titulo: "Falla en acometida residencial",
    direccion: "Glaciar 233, Olivar de los Padres, CDMX",
    prioridad: "alta",
    coords: null,
  },
  {
    id: 102,
    inmuebleId: 1,
    titulo: "Medidor dañado por choque",
    direccion: "Av. Toluca 481, Olivar de los Padres, CDMX",
    prioridad: "media",
    coords: null,
  },
  {
    id: 103,
    inmuebleId: 2,
    titulo: "Transformador echando chispas",
    direccion: "Santander 55, Insurgentes Mixcoac, CDMX",
    prioridad: "alta",
    coords: null,
  },
];

export default function CFEMapsApp() {
  const [inmuebles, setInmuebles] = useState<Inmueble[]>(INMUEBLES_INICIALES);
  const [reportes, setReportes] = useState<typeof REPORTES_INICIALES>(REPORTES_INICIALES);
  const [cargando, setCargando] = useState(false);
  const [itemSeleccionado, setItemSeleccionado] = useState<SelectedItem | null>(null);
  const [inmuebleSeleccionadoId, setInmuebleSeleccionadoId] = useState<number | null>(null);
  const [tipoMapa, setTipoMapa] = useState<MapType>("road");
  const [pestañaActiva, setPestañaActiva] = useState<TabType>("inmuebles");
  const [rutaActiva, setRutaActiva] = useState<Ruta | null>(null);
  const [imagenMapa, setImagenMapa] = useState<string | null>(null);
  const [imagenEvidencia, setImagenEvidencia] = useState<string | null>(null);
  const [mostrarEvidencia, setMostrarEvidencia] = useState(false);
  const [centroMapa, setCentroMapa] = useState<Coordenadas | null>(null);
  const [nivelZoom, setNivelZoom] = useState<number>(NIVELES_ZOOM.PREDETERMINADO);
  const [puntosRuta, setPuntosRuta] = useState<{ latitude: number; longitude: number }[] | null>(
    null
  );

  const puntosRutaRef = useRef<{ latitude: number; longitude: number }[] | null>(null);

  const geocodificarDireccion = useCallback(
    async (direccion: string): Promise<Coordenadas | null> => {
      try {
        const url = `${API_BASE}/geocoding?address=${encodeURIComponent(direccion)}`;
        const respuesta = await fetch(url);

        if (!respuesta.ok) return null;

        const datos: GeocodeResponse = await respuesta.json();

        if (datos.results && datos.results.length > 0) {
          const { position } = datos.results[0];
          return { lat: position.lat, lon: position.lon };
        }

        return null;
      } catch (error) {
        console.error("[Error Geocoding]", error);
        return null;
      }
    },
    []
  );

  const obtenerImagenEvidencia = useCallback(async (lat: number, lon: number) => {
    try {
      const parametros = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
        type: "satellite",
        zoom: NIVELES_ZOOM.EVIDENCIA.toString(),
      });

      const respuesta = await fetch(`${API_BASE}/render?${parametros.toString()}`);

      if (respuesta.ok) {
        const blob = await respuesta.blob();
        return URL.createObjectURL(blob);
      }
    } catch (error) {
      console.error(`[Error Evidencia] Lat: ${lat}, Lon: ${lon}`, error);
    }
    return null;
  }, []);

  const reducirPuntosRuta = useCallback((puntos: { latitude: number; longitude: number }[]) => {
    const MAXIMO_PUNTOS = 20;
    const paso = Math.ceil(puntos.length / MAXIMO_PUNTOS);

    return puntos.filter(
      (_, index) => index === 0 || index === puntos.length - 1 || index % paso === 0
    );
  }, []);

  const obtenerImagenMapa = useCallback(async () => {
    if (!centroMapa) return;

    try {
      const parametros = new URLSearchParams({
        lat: centroMapa.lat.toString(),
        lon: centroMapa.lon.toString(),
        type: tipoMapa === "road" ? "road" : tipoMapa,
        zoom: nivelZoom.toString(),
      });

      if (itemSeleccionado?.coords) {
        parametros.append("pinLat", itemSeleccionado.coords.lat.toString());
        parametros.append("pinLon", itemSeleccionado.coords.lon.toString());

        const etiquetaPin =
          itemSeleccionado.tipo === "reporte" ? "R" : (itemSeleccionado.nombre || "I").charAt(0);
        parametros.append("pinLabel", etiquetaPin);
      }

      const puntosActuales = puntosRutaRef.current;
      if (puntosActuales && puntosActuales.length > 0) {
        const puntosReducidos = reducirPuntosRuta(puntosActuales);
        const pathString = puntosReducidos.map((p) => `${p.latitude},${p.longitude}`).join("|");
        parametros.append("path", pathString);
      }

      const respuesta = await fetch(`${API_BASE}/render?${parametros.toString()}`);

      if (respuesta.ok) {
        const blob = await respuesta.blob();
        const urlImagen = URL.createObjectURL(blob);

        setImagenMapa((anterior) => {
          if (anterior) URL.revokeObjectURL(anterior);
          return urlImagen;
        });
      }
    } catch (error) {
      console.error("[Error Mapa]", error);
    }
  }, [centroMapa, tipoMapa, nivelZoom, itemSeleccionado, reducirPuntosRuta]);

  const calcularRuta = useCallback(async (origen: Coordenadas, destino: Coordenadas) => {
    const coordenadasOrigen = `${origen.lat},${origen.lon}`;
    const coordenadasDestino = `${destino.lat},${destino.lon}`;

    const url = `${API_BASE}/route?from=${coordenadasOrigen}&to=${coordenadasDestino}`;
    const respuesta = await fetch(url);
    const datos: RouteResponse = await respuesta.json();

    if (!datos.routes || datos.routes.length === 0) {
      throw new Error("No se encontró una ruta válida");
    }

    return datos.routes[0];
  }, []);

  const actualizarCoordenadasInmueble = useCallback((inmuebleId: number, coords: Coordenadas) => {
    setInmuebles((anteriores) =>
      anteriores.map((inmueble) =>
        inmueble.id === inmuebleId ? { ...inmueble, coords } : inmueble
      )
    );
  }, []);

  const actualizarCoordenadasReporte = useCallback((reporteId: number, coords: Coordenadas) => {
    setReportes((anteriores) =>
      anteriores.map((reporte) => (reporte.id === reporteId ? { ...reporte, coords } : reporte))
    );
  }, []);

  const manejarAtenderReporte = async (
    e: React.MouseEvent,
    reporte: (typeof REPORTES_INICIALES)[0]
  ) => {
    e.stopPropagation();
    setCargando(true);

    try {
      const sedeOrigen = inmuebles.find((i) => i.id === inmuebleSeleccionadoId);

      if (!sedeOrigen || !sedeOrigen.coords) {
        alert("Error: No se ha localizado la sede operativa.");
        return;
      }

      let coordenadasDestino = reporte.coords;

      if (!coordenadasDestino) {
        coordenadasDestino = await geocodificarDireccion(reporte.direccion);

        if (coordenadasDestino) {
          actualizarCoordenadasReporte(reporte.id, coordenadasDestino);
        }
      }

      if (!coordenadasDestino) {
        alert("No se pudo localizar la dirección del reporte.");
        return;
      }

      const ruta = await calcularRuta(sedeOrigen.coords, coordenadasDestino);

      const distanciaKm = (ruta.summary.lengthInMeters / 1000).toFixed(2);
      const tiempoMinutos = Math.round(ruta.summary.travelTimeInSeconds / 60);

      setRutaActiva({
        distancia: distanciaKm,
        tiempo: tiempoMinutos,
        destino: reporte.titulo,
      });

      if (ruta.legs && ruta.legs.length > 0) {
        const puntos = ruta.legs[0].points;
        setPuntosRuta(puntos);
        puntosRutaRef.current = puntos;
      }

      setCentroMapa(coordenadasDestino);
      setItemSeleccionado({
        id: reporte.id,
        direccion: reporte.direccion,
        coords: coordenadasDestino,
        tipo: "reporte",
        titulo: reporte.titulo,
        prioridad: reporte.prioridad,
      });

      const urlEvidencia = await obtenerImagenEvidencia(
        coordenadasDestino.lat,
        coordenadasDestino.lon
      );
      setImagenEvidencia(urlEvidencia);
      setMostrarEvidencia(true);
    } catch (error) {
      console.error("[Error Ruta]", error);
      alert("Error al calcular la ruta. Intenta nuevamente.");
    } finally {
      setCargando(false);
    }
  };

  const reiniciarEstadoMapa = useCallback(() => {
    setRutaActiva(null);
    setPuntosRuta(null);
    puntosRutaRef.current = null;
    setImagenMapa(null);
    setImagenEvidencia(null);
    setMostrarEvidencia(false);
  }, []);

  const manejarClickItem = async (
    item: Inmueble | (typeof REPORTES_INICIALES)[0],
    tipo: "inmueble" | "reporte"
  ) => {
    setCargando(true);
    reiniciarEstadoMapa();

    try {
      let coordenadas = item.coords;

      if (!coordenadas) {
        coordenadas = await geocodificarDireccion(item.direccion);

        if (coordenadas) {
          if (tipo === "inmueble") {
            actualizarCoordenadasInmueble(item.id, coordenadas);
          } else {
            actualizarCoordenadasReporte(item.id, coordenadas);
          }
        }
      }

      if (!coordenadas) {
        alert("Dirección no encontrada en Azure Maps.");
        return;
      }

      setItemSeleccionado({
        id: item.id,
        direccion: item.direccion,
        coords: coordenadas,
        tipo,
        ...(tipo === "inmueble"
          ? { nombre: (item as Inmueble).nombre, tipoInmueble: (item as Inmueble).tipo }
          : { titulo: (item as Reporte).titulo, prioridad: (item as Reporte).prioridad }),
      });

      setCentroMapa(coordenadas);
      setNivelZoom(NIVELES_ZOOM.PREDETERMINADO);

      const urlEvidencia = await obtenerImagenEvidencia(coordenadas.lat, coordenadas.lon);
      setImagenEvidencia(urlEvidencia);

      if (tipo === "inmueble") {
        setInmuebleSeleccionadoId(item.id);
      }
    } catch (error) {
      console.error("[Error Item Click]", error);
      alert("Error al procesar la ubicación.");
    } finally {
      setCargando(false);
    }
  };

  const ajustarZoom = useCallback((incremento: number) => {
    setNivelZoom((zoomActual) =>
      Math.max(NIVELES_ZOOM.MINIMO, Math.min(zoomActual + incremento, NIVELES_ZOOM.MAXIMO))
    );
  }, []);

  const reportesFiltrados = reportes.filter((r) => r.inmuebleId === inmuebleSeleccionadoId);

  useEffect(() => {
    let montado = true;

    const cargarMapa = async () => {
      if (centroMapa && montado) {
        await obtenerImagenMapa();
      }
    };

    cargarMapa();

    return () => {
      montado = false;
    };
  }, [centroMapa, nivelZoom, tipoMapa, obtenerImagenMapa]);

  const obtenerIconoTipo = (tipo: TipoInmueble) => {
    const iconos: Record<TipoInmueble, JSX.Element> = {
      oficina: <Home className="w-4 h-4" />,
      subestacion: <AlertCircle className="w-4 h-4" />,
      bodega: <MapPin className="w-4 h-4" />,
    };
    return iconos[tipo];
  };

  const obtenerColorPrioridad = (prioridad: Prioridad) => {
    const colores: Record<Prioridad, string> = {
      alta: "bg-red-100 text-red-700 border-red-300",
      media: "bg-yellow-100 text-yellow-700 border-yellow-300",
      baja: "bg-green-100 text-green-700 border-green-300",
    };
    return colores[prioridad];
  };

  return (
    <div className="flex h-screen bg-gray-50 font-sans">
      <div className="w-80 bg-white shadow-lg flex flex-col z-20">
        <div className="p-4 bg-green-600 text-white shadow-md z-10">
          <h1 className="text-xl font-bold">CFE - Bienes Inmuebles</h1>
        </div>

        <div className="flex border-b bg-white">
          <button
            onClick={() => setPestañaActiva("inmuebles")}
            className={`flex-1 py-3 px-4 font-medium ${
              pestañaActiva === "inmuebles"
                ? "bg-green-50 text-green-600 border-b-2 border-green-600"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            Sedes
          </button>
          <button
            onClick={() => setPestañaActiva("reportes")}
            disabled={!inmuebleSeleccionadoId}
            className={`flex-1 py-3 px-4 font-medium ${
              pestañaActiva === "reportes"
                ? "bg-green-50 text-green-600 border-b-2 border-green-600"
                : !inmuebleSeleccionadoId
                ? "text-gray-300"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            Reportes ({reportesFiltrados.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {pestañaActiva === "inmuebles" &&
            inmuebles.map((inmueble) => (
              <div
                key={inmueble.id}
                onClick={() => manejarClickItem(inmueble, "inmueble")}
                className={`p-3 border rounded-lg cursor-pointer transition-all ${
                  itemSeleccionado?.id === inmueble.id && itemSeleccionado?.tipo === "inmueble"
                    ? "border-green-500 bg-green-50 ring-1 ring-green-500"
                    : "border-gray-200 hover:border-green-300"
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className="mt-1 text-green-600">{obtenerIconoTipo(inmueble.tipo)}</div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm text-gray-800 truncate">
                      {inmueble.nombre}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{inmueble.direccion}</p>
                  </div>
                </div>
              </div>
            ))}

          {pestañaActiva === "reportes" &&
            (reportesFiltrados.length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-sm px-4">
                <Wrench className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p>No hay reportes asignados a esta sede.</p>
              </div>
            ) : (
              reportesFiltrados.map((reporte) => (
                <div
                  key={reporte.id}
                  className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all"
                >
                  <div
                    className="flex items-start gap-2 cursor-pointer"
                    onClick={() => manejarClickItem(reporte, "reporte")}
                  >
                    <div className="mt-1 text-orange-600">
                      <Wrench className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-sm text-gray-800 flex-1 truncate">
                          {reporte.titulo}
                        </h3>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded border ${obtenerColorPrioridad(
                            reporte.prioridad
                          )}`}
                        >
                          {reporte.prioridad.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 line-clamp-2">{reporte.direccion}</p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => manejarAtenderReporte(e, reporte)}
                    className="mt-2 w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs py-1.5 rounded transition-colors"
                  >
                    <Navigation className="w-3 h-3" />
                    Atender (Calcular Ruta)
                  </button>
                </div>
              ))
            ))}
        </div>

        {rutaActiva && (
          <div className="p-4 bg-blue-50 border-t border-blue-200">
            <div className="flex items-center gap-2 mb-2">
              <Navigation className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-sm text-blue-900">Ruta Sugerida</h3>
            </div>
            <p className="text-xs text-blue-800 mb-2 truncate">Destino: {rutaActiva.destino}</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white p-2 rounded text-center shadow-sm">
                <div className="text-xs text-gray-500">Distancia</div>
                <div className="font-bold text-blue-900">{rutaActiva.distancia} km</div>
              </div>
              <div className="bg-white p-2 rounded text-center shadow-sm">
                <div className="text-xs text-gray-500">Tiempo</div>
                <div className="font-bold text-blue-900">{rutaActiva.tiempo} min</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 relative bg-gray-100 overflow-hidden">
        {!itemSeleccionado ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400">
            <div className="bg-white p-6 rounded-full shadow-sm mb-4">
              <MousePointer2 className="w-12 h-12 text-green-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-600 mb-2">Selecciona una Sede</h2>
            <p className="max-w-md text-center text-sm">
              Haz clic en una sede para geocodificar su ubicación y ver los reportes asignados.
            </p>
          </div>
        ) : (
          <>
            <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
              <div className="bg-white rounded-lg shadow-lg p-2 flex gap-1">
                <button
                  onClick={() => setTipoMapa("road")}
                  className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                    tipoMapa === "road"
                      ? "bg-green-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Calles
                </button>
                <button
                  onClick={() => setTipoMapa("satellite")}
                  className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                    tipoMapa === "satellite"
                      ? "bg-green-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Satélite
                </button>
                <button
                  onClick={() => setTipoMapa("hybrid")}
                  className={`px-3 py-2 text-xs font-medium rounded transition-colors ${
                    tipoMapa === "hybrid"
                      ? "bg-green-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  Híbrido
                </button>
                <div className="w-px bg-gray-200 mx-1"></div>
                <button
                  onClick={() => ajustarZoom(1)}
                  className="p-2 bg-gray-100 hover:bg-gray-200 rounded transition-colors"
                  title="Acercar"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => ajustarZoom(-1)}
                  className="p-2 bg-gray-100 hover:bg-gray-200 rounded transition-colors"
                  title="Alejar"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
              </div>
            </div>

            {imagenEvidencia && (
              <button
                onClick={() => setMostrarEvidencia(!mostrarEvidencia)}
                className="absolute top-4 left-4 z-20 bg-white hover:bg-gray-50 text-gray-800 px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 font-medium transition-transform active:scale-95"
              >
                <Camera className="w-4 h-4 text-green-600" />
                {mostrarEvidencia ? "Ocultar Ficha" : "Ver Ficha del Inmueble"}
              </button>
            )}

            {mostrarEvidencia && imagenEvidencia && (
              <div className="absolute top-16 left-4 z-20 bg-white rounded-lg shadow-2xl p-4 w-72 border border-gray-200 animate-in slide-in-from-left-5">
                <div className="flex justify-between items-center mb-2">
                  <h4 className="font-bold text-gray-800 text-sm">Ficha Visual del Activo</h4>
                  <button
                    onClick={() => setMostrarEvidencia(false)}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative aspect-square bg-gray-100 rounded overflow-hidden border">
                  <Image
                    src={imagenEvidencia}
                    alt="Evidencia Satelital"
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>

                <div className="mt-2 text-xs text-gray-500 text-center">
                  Vista aérea de alta resolución (Zoom {NIVELES_ZOOM.EVIDENCIA})
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-gray-50 p-2 rounded">
                    <span className="block text-gray-400">Latitud</span>
                    <span className="font-mono text-gray-700">
                      {itemSeleccionado.coords?.lat.toFixed(5)}
                    </span>
                  </div>
                  <div className="bg-gray-50 p-2 rounded">
                    <span className="block text-gray-400">Longitud</span>
                    <span className="font-mono text-gray-700">
                      {itemSeleccionado.coords?.lon.toFixed(5)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="w-full h-full flex items-center justify-center bg-gray-200">
              {cargando ? (
                <div className="text-center">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-600 mx-auto mb-2"></div>
                  <p className="text-sm text-gray-600 font-medium">Procesando solicitud...</p>
                </div>
              ) : imagenMapa ? (
                <Image
                  src={imagenMapa}
                  alt="Mapa de ubicación"
                  fill
                  className="object-cover"
                  priority
                  unoptimized
                />
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
