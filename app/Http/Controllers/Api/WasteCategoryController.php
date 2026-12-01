<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WasteCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WasteCategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = WasteCategory::where('is_active', true)
            ->orderBy('name')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $categories,
            'message' => 'Waste categories retrieved successfully',
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100|unique:waste_categories,name',
            'description' => 'nullable|string',
            'examples' => 'nullable|string',
            'tax_fee_tm_usd' => 'required|numeric|min:0',
            'tax_fee_kg_usd' => 'required|numeric|min:0',
            'is_active' => 'nullable|boolean',
        ]);

        $category = WasteCategory::create($validated);

        return response()->json([
            'success' => true,
            'data' => $category,
            'message' => 'Waste category created successfully',
        ], 201);
    }

    public function show(WasteCategory $wasteCategory): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => $wasteCategory,
            'message' => 'Waste category retrieved successfully',
        ]);
    }

    public function update(Request $request, WasteCategory $wasteCategory): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100|unique:waste_categories,name,' . $wasteCategory->id,
            'description' => 'nullable|string',
            'examples' => 'nullable|string',
            'tax_fee_tm_usd' => 'required|numeric|min:0',
            'tax_fee_kg_usd' => 'required|numeric|min:0',
            'is_active' => 'nullable|boolean',
        ]);

        $wasteCategory->update($validated);

        return response()->json([
            'success' => true,
            'data' => $wasteCategory,
            'message' => 'Waste category updated successfully',
        ]);
    }

    public function destroy(WasteCategory $wasteCategory): JsonResponse
    {
        if ($wasteCategory->weighings()->exists()) {
            $wasteCategory->update(['is_active' => false]);

            return response()->json([
                'success' => true,
                'data' => $wasteCategory,
                'message' => 'Category deactivated because it has associated weighings',
            ]);
        }

        $wasteCategory->delete();

        return response()->json([
            'success' => true,
            'data' => null,
            'message' => 'Waste category deleted successfully',
        ]);
    }
}