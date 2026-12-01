import { Head, router } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import { dashboard } from '@/routes';
import { usePermissions } from '@/hooks/use-permissions';
import {
    Scale,
    DollarSign,
    TrendingUp,
    Clock,
    CheckCircle2,
    Car,
    Trash2,
    ShieldCheck,
    RefreshCw,
    Map as MapIcon,
    Filter,
    Calendar,
    MapPin,
    X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import TerritoryMap from '@/components/TerritoryMap';

interface TodaySummary {
    total_weighings: number;
    in_progress: number;
    paid: number;
    exonerated: number;
    total_kg: number;
    total_tons: number;
    total_usd: number;
    total_ves: number;
}

interface CurrentRate {
    average_price: number;
    effective_date: string;
}

interface Territory {
    id: number;
    territory_name: string;
}

interface Filters {
    from_date?: string;
    to_date?: string;
    territory_id?: string;
}

// ✅ Tipos mínimos para el mapa
interface TerritoryHeatmap {
    type: 'FeatureCollection';
    features: any[];
    max_kg: number;
}

interface DashboardProps {
    todaySummary: TodaySummary;
    currentRate: CurrentRate | null;
    stats: {
        total_vehicles: number;
        total_categories: number;
        in_progress_weighings: number;
    };
    territoryHeatmap?: TerritoryHeatmap;
    territories?: Territory[];
    filters?: Filters;
}

export default function Dashboard({
    todaySummary,
    currentRate,
    stats,
    territoryHeatmap,
    territories = [],
    filters = {},
}: DashboardProps) {
    const { isOperator, hasPermission, user } = usePermissions();
    const [isSyncing, setIsSyncing] = useState(false);

    // ✅ Solo para evitar el error SSR de Leaflet
    const [hasMounted, setHasMounted] = useState(false);
    useEffect(() => {
        setHasMounted(true);
    }, []);

    // ✅ Estados locales para los filtros del mapa
    const [mapFromDate, setMapFromDate] = useState(filters.from_date ?? '');
    const [mapToDate, setMapToDate] = useState(filters.to_date ?? '');
    const [mapTerritoryId, setMapTerritoryId] = useState(filters.territory_id ?? 'all');

    const cards = [
        {
            title: 'Pesajes',
            value: todaySummary.total_weighings,
            subtitle: `${todaySummary.paid + todaySummary.exonerated} finalizados`,
            icon: Scale,
            color: 'bg-blue-500',
        },
        {
            title: 'Toneladas',
            value: todaySummary.total_tons.toFixed(2),
            subtitle: `${todaySummary.total_kg.toLocaleString('es-VE')} kg procesados`,
            icon: TrendingUp,
            color: 'bg-green-500',
        },
        {
            title: 'Ingresos USD',
            value: `$${todaySummary.total_usd.toFixed(2)}`,
            subtitle: `Bs. ${todaySummary.total_ves.toFixed(2)}`,
            icon: DollarSign,
            color: 'bg-yellow-500',
        },
    ];

    // ✅ Función para sincronizar la tasa desde el BCV
    const handleSyncRate = () => {
        setIsSyncing(true);
        router.post(
            '/rates/sync',
            {},
            {
                preserveScroll: true,
                preserveState: false,
                onSuccess: () => setIsSyncing(false),
                onError: () => setIsSyncing(false),
                onFinish: () => setIsSyncing(false),
            }
        );
    };

    // ✅ Aplicar filtros al mapa (recarga la página con parámetros)
    const handleApplyMapFilters = () => {
        router.get(
            '/dashboard',
            {
                from_date: mapFromDate || undefined,
                to_date: mapToDate || undefined,
                territory_id: mapTerritoryId === 'all' ? undefined : mapTerritoryId,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    // ✅ Limpiar filtros del mapa
    const handleClearMapFilters = () => {
        setMapFromDate('');
        setMapToDate('');
        setMapTerritoryId('all');
        router.get('/dashboard', {}, { preserveState: true, preserveScroll: true });
    };

    // ✅ Atajos rápidos: Hoy, Últimos 7 días, Este mes, Este año
    const handleQuickFilter = (preset: 'today' | 'week' | 'month' | 'year') => {
        const today = new Date();
        const to = today.toISOString().split('T')[0];
        let from = to;

        switch (preset) {
            case 'today':
                break;
            case 'week': {
                const d = new Date(today);
                d.setDate(d.getDate() - 7);
                from = d.toISOString().split('T')[0];
                break;
            }
            case 'month': {
                from = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
                break;
            }
            case 'year': {
                from = `${today.getFullYear()}-01-01`;
                break;
            }
        }

        setMapFromDate(from);
        setMapToDate(to);
    };

    // ✅ Solo Admin/Supervisor puede ver el mapa
    const canViewMap = hasPermission('view reports') || hasPermission('manage users');
    const hasMapData = !!territoryHeatmap && territoryHeatmap.features.length > 0;
    const hasActiveMapFilters = mapFromDate || mapToDate || mapTerritoryId !== 'all';

    return (
        <>
            <Head title="Dashboard" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Banner del operador */}
                {isOperator && (
                    <div className="relative overflow-hidden rounded-xl border-2 border-blue-500 bg-gradient-to-r from-blue-50 to-blue-100 p-6 dark:from-blue-950 dark:to-blue-900">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                                    Hola, {user?.name} 👋
                                </h2>
                                <p className="mt-1 text-blue-700 dark:text-blue-300">
                                    Modo Operador Romana • {stats.in_progress_weighings} pesajes en curso
                                </p>
                            </div>
                            <a
                                href="/weighings/operate"
                                className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
                            >
                                Ir a la Romana →
                            </a>
                        </div>
                    </div>
                )}

                {/* Cards estadísticas principales */}
                <div className="grid auto-rows-min gap-4 md:grid-cols-3">
                    {cards.map((card, idx) => (
                        <div
                            key={idx}
                            className="relative overflow-hidden rounded-xl border border-sidebar-border/70 bg-background p-5 dark:border-sidebar-border"
                        >
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">
                                        {card.title}
                                    </p>
                                    <p className="mt-2 text-3xl font-bold">{card.value}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        {card.subtitle}
                                    </p>
                                </div>
                                <div className={`rounded-lg ${card.color} p-2`}>
                                    <card.icon className="h-6 w-6 text-white" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Área inferior: métricas detalladas */}
                <div className="relative min-h-[50vh] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 p-6 md:min-h-min dark:border-sidebar-border">
                    <h3 className="mb-4 text-lg font-semibold">Resumen Detallado</h3>

                    <div className="grid gap-4 md:grid-cols-3">
                        {/* En progreso */}
                        <div className="rounded-lg border bg-card p-4">
                            <div className="flex items-center gap-2 text-yellow-600">
                                <Clock className="h-5 w-5" />
                                <span className="text-sm font-medium">En Progreso</span>
                            </div>
                            <p className="mt-2 text-2xl font-bold">{todaySummary.in_progress}</p>
                            <p className="text-xs text-muted-foreground">
                                Vehículos dentro del relleno
                            </p>
                        </div>

                        {/* Pagados */}
                        <div className="rounded-lg border bg-card p-4">
                            <div className="flex items-center gap-2 text-green-600">
                                <CheckCircle2 className="h-5 w-5" />
                                <span className="text-sm font-medium">Pagados</span>
                            </div>
                            <p className="mt-2 text-2xl font-bold">{todaySummary.paid}</p>
                            <p className="text-xs text-muted-foreground">Cobros exitosos</p>
                        </div>

                        {/* Exonerados */}
                        <div className="rounded-lg border bg-card p-4">
                            <div className="flex items-center gap-2 text-blue-600">
                                <ShieldCheck className="h-5 w-5" />
                                <span className="text-sm font-medium">Exonerados</span>
                            </div>
                            <p className="mt-2 text-2xl font-bold">{todaySummary.exonerated}</p>
                            <p className="text-xs text-muted-foreground">
                                Vehículos sin cargo
                            </p>
                        </div>
                    </div>

                    {/* Tasa del día e info del sistema */}
                    <div className="mt-6 grid gap-4 md:grid-cols-3">
                        {/* ✅ Tarjeta de Tasa BCV con botón de actualizar */}
                        <div className="rounded-lg border bg-card p-4">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <DollarSign className="h-5 w-5 text-green-600" />
                                    <span className="text-sm font-medium">Tasa Oficial BCV</span>
                                </div>
                                {/* ✅ Botón solo visible para Admin/Supervisor con permiso sync rates */}
                                {hasPermission('sync rates') && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleSyncRate}
                                        disabled={isSyncing}
                                        className="h-7 px-2 text-xs"
                                        title="Sincronizar tasa desde el BCV"
                                    >
                                        <RefreshCw className={`mr-1 h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                                        {isSyncing ? 'Sincronizando...' : 'Actualizar'}
                                    </Button>
                                )}
                            </div>
                            {currentRate ? (
                                <>
                                    <p className="mt-2 text-xl font-bold">
                                        Bs. {currentRate.average_price.toFixed(4)}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Actualizada: {
                                            (() => {
                                                const [year, month, day] = currentRate.effective_date.split('-');
                                                return new Date(parseInt(year), parseInt(month) - 1, parseInt(day)).toLocaleDateString('es-VE');
                                            })()
                                        }
                                    </p>
                                </>
                            ) : (
                                <p className="mt-2 text-sm text-red-500">Sin tasa disponible</p>
                            )}
                        </div>

                        <div className="rounded-lg border bg-card p-4">
                            <div className="flex items-center gap-2">
                                <Car className="h-5 w-5 text-blue-600" />
                                <span className="text-sm font-medium">Vehículos Registrados</span>
                            </div>
                            <p className="mt-2 text-xl font-bold">{stats.total_vehicles}</p>
                            <p className="text-xs text-muted-foreground">En el sistema</p>
                        </div>

                        <div className="rounded-lg border bg-card p-4">
                            <div className="flex items-center gap-2">
                                <Trash2 className="h-5 w-5 text-purple-600" />
                                <span className="text-sm font-medium">Categorías Activas</span>
                            </div>
                            <p className="mt-2 text-xl font-bold">{stats.total_categories}</p>
                            <p className="text-xs text-muted-foreground">Tipos de desecho</p>
                        </div>
                    </div>
                </div>

                {/* Card del Mapa de Territorios con filtros (solo Admin/Supervisor) */}
                {canViewMap && (
                    <Card>
                        <CardHeader className="pb-3 space-y-3">
                            {/* Título y badges */}
                            <div className="flex items-center justify-between">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <MapIcon className="h-5 w-5 text-green-600" />
                                    Análisis Geoespacial de Territorios
                                </CardTitle>
                                <div className="flex items-center gap-2">
                                    {hasActiveMapFilters && (
                                        <span className="rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 text-xs font-medium flex items-center gap-1">
                                            <Filter className="h-3 w-3" />
                                            Filtrado
                                        </span>
                                    )}
                                    {hasMapData && (
                                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700 font-bold">
                                            {territoryHeatmap.features.length} territorios
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* ✅ Filtros de fecha y territorio */}
                            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
                                {/* Atajos rápidos */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs font-medium text-muted-foreground mr-1">
                                        Período:
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickFilter('today')}
                                        className="h-7 text-xs px-2.5"
                                    >
                                        Hoy
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickFilter('week')}
                                        className="h-7 text-xs px-2.5"
                                    >
                                        Últimos 7 días
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickFilter('month')}
                                        className="h-7 text-xs px-2.5"
                                    >
                                        Este mes
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickFilter('year')}
                                        className="h-7 text-xs px-2.5"
                                    >
                                        Este año
                                    </Button>
                                </div>

                                {/* Filtros detallados */}
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                                    <div>
                                        <Label className="flex items-center gap-1 text-xs mb-1">
                                            <Calendar className="h-3 w-3" /> Desde
                                        </Label>
                                        <Input
                                            type="date"
                                            value={mapFromDate}
                                            onChange={(e) => setMapFromDate(e.target.value)}
                                            className="h-8 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label className="flex items-center gap-1 text-xs mb-1">
                                            <Calendar className="h-3 w-3" /> Hasta
                                        </Label>
                                        <Input
                                            type="date"
                                            value={mapToDate}
                                            onChange={(e) => setMapToDate(e.target.value)}
                                            className="h-8 text-xs"
                                        />
                                    </div>
                                    <div>
                                        {/*<Label className="flex items-center gap-1 text-xs mb-1">
                                            <MapPin className="h-3 w-3" /> Territorio
                                        </Label>
                                        <Select value={mapTerritoryId} onValueChange={setMapTerritoryId}>
                                            <SelectTrigger className="h-8 text-xs">
                                                <SelectValue placeholder="Todos" />
                                            </SelectTrigger>
                                             <SelectContent>
                                                <SelectItem value="all">Todos los territorios</SelectItem>
                                                {territories.map((t) => (
                                                    <SelectItem key={t.id} value={String(t.id)}>
                                                        {t.territory_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent> 
                                        </Select> */}
                                    </div>
                                    <div className="flex items-end gap-1">
                                        <Button
                                            size="sm"
                                            onClick={handleApplyMapFilters}
                                            className="h-8 flex-1 text-xs"
                                        >
                                            <Filter className="mr-1 h-3 w-3" />
                                            Aplicar
                                        </Button>
                                        {hasActiveMapFilters && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={handleClearMapFilters}
                                                className="h-8 px-2"
                                                title="Limpiar filtros"
                                            >
                                                <X className="h-3 w-3" />
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-2">
                            {!hasMounted ? (
                                <div className="flex h-[500px] w-full items-center justify-center rounded-lg bg-muted/50">
                                    <div className="text-center">
                                        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-green-500 border-t-transparent"></div>
                                        <p className="text-sm text-muted-foreground">Cargando mapa...</p>
                                    </div>
                                </div>
                            ) : hasMapData ? (
                                <TerritoryMap data={territoryHeatmap} />
                            ) : (
                                <div className="flex h-[500px] w-full flex-col items-center justify-center rounded-lg bg-muted/50 text-center">
                                    <MapIcon className="mb-3 h-12 w-12 text-muted-foreground/50" />
                                    <p className="font-semibold text-muted-foreground">Sin datos geoespaciales</p>
                                    <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                                        {hasActiveMapFilters
                                            ? 'No hay datos para el período o territorio seleccionado. Prueba ajustando los filtros.'
                                            : 'No hay territorios con polígonos cargados en la base de datos.'}
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};