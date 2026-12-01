<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class ScaleController extends Controller
{
    /**
     * Recibe el peso actual desde el script Python de la báscula.
     * Este endpoint NO requiere autenticación (se protege por token secreto).
     */
    public function push(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'weight_kg' => 'required|numeric|min:0',
            'is_connected' => 'required|boolean',
            'is_stable' => 'required|boolean', // ✅ NUEVO: Indicador de estabilidad
            'raw_data' => 'nullable|string|max:500',
            'port' => 'nullable|string|max:20',
            'token' => 'required|string',
        ]);

        // Validar token secreto (debe coincidir con SCALE_API_TOKEN en .env)
        if (!hash_equals(config('services.scale.api_token'), $validated['token'])) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        // Guardar en caché por 10 segundos (el Python envía cada 1s)
        Cache::put('scale:weight', [
            'weight_kg' => (float) $validated['weight_kg'],
            'is_connected' => (bool) $validated['is_connected'],
            'is_stable' => (bool) $validated['is_stable'], // ✅ NUEVO
            'raw_data' => $validated['raw_data'] ?? '',
            'port' => $validated['port'] ?? '',
            'updated_at' => now()->toIso8601String(),
        ], now()->addSeconds(10));

        return response()->json(['success' => true]);
    }

    /**
     * Devuelve el peso actual al frontend React.
     * Requiere autenticación vía sesión web (ruta en web.php).
     */
    public function weight(): JsonResponse
    {
        $data = Cache::get('scale:weight');

        if (!$data) {
            return response()->json([
                'weight_kg' => 0,
                'is_connected' => false,
                'is_stable' => false, // ✅ NUEVO: Default cuando no hay datos
                'raw_data' => '',
                'error' => 'La báscula no está enviando datos',
            ]);
        }

        return response()->json($data);
    }
}