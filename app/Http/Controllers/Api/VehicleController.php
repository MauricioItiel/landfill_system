<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Vehicle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VehicleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Vehicle::query();

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('plate', 'ilike', "%{$search}%")
                  ->orWhere('responsible_name', 'ilike', "%{$search}%");
            });
        }

        $vehicles = $query->orderBy('plate')->paginate($request->input('per_page', 15));

        return response()->json([
            'success' => true,
            'data' => $vehicles,
            'message' => 'Vehicles retrieved successfully',
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plate' => 'required|string|max:10|unique:vehicles,plate',
            'responsible_name' => 'required|string|max:150',
            'responsible_id_number' => 'nullable|string|max:20',
            'vehicle_type' => 'required|string|max:80',
            'tare_weight' => 'nullable|integer|min:0',
            'status' => 'required|in:exempt,private,municipal,inactive',
            'observations' => 'nullable|string',
        ]);

        $vehicle = Vehicle::create($validated);

        return response()->json([
            'success' => true,
            'data' => $vehicle,
            'message' => 'Vehicle created successfully',
        ], 201);
    }

    public function show(Vehicle $vehicle): JsonResponse
    {
        $vehicle->loadCount('weighings');

        return response()->json([
            'success' => true,
            'data' => $vehicle,
            'message' => 'Vehicle retrieved successfully',
        ]);
    }

    public function update(Request $request, Vehicle $vehicle): JsonResponse
    {
        $validated = $request->validate([
            'plate' => 'required|string|max:10|unique:vehicles,plate,' . $vehicle->id,
            'responsible_name' => 'required|string|max:150',
            'responsible_id_number' => 'nullable|string|max:20',
            'vehicle_type' => 'required|string|max:80',
            'tare_weight' => 'nullable|integer|min:0',
            'status' => 'required|in:exempt,private,municipal,inactive',
            'observations' => 'nullable|string',
        ]);

        $vehicle->update($validated);

        return response()->json([
            'success' => true,
            'data' => $vehicle,
            'message' => 'Vehicle updated successfully',
        ]);
    }

    public function destroy(Vehicle $vehicle): JsonResponse
    {
        if ($vehicle->weighings()->exists()) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Cannot delete vehicle with existing weighings',
            ], 422);
        }

        $vehicle->delete();

        return response()->json([
            'success' => true,
            'data' => null,
            'message' => 'Vehicle deleted successfully',
        ]);
    }

    public function lookupByPlate(string $plate): JsonResponse
    {
        $vehicle = Vehicle::where('plate', strtoupper($plate))->first();

        if (!$vehicle) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Vehicle not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $vehicle,
            'message' => 'Vehicle found',
        ]);
    }
}