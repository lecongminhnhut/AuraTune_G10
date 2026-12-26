import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { AuraIconMaterials } from './components/icons/AuraIcon.jsx'
import './styles/index.css'
import './styles/visuals.css'
import './styles/artwork.css'
import './styles/filters.css'
import './styles/discovery.css'
import './styles/cinematic.css'
import './styles/icons.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuraIconMaterials />
    <App />
  </React.StrictMode>,
)
