import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  // StrictMode tidak dipakai: label <Html> drei memicu peringatan unmount ganda di mode dev React 19
  <App />,
)
