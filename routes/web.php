<?php
use Illuminate\Support\Facades\Auth;
use App\Http\Controllers\Api\ScaleController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\RateWebController;
use App\Http\Controllers\ReportWebController;
use App\Http\Controllers\UserWebController;
use App\Http\Controllers\VehicleWebController;
use App\Http\Controllers\WasteCategoryWebController;
use App\Http\Controllers\WeighingWebController;
use App\Http\Controllers\TicketWebController;

//Route::inertia('/', 'welcome')->name('home');

Route::get('/', function () {
    return Auth::check() 
        ? redirect()->route('dashboard') 
        : redirect()->route('login');
})->name('home');

// Redirigir /register al login (registro deshabilitado)
Route::match(['get', 'post'], '/register', function () {
    return redirect('/login')->with('error', 'El registro público está deshabilitado. Contacta al administrador.');
});

Route::middleware(['auth', 'verified'])->group(function () {
    // Dashboard (controlador con datos estadísticos)
    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    // === Tasas del Dólar ===
    Route::prefix('rates')->name('web.rates.')->group(function () {
        Route::get('/', [RateWebController::class, 'index'])
            ->middleware('permission:view rates')
            ->name('index');
        Route::post('/sync', [RateWebController::class, 'sync'])
            ->middleware('permission:sync rates')
            ->name('sync');
        Route::delete('/{rate}', [RateWebController::class, 'destroy'])
            ->middleware('permission:sync rates')
            ->name('destroy');
    });

    // === Gestión de Usuarios (Solo Admin) ===
    Route::prefix('users')->name('web.users.')->group(function () {
        Route::get('/', [UserWebController::class, 'index'])
            ->middleware('permission:view users')
            ->name('index');
        Route::post('/', [UserWebController::class, 'store'])
            ->middleware('permission:manage users')
            ->name('store');
        Route::put('/{user}', [UserWebController::class, 'update'])
            ->middleware('permission:manage users')
            ->name('update');
        Route::delete('/{user}', [UserWebController::class, 'destroy'])
            ->middleware('permission:manage users')
            ->name('destroy');
    });

    // === Vehículos (CRUD con modales) ===
    Route::prefix('vehicles')->name('web.vehicles.')->group(function () {
        Route::get('/', [VehicleWebController::class, 'index'])
            ->middleware('permission:view vehicles')
            ->name('index');
        Route::post('/', [VehicleWebController::class, 'store'])
            ->middleware('permission:create vehicles')
            ->name('store');
        Route::put('/{vehicle}', [VehicleWebController::class, 'update'])
            ->middleware('permission:edit vehicles')
            ->name('update');
        Route::delete('/{vehicle}', [VehicleWebController::class, 'destroy'])
            ->middleware('permission:delete vehicles')
            ->name('destroy');
    });

    // === Categorías de Desecho (CRUD con modales) ===
    Route::prefix('waste-categories')->name('web.waste-categories.')->group(function () {
        Route::get('/', [WasteCategoryWebController::class, 'index'])
            ->middleware('permission:view waste categories')
            ->name('index');
        Route::post('/', [WasteCategoryWebController::class, 'store'])
            ->middleware('permission:create waste categories')
            ->name('store');
        Route::put('/{wasteCategory}', [WasteCategoryWebController::class, 'update'])
            ->middleware('permission:edit waste categories')
            ->name('update');
        Route::delete('/{wasteCategory}', [WasteCategoryWebController::class, 'destroy'])
            ->middleware('permission:delete waste categories')
            ->name('destroy');
    });

    // === Operación de Romana (operadores) ===
    // Peso de la báscula (para el frontend del operador)
    Route::get('/scale/weight', [ScaleController::class, 'weight'])
        ->name('scale.weight');

    Route::prefix('weighings')->name('web.weighings.')->group(function () {
        Route::get('/', [WeighingWebController::class, 'index'])
            ->middleware('permission:view weighings')
            ->name('index');

        Route::get('/operate', [WeighingWebController::class, 'operate'])
            ->middleware('permission:register entry weighing')
            ->name('operate');
        Route::post('/lookup', [WeighingWebController::class, 'lookupPlate'])
            ->middleware('permission:register entry weighing')
            ->name('lookup');
        Route::post('/entry', [WeighingWebController::class, 'registerEntry'])
            ->middleware('permission:register entry weighing')
            ->name('entry');
        Route::post('/{weighing}/exit', [WeighingWebController::class, 'registerExit'])
            ->middleware('permission:register exit weighing')
            ->name('exit');
    });

    // === Reportes ===
    Route::prefix('reports')->name('web.reports.')->group(function () {
        Route::get('/', [ReportWebController::class, 'index'])
            ->middleware('permission:view reports')
            ->name('index');
        Route::get('/export', [ReportWebController::class, 'export'])
            ->middleware('permission:export reports')
            ->name('export');
    });

    // === Tickets de Impresión (HTML directo) ===
    Route::prefix('tickets')->name('tickets.')->group(function () {
        Route::get('/{weighing}', [TicketWebController::class, 'show'])
            ->middleware('permission:print ticket')
            ->name('show');
        Route::get('/{weighing}/reprint', [TicketWebController::class, 'reprint'])
            ->middleware('permission:print ticket')
            ->name('reprint');
    });
});

require __DIR__.'/settings.php';