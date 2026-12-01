<?php
namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;

class RolesAndPermissionsSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Reiniciar caché de Spatie (CRÍTICO para que los permisos se registren correctamente)
        app()[\Spatie\Permission\PermissionRegistrar::class]->forgetCachedPermissions();

        // 2. Definir todos los permisos del sistema
        $permissions = [
            // Dashboard
            'view dashboard',
            // Vehículos
            'view vehicles', 'create vehicles', 'edit vehicles', 'delete vehicles',
            // Categorías de Desecho
            'view waste categories', 'create waste categories', 'edit waste categories', 'delete waste categories',
            // Pesajes (Romana)
            'view weighings', 'register entry weighing', 'register exit weighing', 'cancel weighing', 'print ticket',
            // Tasas
            'view rates', 'sync rates',
            // Reportes
            'view reports', 'export reports',
            // Usuarios
            'view users', 'manage users', 'assign roles',
        ];

        // Crear permisos si no existen
        foreach ($permissions as $permission) {
            Permission::firstOrCreate(
                ['name' => $permission, 'guard_name' => 'web']
            );
        }

        // 3. Crear los Roles
        $admin = Role::firstOrCreate(['name' => 'Administrador', 'guard_name' => 'web']);
        $supervisor = Role::firstOrCreate(['name' => 'Supervisor', 'guard_name' => 'web']);
        $operator = Role::firstOrCreate(['name' => 'Operador Romana', 'guard_name' => 'web']);

        // 4. Asignar permisos a cada Rol
        $admin->givePermissionTo(Permission::all());

        $supervisor->givePermissionTo([
            'view dashboard',
            'view vehicles', 'view waste categories',
            'view weighings', 'cancel weighing', 'print ticket',
            'view rates',
            'view reports', 'export reports',
        ]);

        $operator->givePermissionTo([
            'view dashboard',
            'view vehicles', 'view waste categories',
            'view weighings', 'register entry weighing', 'register exit weighing', 'print ticket',
        ]);
    }
}