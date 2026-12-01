<?php
namespace App\Http\Controllers;

use App\Models\WasteCategory;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WasteCategoryWebController extends Controller
{
    public function index(): Response
    {
        $categories = WasteCategory::orderBy('name')->get();

        return Inertia::render('waste-categories/index', [
            'categories' => $categories,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100|unique:waste_categories,name',
            'description' => 'nullable|string',
            'examples' => 'nullable|string',
            'tax_fee_tm_usd' => 'required|numeric|min:0',
            'tax_fee_kg_usd' => 'required|numeric|min:0',
        ]);

        WasteCategory::create(array_merge($validated, ['is_active' => true]));

        return back()->with('success', 'Categoría creada correctamente');
    }

    public function update(Request $request, WasteCategory $wasteCategory)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100|unique:waste_categories,name,' . $wasteCategory->id,
            'description' => 'nullable|string',
            'examples' => 'nullable|string',
            'tax_fee_tm_usd' => 'required|numeric|min:0',
            'tax_fee_kg_usd' => 'required|numeric|min:0',
            'is_active' => 'boolean',
        ]);

        $wasteCategory->update($validated);

        return back()->with('success', 'Categoría actualizada correctamente');
    }

    public function destroy(WasteCategory $wasteCategory)
    {
        if ($wasteCategory->weighings()->exists()) {
            $wasteCategory->update(['is_active' => false]);
            return back()->with('success', 'Categoría desactivada (tiene pesajes asociados)');
        }

        $wasteCategory->delete();
        return back()->with('success', 'Categoría eliminada correctamente');
    }
}