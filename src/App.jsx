import { useRoute } from './lib/router.js'
import { useDevice } from './lib/device.js'
import DevicePicker, { DeviceSwitch } from './components/DevicePicker.jsx'
import Home from './screens/Home.jsx'
import HostSetup from './screens/HostSetup.jsx'
import Host from './screens/Host.jsx'
import Join from './screens/Join.jsx'
import Player from './screens/Player.jsx'
import Audience from './screens/Audience.jsx'
import Script from './screens/Script.jsx'
import Certificates from './screens/Certificates.jsx'
import Report from './screens/Report.jsx'
import ArcadeHost from './arcade/ArcadeHost.jsx'
import ArcadePlayer from './arcade/ArcadePlayer.jsx'

function Screen({ page, code }) {
  if (page === 'host') return code ? <Host code={code} /> : <HostSetup />
  if (page === 'join') return <Join code={code} />
  if (page === 'play' && code) return <Player code={code} />
  if (page === 'watch') return <Audience code={code} />
  if (page === 'script') return <Script caseId={code ? code.toLowerCase() : null} />
  return <Home />
}

export default function App() {
  const route = useRoute()
  const [page, code] = route
  const device = useDevice()
  if (page === 'script') return <Script caseId={code ? code.toLowerCase() : null} />
  if (page === 'certificates') return <Certificates />
  if (page === 'report') return <Report />
  if (page === 'arcade' && route[2]) {
    const c = route[2].toUpperCase()
    return (
      <>
        {route[1] === 'host' ? <ArcadeHost code={c} /> : <ArcadePlayer code={c} />}
        {!device && <DevicePicker />}
      </>
    )
  }
  return (
    <>
      <Screen page={page} code={code ? code.toUpperCase() : null} />
      {device && <DeviceSwitch device={device} />}
      {!device && <DevicePicker />}
    </>
  )
}
