import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { baiduPlantProxyPlugin } from './server/baiduPlantProxy.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiKey = (env.BAIDU_API_KEY || '').trim()
  const secretKey = (env.BAIDU_SECRET_KEY || '').trim()

  if (!apiKey || !secretKey) {
    console.warn(
      '[saber-garden] No BAIDU_API_KEY / BAIDU_SECRET_KEY — identify will use local color matching',
    )
  } else {
    console.info('[saber-garden] Baidu plant proxy enabled at POST /api/identify')
  }

  return {
    plugins: [react(), baiduPlantProxyPlugin(apiKey || undefined, secretKey || undefined)],
  }
})
