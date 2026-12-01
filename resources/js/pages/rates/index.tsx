import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DollarSign,
    RefreshCw,
    TrendingUp,
    Calendar,
    Trash2,
    Search,
    AlertTriangle,
    CheckCircle2,
    Loader2,
} from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';
import type { Rate } from '@/types/landfill';

interface PaginationData {
    data: Rate[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props {
    rates: PaginationData;
    currentRate: Rate | null;
    filters: { from_date?: string; to_date?: string };
}

export default function RatesIndex({ rates, currentRate, filters }: Props) {
    const { hasPermission } = usePermissions();
    const pageProps = usePage().props as any;
    const flash = pageProps.flash;

    const [fromDate, setFromDate] = useState(filters.from_date ?? '');
    const [toDate, setToDate] = useState(filters.to_date ?? '');

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletingRate, setDeletingRate] = useState<Rate | null>(null);

    // Sincronizar con la API
    const handleSync = () => {
        router.post('/rates/sync', {}, {
            preserveScroll: true,
        });
    };

    // Filtrar por fechas
    const handleFilter = () => {
        router.get('/rates', { from_date: fromDate, to_date: toDate }, { preserveState: true });
    };

    const clearFilters = () => {
        setFromDate('');
        setToDate('');
        router.get('/rates', {}, { preserveState: true });
    };

    const submitDelete = () => {
        if (!deletingRate) return;
        router.delete(`/rates/${deletingRate.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeleteOpen(false);
                setDeletingRate(null);
            },
        });
    };

    // Formatear fecha
    const formatDate = (dateStr: string) => {
        const [year, month, day] = dateStr.split('-');
        // Creamos la fecha usando el constructor local (el mes en JS es 0-indexed)
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day)).toLocaleDateString('es-VE', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    const formatDateTime = (dateStr: string) => {
        if (!dateStr) return 'N/A';
        
        let datePart = '';
        let timePart = '';

        if (dateStr.includes('T')) {
            // Formato ISO de Laravel: "2026-06-03T15:10:28.000000Z"
            // Eliminamos los milisegundos y la 'Z' para quedarnos con "2026-06-03T15:10:28"
            const cleanStr = dateStr.split('.')[0]; 
            const parts = cleanStr.split('T');
            datePart = parts[0];
            timePart = parts[1] || '00:00';
        } else {
            // Formato tradicional: "2026-06-03 15:10:28"
            const parts = dateStr.split(' ');
            datePart = parts[0];
            timePart = parts[1] || '00:00';
        }

        const [year, month, day] = datePart.split('-');
        const [hours, minutes] = timePart.split(':');

        const months = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
        
        return `${parseInt(day)} ${months[parseInt(month) - 1]} ${year}, ${hours}:${minutes}`;
    };

    return (
        <>
            <Head title="Tasas USD/VES" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2">
                            <DollarSign className="h-7 w-7 text-green-600" />
                            Tasas del Dólar
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Gestión de tasas oficiales BCV para conversión USD → VES
                        </p>
                    </div>
                    {hasPermission('sync rates') && (
                        <Button onClick={handleSync} className="gap-2">
                            <RefreshCw className="h-4 w-4" />
                            Sincronizar con API
                        </Button>
                    )}
                </div>

                {/* Flash messages */}
                {flash?.success && (
                    <div className="rounded-lg border border-green-300 bg-green-50 p-3 text-green-800 dark:border-green-700 dark:bg-green-950 dark:text-green-200 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4" /> {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" /> {flash.error}
                    </div>
                )}

                {/* Card: Tasa Actual */}
                <Card className="border-2 border-green-500/50 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/50 dark:to-emerald-950/50">
                    <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2 text-green-800 dark:text-green-200">
                                <TrendingUp className="h-5 w-5" />
                                Tasa Oficial Actual
                            </CardTitle>
                            {currentRate && (
                                <Badge variant="outline" className="bg-white dark:bg-gray-900">
                                    <Calendar className="mr-1 h-3 w-3" />
                                    {formatDate(currentRate.effective_date)}
                                </Badge>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent>
                        {currentRate ? (
                            <div className="grid gap-4 md:grid-cols-3">
                                <div className="rounded-lg bg-white/60 dark:bg-gray-900/60 p-4">
                                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                                        1 USD equivale a
                                    </p>
                                    <p className="mt-1 text-3xl font-bold text-green-700 dark:text-green-300">
                                        Bs. {parseFloat(String(currentRate.average_price)).toFixed(4)}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Fuente: {currentRate.source}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-8 text-center">
                                <AlertTriangle className="h-12 w-12 text-amber-500 mb-3" />
                                <p className="text-lg font-semibold">No hay tasa disponible</p>
                                <p className="text-sm text-muted-foreground mt-1">
                                    Sincronice con la API para obtener la tasa oficial del día.
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Filtros */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-lg">Filtrar Histórico</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-wrap gap-3">
                            <div className="flex-1 min-w-[150px]">
                                <Label>Desde</Label>
                                <Input
                                    type="date"
                                    value={fromDate}
                                    onChange={(e) => setFromDate(e.target.value)}
                                    className="mt-1"
                                />
                            </div>
                            <div className="flex-1 min-w-[150px]">
                                <Label>Hasta</Label>
                                <Input
                                    type="date"
                                    value={toDate}
                                    onChange={(e) => setToDate(e.target.value)}
                                    className="mt-1"
                                />
                            </div>
                            <div className="flex items-end gap-2">
                                <Button onClick={handleFilter}>
                                    <Search className="mr-2 h-4 w-4" />
                                    Filtrar
                                </Button>
                                {(fromDate || toDate) && (
                                    <Button variant="outline" onClick={clearFilters}>
                                        Limpiar
                                    </Button>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Tabla de histórico */}
                <Card>
                    <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-lg">Histórico de Tasas</CardTitle>
                            <Badge variant="secondary">{rates.total} registros</Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {rates.data.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <Calendar className="h-12 w-12 text-muted-foreground/50 mb-3" />
                                <p className="text-muted-foreground">
                                    No hay tasas registradas en el período seleccionado.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="border-b bg-muted/40">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-sm font-semibold">Fecha</th>
                                            <th className="px-4 py-3 text-left text-sm font-semibold">Fuente</th>
                                            <th className="px-4 py-3 text-right text-sm font-semibold">Promedio (Bs.)</th>
                                            <th className="px-4 py-3 text-left text-sm font-semibold">Última Actualización</th>
                                            {/* <th className="px-4 py-3 text-right text-sm font-semibold">Acciones</th> */}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rates.data.map((rate) => {
                                            const isCurrent = currentRate && rate.id === currentRate.id;
                                            return (
                                                <tr
                                                    key={rate.id}
                                                    className={`border-b hover:bg-muted/30 ${
                                                        isCurrent ? 'bg-green-50/50 dark:bg-green-950/20' : ''
                                                    }`}
                                                >
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-2">
                                                            <Calendar className="h-4 w-4 text-muted-foreground" />
                                                            <span className="font-medium">
                                                                {formatDate(rate.effective_date)}
                                                            </span>
                                                            {isCurrent && (
                                                                <Badge className="bg-green-600 text-xs">
                                                                    ACTUAL
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-muted-foreground">
                                                        {rate.source}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <span className="font-mono font-bold text-green-700 dark:text-green-300">
                                                            Bs. {parseFloat(String(rate.average_price)).toFixed(4)}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-muted-foreground">
                                                        {formatDateTime(rate.last_updated_at)}
                                                    </td>
                                                    {/* <td className="px-4 py-3 text-right">
                                                        {hasPermission('sync rates') && !isCurrent && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => {
                                                                    setDeletingRate(rate);
                                                                    setDeleteOpen(true);
                                                                }}
                                                            >
                                                                <Trash2 className="h-4 w-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                    </td> */}
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Paginación */}
                        {rates.last_page > 1 && (
                            <div className="flex items-center justify-between border-t px-4 py-3">
                                <p className="text-sm text-muted-foreground">
                                    Mostrando {rates.data.length} de {rates.total} tasas
                                </p>
                                <div className="flex gap-1">
                                    {rates.links.map((link, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() =>
                                                link.url &&
                                                router.get(link.url, {}, { preserveState: true })
                                            }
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

            {/* MODAL: Eliminar */}
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-destructive">
                            <AlertTriangle className="h-5 w-5" />
                            ¿Eliminar tasa?
                        </DialogTitle>
                        <DialogDescription>
                            Se eliminará la tasa del{' '}
                            <strong>{deletingRate && formatDate(deletingRate.effective_date)}</strong>.
                            Esta acción no se puede deshacer.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                            Cancelar
                        </Button>
                        <Button variant="destructive" onClick={submitDelete}>
                            Sí, eliminar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

RatesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Tasas USD', href: '/rates' },
    ],
};