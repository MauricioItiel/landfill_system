import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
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
import { Plus, Pencil, Trash2, Search, Car } from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';
import type { Vehicle, VehicleStatus } from '@/types/landfill';

interface PaginationData {
    data: Vehicle[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props {
    vehicles: PaginationData;
    filters: { status?: string; search?: string };
}

const statusColors: Record<VehicleStatus, string> = {
    exempt: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    private: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    municipal: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    inactive: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
};

const statusLabels: Record<VehicleStatus, string> = {
    exempt: 'Exonerado',
    private: 'Particular',
    municipal: 'Municipal',
    inactive: 'Inactivo',
};

const emptyForm = {
    plate: '',
    responsible_name: '',
    responsible_id_number: '',
    vehicle_type: '',
    tare_weight: '0',
    status: 'private' as VehicleStatus,
    observations: '',
};

export default function VehiclesIndex({ vehicles, filters }: Props) {
    const { hasPermission } = usePermissions();
    const pageProps = usePage().props as any;
    const flash = pageProps.flash;

    const [search, setSearch] = useState(filters.search ?? '');
    // ✅ CORRECCIÓN: Usamos 'all' como valor por defecto en lugar de ''
    const [statusFilter, setStatusFilter] = useState(filters.status ?? 'all');

    const [createOpen, setCreateOpen] = useState(false);
    const createForm = useForm(emptyForm);

    const [editOpen, setEditOpen] = useState(false);
    const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
    const editForm = useForm(emptyForm);

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(null);

    // ✅ CORRECCIÓN: Convertimos 'all' a '' antes de enviar al backend
    const handleSearch = () => {
        router.get(
            '/vehicles',
            { search, status: statusFilter === 'all' ? '' : statusFilter },
            { preserveState: true }
        );
    };

    const openEdit = (vehicle: Vehicle) => {
        setEditingVehicle(vehicle);
        editForm.setData({
            plate: vehicle.plate,
            responsible_name: vehicle.responsible_name,
            responsible_id_number: vehicle.responsible_id_number ?? '',
            vehicle_type: vehicle.vehicle_type,
            tare_weight: vehicle.tare_weight.toString(),
            status: vehicle.status,
            observations: vehicle.observations ?? '',
        });
        setEditOpen(true);
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/vehicles', {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset();
                createForm.setData(emptyForm);
                setCreateOpen(false);
            },
        });
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingVehicle) return;
        editForm.put(`/vehicles/${editingVehicle.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditOpen(false);
                setEditingVehicle(null);
            },
        });
    };

    const submitDelete = () => {
        if (!deletingVehicle) return;
        router.delete(`/vehicles/${deletingVehicle.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeleteOpen(false);
                setDeletingVehicle(null);
            },
        });
    };

    return (
        <>
            <Head title="Vehículos" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold">Gestión de Vehículos</h1>
                    {hasPermission('create vehicles') && (
                        <Button onClick={() => setCreateOpen(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Nuevo Vehículo
                        </Button>
                    )}
                </div>

                {/* Flash messages */}
                {flash?.success && (
                    <div className="rounded-lg border border-green-300 bg-green-50 p-3 text-green-800 dark:border-green-700 dark:bg-green-950 dark:text-green-200">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200">
                        {flash.error}
                    </div>
                )}

                {/* Filtros */}
                <div className="rounded-xl border border-sidebar-border/70 bg-background p-4 dark:border-sidebar-border">
                    <div className="flex flex-wrap gap-3">
                        <div className="relative flex-1 min-w-[200px]">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Buscar por placa o responsable..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                className="pl-9"
                            />
                        </div>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-[200px]">
                                {/* ✅ CORRECCIÓN: El placeholder se muestra cuando value es 'all' */}
                                <SelectValue placeholder="Todos los estados" />
                            </SelectTrigger>
                            <SelectContent>
                                {/* ✅ CORRECCIÓN: Usamos 'all' en lugar de '' */}
                                <SelectItem value="all">Todos los estados</SelectItem>
                                <SelectItem value="exempt">Exonerado</SelectItem>
                                <SelectItem value="private">Particular</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button onClick={handleSearch}>Filtrar</Button>
                    </div>
                </div>

                {/* Tabla */}
                <div className="relative min-h-[400px] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 bg-background dark:border-sidebar-border">
                    {vehicles.data.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center gap-3 p-12 text-center">
                            <Car className="h-12 w-12 text-muted-foreground" />
                            <p className="text-muted-foreground">No se encontraron vehículos</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-sm font-semibold">Placa</th>
                                        <th className="px-4 py-3 text-left text-sm font-semibold">Responsable</th>
                                        <th className="px-4 py-3 text-left text-sm font-semibold">Tipo</th>
                                        {/* <th className="px-4 py-3 text-left text-sm font-semibold">Tara (kg)</th> */}
                                        <th className="px-4 py-3 text-left text-sm font-semibold">Estado</th>
                                        <th className="px-4 py-3 text-right text-sm font-semibold">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {vehicles.data.map((v) => (
                                        <tr key={v.id} className="border-b hover:bg-muted/30">
                                            <td className="px-4 py-3 font-mono font-bold">{v.plate}</td>
                                            <td className="px-4 py-3">
                                                <div>
                                                    <div>{v.responsible_name}</div>
                                                    {v.responsible_id_number && (
                                                        <div className="text-xs text-muted-foreground">
                                                            {v.responsible_id_number}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">{v.vehicle_type}</td>
                                            {/* <td className="px-4 py-3">{v.tare_weight.toLocaleString()}</td> campo de tara kg */}
                                            <td className="px-4 py-3">
                                                <Badge className={statusColors[v.status]}>
                                                    {statusLabels[v.status]}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex justify-end gap-2">
                                                    {hasPermission('edit vehicles') && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => openEdit(v)}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                    {hasPermission('delete vehicles') && (
                                                        <Button
                                                            variant="destructive"
                                                            size="sm"
                                                            onClick={() => {
                                                                setDeletingVehicle(v);
                                                                setDeleteOpen(true);
                                                            }}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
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
                    {vehicles.last_page > 1 && (
                        <div className="flex items-center justify-between border-t px-4 py-3">
                            <p className="text-sm text-muted-foreground">
                                Mostrando {vehicles.data.length} de {vehicles.total} vehículos
                            </p>
                            <div className="flex gap-1">
                                {vehicles.links.map((link, idx) => (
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
                </div>
            </div>

            {/* MODAL: Crear */}
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Registrar Nuevo Vehículo</DialogTitle>
                        <DialogDescription>
                            Complete los datos del vehículo que accederá al relleno sanitario
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitCreate} className="space-y-4">
                        <VehicleFormFields form={createForm} />
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={createForm.processing}>
                                {createForm.processing ? 'Guardando...' : 'Guardar'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL: Editar */}
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Editar Vehículo: {editingVehicle?.plate}</DialogTitle>
                        <DialogDescription>
                            Modifique los datos del vehículo
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="space-y-4">
                        <VehicleFormFields form={editForm} />
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                {editForm.processing ? 'Actualizando...' : 'Actualizar'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL: Eliminar */}
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>¿Eliminar vehículo?</DialogTitle>
                        <DialogDescription>
                            Esta acción no se puede deshacer. El vehículo{' '}
                            <strong>{deletingVehicle?.plate}</strong> será eliminado del sistema.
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

function VehicleFormFields({ form }: { form: any }) {
    return (
        <>
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <Label>Placa *</Label>
                    <Input
                        value={form.data.plate}
                        onChange={(e: any) => form.setData('plate', e.target.value.toUpperCase())}
                        placeholder="ABC123"
                    />
                    {form.errors.plate && <p className="text-xs text-red-500 mt-1">{form.errors.plate}</p>}
                </div>
                <div>
                    <Label>Cédula / RIF</Label>
                    <Input
                        value={form.data.responsible_id_number}
                        onChange={(e: any) => form.setData('responsible_id_number', e.target.value)}
                    />
                </div>
            </div>
            <div>
                <Label>Responsable *</Label>
                <Input
                    value={form.data.responsible_name}
                    onChange={(e: any) => form.setData('responsible_name', e.target.value)}
                />
                {form.errors.responsible_name && (
                    <p className="text-xs text-red-500 mt-1">{form.errors.responsible_name}</p>
                )}
            </div>
            <div className="grid grid-cols-1 gap-3">
                <div>
                    <Label>Tipo de vehículo *</Label>
                    <Input
                        value={form.data.vehicle_type}
                        onChange={(e: any) => form.setData('vehicle_type', e.target.value)}
                        placeholder="Volqueta, Camión..."
                    />
                    {form.errors.vehicle_type && (
                        <p className="text-xs text-red-500 mt-1">{form.errors.vehicle_type}</p>
                    )}
                </div>
                {/* <div>
                    <Label>Peso Tara (kg)</Label>
                    <Input
                        type="number"
                        value={form.data.tare_weight}
                        onChange={(e: any) => form.setData('tare_weight', e.target.value)}
                    />
                </div>*/ }
            </div>
            <div>
                <Label>Estado *</Label>
                <Select
                    value={form.data.status}
                    onValueChange={(v) => form.setData('status', v)}
                >
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="private">Particular (Paga)</SelectItem>
                        <SelectItem value="exempt">Exonerado</SelectItem>
                    </SelectContent>
                </Select>
            </div>
            <div>
                <Label>Observaciones</Label>
                <textarea
                    className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.data.observations}
                    onChange={(e) => form.setData('observations', e.target.value)}
                />
            </div>
        </>
    );
}

VehiclesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Vehículos', href: '/vehicles' },
    ],
};