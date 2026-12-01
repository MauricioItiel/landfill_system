import { Head, router, usePage } from '@inertiajs/react';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { 
    Scale, Search, Filter, Eye, Truck, MapPin,
    Recycle, DollarSign, FileText, Printer 
} from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';

interface Vehicle { id: number; plate: string; }
interface Category { id: number; name: string; }
interface Territory { id: number; territory_name: string; }
interface Photo { id: number; capture_type: 'entry' | 'exit'; file_path: string; }
interface WeighingItem {
    id: number;
    ticket_number: string;
    entry_at: string;
    exit_at?: string;
    entry_weight: number;
    exit_weight: number;
    net_weight: number;
    total_amount_usd: number | string;
    total_amount_ves: number | string;
    status: string;
    payment_type: string;
    payment_method?: string;
    vehicle: Vehicle;
    waste_category: Category;
    territory?: Territory;
    operator?: { name: string };
    photos: Photo[];
}
interface PaginationData {
    data: WeighingItem[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props {
    weighings: PaginationData;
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
const statusConfig: Record<string, { label: string; color: string }> = {
    in_progress: { label: 'En Progreso', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' },
    paid: { label: 'Pagado', color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' },
    exonerated: { label: 'Exonerado', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' },
};

export default function WeighingsIndex({ weighings, vehicles, categories, territories, filters }: Props) {
    const { hasPermission } = usePermissions();
    
    const [fromDate, setFromDate] = useState(filters.from_date ?? '');
    const [toDate, setToDate] = useState(filters.to_date ?? '');
    const [vehicleId, setVehicleId] = useState(filters.vehicle_id ?? 'all');
    const [categoryId, setCategoryId] = useState(filters.waste_category_id ?? 'all');
    const [territoryId, setTerritoryId] = useState(filters.territory_id ?? 'all');
    const [status, setStatus] = useState(filters.status ?? 'all');

    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedWeighing, setSelectedWeighing] = useState<WeighingItem | null>(null);

    useEffect(() => {
        setFromDate(filters.from_date ?? '');
        setToDate(filters.to_date ?? '');
        setVehicleId(filters.vehicle_id ?? 'all');
        setCategoryId(filters.waste_category_id ?? 'all');
        setTerritoryId(filters.territory_id ?? 'all');
        setStatus(filters.status ?? 'all');
    }, [filters]);

    const handleFilter = () => {
        router.get('/weighings', {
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
        router.get('/weighings', {}, { preserveState: true, preserveScroll: true });
    };

    const openViewModal = (weighing: WeighingItem) => {
        setSelectedWeighing(weighing);
        setViewModalOpen(true);
    };

    // ✅ Función para reimprimir ticket abriendo en nueva ventana
    const handleReprintTicket = (weighingId: number) => {
        window.open(`/tickets/${weighingId}`, '_blank', 'width=400,height=700');
    };

    const formatCurrency = (val: number | string) => {
        return parseFloat(String(val)).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const formatDate = (dateStr: string) => {
        if (!dateStr) return 'N/A';
        const [year, month, day] = dateStr.split('T')[0].split('-');
        return `${day}/${month}/${year}`;
    };

    return (
        <>
            <Head title="Historial de Pesajes" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2">
                            <Scale className="h-7 w-7 text-blue-600" />
                            Historial de Pesajes
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Consulta, filtra, revisa evidencia y reimprime tickets de todos los pesajes registrados.
                        </p>
                    </div>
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

                {/* Tabla de Datos */}
                <Card>
                    <CardContent className="p-0">
                        {weighings.data.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <Search className="h-12 w-12 text-muted-foreground/50 mb-3" />
                                <p className="text-muted-foreground">No se encontraron pesajes con los filtros aplicados.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="border-b bg-muted/40">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Ticket</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Fecha / Hora</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Vehículo</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Categoría</th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Territorio</th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Pesos (kg)</th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Total</th>
                                            <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">Estado</th>
                                            <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {weighings.data.map((w) => (
                                            <tr key={w.id} className="hover:bg-muted/30 transition-colors">
                                                <td className="px-4 py-3 font-mono text-sm font-bold text-primary">
                                                    {w.ticket_number}
                                                </td>
                                                <td className="px-4 py-3 text-sm">
                                                    <div className="font-medium">{formatDate(w.entry_at)}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {new Date(w.entry_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <Truck className="h-4 w-4 text-muted-foreground" />
                                                        <span className="font-mono font-medium">{w.vehicle.plate}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Recycle className="h-4 w-4 text-muted-foreground" />
                                                        {w.waste_category.name}
                                                    </div>
                                                </td>
                                                {/* ✅ NUEVA COLUMNA: Territorio */}
                                                <td className="px-4 py-3 text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <MapPin className="h-4 w-4 text-muted-foreground" />
                                                        <span>{w.territory?.territory_name ?? 'N/A'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="text-sm font-bold">{w.net_weight.toLocaleString('es-VE')} <span className="text-xs font-normal text-muted-foreground">kg</span></div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Bruto: {w.entry_weight.toLocaleString('es-VE')} | Tara: {w.exit_weight.toLocaleString('es-VE')}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    {w.payment_type === 'exempt' ? (
                                                        <div className="text-sm font-bold text-blue-600">Exonerado</div>
                                                    ) : (
                                                        <>
                                                            <div className="text-sm font-bold text-green-600">${formatCurrency(w.total_amount_usd)}</div>
                                                            <div className="text-xs text-muted-foreground">Bs. {formatCurrency(w.total_amount_ves)}</div>
                                                        </>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <Badge className={statusConfig[w.status]?.color || 'bg-gray-100 text-gray-800'}>
                                                        {statusConfig[w.status]?.label || w.status}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <div className="flex justify-center gap-1">
                                                        <Button 
                                                            variant="ghost" 
                                                            size="sm" 
                                                            onClick={() => openViewModal(w)}
                                                            title="Ver detalles y fotos"
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </Button>
                                                        {/* ✅ Botón de Reimprimir Ticket */}
                                                        {w.status !== 'in_progress' && hasPermission('print ticket') && (
                                                            <Button 
                                                                variant="ghost" 
                                                                size="sm" 
                                                                onClick={() => handleReprintTicket(w.id)}
                                                                title="Reimprimir ticket"
                                                                className="text-green-600 hover:text-green-700"
                                                            >
                                                                <Printer className="h-4 w-4" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Paginación */}
                        {weighings.last_page > 1 && (
                            <div className="flex items-center justify-between border-t px-4 py-3">
                                <p className="text-sm text-muted-foreground">
                                    Mostrando {weighings.data.length} de {weighings.total} pesajes
                                </p>
                                <div className="flex gap-1">
                                    {weighings.links.map((link, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => link.url && router.get(link.url, {}, { preserveState: true })}
                                            disabled={!link.url}
                                            className={`rounded px-3 py-1 text-sm ${
                                                link.active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted disabled:opacity-40'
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

            {/* MODAL: Ver Detalles y Fotos */}
            <Dialog open={viewModalOpen} onOpenChange={setViewModalOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5" />
                            Detalles del Pesaje: {selectedWeighing?.ticket_number}
                        </DialogTitle>
                    </DialogHeader>
                    
                    {selectedWeighing && (
                        <div className="space-y-6">
                            {/* Info General */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                    <span className="text-muted-foreground block text-xs">Vehículo</span>
                                    <span className="font-mono font-bold">{selectedWeighing.vehicle.plate}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-xs">Categoría</span>
                                    <span>{selectedWeighing.waste_category.name}</span>
                                </div>
                                {/* ✅ NUEVO: Territorio en el modal */}
                                <div>
                                    <span className="text-muted-foreground block text-xs flex items-center gap-1">
                                        <MapPin className="h-3 w-3" /> Territorio
                                    </span>
                                    <span>{selectedWeighing.territory?.territory_name ?? 'N/A'}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-xs">Operador</span>
                                    <span>{selectedWeighing.operator?.name ?? 'N/A'}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-xs">Estado</span>
                                    <Badge className={statusConfig[selectedWeighing.status]?.color}>
                                        {statusConfig[selectedWeighing.status]?.label}
                                    </Badge>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-xs">Tipo de Pago</span>
                                    <span className="font-medium">
                                        {selectedWeighing.payment_type === 'exempt' ? 'Exonerado' : 
                                         selectedWeighing.payment_type === 'municipal' ? 'Municipal' : 'Particular'}
                                    </span>
                                </div>
                                {selectedWeighing.payment_method && (
                                    <div>
                                        <span className="text-muted-foreground block text-xs">Método Pago</span>
                                        <span>{selectedWeighing.payment_method}</span>
                                    </div>
                                )}
                            </div>

                            {/* Pesos */}
                            <div className="grid grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg text-center">
                                <div>
                                    <span className="text-muted-foreground block text-xs uppercase">Peso Bruto (Entrada)</span>
                                    <span className="text-lg font-bold">{selectedWeighing.entry_weight.toLocaleString('es-VE')} kg</span>
                                    <span className="block text-xs text-muted-foreground">{new Date(selectedWeighing.entry_at).toLocaleString('es-VE')}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-xs uppercase">Peso Tara (Salida)</span>
                                    <span className="text-lg font-bold">{selectedWeighing.exit_weight.toLocaleString('es-VE')} kg</span>
                                    <span className="block text-xs text-muted-foreground">
                                        {selectedWeighing.exit_at ? new Date(selectedWeighing.exit_at).toLocaleString('es-VE') : 'Pendiente'}
                                    </span>
                                </div>
                                <div className="border-l border-border">
                                    <span className="text-primary block text-xs uppercase font-semibold">Peso Neto</span>
                                    <span className="text-2xl font-bold text-primary">{selectedWeighing.net_weight.toLocaleString('es-VE')} kg</span>
                                    <span className="block text-xs text-muted-foreground">{(selectedWeighing.net_weight / 1000).toFixed(4)} TM</span>
                                </div>
                            </div>

                            {/* Montos */}
                            {selectedWeighing.payment_type === 'exempt' ? (
                                <div className="flex justify-center p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-900">
                                    <div className="text-center">
                                        <span className="text-muted-foreground block text-xs uppercase">Estado del Pago</span>
                                        <span className="text-xl font-bold text-blue-700 dark:text-blue-400">
                                            VEHÍCULO EXONERADO - $0.00
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex justify-end gap-6 p-4 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900">
                                    <div className="text-right">
                                        <span className="text-muted-foreground block text-xs uppercase">Total USD</span>
                                        <span className="text-xl font-bold text-green-700 dark:text-green-400">
                                            ${formatCurrency(selectedWeighing.total_amount_usd)}
                                        </span>
                                    </div>
                                    <div className="text-right border-l border-green-200 dark:border-green-800 pl-6">
                                        <span className="text-muted-foreground block text-xs uppercase">Total VES</span>
                                        <span className="text-xl font-bold text-yellow-600 dark:text-yellow-400">
                                            Bs. {formatCurrency(selectedWeighing.total_amount_ves)}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Fotos de Evidencia */}
                            <div>
                                <h4 className="font-semibold mb-3 flex items-center gap-2">
                                    <Eye className="h-4 w-4" /> Evidencia Fotográfica
                                </h4>
                                {selectedWeighing.photos.length === 0 ? (
                                    <p className="text-sm text-muted-foreground italic">No hay fotos registradas para este pesaje.</p>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {selectedWeighing.photos.map((photo) => (
                                            <div key={photo.id} className="space-y-2">
                                                <Badge variant="outline" className="w-full justify-center">
                                                    {photo.capture_type === 'entry' ? '📸 Foto de Entrada' : '📸 Foto de Salida'}
                                                </Badge>
                                                <div className="aspect-video bg-black rounded-lg overflow-hidden border">
                                                    <img 
                                                        src={`/storage/${photo.file_path}`} 
                                                        alt={`Evidencia ${photo.capture_type}`}
                                                        className="w-full h-full object-contain"
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* ✅ Botón de Reimprimir Ticket en el modal */}
                            {selectedWeighing.status !== 'in_progress' && hasPermission('print ticket') && (
                                <div className="flex justify-end border-t pt-4">
                                    <Button 
                                        onClick={() => {
                                            handleReprintTicket(selectedWeighing.id);
                                            setViewModalOpen(false);
                                        }}
                                        className="bg-green-600 hover:bg-green-700"
                                    >
                                        <Printer className="mr-2 h-4 w-4" />
                                        Reimprimir Ticket
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

WeighingsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pesajes', href: '/weighings' },
        { title: 'Historial', href: '/weighings' },
    ],
};