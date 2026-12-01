<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Rate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Carbon;

class RateController extends Controller
{
    public function index(): JsonResponse
    {
        $rates = Rate::orderByDesc('effective_date')->limit(30)->get();

        return response()->json([
            'success' => true,
            'data' => $rates,
            'message' => 'Rates retrieved successfully',
        ]);
    }

    public function current(): JsonResponse
    {
        $rate = Rate::current();

        return response()->json([
            'success' => true,
            'data' => $rate,
            'message' => 'Current rate retrieved successfully',
        ]);
    }

    public function sync(): JsonResponse
    {
        try {
            $response = Http::timeout(10)->get('https://ve.dolarapi.com/v1/dolares/oficial');

            if (!$response->successful()) {
                return response()->json([
                    'success' => false,
                    'data' => null,
                    'message' => 'Failed to fetch rate from external API',
                ], 502);
            }

            $payload = $response->json();
            $effectiveDate = Carbon::parse($payload['fechaActualizacion'])->toDateString();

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

            return response()->json([
                'success' => true,
                'data' => $rate,
                'message' => 'Rate synchronized successfully',
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Error syncing rate: ' . $e->getMessage(),
            ], 500);
        }
    }
}