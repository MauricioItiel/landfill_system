export type VehicleStatus = 'exempt' | 'private' | 'municipal' | 'inactive';
export type WeighingStatus = 'in_progress' | 'completed' | 'cancelled' | 'pending_payment' | 'paid';
export type PaymentType = 'exempt' | 'private' | 'municipal';
export type CaptureType = 'entry' | 'exit';

export interface Vehicle {
    id: number;
    plate: string;
    responsible_name: string;
    responsible_id_number?: string;
    vehicle_type: string;
    tare_weight: number;
    status: VehicleStatus;
    observations?: string;
    created_at: string;
    updated_at: string;
}

export interface WasteCategory {
    id: number;
    name: string;
    description?: string;
    examples?: string;
    tax_fee_tm_usd: number;
    tax_fee_kg_usd: number;
    is_active: boolean;
}

export interface Rate {
    id: number;
    currency: string;
    source: string;
    average_price: number;
    effective_date: string;
    last_updated_at: string;
}

export interface WeighingPhoto {
    id: number;
    weighing_id: number;
    capture_type: CaptureType;
    camera_position: 'front' | 'rear' | 'side';
    file_path: string;
    url: string;
}

export interface Weighing {
    id: number;
    ticket_number: string;
    vehicle_id: number;
    waste_category_id: number;
    rate_id?: number;
    operator_id?: number;
    entry_weight: number;
    exit_weight: number;
    net_weight: number;
    entry_at: string;
    exit_at?: string;
    payment_type: PaymentType;
    payable_weight: number;
    rate_usd_to_ves: number;
    subtotal_usd: number;
    total_amount_usd: number;
    total_amount_ves: number;
    status: WeighingStatus;
    observations?: string;
    payment_method?: string;
    payment_reference?: string;
    vehicle: Vehicle;
    waste_category: WasteCategory;
    rate?: Rate;
    operator?: { id: number; name: string; email: string };
    photos: WeighingPhoto[];
}

export interface TodaySummary {
    total_weighings: number;
    completed: number;
    pending_payment: number;
    paid: number;
    cancelled: number;
    total_tons: number;
    total_usd: number;
    total_ves: number;
}