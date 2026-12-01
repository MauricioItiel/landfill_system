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
import { Plus, Pencil, Trash2, Search, Users, AlertTriangle, Lock } from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';

interface Role {
    id: number;
    name: string;
}

interface UserData {
    id: number;
    name: string;
    email: string;
    roles: Role[];
}

interface PaginationData {
    data: UserData[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface Props {
    users: PaginationData;
    roles: Role[];
    filters: { search?: string };
}

const emptyForm = {
    name: '',
    email: '',
    password: '',
    role: '',
};

export default function UsersIndex({ users, roles, filters }: Props) {
    const { hasPermission, user: currentUser } = usePermissions();
    const pageProps = usePage().props as any;
    const flash = pageProps.flash;

    const [search, setSearch] = useState(filters.search ?? '');

    const [createOpen, setCreateOpen] = useState(false);
    const createForm = useForm(emptyForm);

    const [editOpen, setEditOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserData | null>(null);
    const editForm = useForm({ ...emptyForm, reset_password: false });

    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletingUser, setDeletingUser] = useState<UserData | null>(null);

    const handleSearch = () => {
        router.get('/users', { search }, { preserveState: true });
    };

    const openEdit = (user: UserData) => {
        setEditingUser(user);
        editForm.setData({
            name: user.name,
            email: user.email,
            password: '',
            role: user.roles[0]?.name ?? '',
            reset_password: false,
        });
        setEditOpen(true);
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/users', {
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
        if (!editingUser) return;
        
        const payload: any = {
            name: editForm.data.name,
            email: editForm.data.email,
            role: editForm.data.role,
        };
        
        if (editForm.data.reset_password && editForm.data.password) {
            payload.password = editForm.data.password;
        }

        editForm.put(`/users/${editingUser.id}`, {
            data: payload,
            preserveScroll: true,
            onSuccess: () => {
                setEditOpen(false);
                setEditingUser(null);
            },
        });
    };

    const submitDelete = () => {
        if (!deletingUser) return;
        router.delete(`/users/${deletingUser.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeleteOpen(false);
                setDeletingUser(null);
            },
        });
    };

    return (
        <>
            <Head title="Usuarios" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2">
                            <Users className="h-6 w-6" />
                            Gestión de Usuarios
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Administra los usuarios del sistema y sus roles.
                        </p>
                    </div>
                    {hasPermission('manage users') && (
                        <Button onClick={() => setCreateOpen(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Nuevo Usuario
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
                    <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" /> {flash.error}
                    </div>
                )}

                {/* Filtros */}
                <div className="rounded-xl border border-sidebar-border/70 bg-background p-4 dark:border-sidebar-border">
                    <div className="flex flex-wrap gap-3">
                        <div className="relative flex-1 min-w-[250px]">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Buscar por nombre o correo..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                className="pl-9"
                            />
                        </div>
                        <Button onClick={handleSearch}>Filtrar</Button>
                    </div>
                </div>

                {/* Tabla */}
                <div className="relative min-h-[400px] flex-1 overflow-hidden rounded-xl border border-sidebar-border/70 bg-background dark:border-sidebar-border">
                    {users.data.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center gap-3 p-12 text-center">
                            <Users className="h-12 w-12 text-muted-foreground" />
                            <p className="text-muted-foreground">No se encontraron usuarios</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="border-b bg-muted/40">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-sm font-semibold">Nombre</th>
                                        <th className="px-4 py-3 text-left text-sm font-semibold">Correo</th>
                                        <th className="px-4 py-3 text-left text-sm font-semibold">Rol</th>
                                        <th className="px-4 py-3 text-right text-sm font-semibold">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.data.map((u) => (
                                        <tr key={u.id} className="border-b hover:bg-muted/30">
                                            <td className="px-4 py-3 font-medium">{u.name}</td>
                                            <td className="px-4 py-3 text-sm text-muted-foreground">{u.email}</td>
                                            <td className="px-4 py-3">
                                                {u.roles.map((role) => (
                                                    <Badge key={role.id} variant="outline" className="mr-1">
                                                        {role.name}
                                                    </Badge>
                                                ))}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex justify-end gap-2">
                                                    {hasPermission('manage users') && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => openEdit(u)}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                    {hasPermission('manage users') && u.id !== currentUser?.id && (
                                                        <Button
                                                            variant="destructive"
                                                            size="sm"
                                                            onClick={() => {
                                                                setDeletingUser(u);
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
                    {users.last_page > 1 && (
                        <div className="flex items-center justify-between border-t px-4 py-3">
                            <p className="text-sm text-muted-foreground">
                                Mostrando {users.data.length} de {users.total} usuarios
                            </p>
                            <div className="flex gap-1">
                                {users.links.map((link, idx) => (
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
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Registrar Nuevo Usuario</DialogTitle>
                        <DialogDescription>
                            Crea una cuenta de acceso para miembros del equipo.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitCreate} className="space-y-4">
                        <div>
                            <Label>Nombre completo *</Label>
                            <Input value={createForm.data.name} onChange={(e: any) => createForm.setData('name', e.target.value)} />
                            {createForm.errors.name && <p className="text-xs text-red-500 mt-1">{createForm.errors.name}</p>}
                        </div>
                        <div>
                            <Label>Correo electrónico *</Label>
                            <Input type="email" value={createForm.data.email} onChange={(e: any) => createForm.setData('email', e.target.value)} />
                            {createForm.errors.email && <p className="text-xs text-red-500 mt-1">{createForm.errors.email}</p>}
                        </div>
                        <div>
                            <Label>Contraseña *</Label>
                            <Input type="password" value={createForm.data.password} onChange={(e: any) => createForm.setData('password', e.target.value)} />
                            {createForm.errors.password && <p className="text-xs text-red-500 mt-1">{createForm.errors.password}</p>}
                        </div>
                        <div>
                            <Label>Rol del sistema *</Label>
                            <Select value={createForm.data.role} onValueChange={(v) => createForm.setData('role', v)}>
                                <SelectTrigger><SelectValue placeholder="Selecciona un rol" /></SelectTrigger>
                                <SelectContent>
                                    {roles.map((role) => (
                                        <SelectItem key={role.id} value={role.name}>{role.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {createForm.errors.role && <p className="text-xs text-red-500 mt-1">{createForm.errors.role}</p>}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
                            <Button type="submit" disabled={createForm.processing}>{createForm.processing ? 'Guardando...' : 'Guardar'}</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL: Editar */}
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Editar Usuario</DialogTitle>
                        <DialogDescription>
                            Actualiza los datos y permisos de {editingUser?.name}.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="space-y-4">
                        <div>
                            <Label>Nombre completo *</Label>
                            <Input value={editForm.data.name} onChange={(e: any) => editForm.setData('name', e.target.value)} />
                        </div>
                        <div>
                            <Label>Correo electrónico *</Label>
                            <Input type="email" value={editForm.data.email} onChange={(e: any) => editForm.setData('email', e.target.value)} />
                        </div>
                        <div>
                            <Label>Rol del sistema *</Label>
                            <Select value={editForm.data.role} onValueChange={(v) => editForm.setData('role', v)}>
                                <SelectTrigger><SelectValue placeholder="Selecciona un rol" /></SelectTrigger>
                                <SelectContent>
                                    {roles.map((role) => (
                                        <SelectItem key={role.id} value={role.name}>{role.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        
                        <div className="pt-2 border-t">
                            <div className="flex items-center gap-2 mb-2">
                                <input
                                    type="checkbox"
                                    id="reset_password"
                                    checked={editForm.data.reset_password}
                                    onChange={(e) => editForm.setData('reset_password', e.target.checked)}
                                    className="h-4 w-4"
                                />
                                <Label htmlFor="reset_password" className="flex items-center gap-1 cursor-pointer">
                                    <Lock className="h-3 w-3" /> Restablecer contraseña
                                </Label>
                            </div>
                            {editForm.data.reset_password && (
                                <div>
                                    <Label>Nueva contraseña (mín. 8 caracteres)</Label>
                                    <Input 
                                        type="password" 
                                        value={editForm.data.password} 
                                        onChange={(e: any) => editForm.setData('password', e.target.value)} 
                                        className="mt-1"
                                    />
                                    {editForm.errors.password && <p className="text-xs text-red-500 mt-1">{editForm.errors.password}</p>}
                                </div>
                            )}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancelar</Button>
                            <Button type="submit" disabled={editForm.processing}>{editForm.processing ? 'Actualizando...' : 'Actualizar'}</Button>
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
                            ¿Eliminar usuario?
                        </DialogTitle>
                        <DialogDescription>
                            Esta acción no se puede deshacer. El usuario <strong>{deletingUser?.name}</strong> será eliminado permanentemente del sistema.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancelar</Button>
                        <Button variant="destructive" onClick={submitDelete}>Sí, eliminar</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

UsersIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Usuarios', href: '/users' },
    ],
};