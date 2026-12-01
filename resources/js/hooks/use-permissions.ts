import { usePage } from '@inertiajs/react';

interface AuthUser {
    id: number;
    name: string;
    email: string;
    roles: string[];
    permissions: string[];
}

interface PageProps {
    auth: {
        user: AuthUser | null;
    };
    [key: string]: any;
}

export function usePermissions() {
    const { auth } = usePage<PageProps>().props;
    const user = auth?.user;

    const hasRole = (role: string | string[]): boolean => {
        if (!user) return false;
        const roles = Array.isArray(role) ? role : [role];
        return roles.some((r) => user.roles.includes(r));
    };

    const hasPermission = (permission: string | string[]): boolean => {
        if (!user) return false;
        // Administrador tiene todos los permisos
        if (user.roles.includes('Administrador')) return true;
        const permissions = Array.isArray(permission) ? permission : [permission];
        return permissions.some((p) => user.permissions.includes(p));
    };

    const hasAnyRole = (roles: string[]): boolean => hasRole(roles);
    const hasAnyPermission = (permissions: string[]): boolean => hasPermission(permissions);

    return {
        user,
        hasRole,
        hasPermission,
        hasAnyRole,
        hasAnyPermission,
        isAdmin: hasRole('Administrador'),
        isSupervisor: hasRole('Supervisor'),
        isOperator: hasRole('Operador Romana'),
    };
}