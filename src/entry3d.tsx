import { createRoot } from 'react-dom/client'
import App from './ui2/App'

const container = document.getElementById('root')
if (!container) throw new Error('3D entry: #root container missing')

createRoot(container).render(<App />)
