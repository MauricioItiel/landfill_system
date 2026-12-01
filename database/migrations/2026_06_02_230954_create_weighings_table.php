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
        Schema::create('weighings', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_number', 20)->unique();

            $table->foreignId('vehicle_id')->constrained()->cascadeOnUpdate()->restrictOnDelete();
            $table->foreignId('waste_category_id')->constrained()->cascadeOnUpdate()->restrictOnDelete();
            $table->foreignId('rate_id')->nullable()->constrained()->cascadeOnUpdate()->nullOnDelete();
            $table->foreignId('operator_id')->nullable()->constrained('users')->cascadeOnUpdate()->nullOnDelete();

            $table->unsignedInteger('entry_weight')->default(0)->comment('Peso bruto entrada (kg)');
            $table->unsignedInteger('exit_weight')->default(0)->comment('Peso tara salida (kg)');
            $table->unsignedInteger('net_weight')->default(0)->comment('entry - exit (kg)');

            $table->timestamp('entry_at')->nullable();
            $table->timestamp('exit_at')->nullable();

            $table->enum('payment_type', ['exempt', 'private', 'municipal'])->default('private');
            $table->decimal('payable_weight', 12, 4)->default(0)->comment('Peso facturable en toneladas');
            $table->decimal('rate_usd_to_ves', 14, 4)->default(0);
            $table->decimal('subtotal_usd', 12, 4)->default(0);
            $table->decimal('total_amount_usd', 12, 4)->default(0);
            $table->decimal('total_amount_ves', 16, 4)->default(0);

            $table->enum('status', [
                'in_progress',
                'completed',
                'cancelled',
                'pending_payment',
                'paid',
            ])->default('in_progress');

            $table->text('observations')->nullable();
            $table->string('payment_method', 50)->nullable();
            $table->string('payment_reference', 50)->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['vehicle_id', 'entry_at']);
            $table->index('status');
            $table->index('entry_at');
            $table->index('ticket_number');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('weighings');
    }
};
