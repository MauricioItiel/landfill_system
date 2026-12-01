// resources/js/echo.tsx
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

// 1. Declaramos las propiedades globalmente para que TypeScript no rompa la compilación
declare global {
    interface Window {
        Pusher: any;
        Echo: any;
    }
}

if (typeof window !== 'undefined') {
window.Pusher = Pusher;

    // 2. Inicializamos Laravel Echo con los puertos e instrucciones correctas para Reverb
    window.Echo = new Echo({
        broadcaster: 'reverb',
        key: import.meta.env.VITE_REVERB_APP_KEY,
        wsHost: import.meta.env.VITE_REVERB_HOST,
        // Forzamos a que si viene un puerto en el .env (como el 8080) lo use, de lo contrario use 8080 por defecto para Reverb local
        wsPort: import.meta.env.VITE_REVERB_PORT ? Number(import.meta.env.VITE_REVERB_PORT) : 8080,
        wssPort: import.meta.env.VITE_REVERB_PORT ? Number(import.meta.env.VITE_REVERB_PORT) : 8080,
        forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'http') === 'https',
        enabledTransports: ['ws', 'wss'],
        disableStats: true,
        // Endpoint automático donde Laravel valida las sesiones de Canales Privados
        authEndpoint: '/broadcasting/auth',
    });
}