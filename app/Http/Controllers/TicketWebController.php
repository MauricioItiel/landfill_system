<?php
namespace App\Http\Controllers;

use App\Models\Weighing;
use Illuminate\Http\Request;
use Illuminate\View\View;

class TicketWebController extends Controller
{
    /**
     * Muestra el ticket en HTML optimizado para impresión térmica de 50mm.
     * Se abre en nueva ventana y se imprime automáticamente.
     */
    public function show(Request $request, Weighing $weighing): View
    {
        // Solo permitir ver tickets de pesajes finalizados (paid o exonerated)
        if ($weighing->status === Weighing::STATUS_IN_PROGRESS) {
            abort(422, 'El pesaje aún no está completado. No se puede imprimir el ticket.');
        }

        $weighing->load(['vehicle', 'wasteCategory', 'territory', 'rate', 'operator']);

        return view('receipt', compact('weighing'));
    }

    /**
     * Reimprime un ticket existente (mismo HTML).
     */
    public function reprint(Request $request, Weighing $weighing): View
    {
        return $this->show($request, $weighing);
    }
}