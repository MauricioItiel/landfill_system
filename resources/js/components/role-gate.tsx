import { usePage } from '@inertiajs/react';
import { type ReactNode } from 'react';

interface RoleGateProps {
    permission?: string;
    role?: string | string[];
    children: ReactNode;
    fallback?: ReactNode;
}

export function RoleGate({ permission, role, children, fallback = null }: RoleGateProps) {
    const { auth } = usePage().props as any;
    const userPermissions: string[] = auth?.permissions ?? [];
    const userRoles: string[] = auth?.roles ?? [];

    if (permission && !userPermissions.includes(permission)) {
        return <>{fallback}</>;
    }

    if (role) {
        const requiredRoles = Array.isArray(role) ? role : [role];
        const hasRole = requiredRoles.some((r) => userRoles.includes(r));
        if (!hasRole) return <>{fallback}</>;
    }

    return <>{children}</>;
}