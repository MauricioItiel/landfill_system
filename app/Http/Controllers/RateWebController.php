<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Rate;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class RateWebController extends Controller
{
    /**
     * Lista las tasas con la tasa actual destacada.
     */
    public function index(Request $request): Response
    {
        $query = Rate::query()->orderByDesc('effective_date');

        if ($request->filled('from_date')) {
            $query->whereDate('effective_date', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('effective_date', '<=', $request->to_date);
        }

        $rates = $query->paginate(20)->withQueryString();
        $currentRate = Rate::current();

        return Inertia::render('rates/index', [
            'rates' => $rates,
            'currentRate' => $currentRate,
            'filters' => $request->only(['from_date', 'to_date']),
        ]);
    }

    /**
     * Sincroniza la tasa del día con la API externa ve.dolarapi.com.
     */
    public function sync()
    {
        try {
            $response = Http::timeout(10)->get('https://ve.dolarapi.com/v1/dolares/oficial');

            if (!$response->successful()) {
                return back()->with('error', 'No se pudo conectar con la API externa.');
            }

            $payload = $response->json();

            // ✅ CORRECCIÓN: Extraer directamente la fecha (YYYY-MM-DD) del string ISO 8601
            // Ejemplo: "2026-06-03T00:00:00-04:00" -> "2026-06-03"
            // Esto evita cualquier desfase por conversión de zona horaria de Carbon.
            $effectiveDate = substr($payload['fechaActualizacion'], 0, 10);

            $rate = Rate::updateOrCreate(
                [
                    'currency' => $payload['moneda'] ?? 'USD',
                    'effective_date' => $effectiveDate,
                ],
                [
                    'source' => $payload['fuente'] ?? 'oficial',
                    'buy_price' => $payload['compra'],
                    'sell_price' => $payload['venta'],
                    'average_price' => (float) $payload['promedio'],
                    'last_updated_at' => $payload['fechaActualizacion'],
                ]
            );

            // Formatear la fecha para el mensaje de éxito usando la fecha extraída
            $formattedDate = Carbon::parse($effectiveDate)->format('d/m/Y');

            return back()->with(
                'success',
                "Tasa sincronizada: 1 USD = Bs. {$rate->average_price} (Fecha: {$formattedDate})"
            );
        } catch (\Throwable $e) {
            return back()->with('error', 'Error al sincronizar la tasa: ' . $e->getMessage());
        }
    }

    /**
     * Elimina una tasa histórica (solo admin).
     */
    public function destroy(Rate $rate)
    {
        // No permitir eliminar la tasa si tiene pesajes asociados
        if ($rate->weighings()->exists()) {
            return back()->with('error', 'No se puede eliminar una tasa que tiene pesajes asociados.');
        }

        $rate->delete();

        return back()->with('success', 'Tasa eliminada correctamente.');
    }
}