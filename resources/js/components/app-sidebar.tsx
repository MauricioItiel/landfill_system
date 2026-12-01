import { Link } from '@inertiajs/react';
import {
    BookOpen,
    Car,
    FileText,
    LayoutGrid,
    Recycle,
    Scale,
    Settings,
    DollarSign,
    Users,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import type { NavItem } from '@/types';
import { usePermissions } from '@/hooks/use-permissions';

export function AppSidebar() {
    const { hasPermission, user } = usePermissions();

    // Construir items de navegación según permisos del usuario
    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: '/dashboard',
            icon: LayoutGrid,
        },
    ];

    // Operación de Pesajes (todos los roles)
    if (hasPermission(['view weighings', 'register entry weighing'])) {
        mainNavItems.push({
            title: 'Pesajes',
            href: '/weighings',
            icon: Scale,
            children: hasPermission('register entry weighing')
                ? [
                      {
                          title: 'Operar Romana',
                          href: '/weighings/operate',
                      },
                      {
                          title: 'Historial',
                          href: '/weighings',
                      },
                  ]
                : [
                      {
                          title: 'Historial',
                          href: '/weighings',
                      },
                  ],
        });
    }

    // Vehículos (Admin, Supervisor, Operador ve)
    if (hasPermission('view vehicles')) {
        mainNavItems.push({
            title: 'Vehículos',
            href: '/vehicles',
            icon: Car,
        });
    }

    // Categorías de Desecho (Admin, Supervisor)
    if (hasPermission('view waste categories')) {
        mainNavItems.push({
            title: 'Categorías',
            href: '/waste-categories',
            icon: Recycle,
        });
    }

    // Tasas del Dólar (Admin)
    if (hasPermission('sync rates')) {
        mainNavItems.push({
            title: 'Tasas USD',
            href: '/rates',
            icon: DollarSign,
        });
    }

    // Reportes (Admin, Supervisor)
    if (hasPermission('view reports')) {
        mainNavItems.push({
            title: 'Reportes',
            href: '/reports',
            icon: FileText,
        });
    }

    // Usuarios (solo Admin)
    if (hasPermission('manage users')) {
        mainNavItems.push({
            title: 'Usuarios',
            href: '/users',
            icon: Users,
        });
    }

    {/* const footerNavItems: NavItem[] = [
        {
            title: 'Ajustes',
            href: '/settings/profile',
            icon: Settings,
        },
        {
            title: 'Documentación',
            href: 'https://laravel.com/docs/starter-kits#react',
            icon: BookOpen,
        },
    ]; */}

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                {/* <NavFooter items={footerNavItems} className="mt-auto" /> */}
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}