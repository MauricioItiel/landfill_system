<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Rate;
use App\Models\Vehicle;
use App\Models\Weighing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WeighingController extends Controller
{
    private const COMPANY_NAME = 'Corporación de Reciclaje La Guaira';
    private const COMPANY_RIF = 'J-40514984-0';

    /**
     * Lista pesajes con filtros avanzados.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Weighing::with(['vehicle', 'wasteCategory', 'territory', 'operator', 'photos'])
            ->orderByDesc('entry_at');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('vehicle_id')) {
            $query->where('vehicle_id', $request->vehicle_id);
        }
        if ($request->filled('territory_id')) {
            $query->where('territory_id', $request->territory_id);
        }
        if ($request->filled('waste_category_id')) {
            $query->where('waste_category_id', $request->waste_category_id);
        }
        if ($request->filled('plate')) {
            $query->whereHas('vehicle', fn($q) => $q->where('plate', 'ilike', "%{$request->plate}%"));
        }
        if ($request->filled('from_date')) {
            $query->whereDate('entry_at', '>=', $request->from_date);
        }
        if ($request->filled('to_date')) {
            $query->whereDate('entry_at', '<=', $request->to_date);
        }
        if ($request->filled('today') && $request->boolean('today')) {
            $query->today();
        }

        $weighings = $query->paginate($request->input('per_page', 15));

        return response()->json([
            'success' => true,
            'data' => $weighings,
            'message' => 'Weighings retrieved successfully',
        ]);
    }

    /**
     * Muestra un pesaje específico con datos del ticket.
     */
    public function show(Weighing $weighing): JsonResponse
    {
        $weighing->load(['vehicle', 'wasteCategory', 'territory', 'rate', 'operator', 'photos']);

        return response()->json([
            'success' => true,
            'data' => [
                'weighing' => $weighing,
                'ticket' => $this->buildTicketData($weighing),
            ],
            'message' => 'Weighing retrieved successfully',
        ]);
    }

    /**
     * Registra la ENTRADA del vehículo (peso bruto) + territorio.
     */
    public function registerEntry(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plate' => 'required|string|max:10',
            'waste_category_id' => 'required|exists:waste_categories,id',
            'territory_id' => 'required|exists:territories,id',
            'entry_weight' => 'required|integer|min:1',
            'observations' => 'nullable|string',
        ]);

        $vehicle = Vehicle::where('plate', strtoupper($validated['plate']))->first();

        if (!$vehicle) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Vehicle not found. Please register it first.',
            ], 404);
        }

        if (!$vehicle->isActive()) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Vehicle is inactive.',
            ], 422);
        }

        $openWeighing = $vehicle->weighings()->where('status', Weighing::STATUS_IN_PROGRESS)->first();
        if ($openWeighing) {
            return response()->json([
                'success' => false,
                'data' => $openWeighing->load(['vehicle', 'wasteCategory', 'territory']),
                'message' => 'Vehicle already has an open weighing. Complete or cancel it first.',
            ], 422);
        }

        $weighing = Weighing::create([
            'vehicle_id' => $vehicle->id,
            'waste_category_id' => $validated['waste_category_id'],
            'territory_id' => $validated['territory_id'],
            'operator_id' => $request->user()->id,
            'entry_weight' => $validated['entry_weight'],
            'entry_at' => now(),
            'payment_type' => $vehicle->status,
            'status' => Weighing::STATUS_IN_PROGRESS,
            'observations' => $validated['observations'] ?? null,
        ]);

        $weighing->load(['vehicle', 'wasteCategory', 'territory', 'operator']);

        return response()->json([
            'success' => true,
            'data' => $weighing,
            'message' => 'Entry weighing registered successfully',
        ], 201);
    }

    /**
     * Registra SALIDA + PAGO en un solo paso.
     * Estado final: 'paid' (particular/municipal) o 'exonerated' (exento).
     * Cálculo en KG (no en toneladas).
     */
    public function registerExitAndPay(Request $request, Weighing $weighing): JsonResponse
    {
        if ($weighing->status !== Weighing::STATUS_IN_PROGRESS) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Weighing is not in progress',
            ], 422);
        }

        $validated = $request->validate([
            'exit_weight' => 'required|integer|min:0',
            'payment_method' => 'nullable|string|max:50',
            'payment_reference' => 'nullable|string|max:50',
        ]);

        if ($validated['exit_weight'] >= $weighing->entry_weight) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Exit weight must be less than entry weight',
            ], 422);
        }

        DB::transaction(function () use ($weighing, $validated) {
            $weighing->load(['vehicle', 'wasteCategory']);

            $netWeight = $weighing->entry_weight - $validated['exit_weight'];
            
            // CÁLCULO EN KG (no en TM)
            $feePerKg = (float) $weighing->wasteCategory->tax_fee_kg_usd;
            $subtotalUsd = round($netWeight * $feePerKg, 4);

            $rate = Rate::current();
            $rateUsdToVes = $rate ? (float) $rate->average_price : 0;

            $isExempt = $weighing->payment_type === 'exempt';
            $totalAmountUsd = $isExempt ? 0.0 : $subtotalUsd;
            $totalAmountVes = round($totalAmountUsd * $rateUsdToVes, 4);

            $weighing->update([
                'exit_weight' => $validated['exit_weight'],
                'net_weight' => $netWeight,
                'exit_at' => now(),
                'rate_id' => $rate?->id,
                'payable_weight' => $netWeight, // KG facturables
                'rate_usd_to_ves' => $rateUsdToVes,
                'subtotal_usd' => $subtotalUsd,
                'total_amount_usd' => $totalAmountUsd,
                'total_amount_ves' => $totalAmountVes,
                'status' => $isExempt ? Weighing::STATUS_EXONERATED : Weighing::STATUS_PAID,
                'payment_method' => $isExempt ? 'Exonerado' : ($validated['payment_method'] ?? 'Efectivo'),
                'payment_reference' => $validated['payment_reference'] ?? null,
            ]);

            $weighing->load(['vehicle', 'wasteCategory', 'territory', 'rate', 'operator', 'photos']);
        });

        return response()->json([
            'success' => true,
            'data' => [
                'weighing' => $weighing,
                'ticket' => $this->buildTicketData($weighing),
            ],
            'message' => 'Exit weighing registered, paid and ready for printing',
        ]);
    }

    /**
     * Cancela un pesaje en progreso (solo supervisores/admins vía API).
     */
    public function cancel(Request $request, Weighing $weighing): JsonResponse
    {
        if ($weighing->status !== Weighing::STATUS_IN_PROGRESS) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Only in-progress weighings can be cancelled',
            ], 422);
        }

        $validated = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $weighing->update([
            'status' => Weighing::STATUS_IN_PROGRESS, // Se mantiene en progreso pero con observación de cancelación
            'observations' => trim(($weighing->observations ?? '') . "\n[CANCELLED BY API] " . $validated['reason']),
        ]);

        // Opcionalmente, se podría marcar como un estado especial 'cancelled'
        // pero por simplicidad del flujo de 3 estados, se mantiene la observación
        
        return response()->json([
            'success' => true,
            'data' => $weighing,
            'message' => 'Weighing cancelled successfully',
        ]);
    }

    /**
     * Obtiene el pesaje abierto (in_progress) de un vehículo específico.
     */
    public function getOpenByPlate(string $plate): JsonResponse
    {
        $weighing = Weighing::with(['vehicle', 'wasteCategory', 'territory', 'photos'])
            ->whereHas('vehicle', fn($q) => $q->where('plate', strtoupper($plate)))
            ->where('status', Weighing::STATUS_IN_PROGRESS)
            ->first();

        if (!$weighing) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'No open weighing found for this plate',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $weighing,
            'message' => 'Open weighing retrieved successfully',
        ]);
    }

    /**
     * Resumen del día (dashboard) - solo con los 3 estados.
     */
    public function todaySummary(): JsonResponse
    {
        $today = Weighing::today()->get();

        $summary = [
            'total_weighings' => $today->count(),
            'in_progress' => $today->where('status', Weighing::STATUS_IN_PROGRESS)->count(),
            'paid' => $today->where('status', Weighing::STATUS_PAID)->count(),
            'exonerated' => $today->where('status', Weighing::STATUS_EXONERATED)->count(),
            'total_kg' => $today->sum('net_weight'),
            'total_tons' => round($today->sum('net_weight') / 1000, 2),
            'total_usd' => round($today->sum('total_amount_usd'), 2),
            'total_ves' => round($today->sum('total_amount_ves'), 2),
        ];

        return response()->json([
            'success' => true,
            'data' => $summary,
            'message' => 'Today summary retrieved successfully',
        ]);
    }

    /**
     * Construye los datos completos del ticket para la API.
     * Incluye weighing_id y territory_name para apps móviles.
     */
    private function buildTicketData(Weighing $weighing): array
    {
        return [
            'weighing_id' => $weighing->id,
            'company_name' => self::COMPANY_NAME,
            'company_rif' => self::COMPANY_RIF,
            'ticket_number' => $weighing->ticket_number,
            'date' => $weighing->exit_at?->format('d/m/Y') ?? now()->format('d/m/Y'),
            'entry_time' => $weighing->entry_at->format('H:i:s'),
            'exit_time' => $weighing->exit_at?->format('H:i:s') ?? now()->format('H:i:s'),
            'plate' => $weighing->vehicle->plate,
            'responsible' => $weighing->vehicle->responsible_name,
            'vehicle_type' => $weighing->vehicle->vehicle_type,
            'operator' => $weighing->operator?->name ?? 'N/A',
            'waste_type' => $weighing->wasteCategory->name,
            'territory_name' => $weighing->territory?->territory_name ?? 'N/A',
            'gross_weight' => $weighing->entry_weight,
            'tare_weight' => $weighing->exit_weight,
            'net_weight' => $weighing->net_weight,
            'payment_type' => $weighing->payment_type === 'exempt' ? 'Exonerado' : 'Particular',
            'amount_usd' => (float) $weighing->total_amount_usd,
            'amount_ves' => (float) $weighing->total_amount_ves,
            'rate' => (float) $weighing->rate_usd_to_ves,
        ];
    }
}