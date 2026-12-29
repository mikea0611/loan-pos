import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import WorkspaceEntry from './WorkspaceEntry'
import './index.css'

const localDatabaseMode = import.meta.env.MODE === 'local-db'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceEntry localDatabaseMode={localDatabaseMode} />
  </StrictMode>,
)
