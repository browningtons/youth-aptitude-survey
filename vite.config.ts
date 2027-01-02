import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ command }) => ({
  base: '/youth-aptitude-survey/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // jsPDF dynamically imports canvg and dompurify only for doc.svg()/doc.html(),
      // which src/utils/pdf.ts never calls. (html2canvas IS used by src/utils/download.ts.)
      ...(command === 'build'
        ? {
            canvg: path.resolve(__dirname, './src/utils/emptyOptionalDep.ts'),
            dompurify: path.resolve(__dirname, './src/utils/emptyOptionalDep.ts'),
          }
        : {}),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
            {
              name: 'recharts-vendor',
              test: /[\\/]node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor)[\\/]/,
            },
          ],
        },
      },
    },
  },
}))
