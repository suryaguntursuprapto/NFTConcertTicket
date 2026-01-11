import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    server: {
        port: 3000,
        headers: {
            // Allow eval for web3/ethers.js in development
            'Content-Security-Policy': "script-src 'self' 'unsafe-eval' 'unsafe-inline'; default-src 'self'; connect-src 'self' http://localhost:* https://*.infura.io https://*.publicnode.com https://*.pinata.cloud wss://*; img-src 'self' data: https://*.pinata.cloud https://gateway.pinata.cloud; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com;"
        },
        proxy: {
            '/api': {
                target: 'http://localhost:3001',
                changeOrigin: true
            }
        }
    }
})
