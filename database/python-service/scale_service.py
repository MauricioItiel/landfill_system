import os
import re
import time
import serial
import serial.tools.list_ports
import requests
from typing import Optional

# ==========================================
# CONFIGURACIÓN
# ==========================================
COM_PORT = os.getenv("SCALE_COM_PORT", "COM3")
BAUD_RATE = int(os.getenv("SCALE_BAUD_RATE", "9600"))
BYTESIZE = int(os.getenv("SCALE_BYTESIZE", "8"))
PARITY = os.getenv("SCALE_PARITY", "N")
STOPBITS = int(os.getenv("SCALE_STOPBITS", "1"))

# URL de la API de Laravel (vía Cloudflare Tunnel)
LARAVEL_API_URL = os.getenv("LARAVEL_API_URL", "https://mi-dominio.com/api/scale/push")
SCALE_API_TOKEN = os.getenv("SCALE_API_TOKEN", "t1iwnynk712elmimvtmrnfxwjcio1kqpwddpmhuw26")

# Intervalo de envío a Laravel (segundos)
PUSH_INTERVAL = 1.0

# ==========================================
# PARSEO DE PESO (Universal)
# ==========================================
def parse_weight(raw_data: str) -> Optional[float]:
    raw_data = raw_data.strip()
    if not raw_data:
        return None

    # Patrón Toledo/Mettler: "ST,GS,+001234.5,kg"
    smart_match = re.search(r'GS,([+-])(\d+\.\d+)', raw_data)
    if smart_match:
        sign = -1 if smart_match.group(1) == '-' else 1
        return sign * float(smart_match.group(2))

    # Fallback genérico
    generic_match = re.search(r'[-+]?\d*\.\d+|\d+', raw_data)
    if generic_match:
        return float(generic_match.group(0))

    return None

# ==========================================
# ENVÍO A LARAVEL
# ==========================================
def push_to_laravel(weight_kg: float, is_connected: bool, raw_data: str):
    """Envía el peso actual a la API de Laravel."""
    try:
        payload = {
            "weight_kg": weight_kg,
            "is_connected": is_connected,
            "raw_data": raw_data,
            "port": COM_PORT,
            "token": SCALE_API_TOKEN,
        }
        response = requests.post(LARAVEL_API_URL, json=payload, timeout=3)
        if response.status_code != 200:
            print(f"⚠️  Error al enviar a Laravel: {response.status_code} - {response.text}")
    except requests.exceptions.RequestException as e:
        print(f"❌ No se pudo conectar con Laravel: {e}")

# ==========================================
# BUCLE PRINCIPAL
# ==========================================
def main():
    print(f"🚀 Iniciando servicio de báscula")
    print(f"🔌 Puerto: {COM_PORT} | Baud: {BAUD_RATE}")
    print(f"🌐 Enviando a: {LARAVEL_API_URL}")
    print(f"⏱️  Intervalo: cada {PUSH_INTERVAL}s\n")

    ser = None
    last_push_time = 0
    current_weight = 0.0
    last_raw_data = ""
    is_connected = False

    while True:
        try:
            # Conectar al puerto serial
            if ser is None or not ser.is_open:
                ser = serial.Serial(
                    port=COM_PORT,
                    baudrate=BAUD_RATE,
                    bytesize=BYTESIZE,
                    parity=PARITY,
                    stopbits=STOPBITS,
                    timeout=0.1
                )
                is_connected = True
                print(f"✅ Conectado a {COM_PORT}")

            # Leer datos de la báscula
            if ser.in_waiting > 0:
                raw_line = ser.readline().decode('utf-8', errors='ignore').strip()
                if raw_line:
                    last_raw_data = raw_line
                    parsed = parse_weight(raw_line)
                    if parsed is not None:
                        current_weight = parsed

            # Enviar a Laravel cada PUSH_INTERVAL segundos
            current_time = time.time()
            if current_time - last_push_time >= PUSH_INTERVAL:
                push_to_laravel(current_weight, is_connected, last_raw_data)
                last_push_time = current_time
                print(f"📤 Enviado: {current_weight} kg | Puerto: {COM_PORT}")

            time.sleep(0.05)

        except serial.SerialException as e:
            is_connected = False
            print(f"❌ Error de puerto: {e}. Reintentando en 2s...")
            if ser and ser.is_open:
                ser.close()
            ser = None
            push_to_laravel(0, False, f"Error: {e}")
            time.sleep(2.0)

        except KeyboardInterrupt:
            print("\n🛑 Deteniendo servicio...")
            if ser and ser.is_open:
                ser.close()
            break

        except Exception as e:
            print(f"❌ Error inesperado: {e}")
            time.sleep(1.0)

if __name__ == "__main__":
    main()