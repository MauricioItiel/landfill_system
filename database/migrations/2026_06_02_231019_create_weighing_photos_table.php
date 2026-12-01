<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('weighing_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('weighing_id')->constrained()->cascadeOnUpdate()->cascadeOnDelete();
            $table->enum('capture_type', ['entry', 'exit']);
            $table->enum('camera_position', ['front', 'rear', 'side'])->default('front');
            $table->string('file_path', 500);
            $table->timestamps();

            $table->index(['weighing_id', 'capture_type']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('weighing_photos');
    }
};
