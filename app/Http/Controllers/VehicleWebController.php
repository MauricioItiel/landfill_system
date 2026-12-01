<?php
namespace App\Http\Controllers;

use App\Models\Vehicle;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class VehicleWebController extends Controller
{
    public function index(Request $request): Response
    {
        $query = Vehicle::query()->orderBy('plate');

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

        return Inertia::render('vehicles/index', [
            'vehicles' => $query->paginate(15)->withQueryString(),
            'filters' => $request->only(['status', 'search']),
        ]);
    }

    public function store(Request $request)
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

        $validated['plate'] = strtoupper($validated['plate']);

        Vehicle::create($validated);

        return back()->with('success', 'Vehículo registrado correctamente');
    }

    public function update(Request $request, Vehicle $vehicle)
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

        $validated['plate'] = strtoupper($validated['plate']);
        $vehicle->update($validated);

        return back()->with('success', 'Vehículo actualizado correctamente');
    }

    public function destroy(Vehicle $vehicle)
    {
        if ($vehicle->weighings()->exists()) {
            return back()->with('error', 'No se puede eliminar un vehículo con pesajes asociados');
        }

        $vehicle->delete();

        return back()->with('success', 'Vehículo eliminado correctamente');
    }
}