import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useState, useMemo } from 'react';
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
import { Plus, Pencil, Trash2, Recycle, DollarSign, Search, AlertTriangle } from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';
import type { WasteCategory } from '@/types/landfill';

interface Props {
    categories: WasteCategory[];
}

const emptyForm = {
    name: '',
    description: '',
    examples: '',
    tax_fee_tm_usd: '0',
    tax_fee_kg_usd: '0',
    is_active: true,
};

export default function WasteCategoriesIndex({ categories }: Props) {
    const { hasPermission } = usePermissions();
    const pageProps = usePage().props as any;
    const flash = pageProps.flash;

    const [search, setSearch] = useState('');
    
    // Filtrar categorías localmente por nombre
    const filteredCategories = useMemo(() => {
        if (!search) return categories;
        return categories.filter((c) =>
            c.name.toLowerCase().includes(search.toLowerCase())
        );
    }, [categories, search]);

    const [createOpen, setCreateOpen] = useState(false);
    const createForm = useForm(emptyForm);

    const [editOpen, setEditOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<WasteCategory | null>(null);
    const editForm = useForm(emptyForm);

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletingCategory, setDeletingCategory] = useState<WasteCategory | null>(null);

    const openEdit = (category: WasteCategory) => {
        setEditingCategory(category);
        editForm.setData({
            name: category.name,
            description: category.description ?? '',
            examples: category.examples ?? '',
            tax_fee_tm_usd: category.tax_fee_tm_usd.toString(),
            tax_fee_kg_usd: category.tax_fee_kg_usd.toString(),
            is_active: category.is_active,
        });
        setEditOpen(true);
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/waste-categories', {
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
        if (!editingCategory) return;
        editForm.put(`/waste-categories/${editingCategory.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditOpen(false);
                setEditingCategory(null);
            },
        });
    };

    const submitDelete = () => {
        if (!deletingCategory) return;
        router.delete(`/waste-categories/${deletingCategory.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeleteOpen(false);
                setDeletingCategory(null);
            },
        });
    };

    return (
        <>
            <Head title="Categorías de Desecho" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold">Categorías de Desecho</h1>
                        <p className="text-sm text-muted-foreground">
                            Gestiona los tipos de residuos y sus tarifas de disposición.
                        </p>
                    </div>
                    {hasPermission('create waste categories') && (
                        <Button onClick={() => setCreateOpen(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Nueva Categoría
                        </Button>
                    )}
                </div>

                {/* Flash messages */}
                {flash?.success && (
                    <div className="rounded-lg border border-green-300 bg-green-50 p-3 text-green-800 dark:border-green-700 dark:bg-green-950 dark:text-green-200 flex items-center gap-2">
                        <span className="font-bold">✓</span> {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" /> {flash.error}
                    </div>
                )}

                {/* Barra de búsqueda */}
                <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="Buscar categoría por nombre..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9"
                    />
                </div>

                {/* Grid de Categorías */}
                {filteredCategories.length === 0 ? (
                    <div className="flex h-[300px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/30 p-8 text-center">
                        <Recycle className="h-10 w-10 text-muted-foreground/50" />
                        <p className="text-muted-foreground">
                            {search ? 'No se encontraron categorías con ese nombre.' : 'No hay categorías registradas.'}
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {filteredCategories.map((category) => (
                            <div
                                key={category.id}
                                className={`group relative rounded-xl border p-5 transition-all hover:shadow-md ${
                                    category.is_active
                                        ? 'border-sidebar-border/70 bg-background dark:border-sidebar-border'
                                        : 'border-gray-300 bg-gray-50 opacity-70 dark:border-gray-700 dark:bg-gray-900'
                                }`}
                            >
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                                            <Recycle className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-lg leading-tight">{category.name}</h3>
                                            {!category.is_active && (
                                                <Badge variant="secondary" className="mt-1 text-xs">
                                                    Inactiva
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {category.description && (
                                    <p className="mt-3 text-sm text-muted-foreground line-clamp-2">
                                        {category.description}
                                    </p>
                                )}

                                <div className="mt-4 space-y-2 rounded-lg bg-muted/50 p-3 border border-border/50">
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-1.5 text-muted-foreground">
                                            <DollarSign className="h-3.5 w-3.5" />
                                            Tarifa por TM:
                                        </span>
                                        <strong className="text-primary">${category.tax_fee_tm_usd.toFixed(2)}</strong>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                         <span className="flex items-center gap-1.5 text-muted-foreground">
                                            <DollarSign className="h-3.5 w-3.5" />
                                            Tarifa por Kg:
                                        </span>
                                        <strong className="text-primary">${category.tax_fee_kg_usd.toFixed(4)}</strong>
                                    </div>
                                </div>

                                {category.examples && (
                                    <div className="mt-3">
                                        <p className="text-xs text-muted-foreground">
                                            <strong className="text-foreground">Ejemplos:</strong> {category.examples}
                                        </p>
                                    </div>
                                )}

                                {(hasPermission('edit waste categories') || hasPermission('delete waste categories')) && (
                                    <div className="mt-4 flex gap-2 pt-3 border-t border-border/50">
                                        {hasPermission('edit waste categories') && (
                                            <Button 
                                                variant="outline" 
                                                size="sm" 
                                                className="flex-1"
                                                onClick={() => openEdit(category)}
                                            >
                                                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                                Editar
                                            </Button>
                                        )}
                                        {hasPermission('delete waste categories') && (
                                            <Button
                                                variant="destructive"
                                                size="sm"
                                                className="flex-1"
                                                onClick={() => {
                                                    setDeletingCategory(category);
                                                    setDeleteOpen(true);
                                                }}
                                            >
                                                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                                Eliminar
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* MODAL: Crear */}
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-w-lg sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Nueva Categoría de Desecho</DialogTitle>
                        <DialogDescription>
                            Define el tipo de desecho y sus tarifas de disposición.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitCreate} className="space-y-4">
                        <CategoryFormFields form={createForm} />
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={createForm.processing}>
                                {createForm.processing ? 'Guardando...' : 'Guardar Categoría'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL: Editar */}
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="max-w-lg sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Editar: {editingCategory?.name}</DialogTitle>
                        <DialogDescription>
                            Modifica los datos y tarifas de la categoría.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="space-y-4">
                        <CategoryFormFields form={editForm} />
                        <div className="flex items-center gap-2 rounded-md border p-3 bg-muted/30">
                            <input
                                type="checkbox"
                                id="is_active"
                                checked={editForm.data.is_active}
                                onChange={(e) => editForm.setData('is_active', e.target.checked)}
                                className="h-4 w-4 rounded border-gray-300"
                            />
                            <Label htmlFor="is_active" className="cursor-pointer font-medium">
                                Mantener categoría activa
                            </Label>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                {editForm.processing ? 'Actualizando...' : 'Guardar Cambios'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL: Eliminar */}
            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-destructive">
                            <AlertTriangle className="h-5 w-5" />
                            ¿Eliminar o desactivar categoría?
                        </DialogTitle>
                        <DialogDescription>
                            Estás a punto de modificar la categoría <strong>"{deletingCategory?.name}"</strong>.
                            <br /><br />
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                                Nota: Si esta categoría tiene pesajes asociados, el sistema la <strong>desactivará</strong> automáticamente en lugar de eliminarla, para preservar el historial.
                            </span>
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                            Cancelar
                        </Button>
                        <Button variant="destructive" onClick={submitDelete}>
                            Confirmar acción
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function CategoryFormFields({ form }: { form: any }) {
    return (
        <div className="space-y-4">
            <div>
                <Label htmlFor="name">Nombre de la categoría *</Label>
                <Input
                    id="name"
                    value={form.data.name}
                    onChange={(e: any) => form.setData('name', e.target.value)}
                    placeholder="Ej: Residuos Domiciliarios"
                    className="mt-1"
                />
                {form.errors.name && <p className="text-xs text-destructive mt-1">{form.errors.name}</p>}
            </div>
            
            <div>
                <Label htmlFor="description">Descripción</Label>
                <textarea
                    id="description"
                    className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                    value={form.data.description}
                    onChange={(e) => form.setData('description', e.target.value)}
                    placeholder="Breve descripción del tipo de residuo..."
                />
            </div>
            
            <div>
                <Label htmlFor="examples">Ejemplos</Label>
                <Input
                    id="examples"
                    value={form.data.examples}
                    onChange={(e: any) => form.setData('examples', e.target.value)}
                    placeholder="Ej: Bolsas, cartón, plásticos, orgánicos..."
                    className="mt-1"
                />
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="rounded-lg border p-3 bg-muted/20">
                    <Label htmlFor="tax_fee_tm_usd" className="text-xs text-muted-foreground uppercase tracking-wider">
                        Tarifa por Tonelada (USD) *
                    </Label>
                    <div className="relative mt-1">
                        <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            id="tax_fee_tm_usd"
                            type="number"
                            step="0.01"
                            min="0"
                            value={form.data.tax_fee_tm_usd}
                            onChange={(e: any) => form.setData('tax_fee_tm_usd', e.target.value)}
                            className="pl-9 font-mono"
                        />
                    </div>
                    {form.errors.tax_fee_tm_usd && (
                        <p className="text-xs text-destructive mt-1">{form.errors.tax_fee_tm_usd}</p>
                    )}
                </div>
                
                <div className="rounded-lg border p-3 bg-muted/20">
                    <Label htmlFor="tax_fee_kg_usd" className="text-xs text-muted-foreground uppercase tracking-wider">
                        Tarifa por Kilogramo (USD) *
                    </Label>
                    <div className="relative mt-1">
                        <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            id="tax_fee_kg_usd"
                            type="number"
                            step="0.0001"
                            min="0"
                            value={form.data.tax_fee_kg_usd}
                            onChange={(e: any) => form.setData('tax_fee_kg_usd', e.target.value)}
                            className="pl-9 font-mono"
                        />
                    </div>
                    {form.errors.tax_fee_kg_usd && (
                        <p className="text-xs text-destructive mt-1">{form.errors.tax_fee_kg_usd}</p>
                    )}
                </div>
            </div>
        </div>
    );
}

WasteCategoriesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Categorías', href: '/waste-categories' },
    ],
};