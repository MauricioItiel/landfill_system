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
        Schema::create('rates', function (Blueprint $table) {
            $table->id();
            $table->string('currency', 3)->default('USD');
            $table->string('source', 50)->default('oficial');
            $table->decimal('buy_price', 14, 4)->nullable();
            $table->decimal('sell_price', 14, 4)->nullable();
            $table->decimal('average_price', 14, 4)->comment('Precio en VES de 1 USD');
            $table->timestamp('last_updated_at');
            $table->date('effective_date')->comment('Fecha efectiva para indexación diaria');
            $table->timestamps();

            $table->unique(['currency', 'effective_date']);
            $table->index(['effective_date', 'currency']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('rates');
    }
};
