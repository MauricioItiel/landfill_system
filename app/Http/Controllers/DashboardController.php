<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Rate;
use App\Models\Territory;
use App\Models\Vehicle;
use App\Models\WasteCategory;
use App\Models\Weighing;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        // Obtener parámetros de filtro
        $fromDate = $request->input('from_date');
        $toDate = $request->input('to_date');
        $territoryId = $request->input('territory_id');

        // Construir consulta base con filtros
        $query = Weighing::query();

        if ($fromDate) {
            $query->whereDate('entry_at', '>=', $fromDate);
        } else {
            $query->whereDate('entry_at', today());
        }

        if ($toDate) {
            $query->whereDate('entry_at', '<=', $toDate);
        }

        if ($territoryId) {
            $query->where('territory_id', $territoryId);
        }

        $weighings = $query->get();

        // Resumen con los 3 estados simplificados
        $todaySummary = [
            'total_weighings' => $weighings->count(),
            'in_progress' => $weighings->where('status', Weighing::STATUS_IN_PROGRESS)->count(),
            'paid' => $weighings->where('status', Weighing::STATUS_PAID)->count(),
            'exonerated' => $weighings->where('status', Weighing::STATUS_EXONERATED)->count(),
            'total_kg' => (int) $weighings->sum('net_weight'),
            'total_tons' => round((float) $weighings->sum('net_weight') / 1000, 2),
            'total_usd' => round((float) $weighings->sum('total_amount_usd'), 2),
            'total_ves' => round((float) $weighings->sum('total_amount_ves'), 2),
        ];

        $currentRate = Rate::current();

        $stats = [
            'total_vehicles' => Vehicle::count(),
            'total_categories' => WasteCategory::where('is_active', true)->count(),
            'in_progress_weighings' => Weighing::where('status', Weighing::STATUS_IN_PROGRESS)->count(),
        ];

        // Obtener lista de territorios para el filtro
        $territories = Territory::orderBy('territory_name')->get(['id', 'territory_name']);

        // Construir GeoJSON para el mapa de calor
        $territoryHeatmap = $this->buildTerritoryHeatmap($fromDate, $toDate, $territoryId);

        return Inertia::render('dashboard', [
            'todaySummary' => $todaySummary,
            'currentRate' => $currentRate ? [
                'average_price' => (float) $currentRate->average_price,
                'effective_date' => $currentRate->effective_date->toDateString(),
            ] : null,
            'stats' => $stats,
            'territories' => $territories,
            'territoryHeatmap' => $territoryHeatmap,
            'filters' => [
                'from_date' => $fromDate,
                'to_date' => $toDate,
                'territory_id' => $territoryId,
            ],
        ]);
    }

    /**
     * Construye un GeoJSON FeatureCollection con estadísticas por territorio.
     * Usa CTEs (WITH) para evitar problemas de scope de alias en subconsultas.
     * Transforma la geometría de SRID 3857 a 4326 (WGS84 para Leaflet).
     */
    private function buildTerritoryHeatmap(?string $fromDate, ?string $toDate, ?int $territoryId): array
    {
        // Valores por defecto: solo el día de hoy si no se especifican fechas
        $from = $fromDate ?? now()->toDateString();
        $to = $toDate ?? now()->toDateString();

        try {
            // Consulta usando CTEs para mayor claridad y evitar errores de scope
            $features = DB::select("
                WITH territory_stats AS (
                    SELECT 
                        t.id,
                        t.territory_name,
                        t.municipe,
                        t.state,
                        t.geom,
                        COUNT(w.id) as total_vehicles,
                        COALESCE(SUM(w.net_weight), 0) as total_kg
                    FROM territories t
                    LEFT JOIN weighings w ON w.territory_id = t.id
                        AND DATE(w.entry_at) >= ?
                        AND DATE(w.entry_at) <= ?
                    WHERE t.geom IS NOT NULL
                      AND ST_IsValid(t.geom)
                    GROUP BY t.id, t.territory_name, t.municipe, t.state, t.geom
                ),
                category_stats AS (
                    SELECT 
                        w.territory_id,
                        wc.name as category_name,
                        SUM(w.net_weight) as category_kg,
                        ROW_NUMBER() OVER (
                            PARTITION BY w.territory_id 
                            ORDER BY SUM(w.net_weight) DESC
                        ) as rn
                    FROM weighings w
                    JOIN waste_categories wc ON wc.id = w.waste_category_id
                    WHERE DATE(w.entry_at) >= ?
                      AND DATE(w.entry_at) <= ?
                    GROUP BY w.territory_id, wc.id, wc.name
                )
                SELECT 
                    ts.id,
                    ts.territory_name,
                    ts.municipe,
                    ts.state,
                    ST_AsGeoJSON(ST_Transform(ts.geom, 4326)) as geometry,
                    ts.total_vehicles::int as total_vehicles,
                    ts.total_kg::int as total_kg,
                    COALESCE(cs.category_name, 'Sin datos') as top_category,
                    COALESCE(cs.category_kg, 0)::int as top_category_kg
                FROM territory_stats ts
                LEFT JOIN category_stats cs 
                    ON cs.territory_id = ts.id AND cs.rn = 1
                ORDER BY ts.total_kg DESC
            ", [$from, $to, $from, $to]);

            // Convertir a formato GeoJSON FeatureCollection
            $geoFeatures = [];
            $maxKg = 1;

            foreach ($features as $feature) {
                // ✅ CLAVE: Decodificar el string JSON a array/objeto PHP
                $geometryRaw = $feature->geometry;
                $geometry = is_string($geometryRaw) 
                    ? json_decode($geometryRaw, true) 
                    : $geometryRaw;

                // ✅ Validar que la geometría sea válida
                if (!$this->isValidGeometry($geometry)) {
                    Log::warning("Geometría inválida para territorio {$feature->id} ({$feature->territory_name})");
                    continue; // Saltar este territorio
                }

                $totalKg = (int) $feature->total_kg;
                if ($totalKg > $maxKg) {
                    $maxKg = $totalKg;
                }

                $geoFeatures[] = [
                    'type' => 'Feature',
                    'properties' => [
                        'id' => (int) $feature->id,
                        'name' => $feature->territory_name,
                        'municipe' => $feature->municipe,
                        'state' => $feature->state,
                        'total_vehicles' => (int) $feature->total_vehicles,
                        'total_kg' => $totalKg,
                        'top_category' => $feature->top_category ?? 'Sin datos',
                        'top_category_kg' => (int) ($feature->top_category_kg ?? 0),
                    ],
                    'geometry' => $geometry, // ✅ Ahora es un array/objeto PHP, no string
                ];
            }

            // Calcular intensidad normalizada para cada feature
            foreach ($geoFeatures as &$feature) {
                $feature['properties']['intensity'] = $maxKg > 0
                    ? round($feature['properties']['total_kg'] / $maxKg, 2)
                    : 0;
            }

            return [
                'type' => 'FeatureCollection',
                'features' => $geoFeatures,
                'max_kg' => $maxKg,
            ];

        } catch (\Throwable $e) {
            Log::error('Error construyendo heatmap de territorios', [
                'message' => $e->getMessage(),
                'from' => $from,
                'to' => $to,
                'territory_id' => $territoryId,
            ]);

            // Retornar FeatureCollection vacío en caso de error
            return [
                'type' => 'FeatureCollection',
                'features' => [],
                'max_kg' => 0,
            ];
        }
    }

    /**
     * Valida que una geometría tenga la estructura GeoJSON correcta.
     */
    private function isValidGeometry($geometry): bool
    {
        if (!is_array($geometry)) {
            return false;
        }

        // Debe tener 'type' y 'coordinates'
        if (!isset($geometry['type']) || !isset($geometry['coordinates'])) {
            return false;
        }

        // Tipos válidos de geometría
        $validTypes = ['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon', 'GeometryCollection'];
        
        if (!in_array($geometry['type'], $validTypes)) {
            return false;
        }

        // Las coordenadas deben ser un array
        if (!is_array($geometry['coordinates'])) {
            return false;
        }

        return true;
    }
}