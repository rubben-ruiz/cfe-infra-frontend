# CFE Infraestructura - Cliente de Mapas (Frontend)

Aplicación cliente desarrollada en **Next.js** y **React** que interactúa con la infraestructura de Azure Maps de CFE a través de un Backend for Frontend (BFF) seguro. Implementa las mejores prácticas de consumo de servicios geoespaciales, optimización de cuotas y visualización de activos.

## Repositorio

```bash
git clone https://github.com/rubben-ruiz/cfe-infra-frontend.git
cd cfe-infra-frontend
```

## Requisitos Previos

- Node.js 18+
- Backend BFF ejecutándose (local o remoto) para procesar las peticiones a Azure Maps

## Instalación

Instala las dependencias del proyecto:

```bash
npm install
```

O si usas yarn:

```bash
yarn install
```

## Configuración

Crea un archivo `.env.local` en la raíz del proyecto para configurar la conexión con tu BFF.

> **Nota**: Esta variable debe apuntar a tu servidor intermedio (el que configuraste en el puerto 4500), nunca directamente a Azure Maps.

```env
NEXT_PUBLIC_API_URL=http://localhost:4500/api
```

## Ejecución

Para iniciar el entorno de desarrollo:

```bash
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`.

## Funcionalidades Clave

### 1. Visualización de Sedes y Reportes

- Listado interactivo de inmuebles (Sedes) y reportes de mantenimiento
- **Ahorro de Cuota**: Lógica inteligente que verifica si una coordenada ya existe en memoria antes de solicitar una geocodificación al servidor

### 2. Geocodificación y Mapas Estáticos

- Conversión de direcciones a coordenadas mediante el servicio de Search
- **Renderizado Ligero**: Uso de la API de Render para obtener imágenes estáticas (PNG) del mapa, evitando la carga de librerías de mapas interactivos pesados (SDK Web) y reduciendo costos por sesión

### 3. Evidencia Satelital

- Generación automática de "Fichas de Evidencia" con vista satelital de alta resolución (Zoom 18) al seleccionar un reporte o inmueble

### 4. Cálculo de Rutas

- Funcionalidad "Atender Reporte" que calcula la ruta óptima entre una Sede operativa y la ubicación del incidente
- Visualización de distancia (km) y tiempo estimado (min)

## Arquitectura

El frontend sigue el principio de **"Cliente Ciego"**:

1. **No almacena credenciales**: No contiene llaves de Azure Maps ni del APIM
2. **Delegación**: Todas las operaciones geoespaciales se delegan al BFF (`NEXT_PUBLIC_API_URL`)
3. **Persistencia Temporal**: Mantiene un estado local de coordenadas para minimizar llamadas repetitivas durante la sesión del usuario

## Tecnologías

- **Framework**: Next.js / React
- **Lenguaje**: TypeScript
- **Estilos**: Tailwind CSS
- **Iconos**: Lucide React
