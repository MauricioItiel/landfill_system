<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Ticket {{ $weighing->ticket_number }}</title>
    <style>
        @page {
            size: 58mm auto;
            margin: 0 4mm;
        }
        
        * { 
            margin: 0; 
            padding: 0;
            box-sizing: border-box;
            /* Forzar impresión en negro puro */
            color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }
        
        html {
            width: 58mm;
        }
        
        /* ✅ TODO EL TEXTO EN NEGRITA POR DEFECTO */
        body {
            font-family: 'Courier New', 'Lucida Console', monospace;
            font-size: 11px;
            font-weight: bold; /* ← TODA la base en negrita */
            line-height: 1.3;
            width: 50mm;
            margin: 0 auto;
            padding: 2mm 1mm;
            color: #000;
            background: #fff;
            text-rendering: optimizeLegibility;
            -webkit-font-smoothing: antialiased;
            -webkit-text-stroke: 0.2px black; /* Simula más tinta */
        }
        
        /* Tabla con negrita forzada en todas las celdas */
        table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
        }
        
        table td {
            padding: 0.4mm 0;
            vertical-align: top;
            word-wrap: break-word;
            overflow-wrap: break-word;
            font-weight: bold; /* ← Negrita en todo */
            color: #000;
        }
        
        table td.label {
            width: 55%;
            text-align: left;
            font-weight: bold; /* ← Labels también en negrita */
            padding-right: 1mm;
        }
        
        /* ✅ Valores con negrita EXTRA (black 900) */
        table td.value {
            width: 45%;
            text-align: right;
            font-weight: 900; /* ← Extra bold */
            padding-left: 1mm;
            color: #000;
        }
        
        /* Header con negrita intensa */
        .header {
            text-align: center;
            margin-bottom: 1.5mm;
            padding-bottom: 1mm;
        }
        
        .company-name {
            font-size: 13px;
            font-weight: 900; /* ← Extra bold */
            letter-spacing: 0.5px;
            line-height: 1.2;
            color: #000;
        }
        
        .company-rif {
            font-size: 10px;
            font-weight: bold;
            margin-top: 0.5mm;
            color: #000;
        }
        
        /* Ticket number con borde grueso */
        .ticket-box {
            text-align: center;
            font-size: 13px;
            font-weight: 900;
            padding: 1.5mm;
            margin: 1mm 0;
            border: 2px solid #000; /* ← Borde más grueso */
            letter-spacing: 1px;
            color: #000;
        }
        
        /* Separadores más gruesos */
        .divider {
            border-top: 1px dashed #000;
            margin: 1.5mm 0;
            height: 0;
        }
        
        .divider-solid {
            border-top: 2px solid #000; /* ← Más grueso */
            margin: 1.5mm 0;
        }
        
        /* Section titles en negrita intensa */
        .section-title {
            font-weight: 900;
            font-size: 11px;
            text-transform: uppercase;
            text-align: center;
            margin: 1.5mm 0 1mm 0;
            letter-spacing: 0.5px;
            color: #000;
        }
        
        /* ✅ Totales SIN fondo gris (en térmica se ve claro) */
        .totals-box {
            border: 2px solid #000; /* ← Borde grueso */
            padding: 1.5mm;
            margin-top: 1.5mm;
            background: #fff; /* ← Blanco puro, sin gris */
        }
        
        .total-row td {
            padding: 0.5mm 0;
            font-weight: bold;
        }
        
        /* ✅ Totales grandes con negrita extra */
        .total-row.grand td {
            font-size: 13px;
            font-weight: 900; /* ← Extra bold */
            padding-top: 1mm;
            border-top: 2px solid #000;
            color: #000;
        }
        
        .total-row.grand td.value {
            font-size: 14px;
            font-weight: 900;
        }
        
        /* ✅ Aviso exonerado sin fondo (térmica no imprime gris bien) */
        .exempt-box {
            text-align: center;
            padding: 2mm 1mm;
            margin: 2mm 0;
            border: 2px solid #000; /* ← Borde grueso */
            background: #fff; /* ← Blanco puro */
            font-weight: 900;
            font-size: 12px;
            color: #000;
        }
        
        /* Footer en negrita */
        .footer {
            text-align: center;
            margin-top: 2mm;
            padding-top: 1.5mm;
            border-top: 1px dashed #000;
            font-size: 9px;
            font-weight: bold;
            line-height: 1.3;
            color: #000;
        }
        
        /* Peso neto con negrita intensa */
        .net-weight-row td {
            font-size: 12px;
            font-weight: 900;
            padding-top: 0.5mm;
            color: #000;
        }
        
        /* Placa con negrita extra */
        .plate-row td.value {
            font-size: 13px;
            font-weight: 900;
        }
        
        @media print {
            html, body {
                width: 58mm;
                margin: 0;
                padding: 0;
            }
            
            body {
                width: 50mm;
                margin: 0 auto;
                padding: 1mm;
            }
            
            .no-print {
                display: none !important;
            }
            
            /* Forzar impresión en negro puro en todos los elementos */
            * {
                color: #000 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                color-adjust: exact !important;
            }
            
            @page {
                margin: 0 4mm;
            }
        }
        
        .print-btn {
            display: block;
            width: 100%;
            padding: 8px;
            margin-top: 5mm;
            font-size: 14px;
            font-weight: bold;
            background: #000;
            color: #fff;
            border: none;
            cursor: pointer;
            text-align: center;
        }
    </style>
</head>
<body>
    {{-- HEADER DE EMPRESA --}}
    <div class="header">
        <div class="company-name">CORPORACIÓN DE RECICLAJE</div>
        <div class="company-name">LA GUAIRA</div>
        <div class="company-rif">RIF: J-40514984-0</div>
    </div>

    {{-- TICKET NUMBER DESTACADO --}}
    <div class="ticket-box">{{ $weighing->ticket_number }}</div>

    <div class="divider"></div>

    {{-- FECHAS Y HORAS --}}
    <table>
        <tr>
            <td class="label">Fecha:</td>
            <td class="value">{{ $weighing->exit_at?->format('d/m/Y') ?? now()->format('d/m/Y') }}</td>
        </tr>
        <tr>
            <td class="label">Hora ingreso:</td>
            <td class="value">{{ $weighing->entry_at->format('H:i:s') }}</td>
        </tr>
        <tr>
            <td class="label">Hora salida:</td>
            <td class="value">{{ $weighing->exit_at?->format('H:i:s') ?? 'N/A' }}</td>
        </tr>
    </table>

    <div class="divider"></div>

    {{-- DATOS DEL VEHÍCULO --}}
    <table>
        <tr class="plate-row">
            <td class="label">Placa:</td>
            <td class="value">{{ $weighing->vehicle->plate }}</td>
        </tr>
        <tr>
            <td class="label">Responsable:</td>
            <td class="value">{{ $weighing->vehicle->responsible_name }}</td>
        </tr>
        <tr>
            <td class="label">Tipo vehículo:</td>
            <td class="value">{{ $weighing->vehicle->vehicle_type }}</td>
        </tr>
    </table>

    <div class="divider"></div>

    {{-- OPERADOR Y TERRITORIO --}}
    <table>
        <tr>
            <td class="label">Operador:</td>
            <td class="value">{{ $weighing->operator?->name ?? 'N/A' }}</td>
        </tr>
        <tr>
            <td class="label">Territorio:</td>
            <td class="value">{{ $weighing->territory?->territory_name ?? 'N/A' }}</td>
        </tr>
    </table>

    <div class="divider-solid"></div>

    {{-- DETALLES DE CARGA --}}
    <div class="section-title">DETALLES DE CARGA</div>
    <table>
        <tr>
            <td class="label">Tipo:</td>
            <td class="value">{{ $weighing->wasteCategory->name }}</td>
        </tr>
        <tr>
            <td class="label">P. bruto:</td>
            <td class="value">{{ number_format($weighing->entry_weight) }} kg</td>
        </tr>
        <tr>
            <td class="label">P. tara:</td>
            <td class="value">{{ number_format($weighing->exit_weight ?? 0) }} kg</td>
        </tr>
        <tr class="net-weight-row">
            <td class="label">PESO NETO:</td>
            <td class="value">{{ number_format($weighing->net_weight ?? 0) }} kg</td>
        </tr>
    </table>

    <div class="divider-solid"></div>

    {{-- PAGO O EXONERADO --}}
    @if($weighing->payment_type === 'exempt')
        <div class="exempt-box">
            VEHÍCULO EXONERADO<br>
            SIN CARGO - $0.00
        </div>
    @else
        <div class="section-title">PAGO</div>
        <table>
            <tr>
                <td class="label">Tipo:</td>
                <td class="value">Particular</td>
            </tr>
            <tr>
                <td class="label">Tarifa:</td>
                <td class="value">${{ number_format($weighing->wasteCategory->tax_fee_kg_usd, 4) }}/kg</td>
            </tr>
        </table>
        
        <div class="totals-box">
            <table>
                <tr class="total-row grand">
                    <td class="label">TOTAL $:</td>
                    <td class="value">${{ number_format($weighing->total_amount_usd, 2) }}</td>
                </tr>
                <tr class="total-row grand">
                    <td class="label">TOTAL Bs:</td>
                    <td class="value">{{ number_format($weighing->total_amount_ves, 2) }}</td>
                </tr>
            </table>
        </div>
    @endif

    {{-- MÉTODO DE PAGO (si aplica) --}}
    @if($weighing->payment_method && $weighing->payment_type !== 'exempt')
        <div class="divider"></div>
        <table>
            <tr>
                <td class="label">Método:</td>
                <td class="value">{{ $weighing->payment_method }}</td>
            </tr>
            @if($weighing->payment_reference)
                <tr>
                    <td class="label">Referencia:</td>
                    <td class="value">{{ $weighing->payment_reference }}</td>
                </tr>
            @endif
        </table>
    @endif

    {{-- FOOTER --}}
    <div class="footer">
        <p>Comprobante de pesaje</p>
    </div>

    {{-- Botón manual (oculto al imprimir) --}}
    <div class="no-print">
        <button class="print-btn" onclick="window.print()">
            🖨️ IMPRIMIR TICKET
        </button>
    </div>

    {{-- Auto-impresión al cargar --}}
    <script>
        window.addEventListener('load', function() {
            setTimeout(function() {
                window.print();
            }, 500);
        });
    </script>
</body>
</html>