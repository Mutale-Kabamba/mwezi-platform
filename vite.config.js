import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.jsx'],
            refresh: true,
        }),
        react(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'resources/js'),
        },
    },
    build: {
        target: 'es2020',
        cssCodeSplit: true,
        rollupOptions: {
            maxParallelFileOps: 4,
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/scheduler')) {
                        return 'vendor-react';
                    }
                    if (id.includes('node_modules/@inertiajs') || id.includes('node_modules/axios')) {
                        return 'vendor-inertia';
                    }
                    if (id.includes('node_modules/leaflet')) {
                        return 'vendor-leaflet';
                    }
                    if (id.includes('node_modules/lucide-react')) {
                        return 'vendor-icons';
                    }
                },
            },
        },
    },
});
