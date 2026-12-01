import { Head, router, usePage } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { 
    FileText, Download, Filter, Scale, DollarSign, 
    TrendingUp, Calendar, Truck, Trash2, MapPin, ShieldCheck
} from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';

interface Vehicle { id: number; plate: string; }
interface Category { id: number; name: string; }
interface Territory { id: number; territory_name: string; }
interface ReportItem {
    id: number;
    ticket_number: string;
    entry_at: string;
    net_weight: number;
    total_amount_usd: number | string;
    total_amount_ves: number | string;
    status: string;
    payment_type: string;
    vehicle: Vehicle;
    waste_category: Category;
    territory?: Territory;
}
interface PaginationData {
    data: ReportItem[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props {
    reports: PaginationData;
    summary: {
        total_weighings: number;
        total_net_weight_kg: number;
        total_net_weight_tons: number;
        total_amount_usd: number;
        total_amount_ves: number;
    };
    vehicles: Vehicle[];
    categories: Category[];
    territories: Territory[];
    filters: {
        from_date?: string;
        to_date?: string;
        vehicle_id?: string;
        waste_category_id?: string;
        territory_id?: string;
        status?: string;
    };
}

// ✅ Solo 3 estados según el nuevo flujo
const statusColors: Record<string, string> = {
    in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    paid: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    exonerated: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
};

const statusLabels: Record<string, string> = {
    in_progress: 'En Progreso',
    paid: 'Pagado',
    exonerated: 'Exonerado',
};

export default function ReportsIndex({ reports, summary, vehicles, categories, territories, filters }: Props) {
    const { hasPermission } = usePermissions();

    const [fromDate, setFromDate] = useState(filters.from_date ?? '');
    const [toDate, setToDate] = useState(filters.to_date ?? '');
    const [vehicleId, setVehicleId] = useState(filters.vehicle_id ?? 'all');
    const [categoryId, setCategoryId] = useState(filters.waste_category_id ?? 'all');
    const [territoryId, setTerritoryId] = useState(filters.territory_id ?? 'all');
    const [status, setStatus] = useState(filters.status ?? 'all');

    useEffect(() => {
        setFromDate(filters.from_date ?? '');
        setToDate(filters.to_date ?? '');
        setVehicleId(filters.vehicle_id ?? 'all');
        setCategoryId(filters.waste_category_id ?? 'all');
        setTerritoryId(filters.territory_id ?? 'all');
        setStatus(filters.status ?? 'all');
    }, [filters]);

    const handleFilter = () => {
        router.get('/reports', {
            from_date: fromDate || undefined,
            to_date: toDate || undefined,
            vehicle_id: vehicleId === 'all' ? undefined : vehicleId,
            waste_category_id: categoryId === 'all' ? undefined : categoryId,
            territory_id: territoryId === 'all' ? undefined : territoryId,
            status: status === 'all' ? undefined : status,
        }, { preserveState: true, preserveScroll: true });
    };

    const clearFilters = () => {
        setFromDate('');
        setToDate('');
        setVehicleId('all');
        setCategoryId('all');
        setTerritoryId('all');
        setStatus('all');
        router.get('/reports', {}, { preserveState: true, preserveScroll: true });
    };

    const handleExport = () => {
        const params = new URLSearchParams({
            ...(fromDate && { from_date: fromDate }),
            ...(toDate && { to_date: toDate }),
            ...(vehicleId !== 'all' && { vehicle_id: vehicleId }),
            ...(categoryId !== 'all' && { waste_category_id: categoryId }),
            ...(territoryId !== 'all' && { territory_id: territoryId }),
            ...(status !== 'all' && { status: status }),
        }).toString();
        
        window.location.href = `/reports/export?${params}`;
    };

    const formatCurrency = (val: number | string) => {
        return parseFloat(String(val)).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    return (
        <>
            <Head title="Reportes" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2">
                            <FileText className="h-7 w-7 text-blue-600" />
                            Reportes de Pesaje
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Análisis y exportación de datos históricos del relleno sanitario.
                        </p>
                    </div>
                    {hasPermission('export reports') && (
                        <Button onClick={handleExport} variant="outline" className="gap-2">
                            <Download className="h-4 w-4" />
                            Exportar CSV
                        </Button>
                    )}
                </div>

                {/* Filtros */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                            <Filter className="h-4 w-4" /> Filtros de Búsqueda
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div>
                                <Label className="text-xs">Desde</Label>
                                <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="mt-1" />
                            </div>
                            <div>
                                <Label className="text-xs">Hasta</Label>
                                <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="mt-1" />
                            </div>
                            <div>
                                <Label className="text-xs">Vehículo</Label>
                                <Select value={vehicleId} onValueChange={setVehicleId}>
                                    <SelectTrigger className="mt-1"><SelectValue placeholder="Todos" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todos los vehículos</SelectItem>
                                        {vehicles.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.plate}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label className="text-xs">Categoría</Label>
                                <Select value={categoryId} onValueChange={setCategoryId}>
                                    <SelectTrigger className="mt-1"><SelectValue placeholder="Todas" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todas las categorías</SelectItem>
                                        {categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            {/* ✅ NUEVO: Filtro de Territorio */}
                            <div>
                                <Label className="text-xs flex items-center gap-1">
                                    <MapPin className="h-3 w-3" /> Territorio
                                </Label>
                                <Select value={territoryId} onValueChange={setTerritoryId}>
                                    <SelectTrigger className="mt-1"><SelectValue placeholder="Todos" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todos los territorios</SelectItem>
                                        {territories.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.territory_name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                            {/* ✅ Solo 3 estados */}
                            <div>
                                <Label className="text-xs">Estado</Label>
                                <Select value={status} onValueChange={setStatus}>
                                    <SelectTrigger className="mt-1"><SelectValue placeholder="Todos" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Todos los estados</SelectItem>
                                        <SelectItem value="in_progress">En Progreso</SelectItem>
                                        <SelectItem value="paid">Pagado</SelectItem>
                                        <SelectItem value="exonerated">Exonerado</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="flex gap-2 mt-4 justify-end">
                            <Button variant="ghost" onClick={clearFilters}>Limpiar</Button>
                            <Button onClick={handleFilter}>Aplicar Filtros</Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Tarjetas de Resumen */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card className="border-l-4 border-l-blue-500">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                                <Scale className="h-4 w-4" /> Total Pesajes
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{summary.total_weighings}</div>
                        </CardContent>
                    </Card>
                    <Card className="border-l-4 border-l-purple-500">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                                <TrendingUp className="h-4 w-4" /> Peso Neto Total
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {summary.total_net_weight_tons.toLocaleString('es-VE')} TM
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                                {summary.total_net_weight_kg.toLocaleString('es-VE')} kg
                            </p>
                        </CardContent>
                    </Card>
                    <Card className="border-l-4 border-l-green-500">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                                <DollarSign className="h-4 w-4" /> Recaudación USD
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">
                                ${formatCurrency(summary.total_amount_usd)}
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-l-4 border-l-yellow-500">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                                <DollarSign className="h-4 w-4" /> Recaudación VES
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-yellow-600">
                                Bs. {formatCurrency(summary.total_amount_ves)}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Tabla de Datos */}
                <Card>
                    <CardContent className="p-0">
                        {reports.data.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <Trash2 className="h-12 w-12 text-muted-foreground/50 mb-3" />
                                <p className="text-muted-foreground">No se encontraron registros con los filtros aplicados.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="border-b bg-muted/40">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Ticket</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Fecha</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Vehículo</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Categoría</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Territorio</th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Neto (kg)</th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Total USD</th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Total VES</th>
                                            <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">Estado</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {reports.data.map((row) => (
                                            <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                                                <td className="px-4 py-3 font-mono text-sm font-medium">{row.ticket_number}</td>
                                                <td className="px-4 py-3 text-sm text-muted-foreground">
                                                    {new Date(row.entry_at).toLocaleDateString('es-VE')}
                                                </td>
                                                <td className="px-4 py-3 text-sm font-medium">
                                                    <div className="flex items-center gap-2">
                                                        <Truck className="h-4 w-4 text-muted-foreground" />
                                                        {row.vehicle.plate}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-sm">{row.waste_category.name}</td>
                                                {/* ✅ NUEVA COLUMNA: Territorio */}
                                                <td className="px-4 py-3 text-sm">
                                                    <div className="flex items-center gap-1">
                                                        <MapPin className="h-3 w-3 text-muted-foreground" />
                                                        {row.territory?.territory_name ?? 'N/A'}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-sm">
                                                    {row.net_weight.toLocaleString('es-VE')}
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-sm">
                                                    {row.payment_type === 'exempt' ? (
                                                        <span className="text-blue-600 font-semibold">Exonerado</span>
                                                    ) : (
                                                        <span className="text-green-600">${formatCurrency(row.total_amount_usd)}</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-sm">
                                                    {row.payment_type === 'exempt' ? (
                                                        <span className="text-muted-foreground">-</span>
                                                    ) : (
                                                        <span className="text-yellow-600">Bs. {formatCurrency(row.total_amount_ves)}</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <Badge className={statusColors[row.status] || 'bg-gray-100 text-gray-800'}>
                                                        {statusLabels[row.status] || row.status}
                                                    </Badge>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Paginación */}
                        {reports.last_page > 1 && (
                            <div className="flex items-center justify-between border-t px-4 py-3">
                                <p className="text-sm text-muted-foreground">
                                    Mostrando {reports.data.length} de {reports.total} registros
                                </p>
                                <div className="flex gap-1">
                                    {reports.links.map((link, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => link.url && router.get(link.url, {}, { preserveState: true })}
                                            disabled={!link.url}
                                            className={`rounded px-3 py-1 text-sm ${
                                                link.active
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'hover:bg-muted disabled:opacity-40'
                                            }`}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

ReportsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Reportes', href: '/reports' },
    ],
};