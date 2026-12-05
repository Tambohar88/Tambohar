import { Header } from './Header'
import { Sidebar } from './Sidebar'
import { CameraToolbar } from './CameraToolbar'
import { InfoPanel } from './InfoPanel'
import { SettingsPanel } from './SettingsPanel'
import { Toast } from './Toast'
import { ProjectManager } from '../../pm/ui/ProjectManager'
import { WorkDock } from './WorkDock'

/**
 * STEP 6: dashboard futuristik di atas scene 3D.
 * Header (logo, status sistem, area aktif, jam, audio, pengaturan) · Sidebar ruangan ·
 * Panel detail · Toolbar kamera · Pengaturan · Notifikasi.
 * Layout responsif: desktop / tablet (rail) / iPhone (tab bar bawah + bottom sheet).
 */
export function Hud() {
  return (
    <>
      <Header />
      <Sidebar />
      <InfoPanel />
      <CameraToolbar />
      <Toast />
      <WorkDock />
      <SettingsPanel />
      {/* STEP 7 */}
      <ProjectManager />
    </>
  )
}
