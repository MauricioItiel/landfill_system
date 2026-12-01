<?php
namespace App\Http\Controllers;

use App\Models\Rate;
use App\Models\Territory;
use App\Models\Vehicle;
use App\Models\WasteCategory;
use App\Models\Weighing;
use App\Models\WeighingPhoto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Intervention\Image\ImageManager;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\JpegEncoder;
use Inertia\Inertia;
use Inertia\Response;

class WeighingWebController extends Controller
{
    private const COMPANY_NAME = 'Corporación de Reciclaje La Guaira';
    private const COMPANY_RIF = 'J-40514984-0'; // Ajusta al RIF real

    /**
     * Muestra el historial de pesajes con filtros avanzados.
     */
    public function index(Request $request): Response
    {
        $query = Weighing::with(['vehicle', 'wasteCategory', 'territory', 'operator', 'photos'])
            ->orderByDesc('entry_at');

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
        if ($request->filled('territory_id')) {
            $query->where('territory_id', $request->territory_id);
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        $weighings = $query->paginate(15)->withQueryString();

        $vehicles = Vehicle::where('status', '!=', 'inactive')->orderBy('plate')->get(['id', 'plate']);
        $categories = WasteCategory::where('is_active', true)->orderBy('name')->get(['id', 'name']);
        $territories = Territory::orderBy('territory_name')->get(['id', 'territory_name']);

        return Inertia::render('weighings/index', [
            'weighings' => $weighings,
            'vehicles' => $vehicles,
            'categories' => $categories,
            'territories' => $territories,
            'filters' => $request->only(['from_date', 'to_date', 'vehicle_id', 'waste_category_id', 'territory_id', 'status']),
        ]);
    }

    /**
     * Vista principal del operador de la romana.
     */
    public function operate(): Response
    {
        $categories = WasteCategory::where('is_active', true)->orderBy('name')->get();
        $territories = Territory::orderBy('territory_name')->get(['id', 'territory_name', 'municipe']);
        $currentRate = Rate::current();

        $openWeighings = Weighing::with(['vehicle', 'wasteCategory', 'territory'])
            ->where('status', Weighing::STATUS_IN_PROGRESS)
            ->orderByDesc('entry_at')
            ->limit(30)
            ->get();

        return Inertia::render('weighings/operate', [
            'categories' => $categories,
            'territories' => $territories,
            'currentRate' => $currentRate ? [
                'id' => $currentRate->id,
                'average_price' => (float) $currentRate->average_price,
                'effective_date' => $currentRate->effective_date->toDateString(),
            ] : null,
            'openWeighings' => $openWeighings,
        ]);
    }

    /**
     * Búsqueda AJAX de vehículo por placa.
     */
    public function lookupPlate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plate' => 'required|string|max:10',
        ]);

        $plate = strtoupper(trim($validated['plate']));
        $vehicle = Vehicle::where('plate', $plate)->first();

        if (!$vehicle) {
            return response()->json([
                'found' => false,
                'vehicle' => null,
                'open_weighing' => null,
            ]);
        }

        if (!$vehicle->isActive()) {
            return response()->json([
                'found' => false,
                'vehicle' => $vehicle,
                'open_weighing' => null,
                'error' => 'Vehículo inactivo. No se puede registrar pesaje.',
            ], 422);
        }

        $openWeighing = $vehicle->weighings()
            ->with(['wasteCategory', 'territory'])
            ->where('status', Weighing::STATUS_IN_PROGRESS)
            ->first();

        return response()->json([
            'found' => true,
            'vehicle' => $vehicle,
            'open_weighing' => $openWeighing,
        ]);
    }

    /**
     * Registra la ENTRADA del vehículo (peso bruto) + territorio + foto.
     */
    public function registerEntry(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'plate' => 'required|string|max:10',
            'waste_category_id' => 'required|exists:waste_categories,id',
            'territory_id' => 'required|exists:territories,id',
            'entry_weight' => 'required|integer|min:1',
            'observations' => 'nullable|string|max:500',
            'photo_base64' => 'nullable|string',
        ]);

        $plate = strtoupper(trim($validated['plate']));
        $vehicle = Vehicle::where('plate', $plate)->first();

        if (!$vehicle || !$vehicle->isActive()) {
            return back()->with('error', 'Vehículo no encontrado o inactivo.');
        }

        $openWeighing = $vehicle->weighings()->where('status', Weighing::STATUS_IN_PROGRESS)->first();
        if ($openWeighing) {
            return back()->with('error', "El vehículo {$plate} ya tiene un pesaje en curso. Complete la salida primero.");
        }

        $weighing = Weighing::create([
            'vehicle_id' => $vehicle->id,
            'waste_category_id' => $validated['waste_category_id'],
            'territory_id' => $validated['territory_id'],
            'operator_id' => $request->user()->id,
            'entry_weight' => (int) $validated['entry_weight'],
            'entry_at' => now(),
            'payment_type' => $vehicle->status,
            'status' => Weighing::STATUS_IN_PROGRESS,
            'observations' => $validated['observations'] ?? null,
        ]);

        if (!empty($validated['photo_base64'])) {
            $this->savePhotoFromBase64($weighing, $vehicle, $validated['photo_base64'], 'entry');
        }

        return back()->with('success', "✅ Entrada registrada: {$plate} con {$validated['entry_weight']} kg");
    }

    /**
     * Registra la SALIDA, calcula montos en KG, marca como PAGADO/EXONERADO y guarda foto.
     */
    public function registerExitAndPay(Request $request, Weighing $weighing): RedirectResponse
    {
        if ($weighing->status !== Weighing::STATUS_IN_PROGRESS) {
            return back()->with('error', 'El pesaje no está en progreso.');
        }

        $validated = $request->validate([
            'exit_weight' => 'required|integer|min:0',
            'payment_method' => 'nullable|string|max:50',
            'payment_reference' => 'nullable|string|max:50',
            'photo_base64' => 'nullable|string',
        ]);

        if ((int) $validated['exit_weight'] >= $weighing->entry_weight) {
            return back()->with('error', 'El peso de salida debe ser menor al de entrada.');
        }

        DB::transaction(function () use ($weighing, $validated) {
            $weighing->load(['vehicle', 'wasteCategory']);

            $netWeight = $weighing->entry_weight - (int) $validated['exit_weight'];
            $feePerKg = (float) $weighing->wasteCategory->tax_fee_kg_usd;
            $subtotalUsd = round($netWeight * $feePerKg, 4);

            $rate = Rate::current();
            $rateUsdToVes = $rate ? (float) $rate->average_price : 0;

            $isExempt = $weighing->payment_type === 'exempt';
            $totalAmountUsd = $isExempt ? 0.0 : $subtotalUsd;
            $totalAmountVes = round($totalAmountUsd * $rateUsdToVes, 4);

            $weighing->update([
                'exit_weight' => (int) $validated['exit_weight'],
                'net_weight' => $netWeight,
                'exit_at' => now(),
                'rate_id' => $rate?->id,
                'payable_weight' => $netWeight,
                'rate_usd_to_ves' => $rateUsdToVes,
                'subtotal_usd' => $subtotalUsd,
                'total_amount_usd' => $totalAmountUsd,
                'total_amount_ves' => $totalAmountVes,
                'status' => $isExempt ? Weighing::STATUS_EXONERATED : Weighing::STATUS_PAID,
                'payment_method' => $isExempt ? 'Exonerado' : ($validated['payment_method'] ?? 'Efectivo'),
                'payment_reference' => $validated['payment_reference'] ?? null,
            ]);
        });

        $weighing->refresh();
        $weighing->load(['vehicle', 'wasteCategory', 'territory', 'operator', 'rate']);

        if (!empty($validated['photo_base64'])) {
            $this->savePhotoFromBase64($weighing, $weighing->vehicle, $validated['photo_base64'], 'exit');
        }

        return back()->with([
            'success' => "✅ Salida registrada. Ticket {$weighing->ticket_number}",
            'ticket_data' => $this->buildTicketData($weighing),
        ]);
    }

    /**
     * Construye los datos completos del ticket térmico.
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

    /**
     * Guarda una foto desde base64 usando Intervention Image v4.
     */
    private function savePhotoFromBase64(Weighing $weighing, Vehicle $vehicle, string $base64, string $captureType): void
    {
        try {
            $manager = new ImageManager(new Driver());
            $image = $manager->read($base64);
            $image->scale(width: 1280);
            $encoded = $image->encode(new JpegEncoder(quality: 85));

            $folder = 'weighings/' . $vehicle->plate . '/' . $captureType;
            $captureNumber = $captureType === 'entry' ? '1' : '2';
            $filename = sprintf(
                '%s_%s_%s_%s.jpg',
                now()->format('Y-m-d'),
                now()->format('H-i-s'),
                $weighing->ticket_number,
                $captureNumber
            );

            $storagePath = Storage::disk('public')->put(
                $folder . '/' . $filename,
                (string) $encoded
            );

            WeighingPhoto::create([
                'weighing_id' => $weighing->id,
                'capture_type' => $captureType,
                'camera_position' => 'front',
                'file_path' => $storagePath,
            ]);

            Log::info('Foto guardada', [
                'weighing_id' => $weighing->id,
                'path' => $storagePath,
                'type' => $captureType,
            ]);
        } catch (\Throwable $e) {
            Log::error('Error saving photo from base64', [
                'weighing_id' => $weighing->id,
                'error' => $e->getMessage(),
            ]);
        }
    }
}