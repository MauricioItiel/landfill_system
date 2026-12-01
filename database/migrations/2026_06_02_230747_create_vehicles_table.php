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
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('plate', 10)->unique();
            $table->string('responsible_name', 150);
            $table->string('responsible_id_number', 20)->nullable();
            $table->string('vehicle_type', 80);
            $table->integer('tare_weight')->default(0)->comment('Peso tara manual (kg)');
            $table->enum('status', [
                'exempt',
                'private',
                'municipal',
                'inactive',
            ])->default('private');
            $table->text('observations')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index('plate');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('vehicles');
    }
};
