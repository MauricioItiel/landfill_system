<?php
namespace App\Http\Controllers;

use App\Models\Territory;
use App\Models\Vehicle;
use App\Models\WasteCategory;
use App\Models\Weighing;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportWebController extends Controller
{
    /**
     * Muestra la vista de reportes con filtros y resumen.
     */
    public function index(Request $request): Response
    {
        // 1. Construir la consulta base (sin excluir estados, ya no existen cancelados)
        $query = Weighing::with(['vehicle', 'wasteCategory', 'territory'])
            ->orderByDesc('entry_at');

        // 2. Aplicar filtros
        if ($request->filled('from_date')) {
            $query->whereDate('entry_at', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('entry_at', '<=', $request->to_date);
        }

        if ($request->filled('vehicle_id')) {
            $query->where('vehicle_id', $request->vehicle_id);
        }

        if ($request->filled('waste_category_id')) {
            $query->where('waste_category_id', $request->waste_category_id);
        }

        // ✅ NUEVO: Filtro por territorio
        if ($request->filled('territory_id')) {
            $query->where('territory_id', $request->territory_id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        // 3. Calcular totales (clonamos la query para no afectar la paginación)
        $totalsQuery = clone $query;
        $summary = [
            'total_weighings' => $totalsQuery->count(),
            'total_net_weight_kg' => (int) $totalsQuery->sum('net_weight'), // ✅ NUEVO
            'total_net_weight_tons' => round((float) $totalsQuery->sum('net_weight') / 1000, 2),
            'total_amount_usd' => round((float) $totalsQuery->sum('total_amount_usd'), 2),
            'total_amount_ves' => round((float) $totalsQuery->sum('total_amount_ves'), 2),
        ];

        // 4. Obtener datos paginados
        $reports = $query->paginate(20)->withQueryString();

        // 5. Obtener listas para los filtros
        $vehicles = Vehicle::where('status', '!=', 'inactive')->orderBy('plate')->get(['id', 'plate']);
        $categories = WasteCategory::where('is_active', true)->orderBy('name')->get(['id', 'name']);
        $territories = Territory::orderBy('territory_name')->get(['id', 'territory_name']); // ✅ NUEVO

        return Inertia::render('reports/index', [
            'reports' => $reports,
            'summary' => $summary,
            'vehicles' => $vehicles,
            'categories' => $categories,
            'territories' => $territories, // ✅ NUEVO
            'filters' => $request->only([
                'from_date', 
                'to_date', 
                'vehicle_id', 
                'waste_category_id', 
                'territory_id', // ✅ NUEVO
                'status',
            ]),
        ]);
    }

    /**
     * Exporta los datos filtrados a formato CSV.
     */
    public function export(Request $request): StreamedResponse
    {
        // Reutilizamos la misma lógica de filtrado del método index
        $query = Weighing::with(['vehicle', 'wasteCategory', 'territory']) // ✅ Cargamos territory
            ->orderByDesc('entry_at');

        if ($request->filled('from_date')) $query->whereDate('entry_at', '>=', $request->from_date);
        if ($request->filled('to_date')) $query->whereDate('entry_at', '<=', $request->to_date);
        if ($request->filled('vehicle_id')) $query->where('vehicle_id', $request->vehicle_id);
        if ($request->filled('waste_category_id')) $query->where('waste_category_id', $request->waste_category_id);
        if ($request->filled('territory_id')) $query->where('territory_id', $request->territory_id); // ✅ NUEVO
        if ($request->filled('status')) $query->where('status', $request->status);

        $reports = $query->get();

        $filename = 'reporte_pesajes_' . now()->format('Y-m-d_His') . '.csv';

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8', // ✅ Charset explícito
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ];

        $callback = function () use ($reports) {
            $file = fopen('php://output', 'w');
            
            // ✅ BOM UTF-8 para que Excel abra correctamente los acentos y caracteres especiales
            fprintf($file, chr(0xEF) . chr(0xBB) . chr(0xBF));
            
            // Encabezados del CSV (con territorio y tipo de pago)
            fputcsv($file, [
                'Ticket', 
                'Fecha', 
                'Placa', 
                'Vehiculo', 
                'Categoria', 
                'Territorio', // ✅ NUEVO
                'Peso Neto (kg)', 
                'Peso Neto (TM)', 
                'Total USD', 
                'Total VES', 
                'Estado',
                'Tipo Pago', // ✅ NUEVO
            ], ';'); // Usamos punto y coma para mejor compatibilidad con Excel en español

            // Filas de datos
            foreach ($reports as $report) {
                fputcsv($file, [
                    $report->ticket_number,
                    $report->entry_at->format('d/m/Y H:i'),
                    $report->vehicle->plate,
                    $report->vehicle->vehicle_type,
                    $report->wasteCategory->name,
                    $report->territory?->territory_name ?? 'N/A', // ✅ NUEVO
                    $report->net_weight,
                    number_format($report->net_weight / 1000, 4, ',', '.'),
                    number_format((float) $report->total_amount_usd, 2, ',', '.'),
                    number_format((float) $report->total_amount_ves, 2, ',', '.'),
                    $this->formatStatusLabel($report->status), // ✅ Etiquetas legibles
                    $report->payment_type === 'exempt' ? 'EXONERADO' : 'PARTICULAR', // ✅ NUEVO
                ], ';');
            }

            fclose($file);
        };

        return response()->stream($callback, 200, $headers);
    }

    /**
     * Convierte el status interno a etiqueta legible en español para el CSV.
     */
    private function formatStatusLabel(?string $status): string
    {
        return match ($status) {
            Weighing::STATUS_IN_PROGRESS => 'EN PROGRESO',
            Weighing::STATUS_PAID => 'PAGADO',
            Weighing::STATUS_EXONERATED => 'EXONERADO',
            default => strtoupper(str_replace('_', ' ', $status ?? 'N/A')),
        };
    }
}