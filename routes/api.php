<?php
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\RateController;
use App\Http\Controllers\Api\ScaleController;
use App\Http\Controllers\Api\VehicleController;
use App\Http\Controllers\Api\WasteCategoryController;
use App\Http\Controllers\Api\WeighingController;
use App\Http\Controllers\Api\WeighingPhotoController;
use App\Http\Controllers\Api\TicketController;

// Ruta existente de Sanctum
Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// Endpoint público (protegido por token) para que Python envíe el peso
Route::post('/scale/push', [ScaleController::class, 'push'])->name('scale.push');

// Rutas protegidas con autenticación
Route::middleware(['auth:sanctum'])->group(function () {
    // Endpoint protegido para que el frontend lea el peso
    Route::get('/scale/weight', [ScaleController::class, 'weight'])->name('scale.weight');

    // Rates (Tasas USD/VES)
    Route::get('rates', [RateController::class, 'index'])->name('rates.index');
    Route::get('rates/current', [RateController::class, 'current'])->name('rates.current');
    Route::post('rates/sync', [RateController::class, 'sync'])
        ->middleware('permission:sync rates')
        ->name('rates.sync');

    // Vehicles (Vehículos)
    Route::get('vehicles/lookup/{plate}', [VehicleController::class, 'lookupByPlate'])
        ->name('vehicles.lookup');
    
    Route::get('vehicles', [VehicleController::class, 'index'])
        ->middleware('permission:view vehicles')
        ->name('vehicles.index');
    
    Route::post('vehicles', [VehicleController::class, 'store'])
        ->middleware('permission:create vehicles')
        ->name('vehicles.store');
    
    Route::get('vehicles/{vehicle}', [VehicleController::class, 'show'])
        ->middleware('permission:view vehicles')
        ->name('vehicles.show');
    
    Route::put('vehicles/{vehicle}', [VehicleController::class, 'update'])
        ->middleware('permission:edit vehicles')
        ->name('vehicles.update');
    
    Route::delete('vehicles/{vehicle}', [VehicleController::class, 'destroy'])
        ->middleware('permission:delete vehicles')
        ->name('vehicles.destroy');

    // Waste Categories (Categorías de Desecho)
    Route::get('waste-categories', [WasteCategoryController::class, 'index'])
        ->middleware('permission:view waste categories')
        ->name('waste-categories.index');
    
    Route::post('waste-categories', [WasteCategoryController::class, 'store'])
        ->middleware('permission:create waste categories')
        ->name('waste-categories.store');
    
    Route::get('waste-categories/{wasteCategory}', [WasteCategoryController::class, 'show'])
        ->middleware('permission:view waste categories')
        ->name('waste-categories.show');
    
    Route::put('waste-categories/{wasteCategory}', [WasteCategoryController::class, 'update'])
        ->middleware('permission:edit waste categories')
        ->name('waste-categories.update');
    
    Route::delete('waste-categories/{wasteCategory}', [WasteCategoryController::class, 'destroy'])
        ->middleware('permission:delete waste categories')
        ->name('waste-categories.destroy');

    // Weighings (Pesajes) - núcleo del sistema
    Route::get('weighings', [WeighingController::class, 'index'])
        ->middleware('permission:view weighings')
        ->name('weighings.index');
    
    Route::get('weighings/today-summary', [WeighingController::class, 'todaySummary'])
        ->middleware('permission:view dashboard')
        ->name('weighings.today-summary');
    
    Route::get('weighings/open/{plate}', [WeighingController::class, 'getOpenByPlate'])
        ->middleware('permission:view weighings')
        ->name('weighings.open');
    
    Route::get('weighings/{weighing}', [WeighingController::class, 'show'])
        ->middleware('permission:view weighings')
        ->name('weighings.show');
    
    Route::post('weighings/entry', [WeighingController::class, 'registerEntry'])
        ->middleware('permission:register entry weighing')
        ->name('weighings.entry');
    
    Route::post('weighings/{weighing}/exit', [WeighingController::class, 'registerExit'])
        ->middleware('permission:register exit weighing')
        ->name('weighings.exit');
    
    Route::post('weighings/{weighing}/pay', [WeighingController::class, 'markAsPaid'])
        ->middleware('permission:register exit weighing')
        ->name('weighings.pay');
    
    Route::post('weighings/{weighing}/cancel', [WeighingController::class, 'cancel'])
        ->middleware('permission:cancel weighing')
        ->name('weighings.cancel');

    // Weighing Photos
    Route::post('weighings/{weighing}/photos', [WeighingPhotoController::class, 'store'])
        ->middleware('permission:register entry weighing')
        ->name('weighings.photos.store');
    
    Route::delete('photos/{photo}', [WeighingPhotoController::class, 'destroy'])
        ->middleware('permission:cancel weighing')
        ->name('photos.destroy');

    // Tickets PDF
    Route::post('weighings/{weighing}/ticket', [TicketController::class, 'generate'])
        ->middleware('permission:print ticket')
        ->name('tickets.generate');
    
    Route::get('weighings/{weighing}/ticket/download', [TicketController::class, 'download'])
        ->middleware('permission:print ticket')
        ->name('tickets.download');
    
    Route::get('weighings/{weighing}/ticket/view', [TicketController::class, 'view'])
        ->middleware('permission:print ticket')
        ->name('tickets.view');
    
    Route::post('weighings/{weighing}/ticket/regenerate', [TicketController::class, 'regenerate'])
        ->middleware('permission:print ticket')
        ->name('tickets.regenerate');
});