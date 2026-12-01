<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 2. Actualizar registros existentes según el nuevo flujo
        // Convertir 'completed' → 'exonerated' (si eran exentos)
        DB::statement("UPDATE weighings SET status = 'exonerated' WHERE status = 'completed' AND payment_type = 'exempt'");
        
        // Convertir 'completed' → 'paid' (si no eran exentos)
        DB::statement("UPDATE weighings SET status = 'paid' WHERE status = 'completed' AND payment_type != 'exempt'");
        
        // Convertir 'pending_payment' → 'paid' (asumimos que ya se pagaron)
        DB::statement("UPDATE weighings SET status = 'paid' WHERE status = 'pending_payment'");
        
        // Eliminar los cancelados (o dejarlos como in_progress si prefieres)
        DB::statement("DELETE FROM weighings WHERE status = 'cancelled'");

        // 3. Cambiar el enum de status a solo 3 valores
        DB::statement("ALTER TABLE weighings DROP CONSTRAINT IF EXISTS weighings_status_check");
        DB::statement("ALTER TABLE weighings ADD CONSTRAINT weighings_status_check CHECK (status IN ('in_progress', 'paid', 'exonerated'))");
        
        // 4. Actualizar el valor por defecto
        DB::statement("ALTER TABLE weighings ALTER COLUMN status SET DEFAULT 'in_progress'");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Restaurar el enum original de 5 estados
        DB::statement("ALTER TABLE weighings DROP CONSTRAINT IF EXISTS weighings_status_check");
        DB::statement("ALTER TABLE weighings ADD CONSTRAINT weighings_status_check CHECK (status IN ('in_progress', 'completed', 'cancelled', 'pending_payment', 'paid'))");
        
        Schema::table('weighings', function (Blueprint $table) {
            
        });
    }
};