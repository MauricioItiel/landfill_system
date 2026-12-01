<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Weighing;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class TicketController extends Controller
{
    /**
     * Genera el ticket PDF del pesaje y lo guarda en storage.
     */
    public function generate(Weighing $weighing): JsonResponse
    {
        if ($weighing->status === Weighing::STATUS_IN_PROGRESS) {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Cannot generate ticket for in-progress weighing. Complete exit weighing first.',
            ], 422);
        }

        $weighing->load(['vehicle', 'wasteCategory', 'territory', 'rate', 'operator']);

        $folder = 'tickets/' . $weighing->vehicle->plate;
        $filename = $weighing->ticket_number . '.pdf';
        $storagePath = $folder . '/' . $filename;

        try {
            $pdf = Pdf::loadView('receipt', ['weighing' => $weighing]);
            $pdf->setPaper([0, 0, 141.73, 567], 'portrait'); // 50mm x 200mm aprox
            $pdf->setOption('isRemoteEnabled', true);
            $pdf->setOption('defaultFont', 'Courier');

            $pdfContent = $pdf->output();
            Storage::disk('public')->put($storagePath, $pdfContent);

            return response()->json([
                'success' => true,
                'data' => [
                    'ticket_number' => $weighing->ticket_number,
                    'file_path' => $storagePath,
                    'url' => asset('storage/' . $storagePath),
                    'download_url' => route('tickets.download', $weighing->id),
                    'view_url' => route('tickets.view', $weighing->id),
                    'html_url' => route('tickets.show', $weighing->id), // Nueva: HTML directo
                ],
                'message' => 'Ticket PDF generated successfully',
            ]);
        } catch (\Throwable $e) {
            Log::error('PDF Generation Error', [
                'weighing_id' => $weighing->id,
                'message' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Error generating PDF: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Descarga el ticket PDF directamente.
     */
    public function download(Weighing $weighing)
    {
        $weighing->load('vehicle');

        $storagePath = 'tickets/' . $weighing->vehicle->plate . '/' . $weighing->ticket_number . '.pdf';

        if (!Storage::disk('public')->exists($storagePath)) {
            // Generar el PDF si no existe
            $this->generate($weighing);
        }

        if (!Storage::disk('public')->exists($storagePath)) {
            abort(404, 'Ticket PDF not found.');
        }

        return response()->download(
            Storage::disk('public')->path($storagePath),
            $weighing->ticket_number . '.pdf',
            ['Content-Type' => 'application/pdf']
        );
    }

    /**
     * Muestra el PDF en el navegador (inline).
     */
    public function view(Weighing $weighing)
    {
        $weighing->load('vehicle');

        $storagePath = 'tickets/' . $weighing->vehicle->plate . '/' . $weighing->ticket_number . '.pdf';

        if (!Storage::disk('public')->exists($storagePath)) {
            $this->generate($weighing);
        }

        if (!Storage::disk('public')->exists($storagePath)) {
            abort(404, 'Ticket PDF not found.');
        }

        return response()->file(
            Storage::disk('public')->path($storagePath),
            [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="' . $weighing->ticket_number . '.pdf"',
            ]
        );
    }

    /**
     * Regenera el ticket PDF (elimina el anterior y crea uno nuevo).
     */
    public function regenerate(Weighing $weighing): JsonResponse
    {
        $weighing->load('vehicle');

        $storagePath = 'tickets/' . $weighing->vehicle->plate . '/' . $weighing->ticket_number . '.pdf';

        if (Storage::disk('public')->exists($storagePath)) {
            Storage::disk('public')->delete($storagePath);
        }

        return $this->generate($weighing);
    }
}