import React, { useEffect, useState, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Maximize2, Minimize2, RotateCcw, Layers, CalendarDays } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import 'leaflet/dist/leaflet.css';

// Fix para los iconos por defecto de Leaflet en entornos compilados
const defaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = defaultIcon;

// ==========================================
// TIPOS
// ==========================================
interface TerritoryProperties {
  id: number;
  name: string;
  municipe: string;
  state: string;
  total_vehicles: number;
  total_kg: number;
  top_category: string;
  top_category_kg: number;
  intensity: number;
}

interface TerritoryFeature {
  type: 'Feature';
  properties: TerritoryProperties;
  geometry: { type: string; coordinates: any };
}

interface TerritoryHeatmap {
  type: 'FeatureCollection';
  features: TerritoryFeature[];
  max_kg: number;
}

interface MapFilters {
  from_date?: string;
  to_date?: string;
}

interface TerritoryMapProps {
  data: TerritoryHeatmap;
  filters?: MapFilters;
  center?: [number, number];
  zoom?: number;
}

// ==========================================
// COMPONENTE QUE INYECTA EL DEGRADADO TRICOLOR EN EL SVG
// ==========================================
function InjectTricolorGradient() {
  const map = useMap();

  useEffect(() => {
    // Accedemos al contenedor SVG principal
    const svg = map.getContainer().querySelector('svg');
    if (!svg) return;

    // Verificamos si ya existe para no duplicarlo
    if (svg.querySelector('#tricolorGradient')) return;

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const linearGradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    linearGradient.setAttribute('id', 'tricolorGradient');
    linearGradient.setAttribute('x1', '0%');
    linearGradient.setAttribute('y1', '0%');
    linearGradient.setAttribute('x2', '100%');
    linearGradient.setAttribute('y2', '0%');

    const stops = [
      { offset: '0%', color: '#FFD700' },   // Amarillo
      { offset: '50%', color: '#0033A0' },  // Azul
      { offset: '100%', color: '#DA291C' }, // Rojo
    ];
    stops.forEach((s) => {
      const stop = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      stop.setAttribute('offset', s.offset);
      stop.setAttribute('stop-color', s.color);
      linearGradient.appendChild(stop);
    });

    defs.appendChild(linearGradient);
    svg.insertBefore(defs, svg.firstChild);
  }, [map]);

  return null;
}

// ==========================================
// COMPONENTES AUXILIARES (vista, ajuste)
// ==========================================
function ChangeMapView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
    map.invalidateSize();
  }, [center, zoom, map]);
  return null;
}

function FitBoundsToTerritories({ features }: { features: TerritoryFeature[] }) {
  const map = useMap();
  useEffect(() => {
    if (features.length === 0) return;
    try {
      const geoJsonLayer = L.geoJSON({ type: 'FeatureCollection', features } as any);
      const bounds = geoJsonLayer.getBounds();
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [30, 30] });
    } catch (e) {
      console.warn('No se pudieron calcular los bounds', e);
    }
  }, [features, map]);
  return null;
}

// ==========================================
// COLORES DEL MAPA DE CALOR (interior)
// ==========================================
function getHeatColor(intensity: number): string {
  if (intensity === 0) return '#e5e7eb';
  const stops = [
    { t: 0.0, r: 134, g: 239, b: 172 },
    { t: 0.25, r: 253, g: 224, b: 71 },
    { t: 0.5, r: 251, g: 146, b: 60 },
    { t: 0.75, r: 239, g: 68, b: 68 },
    { t: 1.0, r: 127, g: 29, b: 29 },
  ];

  let lower = stops[0],
    upper = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (intensity >= stops[i].t && intensity <= stops[i + 1].t) {
      lower = stops[i];
      upper = stops[i + 1];
      break;
    }
  }
  const ratio = (intensity - lower.t) / (upper.t - lower.t || 1);
  const r = Math.round(lower.r + (upper.r - lower.r) * ratio);
  const g = Math.round(lower.g + (upper.g - lower.g) * ratio);
  const b = Math.round(lower.b + (upper.b - lower.b) * ratio);
  return `rgb(${r}, ${g}, ${b})`;
}

// ==========================================
// FORMATEO DE FECHA
// ==========================================
function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

// ==========================================
// COMPONENTE PRINCIPAL DEL MAPA
// ==========================================
export default function TerritoryMap({
  data,
  filters,
  center = [10.55, -66.95],
  zoom = 10,
}: TerritoryMapProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewKey, setViewKey] = useState(0);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const geoJsonRef = useRef<L.GeoJSON | null>(null);

  // Sumatoria total de kg
  const totalKgAllTerritories = useMemo(
    () => data.features.reduce((sum, f) => sum + (f.properties.total_kg || 0), 0),
    [data],
  );

  // Etiqueta del período
  const periodLabel = useMemo(() => {
    const from = filters?.from_date;
    const to = filters?.to_date;
    const today = new Date().toISOString().split('T')[0];
    if (!from && !to) return 'Hoy';
    if (from === today && (!to || to === today)) return 'Hoy';
    if (from && to) {
      if (from === to) return formatDate(from);
      return `${formatDate(from)} — ${formatDate(to)}`;
    }
    if (from) return `Desde ${formatDate(from)}`;
    if (to) return `Hasta ${formatDate(to)}`;
    return 'Período actual';
  }, [filters]);

  const toggleFullscreen = () => {
    if (!mapContainerRef.current) return;
    if (!document.fullscreenElement) {
      mapContainerRef.current
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch((err) => console.error(`Error fullscreen: ${err.message}`));
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleResetView = () => setViewKey((k) => k + 1);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 200);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  /**
   * Estilo de los polígonos:
   * - Relleno: mapa de calor con opacidad entre 0.10 (baja intensidad) y 0.65 (máxima).
   * - Borde: transparente para que se vea el degradado tricolor aplicado por CSS.
   */
  const styleFeature = (feature?: any) => {
    const intensity = feature?.properties?.intensity ?? 0;
    const hasData = (feature?.properties?.total_kg ?? 0) > 0;

    return {
      fillColor: getHeatColor(intensity),
      weight: hasData ? 3 : 2,
      opacity: 1,
      color: 'transparent',            // el borde se dibuja con el degradado CSS
      className: 'tricolor-border',    // clase que activa el degradado
      fillOpacity: 0.10 + intensity * 0.55,
    };
  };

  /**
   * Popup mejorado + Tooltip con nombre y kg
   */
  const onEachFeature = (feature: any, layer: L.Layer) => {
    const p = feature.properties;

    // --- POPUP (click) ---
    const popupContent = `
      <div style="font-family: 'Inter', system-ui, sans-serif; max-width: 260px; overflow: hidden; border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.15);">
        <!-- Cabecera -->
        <div style="background: linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--primary)/0.8) 100%); padding: 14px 16px; color: white;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="background: rgba(255,255,255,0.2); width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 8px;">
              <svg width="16" height="16" fill="none" stroke="white" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
              </svg>
            </div>
            <div style="min-width: 0; flex: 1;">
              <h3 style="font-size: 15px; font-weight: 700; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.name}</h3>
              <p style="font-size: 11px; margin: 2px 0 0; opacity: 0.9;">${p.municipe}, ${p.state}</p>
            </div>
          </div>
        </div>

        <!-- Cuerpo -->
        <div style="background: white; padding: 16px; display: flex; flex-direction: column; gap: 12px;">
          <!-- Estadísticas principales -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
            <div style="background: hsl(var(--muted)/0.4); padding: 10px; border-radius: 10px;">
              <p style="font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: hsl(var(--muted-foreground)); margin: 0 0 4px;">Vehículos</p>
              <p style="font-size: 18px; font-weight: 700; color: hsl(var(--foreground)); margin: 0;">${p.total_vehicles}</p>
            </div>
            <div style="background: hsl(var(--muted)/0.4); padding: 10px; border-radius: 10px;">
              <p style="font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: hsl(var(--muted-foreground)); margin: 0 0 4px;">Residuos</p>
              <p style="font-size: 18px; font-weight: 700; color: hsl(var(--foreground)); margin: 0;">
                ${p.total_kg.toLocaleString()}
                <span style="font-size: 11px; font-weight: 400; color: hsl(var(--muted-foreground)); margin-left: 3px;">kg</span>
              </p>
            </div>
          </div>

          <!-- Categoría más frecuente (si existe) -->
          ${p.top_category !== 'Sin datos' ? `
            <div style="background: hsl(45 93% 47% / 0.08); border: 1px solid hsl(45 93% 47% / 0.25); border-radius: 10px; padding: 10px;">
              <div style="display: flex; align-items: center; gap: 4px; margin-bottom: 4px;">
                <p style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.3px; color: hsl(45 93% 47%); margin: 0;">Más frecuente</p>
              </div>
              <p style="font-size: 13px; font-weight: 600; color: hsl(var(--foreground)); margin: 0 0 2px;">${p.top_category}</p>
              <p style="font-size: 12px; font-weight: 700; color: hsl(45 93% 47%); margin: 0;">${p.top_category_kg.toLocaleString()} kg</p>
            </div>
          ` : `
            <div style="background: hsl(var(--muted)/0.3); border-radius: 8px; padding: 8px; text-align: center;">
              <p style="font-size: 11px; color: hsl(var(--muted-foreground)); margin: 0;">Sin datos de categoría</p>
            </div>
          `}
        </div>
      </div>
    `;

    layer.bindPopup(popupContent, {
      maxWidth: 300,
      className: 'custom-popup',
      closeButton: true,
    });

    // --- TOOLTIP (hover) ---
    const tooltipContent = `
      <div style="font-family: 'Inter', system-ui, sans-serif; text-align: center; padding: 2px 4px;">
        <strong style="font-size: 13px;">${p.name}</strong><br/>
        <span style="font-size: 12px; font-weight: 600;">${p.total_kg.toLocaleString()} kg</span>
      </div>
    `;
    layer.bindTooltip(tooltipContent, {
      direction: 'top',
      offset: [0, -10],
      opacity: 0.95,
      className: 'custom-tooltip',
    });

    // Hover: solo aumenta el grosor del borde
    (layer as any).on('mouseover', function (e: any) {
      e.target.setStyle({
        weight: 4,
        fillOpacity: 0.35,
        className: 'tricolor-border',
      });
      e.target.bringToFront();
    });

    (layer as any).on('mouseout', function (e: any) {
      geoJsonRef.current?.resetStyle(e.target);
    });
  };

  const geoJsonKey = useMemo(() => JSON.stringify(data).length, [data]);

  const totalTerritories = data.features.length;
  const territoriesWithData = data.features.filter((f) => f.properties.total_kg > 0).length;

  return (
    <>
      {/* Estilo CSS para el degradado tricolor y popups/tooltips */}
      <style>{`
        .tricolor-border {
          stroke: url(#tricolorGradient);
          stroke-width: inherit;
        }
        /* Personalización del popup */
        .custom-popup .leaflet-popup-content-wrapper {
          border-radius: 12px;
          padding: 0;
          overflow: hidden;
          box-shadow: 0 10px 30px rgba(0,0,0,0.2);
          background: transparent;
        }
        .custom-popup .leaflet-popup-content {
          margin: 0;
          width: auto !important;
        }
        .custom-popup .leaflet-popup-close-button {
          top: 8px !important;
          right: 8px !important;
          color: white !important;
          font-size: 18px !important;
          font-weight: 300;
          background: rgba(0,0,0,0.2);
          width: 24px;
          height: 24px;
          line-height: 24px;
          border-radius: 50%;
          text-align: center;
        }
        /* Tooltip personalizado */
        .custom-tooltip {
          background: white;
          border: none;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          border-radius: 8px;
          font-size: 12px;
          padding: 6px 10px;
        }
        .custom-tooltip::before {
          border-top-color: white;
        }
      `}</style>

      <Card
        ref={mapContainerRef}
        className={`w-full border border-border bg-card overflow-hidden transition-all duration-300 ${
          isFullscreen
            ? 'fixed inset-0 h-screen w-screen rounded-none z-[99999]'
            : 'rounded-2xl h-[500px]'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary" />
              Mapa de Calor por Territorio
            </h2>
            <p className="text-xs text-muted-foreground">
              Visualización geoespacial · {territoriesWithData} de {totalTerritories} territorios con datos
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetView}
              className="flex items-center gap-2 rounded-xl text-xs"
              title="Centrar en todos los territorios"
            >
              <RotateCcw className="w-3.5 h-3.5 text-primary" />
              Centrar Vista
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={toggleFullscreen}
              className="flex items-center gap-2 rounded-xl text-xs px-2.5 h-9"
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-muted-foreground" />
              ) : (
                <Maximize2 className="w-4 h-4 text-muted-foreground" />
              )}
            </Button>
          </div>
        </div>

        <CardContent
          className={`p-0 relative w-full z-10 bg-muted/30 ${
            isFullscreen ? 'h-[calc(100vh-89px)]' : 'h-[calc(100%-89px)]'
          }`}
        >
          <MapContainer
            center={center}
            zoom={zoom}
            style={{ height: '100%', width: '100%' }}
            scrollWheelZoom={true}
          >
            <ChangeMapView center={center} zoom={zoom} />
            <TileLayer
              attribution='&copy; Gobernación del Estado La Guaira.'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />

            {/* Inyecta el degradado tricolor en el SVG */}
            <InjectTricolorGradient />

            {data.features.length > 0 && (
              <>
                <GeoJSON
                  key={geoJsonKey}
                  ref={geoJsonRef as any}
                  data={data as any}
                  style={styleFeature}
                  onEachFeature={onEachFeature}
                />
                <FitBoundsToTerritories key={`fit-${viewKey}`} features={data.features} />
              </>
            )}
          </MapContainer>

          {/* Leyenda de intensidad (mapa de calor interior) */}
          <div className="absolute bottom-5 right-2 z-[1000] rounded-xl bg-card/95 backdrop-blur p-3 shadow-lg border border-border">
            <p className="mb-2 text-xs font-bold text-foreground flex items-center gap-1">
              <Layers className="w-3 h-3" />
              Intensidad
            </p>
            <div className="space-y-1">
              {[
                { label: 'Sin datos', color: '#e5e7eb' },
                { label: 'Baja', color: getHeatColor(0.15) },
                { label: 'Media', color: getHeatColor(0.5) },
                { label: 'Alta', color: getHeatColor(0.85) },
                { label: 'Máxima', color: getHeatColor(1) },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-xs">
                  <span
                    className="inline-block h-3 w-4 rounded border border-border"
                    style={{ background: item.color }}
                  />
                  <span className="text-muted-foreground">{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Total del período */}
          <div className="absolute top-3 left-13 z-[1000] rounded-xl bg-card/95 backdrop-blur px-3 py-2 shadow-lg border border-border min-w-[180px]">
            <div className="flex items-center gap-1.5 mb-1">
              <CalendarDays className="w-3 h-3 text-primary" />
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
                Total del período
              </p>
            </div>
            <p className="text-sm font-bold text-foreground">
              {totalKgAllTerritories.toLocaleString()}{' '}
              <span className="text-xs font-normal text-muted-foreground">kg</span>
            </p>
          </div>

          {/* Estado vacío */}
          {data.features.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur z-[1001]">
              <div className="text-center p-6">
                <MapPin className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
                <p className="font-semibold text-foreground">Sin territorios mapeados</p>
                <p className="text-xs text-muted-foreground mt-1">
                  No hay polígonos cargados en la base de datos
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}