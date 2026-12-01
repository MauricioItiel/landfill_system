<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Weighing;
use App\Models\WeighingPhoto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Intervention\Image\ImageManager;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\JpegEncoder;

class WeighingPhotoController extends Controller
{
    public function store(Request $request, Weighing $weighing): JsonResponse
    {
        $validated = $request->validate([
            'photo' => 'required|image|max:5120', // 5MB
            'capture_type' => 'required|in:entry,exit',
            'camera_position' => 'nullable|in:front,rear,side',
        ]);

        // Validar consistencia con el status del pesaje
        if ($validated['capture_type'] === 'entry' && $weighing->status !== 'in_progress') {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Entry photos can only be attached to in-progress weighings',
            ], 422);
        }

        if ($validated['capture_type'] === 'exit' && $weighing->status === 'paid') {
            return response()->json([
                'success' => false,
                'data' => null,
                'message' => 'Cannot add photos to a paid weighing',
            ], 422);
        }

        // Evitar duplicados: solo una foto por capture_type
        $existing = $weighing->photos()->where('capture_type', $validated['capture_type'])->first();
        if ($existing) {
            return response()->json([
                'success' => false,
                'data' => $existing,
                'message' => 'A photo for this capture type already exists',
            ], 422);
        }

        $weighing->load('vehicle');
        $file = $request->file('photo');

        // Estructura de carpetas: weighings/{plate}/
        $folder = 'weighings/' . $weighing->vehicle->plate;

        // Nombre del archivo: {fecha}_{timestamp}_{ticket}_{capture_type_number}.jpg
        // Entrada = _1, Salida = _2
        $captureNumber = ($validated['capture_type'] === 'entry') ? '1' : '2';
        $filename = sprintf(
            '%s_%s_%s_%s.jpg',
            now()->format('Y-m-d'),
            time(),
            $weighing->ticket_number,
            $captureNumber
        );

        // Procesar con Intervention Image v4
        $manager = new ImageManager(new Driver());
        
        // IMPORTANTE: En v4 se usa decodeSplFileInfo() para archivos subidos
        $image = $manager->decodeSplFileInfo($file);
        $image->scale(width: 1280);

        // Codificar como JPEG con calidad 85
        $encoded = $image->encode(new JpegEncoder(quality: 85));

        // Guardar temporalmente
        $tempPath = storage_path('app/temp/' . $filename);
        if (!is_dir(storage_path('app/temp'))) {
            mkdir(storage_path('app/temp'), 0755, true);
        }
        $encoded->save($tempPath);

        // Mover a storage público
        $storagePath = Storage::disk('public')->putFileAs(
            $folder,
            new \Illuminate\Http\File($tempPath),
            $filename
        );
        
        @unlink($tempPath);

        $photo = WeighingPhoto::create([
            'weighing_id' => $weighing->id,
            'capture_type' => $validated['capture_type'],
            'camera_position' => $validated['camera_position'] ?? 'front',
            'file_path' => $storagePath,
        ]);

        return response()->json([
            'success' => true,
            'data' => $photo->load('weighing'),
            'message' => 'Photo uploaded successfully',
        ], 201);
    }

    public function destroy(WeighingPhoto $photo): JsonResponse
    {
        Storage::disk('public')->delete($photo->file_path);
        $photo->delete();

        return response()->json([
            'success' => true,
            'data' => null,
            'message' => 'Photo deleted successfully',
        ]);
    }
}