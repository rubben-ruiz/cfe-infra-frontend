export type Coordenadas = {
  lat: number;
  lon: number;
};

export type TipoInmueble = "oficina" | "subestacion" | "bodega";
export type Prioridad = "alta" | "media" | "baja";

export interface Inmueble {
  id: number;
  nombre: string;
  direccion: string;
  tipo: TipoInmueble;
  coords: Coordenadas | null;
}

export interface Reporte {
  id: number;
  inmuebleId: number;
  titulo: string;
  direccion: string;
  prioridad: Prioridad;
  coords: Coordenadas | null;
}

export type MapType = "road" | "satellite" | "hybrid";
export type TabType = "inmuebles" | "reportes";

export interface SelectedItem {
  id: number;
  direccion: string;
  coords: Coordenadas | null;
  tipo: "inmueble" | "reporte";
  nombre?: string;
  titulo?: string;
  tipoInmueble?: TipoInmueble;
  prioridad?: Prioridad;
}

export interface Ruta {
  distancia: string;
  tiempo: number;
  destino: string;
}

export interface GeocodeResponse {
  results: {
    position: { lat: number; lon: number };
  }[];
}

export interface RouteResponse {
  routes: {
    summary: {
      lengthInMeters: number;
      travelTimeInSeconds: number;
    };
    legs: {
      points: { latitude: number; longitude: number }[];
    }[];
  }[];
}
