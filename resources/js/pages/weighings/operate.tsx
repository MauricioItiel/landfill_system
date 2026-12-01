import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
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
    Scale,
    Search,
    Camera,
    LogIn,
    LogOut,
    Truck,
    DollarSign,
    Loader2,
    AlertTriangle,
    CheckCircle2,
    Clock,
    Printer,
    MapPin,
    Recycle,
    X,
} from 'lucide-react';
import type { WasteCategory, Weighing, Vehicle } from '@/types/landfill';

interface Territory {
    id: number;
    territory_name: string;
    municipe: string;
}

interface TicketData {
    company_name: string;
    company_rif: string;
    ticket_number: string;
    date: string;
    entry_time: string;
    exit_time: string;
    plate: string;
    responsible: string;
    vehicle_type: string;
    operator: string;
    waste_type: string;
    gross_weight: number;
    tare_weight: number;
    net_weight: number;
    payment_type: string;
    amount_usd: number;
    amount_ves: number;
    rate: number;
}

interface Props {
    categories: WasteCategory[];
    territories: Territory[];
    currentRate: { id: number; average_price: number; effective_date: string } | null;
    openWeighings: Weighing[];
}

type Stage = 'search' | 'entry' | 'exit';

const SCALE_URL = '/scale/weight';

export default function WeighingsOperate({ categories, territories, currentRate, openWeighings }: Props) {
    const pageProps = usePage().props as any;
    const flash = pageProps.flash;

    const [stage, setStage] = useState<Stage>('search');
    const [plate, setPlate] = useState('');
    const [vehicle, setVehicle] = useState<Vehicle | null>(null);
    const [openWeighing, setOpenWeighing] = useState<Weighing | null>(null);
    const [lookupLoading, setLookupLoading] = useState(false);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [showTicketModal, setShowTicketModal] = useState(false);

    const [scaleWeight, setScaleWeight] = useState<number | null>(null);
    const [scaleStatus, setScaleStatus] = useState<'ok' | 'error'>('error');
    // ✅ NUEVO: Estado para rastrear si la báscula está estable
    const [isScaleStable, setIsScaleStable] = useState(false);

    const videoRef = useRef<HTMLVideoElement>(null);
    const [cameraActive, setCameraActive] = useState(false);
    const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);

    const entryForm = useForm({
        plate: '',
        waste_category_id: '',
        territory_id: '',
        entry_weight: '',
        observations: '',
        photo_base64: '',
    });

    const exitForm = useForm({
        exit_weight: '',
        payment_method: 'Efectivo',
        payment_reference: '',
        photo_base64: '',
    });

    // Polling a la báscula cada 1 segundo
    useEffect(() => {
        const interval = setInterval(async () => {
            try {
                const res = await fetch(SCALE_URL, {
                    signal: AbortSignal.timeout(2000),
                    headers: {
                        'Accept': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    credentials: 'same-origin',
                });

                if (res.ok) {
                    const data = await res.json();
                    setScaleWeight(data.weight_kg ?? null);
                    setScaleStatus(data.is_connected ? 'ok' : 'error');
                    // ✅ NUEVO: Leer estado de estabilidad desde la API
                    setIsScaleStable(data.is_stable ?? false);
                } else {
                    setScaleStatus('error');
                    setScaleWeight(null);
                    setIsScaleStable(false);
                }
            } catch {
                setScaleStatus('error');
                setScaleWeight(null);
                setIsScaleStable(false);
            }
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    // ✅ NUEVO: Auto-captura inteligente cuando el peso es estable
    useEffect(() => {
        if (!isScaleStable || scaleWeight === null || scaleStatus !== 'ok') return;

        // En etapa de entrada: auto-llenar si está vacío
        if (stage === 'entry' && !entryForm.data.entry_weight) {
            entryForm.setData('entry_weight', scaleWeight.toString());
        }

        // En etapa de salida: auto-llenar si está vacío
        if (stage === 'exit' && !exitForm.data.exit_weight) {
            exitForm.setData('exit_weight', scaleWeight.toString());
        }
    }, [isScaleStable, scaleWeight, stage]);

    // Mostrar modal de ticket cuando llega ticket_data
    useEffect(() => {
        if (flash?.ticket_data) {
            setShowTicketModal(true);
        }
    }, [flash?.ticket_data]);

    const handleLookup = async () => {
        if (!plate.trim()) return;
        setLookupLoading(true);
        setLookupError(null);

        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
            const res = await fetch('/weighings/lookup', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    Accept: 'application/json',
                },
                body: JSON.stringify({ plate: plate.trim().toUpperCase() }),
            });

            if (!res.ok && res.status !== 422) {
                throw new Error('Error de conexión');
            }

            const data = await res.json();

            if (!data.found) {
                setLookupError(data.error ?? 'Vehículo no encontrado. Debe registrarse primero en "Vehículos".');
                return;
            }

            setVehicle(data.vehicle);

            if (data.open_weighing) {
                setOpenWeighing(data.open_weighing);
                exitForm.setData({
                    exit_weight: scaleWeight?.toString() ?? '',
                    payment_method: data.open_weighing.payment_type === 'exempt' ? 'Exonerado' : 'Efectivo',
                    payment_reference: '',
                    photo_base64: '',
                });
                setStage('exit');
            } else {
                entryForm.setData({
                    plate: plate.trim().toUpperCase(),
                    waste_category_id: '',
                    territory_id: '',
                    entry_weight: scaleWeight?.toString() ?? '',
                    observations: '',
                    photo_base64: '',
                });
                setStage('entry');
            }
        } catch (err: any) {
            setLookupError(err.message || 'Error al buscar el vehículo');
        } finally {
            setLookupLoading(false);
        }
    };

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 1280, height: 720 },
            });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                setCameraActive(true);
            }
        } catch {
            alert('No se pudo acceder a la cámara. Verifique permisos del navegador.');
        }
    };

    const stopCamera = () => {
        if (videoRef.current?.srcObject) {
            (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
            videoRef.current.srcObject = null;
        }
        setCameraActive(false);
    };

    const capturePhotoBase64 = (): string => {
        if (!cameraActive || !videoRef.current) return '';
        const canvas = document.createElement('canvas');
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(videoRef.current, 0, 0);
        return canvas.toDataURL('image/jpeg', 0.85);
    };

    const submitEntry = (e: React.FormEvent) => {
        e.preventDefault();
        entryForm.setData('photo_base64', capturePhotoBase64());
        
        entryForm.post('/weighings/entry', {
            preserveScroll: true,
            onSuccess: () => {
                entryForm.reset();
                resetFlow();
            },
        });
    };

    const submitExit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!openWeighing) return;

        exitForm.setData('photo_base64', capturePhotoBase64());

        exitForm.post(`/weighings/${openWeighing.id}/exit-pay`, {
            preserveScroll: true,
            onSuccess: () => {
                exitForm.reset();
                resetFlow();
            },
        });
    };

    const resetFlow = () => {
        setStage('search');
        setPlate('');
        setVehicle(null);
        setOpenWeighing(null);
        setCapturedPhoto(null);
        setLookupError(null);
        stopCamera();
    };

    // Cálculos en vivo
    const liveNetWeight =
        stage === 'exit' &&
        openWeighing &&
        exitForm.data.exit_weight &&
        parseInt(exitForm.data.exit_weight) < openWeighing.entry_weight
            ? openWeighing.entry_weight - parseInt(exitForm.data.exit_weight)
            : null;

    const liveAmountUsd =
        liveNetWeight !== null && 
        openWeighing?.waste_category && 
        openWeighing?.payment_type !== 'exempt'
            ? liveNetWeight * parseFloat(String(openWeighing.waste_category.tax_fee_kg_usd))
            : 0;

    const liveAmountVes =
        liveAmountUsd > 0 && currentRate 
            ? liveAmountUsd * currentRate.average_price 
            : 0;

    const canSubmitExit = exitForm.data.exit_weight && 
                          parseInt(exitForm.data.exit_weight) > 0 && 
                          parseInt(exitForm.data.exit_weight) < (openWeighing?.entry_weight ?? 0);

    return (
        <>
            <Head title="Operar Romana" />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-bold flex items-center gap-2">
                        <Truck className="h-7 w-7" />
                        Operación de Romana
                    </h1>
                    <div className="flex flex-wrap items-center gap-3">
                        {/* ✅ Indicador visual mejorado con estado de estabilidad */}
                        <div className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                            scaleStatus === 'ok'
                                ? isScaleStable 
                                    ? 'bg-green-600 text-white animate-pulse' 
                                    : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                                : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                        }`}>
                            <Scale className="h-4 w-4" />
                            {scaleStatus === 'ok'
                                ? `${scaleWeight?.toLocaleString() ?? '—'} kg ${isScaleStable ? '✓' : '...'}`
                                : 'Báscula sin conexión'}
                        </div>
                        {currentRate && (
                            <Badge variant="outline" className="gap-1 px-3 py-1.5">
                                <DollarSign className="h-3 w-3" />
                                1 USD = Bs. {currentRate.average_price.toFixed(2)}
                            </Badge>
                        )}
                    </div>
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

                {/* Grid principal */}
                <div className="grid gap-4 lg:grid-cols-5">
                    {/* Columna izquierda: flujo (3/5) */}
                    <Card className="lg:col-span-3">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                {stage === 'search' && (<><Search className="h-5 w-5" /> Buscar Vehículo</>)}
                                {stage === 'entry' && (<><LogIn className="h-5 w-5 text-blue-600" /> Registrar Entrada</>)}
                                {stage === 'exit' && (<><LogOut className="h-5 w-5 text-orange-600" /> Registrar Salida y Pago</>)}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {/* === ETAPA: BÚSQUEDA === */}
                            {stage === 'search' && (
                                <div className="space-y-5">
                                    <div>
                                        <Label htmlFor="plate-search">Placa del vehículo</Label>
                                        <div className="mt-1 flex gap-2">
                                            <Input
                                                id="plate-search"
                                                value={plate}
                                                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                                                placeholder="ABC123"
                                                className="text-xl font-mono font-bold tracking-wider"
                                                onKeyDown={(e) => e.key === 'Enter' && handleLookup()}
                                                autoFocus
                                            />
                                            <Button onClick={handleLookup} disabled={lookupLoading || !plate.trim()} size="lg">
                                                {lookupLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
                                            </Button>
                                        </div>
                                    </div>

                                    {lookupError && (
                                        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-700 dark:bg-red-950 dark:text-red-200">
                                            <AlertTriangle className="mr-2 inline h-4 w-4" />
                                            {lookupError}
                                        </div>
                                    )}

                                    {/* Lista de pesajes abiertos */}
                                    <div>
                                        <h3 className="mb-2 text-sm font-semibold flex items-center gap-2">
                                            <Clock className="h-4 w-4" />
                                            Vehículos dentro del relleno ({openWeighings.length})
                                        </h3>
                                        {openWeighings.length === 0 ? (
                                            <p className="rounded-lg bg-muted p-4 text-center text-sm text-muted-foreground">
                                                No hay vehículos dentro del relleno
                                            </p>
                                        ) : (
                                            <div className="max-h-[400px] space-y-2 overflow-y-auto">
                                                {openWeighings.map((w) => (
                                                    <button
                                                        key={w.id}
                                                        onClick={() => {
                                                            setPlate(w.vehicle.plate);
                                                            setVehicle(w.vehicle);
                                                            setOpenWeighing(w);
                                                            exitForm.setData({
                                                                exit_weight: scaleWeight?.toString() ?? '',
                                                                payment_method: w.payment_type === 'exempt' ? 'Exonerado' : 'Efectivo',
                                                                payment_reference: '',
                                                                photo_base64: '',
                                                            });
                                                            setStage('exit');
                                                        }}
                                                        className="w-full rounded-lg border p-3 text-left transition hover:bg-muted hover:border-primary"
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-mono text-lg font-bold">{w.vehicle.plate}</span>
                                                            <Badge variant={w.payment_type === 'exempt' ? 'outline' : 'default'}>
                                                                {w.waste_category.name}
                                                            </Badge>
                                                        </div>
                                                        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                                                            <span>Entrada: <strong>{w.entry_weight.toLocaleString()} kg</strong></span>
                                                            <span>{new Date(w.entry_at).toLocaleTimeString()}</span>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* === ETAPA: ENTRADA === */}
                            {stage === 'entry' && vehicle && (
                                <form onSubmit={submitEntry} className="space-y-4">
                                    <div className="rounded-lg bg-muted p-4">
                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                            <div>
                                                <span className="text-muted-foreground">Placa:</span>{' '}
                                                <strong className="font-mono text-lg">{vehicle.plate}</strong>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground">Estado:</span>{' '}
                                                <Badge className={
                                                    vehicle.status === 'exempt' ? 'bg-green-100 text-green-800' :
                                                    vehicle.status === 'municipal' ? 'bg-purple-100 text-purple-800' :
                                                    'bg-blue-100 text-blue-800'
                                                }>
                                                    {vehicle.status === 'exempt' ? 'Exonerado' :
                                                     vehicle.status === 'municipal' ? 'Municipal' : 'Particular'}
                                                </Badge>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground">Tipo:</span> {vehicle.vehicle_type}
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground">Responsable:</span> {vehicle.responsible_name}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <Label className="flex items-center gap-1">
                                                <Recycle className="h-4 w-4" /> Categoría de desecho *
                                            </Label>
                                            <Select value={entryForm.data.waste_category_id} onValueChange={(v) => entryForm.setData('waste_category_id', v)}>
                                                <SelectTrigger className="mt-2"><SelectValue placeholder="Seleccione..." /></SelectTrigger>
                                                <SelectContent>
                                                    {categories.map((c) => (
                                                        <SelectItem key={c.id} value={c.id.toString()}>
                                                            {c.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {entryForm.errors.waste_category_id && (
                                                <p className="text-xs text-red-500 mt-1">{entryForm.errors.waste_category_id}</p>
                                            )}
                                        </div>
                                        <div>
                                            <Label className="flex items-center gap-1">
                                                <MapPin className="h-4 w-4" /> Territorio de Origen *
                                            </Label>
                                            <Select value={entryForm.data.territory_id} onValueChange={(v) => entryForm.setData('territory_id', v)}>
                                                <SelectTrigger className="mt-2"><SelectValue placeholder="Seleccione..." /></SelectTrigger>
                                                <SelectContent>
                                                    {territories.map((t) => (
                                                        <SelectItem key={t.id} value={t.id.toString()}>
                                                            {t.territory_name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {entryForm.errors.territory_id && (
                                                <p className="text-xs text-red-500 mt-1">{entryForm.errors.territory_id}</p>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <Label>Peso Entrada (kg) *</Label>
                                        <Input
                                            type="number"
                                            value={entryForm.data.entry_weight}
                                            className="text-2xl font-mono font-bold"
                                            min={1}
                                            readOnly
                                        />
                                        {scaleStatus === 'ok' && scaleWeight !== null && (
                                            <button
                                                type="button"
                                                onClick={() => entryForm.setData('entry_weight', scaleWeight.toString())}
                                                className={`mt-1 text-xs hover:underline ${isScaleStable ? 'text-green-600 font-bold' : 'text-blue-600'}`}
                                            >
                                                {isScaleStable ? '✅ Peso estable capturado automáticamente' : `📥 Capturar peso de la báscula (${scaleWeight.toLocaleString()} kg)`}
                                            </button>
                                        )}
                                        {entryForm.errors.entry_weight && (
                                            <p className="text-xs text-red-500 mt-1">{entryForm.errors.entry_weight}</p>
                                        )}
                                    </div>

                                    <div>
                                        <Label>Observaciones</Label>
                                        <textarea
                                            className="flex min-h-[70px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                            value={entryForm.data.observations}
                                            onChange={(e) => entryForm.setData('observations', e.target.value)}
                                            placeholder="Opcional..."
                                        />
                                    </div>

                                    <div className="flex gap-2">
                                        <Button type="button" variant="outline" onClick={resetFlow}>Cancelar</Button>
                                        <Button 
                                            type="submit" 
                                            className="flex-1" 
                                            disabled={entryForm.processing || !entryForm.data.territory_id || !entryForm.data.waste_category_id || !entryForm.data.entry_weight}
                                        >
                                            <LogIn className="mr-2 h-4 w-4" />
                                            {entryForm.processing ? 'Registrando...' : 'Registrar Entrada'}
                                        </Button>
                                    </div>
                                </form>
                            )}

                            {/* === ETAPA: SALIDA === */}
                            {stage === 'exit' && openWeighing && (
                                <form onSubmit={submitExit} className="space-y-4">
                                    <div className="rounded-lg border-2 border-orange-300 bg-orange-50 p-4 dark:border-orange-800 dark:bg-orange-950">
                                        <div className="mb-2 flex items-center gap-2 text-orange-900 dark:text-orange-200">
                                            <AlertTriangle className="h-4 w-4" />
                                            <strong className="text-sm">Pesaje en curso - Ticket {openWeighing.ticket_number}</strong>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                            <div><span className="text-muted-foreground">Placa:</span> <strong className="font-mono">{openWeighing.vehicle.plate}</strong></div>
                                            <div><span className="text-muted-foreground">Categoría:</span> {openWeighing.waste_category.name}</div>
                                            <div className="flex items-center gap-1">
                                                <MapPin className="h-3 w-3 text-muted-foreground" />
                                                <span className="text-muted-foreground">Territorio:</span> {territories.find(t => t.id === (openWeighing as any).territory_id)?.territory_name || 'N/A'}
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground">Estado:</span>{' '}
                                                <Badge className={openWeighing.payment_type === 'exempt' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}>
                                                    {openWeighing.payment_type === 'exempt' ? 'Exonerado' : 'Particular'}
                                                </Badge>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-3 text-center">
                                        <div className="rounded-lg bg-muted p-3">
                                            <span className="text-xs text-muted-foreground block">Peso Bruto</span>
                                            <span className="text-xl font-bold font-mono">{openWeighing.entry_weight.toLocaleString()} kg</span>
                                            <span className="block text-xs text-muted-foreground mt-1">
                                                {new Date(openWeighing.entry_at).toLocaleTimeString()}
                                            </span>
                                        </div>
                                        <div className="rounded-lg bg-orange-50 p-3 border border-orange-200 dark:bg-orange-950 dark:border-orange-800">
                                            <span className="text-xs text-orange-600 dark:text-orange-300 block">Peso Tara (Actual)</span>
                                            <span className="text-xl font-bold font-mono text-orange-700 dark:text-orange-300">
                                                {scaleWeight !== null ? scaleWeight.toLocaleString() : '---'} kg
                                            </span>
                                            {scaleStatus === 'ok' && scaleWeight !== null && (
                                                <button
                                                    type="button"
                                                    onClick={() => exitForm.setData('exit_weight', scaleWeight.toString())}
                                                    className={`mt-1 text-xs hover:underline font-medium ${isScaleStable ? 'text-green-600' : 'text-blue-600'}`}
                                                >
                                                    {isScaleStable ? '✅ Estable' : '📥 Capturar'}
                                                </button>
                                            )}
                                        </div>
                                        <div className="rounded-lg bg-green-50 p-3 border border-green-200 dark:bg-green-950 dark:border-green-800">
                                            <span className="text-xs text-green-600 dark:text-green-300 block">Peso Neto</span>
                                            <span className="text-xl font-bold font-mono text-green-700 dark:text-green-300">
                                                {liveNetWeight !== null ? liveNetWeight.toLocaleString() : '---'} kg
                                            </span>
                                        </div>
                                    </div>

                                    <Input type="hidden" value={exitForm.data.exit_weight} />

                                    {openWeighing.payment_type !== 'exempt' && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <Label>Método de Pago</Label>
                                                <Select value={exitForm.data.payment_method} onValueChange={(v) => exitForm.setData('payment_method', v)}>
                                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Efectivo">Efectivo</SelectItem>
                                                        <SelectItem value="Transferencia">Transferencia</SelectItem>
                                                        <SelectItem value="Pago Móvil">Pago Móvil</SelectItem>
                                                        <SelectItem value="Punto de Venta">Punto de Venta</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label>Referencia (opcional)</Label>
                                                <Input
                                                    value={exitForm.data.payment_reference}
                                                    onChange={(e) => exitForm.setData('payment_reference', e.target.value)}
                                                    placeholder="Nro. de operación"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {liveNetWeight !== null && (
                                        <div className={`rounded-lg border-2 p-4 ${
                                            openWeighing.payment_type === 'exempt'
                                                ? 'border-blue-300 bg-blue-50 dark:border-blue-800 dark:bg-blue-950'
                                                : 'border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950'
                                        }`}>
                                            <h4 className="mb-2 font-semibold flex items-center gap-2">
                                                <CheckCircle2 className={`h-4 w-4 ${
                                                    openWeighing.payment_type === 'exempt' ? 'text-blue-600' : 'text-green-600'
                                                }`} />
                                                {openWeighing.payment_type === 'exempt' ? 'Pesaje Exonerado' : 'Total a Cobrar'}
                                            </h4>
                                            <div className="space-y-1 text-sm">
                                                <div className="flex justify-between">
                                                    <span>Peso Neto:</span>
                                                    <strong>{liveNetWeight.toLocaleString()} kg</strong>
                                                </div>
                                                {openWeighing.payment_type !== 'exempt' && (
                                                    <>
                                                        <div className="flex justify-between">
                                                            <span>Tarifa:</span>
                                                            <strong>${parseFloat(String(openWeighing.waste_category.tax_fee_kg_usd)).toFixed(4)} / kg</strong>
                                                        </div>
                                                        <div className="flex justify-between border-t pt-2 text-lg font-bold text-green-700 dark:text-green-300">
                                                            <span>TOTAL USD:</span>
                                                            <span>${liveAmountUsd.toFixed(2)}</span>
                                                        </div>
                                                        {liveAmountVes > 0 && (
                                                            <div className="flex justify-between text-sm text-yellow-700 dark:text-yellow-300">
                                                                <span>TOTAL Bs.:</span>
                                                                <span>Bs. {liveAmountVes.toFixed(2)}</span>
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                                {openWeighing.payment_type === 'exempt' && (
                                                    <div className="flex justify-between border-t pt-2 text-base font-bold text-blue-700 dark:text-blue-300">
                                                        <span>Monto a pagar:</span>
                                                        <span>$0.00 (Exonerado)</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex gap-2">
                                        <Button type="button" variant="outline" onClick={resetFlow}>Cancelar</Button>
                                        <Button
                                            type="submit"
                                            className={`flex-1 ${
                                                openWeighing.payment_type === 'exempt'
                                                    ? 'bg-blue-600 hover:bg-blue-700'
                                                    : 'bg-green-600 hover:bg-green-700'
                                            }`}
                                            disabled={exitForm.processing || !canSubmitExit}
                                        >
                                            <Printer className="mr-2 h-4 w-4" />
                                            {exitForm.processing 
                                                ? 'Procesando...' 
                                                : openWeighing.payment_type === 'exempt' 
                                                    ? 'Confirmar e Imprimir' 
                                                    : 'Confirmar, Pagar e Imprimir'}
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </CardContent>
                    </Card>

                    {/* Columna derecha: cámara (2/5) */}
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Camera className="h-5 w-5" />
                                Evidencia Fotográfica
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="aspect-video overflow-hidden rounded-lg bg-black">
                                {capturedPhoto ? (
                                    <img src={capturedPhoto} alt="captura" className="h-full w-full object-cover" />
                                ) : (
                                    <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
                                )}
                            </div>

                            <div className="mt-3 flex flex-wrap gap-2">
                                {!cameraActive && !capturedPhoto && (
                                    <Button onClick={startCamera} className="w-full">
                                        <Camera className="mr-2 h-4 w-4" /> Activar cámara
                                    </Button>
                                )}
                                {cameraActive && !capturedPhoto && (
                                    <>
                                        <Button onClick={() => setCapturedPhoto(capturePhotoBase64())} className="flex-1">📸 Capturar</Button>
                                        <Button variant="outline" onClick={stopCamera}>Detener</Button>
                                    </>
                                )}
                                {capturedPhoto && (
                                    <>
                                        <Button variant="outline" onClick={() => { setCapturedPhoto(null); }} className="flex-1">Recapturar</Button>
                                        <Button variant="outline" onClick={stopCamera}>Cerrar</Button>
                                    </>
                                )}
                            </div>

                            <p className="mt-3 text-xs text-muted-foreground">
                                La foto se captura automáticamente al registrar entrada y salida como evidencia.
                            </p>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* MODAL DE TICKET */}
            {showTicketModal && flash?.ticket_data && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-6 shadow-xl dark:bg-gray-900">
                        <div className="mb-4 flex items-center justify-between">
                            <h3 className="text-lg font-bold flex items-center gap-2">
                                <Printer className="h-5 w-5" />
                                Ticket Generado
                            </h3>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setShowTicketModal(false);
                                    router.reload({ only: ['flash'] });
                                }}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                        
                        <div id="printable-ticket" className="border-2 border-dashed border-gray-400 p-4 font-mono text-xs text-black">
                            <div className="text-center mb-2">
                                <h2 className="text-sm font-bold">{flash.ticket_data.company_name}</h2>
                                <p className="text-xs">RIF: {flash.ticket_data.company_rif}</p>
                            </div>
                            
                            <div className="my-2 border-t border-dashed border-gray-400"></div>
                            
                            <div className="space-y-0.5">
                                <div className="flex justify-between"><span>Ticket:</span><strong>{flash.ticket_data.ticket_number}</strong></div>
                                <div className="flex justify-between"><span>Fecha:</span><span>{flash.ticket_data.date}</span></div>
                                <div className="flex justify-between"><span>Hora ingreso:</span><span>{flash.ticket_data.entry_time}</span></div>
                                <div className="flex justify-between"><span>Hora salida:</span><span>{flash.ticket_data.exit_time}</span></div>
                            </div>
                            
                            <div className="my-2 border-t border-dashed border-gray-400"></div>
                            
                            <div className="space-y-0.5">
                                <div className="flex justify-between"><span>Placa:</span><strong className="text-base">{flash.ticket_data.plate}</strong></div>
                                <div className="flex justify-between"><span>Responsable:</span><span>{flash.ticket_data.responsible}</span></div>
                                <div className="flex justify-between"><span>Tipo vehículo:</span><span>{flash.ticket_data.vehicle_type}</span></div>
                            </div>
                            
                            <div className="my-2 border-t border-dashed border-gray-400"></div>
                            
                            <div className="flex justify-between"><span>Operador Romana:</span><span>{flash.ticket_data.operator}</span></div>
                            
                            <div className="my-2 border-t border-dashed border-gray-400"></div>
                            
                            <div className="space-y-0.5">
                                <div className="flex justify-between"><span>Tipo de carga:</span><span>{flash.ticket_data.waste_type}</span></div>
                                <div className="flex justify-between"><span>Peso entrada (bruto):</span><span>{Number(flash.ticket_data.gross_weight).toLocaleString()} kg</span></div>
                                <div className="flex justify-between"><span>Peso salida (tara):</span><span>{Number(flash.ticket_data.tare_weight).toLocaleString()} kg</span></div>
                                <div className="flex justify-between font-bold"><span>Peso a pagar (neto):</span><span>{Number(flash.ticket_data.net_weight).toLocaleString()} kg</span></div>
                            </div>
                            
                            <div className="my-2 border-t border-dashed border-gray-400"></div>
                            
                            <div className="space-y-0.5">
                                <div className="flex justify-between"><span>Tipo de pago:</span><span>{flash.ticket_data.payment_type}</span></div>
                                <div className="flex justify-between font-bold text-sm"><span>Monto en $:</span><span>${Number(flash.ticket_data.amount_usd).toFixed(2)}</span></div>
                                <div className="flex justify-between text-sm"><span>Monto en Bs:</span><span>Bs. {Number(flash.ticket_data.amount_ves).toFixed(2)}</span></div>
                            </div>
                            
                            <div className="mt-4 text-center text-xs">
                                <p className="border-t border-dashed border-gray-400 pt-2">Gracias por su preferencia</p>
                            </div>
                        </div>
                        
                        <div className="mt-4 flex gap-2">
                            <Button 
                                variant="outline" 
                                className="flex-1" 
                                onClick={() => {
                                    setShowTicketModal(false);
                                    router.reload({ only: ['flash'] });
                                }}
                            >
                                Cerrar
                            </Button>
                            <Button 
                                className="flex-1 bg-green-600 hover:bg-green-700" 
                                onClick={() => window.print()}
                            >
                                <Printer className="mr-2 h-4 w-4" />
                                Imprimir
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

WeighingsOperate.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Operar Romana', href: '/weighings/operate' },
    ],
};