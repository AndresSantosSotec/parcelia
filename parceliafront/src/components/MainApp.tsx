import { lazy, Suspense, useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { navigation } from '@/lib/navigation'
const ClientesModule = lazy(() => import('./modules/clientes/ClientesModule').then((m) => ({ default: m.ClientesModule })))
const SimuladorModule = lazy(() => import('./modules/simulador/SimuladorModule').then((m) => ({ default: m.SimuladorModule })))
const VentasModule = lazy(() => import('./modules/ventas/VentasModule').then((m) => ({ default: m.VentasModule })))
const CreditosModule = lazy(() => import('./modules/creditos/CreditosModule').then((m) => ({ default: m.CreditosModule })))
const CajaModule = lazy(() => import('./modules/caja/CajaModule').then((m) => ({ default: m.CajaModule })))
const CobrosModule = lazy(() => import('./modules/cobros/CobrosModule').then((m) => ({ default: m.CobrosModule })))
const ReportesModule = lazy(() => import('./modules/reportes/ReportesModule').then((m) => ({ default: m.ReportesModule })))
const PrendasModule = lazy(() => import('./modules/prendas/PrendasModule').then((m) => ({ default: m.PrendasModule })))
const HistorialModule = lazy(() => import('./modules/historial/HistorialModule').then((m) => ({ default: m.HistorialModule })))
const UsuariosModule = lazy(() => import('./modules/usuarios/UsuariosModule').then((m) => ({ default: m.UsuariosModule })))
const SucursalesModule = lazy(() => import('./modules/sucursales/SucursalesModule').then((m) => ({ default: m.SucursalesModule })))
const CategoriasProductosModule = lazy(() => import('./modules/categorias/CategoriasProductosModule').then((m) => ({ default: m.CategoriasProductosModule })))
const PlanesInteresModule = lazy(() => import('./modules/planes-interes/PlanesInteresModule').then((m) => ({ default: m.PlanesInteresModule })))
const CatalogoGastos = lazy(() => import('./modules/gastos/CatalogoGastos').then((m) => ({ default: m.CatalogoGastos })))
const CotizacionesModule = lazy(() => import('./modules/cotizaciones/CotizacionesModule').then((m) => ({ default: m.CotizacionesModule })))
const BovedaModule = lazy(() => import('./modules/boveda/BovedaModule').then((m) => ({ default: m.BovedaModule })))
const ComprasModule = lazy(() => import('./modules/compras/ComprasModule').then((m) => ({ default: m.ComprasModule })))
const RematesModule = lazy(() => import('./modules/remates/RematesModule').then((m) => ({ default: m.RematesModule })))
const AuditoriaModule = lazy(() => import('./modules/auditoria/AuditoriaModule').then((m) => ({ default: m.AuditoriaModule })))
const ReciboModule = lazy(() => import('./modules/recibo/ReciboModule').then((m) => ({ default: m.ReciboModule })))
const ProfileModule = lazy(() => import('./modules/profile/ProfileModule').then((m) => ({ default: m.ProfileModule })))
const MigracionModule = lazy(() => import('./modules/migracion/MigracionModule').then((m) => ({ default: m.MigracionModule })))
const ContabilidadModule = lazy(() => import('./modules/contabilidad/ContabilidadModule').then((m) => ({ default: m.ContabilidadModule })))
const OtrosGastosModule = lazy(() => import('./modules/otros-gastos/OtrosGastosModule').then((m) => ({ default: m.OtrosGastosModule })))
const TransferenciasModule = lazy(() => import('./modules/transferencias/TransferenciasModule').then((m) => ({ default: m.TransferenciasModule })))
const PersonalizacionModule = lazy(() => import('./modules/personalizacion/PersonalizacionModule').then((m) => ({ default: m.PersonalizacionModule })))
const FincasModule = lazy(() => import('./modules/fincas/FincasModule').then((m) => ({ default: m.FincasModule })))
const FinancistasModule = lazy(() => import('./modules/desarrolladora/FinancistasModule').then((m) => ({ default: m.FinancistasModule })))
const ComisionistasModule = lazy(() => import('./modules/desarrolladora/ComisionistasModule').then((m) => ({ default: m.ComisionistasModule })))
const NegociacionesModule = lazy(() => import('./modules/negociaciones/NegociacionesModule').then((m) => ({ default: m.NegociacionesModule })))
const PlanoLotesModule = lazy(() => import('./modules/lotificacion/PlanoLotesModule').then((m) => ({ default: m.PlanoLotesModule })))
const ProspectosModule = lazy(() => import('./modules/prospectos/ProspectosModule').then((m) => ({ default: m.ProspectosModule })))
const CatalogoPublicoModule = lazy(() => import('./modules/catalogo/CatalogoPublicoModule').then((m) => ({ default: m.CatalogoPublicoModule })))
const TasasInmobiliariasModule = lazy(() => import('./modules/tasas/TasasInmobiliariasModule').then((m) => ({ default: m.TasasInmobiliariasModule })))
import { useEmpresaConfig, resolveLogoUrl } from '@/hooks/useEmpresaConfig'
import { ChatbotHelper } from './ChatbotHelper'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Package, Wallet, Receipt, ChartBar, UserCircle, ClockCounterClockwise, CreditCard as CreditCardIcon, List, SignOut, Moon, Sun, Monitor, Lock, Storefront, Users, CurrencyDollar, Warning, PaintBrush, Handshake, TreeStructure, Chats, Compass, ShareNetwork, TrendUp, TrendDown, Scales } from '@phosphor-icons/react'
import { useKV } from '@/hooks/use-kv'
import { EVENTO_NAVEGAR_MODULO } from '@/hooks/use-navigate-module'
import { Cliente, Credito } from '@/lib/types'
import { MoneyDisplay } from './MoneyDisplay'
import { StatusBadge } from './StatusBadge'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useResponsive } from '@/hooks/use-mobile'
import { useTheme } from '@/hooks/use-theme'
import { StatCard, ResponsiveGrid } from '@/components/shared'
import { usePermissions, Modulo, Permiso } from '@/hooks/use-permissions'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import { api, sucursalService, dashboardService, DashboardData, authService } from '@/lib/api'
import { isModuloOcultoEnOperacion } from '@/lib/empenos'

interface UserSession {
  username: string
  role: string
  loginTime: number
  userData?: {
    id: string
    nombre: string
    username: string
    email: string
    rol: string
    activo: boolean
    permisos: Permiso[]
    foto_url?: string
  }
}

interface MainAppProps {
  userSession: UserSession
  onLogout: () => void
  /** Llamar tras actualizar permisos del usuario en sesión (refresca userData desde API). */
  onSessionUserRefresh?: () => Promise<void>
}

export function MainApp({ userSession, onLogout, onSessionUserRefresh }: MainAppProps) {
  const [moduloActivo, setModuloActivo] = useState('dashboard')
  const [clientes] = useKV<Cliente[]>('clientes', [])
  const [creditos] = useKV<Credito[]>('creditos', [])
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [instalacion, setInstalacion] = useState<any>(null)
  const [sidebarColapsado, setSidebarColapsado] = useKV<boolean>('sidebar-colapsado', false)
  const [sucursalActiva, setSucursalActiva] = useKV<string | null>('sucursal-activa', null)
  const [sucursales, setSucursales] = useState<Array<{ id: string; codigo: string; nombre: string }>>([])
  const [cargandoSucursales, setCargandoSucursales] = useState(false)
  const [cambiandoSucursal, setCambiandoSucursal] = useState(false)
  const [refrescarSucursales, setRefrescarSucursales] = useKV<number>('refrescar-sucursales-trigger', 0)
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [cargandoDashboard, setCargandoDashboard] = useState(true)
  const [avisoInstalacion, setAvisoInstalacion] = useState(() => localStorage.getItem('kv:ocultar-instalacion') !== '1')
  const atajoAplicado = useRef(false)
  const { isDesktop } = useResponsive()
  const { theme, setTheme } = useTheme()
  const { config: empresaConfig } = useEmpresaConfig()
  const [logoError, setLogoError] = useState(false)

  useEffect(() => {
    setLogoError(false)
  }, [empresaConfig.logoUrl])

  // Cargar sucursales activas al montar Y cuando cambie el trigger
  useEffect(() => {
    sucursalService.getActivas()
      .then(response => {
        if (response.success && response.data) {
          setSucursales(response.data)
        }
      })
      .catch(error => {
        console.error('Error cargando sucursales:', error)
      })
  }, [refrescarSucursales]) // ✅ Se recarga cuando cambia el trigger

  // Cargar datos del dashboard desde el backend
  useEffect(() => {
    const cargarDashboard = async () => {
      setCargandoDashboard(true)
      try {
        const response = await dashboardService.getEstadisticas()
        if (response.success && response.data) {
          setDashboardData(response.data)
        }
      } catch (error) {
        console.error('Error cargando dashboard:', error)
        toast.error('Error al cargar estadísticas del dashboard')
      } finally {
        setCargandoDashboard(false)
      }
    }

    cargarDashboard()
  }, [])

  // Usar el hook de permisos
  const userWithPermissions = useMemo(() => {
    if (userSession.userData) {
      return userSession.userData
    }
    // Fallback para compatibilidad con sesiones existentes
    return {
      id: '',
      nombre: userSession.username,
      username: userSession.username,
      email: '',
      rol: userSession.role.toLowerCase() === 'superadmin' || userSession.role.toLowerCase() === 'soporte' ? 'superadmin' :
        userSession.role.toLowerCase() === 'administrador' ? 'administrador' :
          userSession.role.toLowerCase() === 'cajero' ? 'cajero' :
            userSession.role.toLowerCase() === 'tasador' ? 'tasador' :
              userSession.role.toLowerCase() === 'vendedor' ? 'vendedor' :
                userSession.role.toLowerCase() === 'supervisor' ? 'supervisor' : 'cajero',
      activo: true,
      permisos: [] as Permiso[],
    }
  }, [userSession])

  const { hasModuleAccess, accessibleModules } = usePermissions(userWithPermissions)

  const esSuperAdmin =
    userWithPermissions.rol === 'superadmin' ||
    userSession.role === 'superadmin' ||
    userSession.role?.toLowerCase() === 'soporte' ||
    userSession.userData?.rol === 'superadmin'

  const esModuloSoloSoporte = (modulo: string) =>
    modulo === 'auditoria' ||
    modulo === 'migracion' ||
    modulo === 'prospectos' ||
    modulo === 'catalogo'

  const puedeVerWebExterna = esSuperAdmin && hasModuleAccess('catalogo')

  const creditosActivos = (creditos || []).filter(c => c.estado === 'activo')
  const creditosVencidos = (creditos || []).filter(c => c.estado === 'vencido')

  const totalPrestado = creditosActivos.reduce((sum, c) => sum + c.montoPrestado, 0)
  const totalSaldo = creditosActivos.reduce((sum, c) => sum + c.saldoActual, 0)

  const tieneAccesoModulo = useCallback((modulo: string) => {
    if (modulo === 'dashboard') return true
    if (modulo === 'reportes') {
      return hasModuleAccess('reportes') || hasModuleAccess('reportes_inmobiliarios')
    }
    if (modulo === 'fincas') {
      return hasModuleAccess('fincas') || hasModuleAccess('lotes')
    }
    if (modulo === 'caja') {
      return hasModuleAccess('caja') || hasModuleAccess('pagos_terreno') || hasModuleAccess('cobros')
    }
    return hasModuleAccess(modulo as Modulo)
  }, [hasModuleAccess])

  const handleNavegacion = useCallback((modulo: string) => {
    if (isModuloOcultoEnOperacion(modulo, esSuperAdmin)) {
      toast.error('Este módulo no está disponible en la operación actual')
      return
    }
    if (esModuloSoloSoporte(modulo) && !esSuperAdmin) {
      toast.error('Este módulo es exclusivo de soporte (superadmin)')
      return
    }
    // Verificar permiso antes de navegar
    const permitido = tieneAccesoModulo(modulo)
    if (!permitido) {
      toast.error('No tienes permiso para acceder a este módulo')
      return
    }
    setModuloActivo(modulo)
    setMenuAbierto(false)
  }, [tieneAccesoModulo, esSuperAdmin])

  // Escuchar solicitudes de navegación desde componentes hijos
  useEffect(() => {
    const alNavegar = (e: Event) => {
      const modulo = (e as CustomEvent<{ modulo: string }>).detail?.modulo
      if (modulo) handleNavegacion(modulo)
    }
    window.addEventListener(EVENTO_NAVEGAR_MODULO, alNavegar)
    return () => window.removeEventListener(EVENTO_NAVEGAR_MODULO, alNavegar)
  }, [handleNavegacion])

  // Filtrar navegación según permisos
  const filteredNavigation = useMemo(() => {
    return navigation.filter(item => {
      // El catálogo público nunca va en la barra lateral interna del ERP
      if (item.id === 'catalogo') {
        return false
      }

      const modulo = item.id as Modulo

      if (isModuloOcultoEnOperacion(item.id, esSuperAdmin)) {
        return false
      }

      if (esModuloSoloSoporte(item.id)) {
        return esSuperAdmin
      }

      return tieneAccesoModulo(modulo)
    })
  }, [tieneAccesoModulo, esSuperAdmin])

  useEffect(() => {
    const guardar = (event: Event) => {
      event.preventDefault()
      setInstalacion(event)
    }
    window.addEventListener('beforeinstallprompt', guardar)
    return () => window.removeEventListener('beforeinstallprompt', guardar)
  }, [])

  useEffect(() => {
    const esperar = window.setTimeout(() => {
      import('./modules/fincas/FincasModule')
      import('./modules/negociaciones/NegociacionesModule')
      import('./modules/caja/CajaModule')
    }, 1200)
    return () => window.clearTimeout(esperar)
  }, [])

  useEffect(() => {
    if (atajoAplicado.current) return
    const modulo = new URLSearchParams(window.location.search).get('modulo')
    if (!modulo) return
    atajoAplicado.current = true
    handleNavegacion(modulo)
  }, [handleNavegacion])

  const atajosMovil = useMemo(() => {
    const base = [
      { id: 'dashboard', label: 'Inicio', icon: ChartBar },
      { id: 'fincas', label: 'Fincas', icon: TreeStructure },
      { id: 'negociaciones', label: 'Ventas', icon: Handshake },
      { id: 'caja', label: 'Caja', icon: Wallet },
    ]
    return base.filter((item) => {
      if (item.id === 'dashboard') return true
      return hasModuleAccess(item.id as Modulo)
    })
  }, [hasModuleAccess])

  const renderModulo = () => {
    if (isModuloOcultoEnOperacion(moduloActivo, esSuperAdmin)) {
      return (
        <Card className="p-12 text-center">
          <Lock className="mx-auto mb-4 text-muted-foreground" size={64} />
          <p className="text-lg font-medium mb-2">Módulo no disponible</p>
          <p className="text-muted-foreground">La operación de empeños no está habilitada en este sistema.</p>
        </Card>
      )
    }

    if (esModuloSoloSoporte(moduloActivo) && !esSuperAdmin) {
      return (
        <Card className="p-12 text-center">
          <Lock className="mx-auto mb-4 text-muted-foreground" size={64} />
          <p className="text-lg font-medium mb-2">Acceso exclusivo de soporte</p>
          <p className="text-muted-foreground">Auditoría y herramientas de depuración son exclusivas de soporte (superadmin).</p>
        </Card>
      )
    }

    // Verificar permisos para el módulo actual
    const tieneAcceso = hasModuleAccess(moduloActivo as Modulo)
    if (moduloActivo !== 'dashboard' && !tieneAcceso) {
      return (
        <Card className="p-12 text-center">
          <Lock className="mx-auto mb-4 text-muted-foreground" size={64} />
          <p className="text-lg font-medium mb-2">Acceso Denegado</p>
          <p className="text-muted-foreground">No tienes permiso para acceder a este módulo</p>
        </Card>
      )
    }

    switch (moduloActivo) {
      case 'clientes':
        return <ClientesModule />
      case 'simulador':
        return <SimuladorModule sessionUser={userWithPermissions} />
      case 'ventas':
        return <VentasModule />
      case 'creditos':
        return <CreditosModule userId={userWithPermissions.id} sessionUser={userWithPermissions} />
      case 'prendas':
        return <PrendasModule />
      case 'caja':
        return <CajaModule userSession={userSession} />
      case 'cobros':
        return <CobrosModule />
      case 'historial':
        return <HistorialModule />
      case 'reportes':
        return <ReportesModule />
      case 'usuarios':
        return (
          <UsuariosModule
            currentSessionUserId={userSession.userData?.id}
            onPermisosSavedForCurrentUser={onSessionUserRefresh}
          />
        )
      case 'sucursales':
        return <SucursalesModule />
      case 'categorias_productos':
        return <CategoriasProductosModule />
      case 'planes_interes':
        return <PlanesInteresModule />
      case 'gastos':
        return <CatalogoGastos />
      case 'otros_gastos':
        return <OtrosGastosModule userSession={userSession} />
      case 'cotizaciones':
        return <CotizacionesModule />
      case 'boveda':
        return <BovedaModule sessionUser={userWithPermissions} />
      case 'compras':
        return <ComprasModule />
      case 'remates':
        return <RematesModule />
      case 'transferencias':
        return <TransferenciasModule />
      case 'recibos':
        return <ReciboModule />
      case 'auditoria':
        return <AuditoriaModule />
      case 'migracion':
        return <MigracionModule user={userWithPermissions} />
      case 'contabilidad':
        return <ContabilidadModule />
      case 'fincas':
        return <FincasModule userSession={userSession} />
      case 'compra_fincas':
        return <FincasModule userSession={userSession} abrirCompra />
      case 'lotes':
        return <PlanoLotesModule sessionUser={userWithPermissions} />
      case 'catalogo':
        return <CatalogoPublicoModule />
      case 'prospectos':
        return <ProspectosModule userSession={userSession} />
      case 'financistas':
        return <FinancistasModule userSession={userSession} />
      case 'comisionistas':
        return <ComisionistasModule userSession={userSession} />
      case 'negociaciones':
        return <NegociacionesModule userSession={userSession} />
      case 'tasas_inmobiliarias':
        return <TasasInmobiliariasModule />
      case 'personalizacion':
        return <PersonalizacionModule />
      case 'perfil':
        return <ProfileModule user={{
          id: userSession.userData?.id || '',
          nombre: userSession.userData?.nombre || userSession.username,
          username: userSession.userData?.username || userSession.username,
          email: userSession.userData?.email || '',
          rol: userSession.userData?.rol || userSession.role,
          activo: userSession.userData?.activo ?? true,
          foto_url: userSession.userData?.foto_url
        }} />
      default:
        return <Dashboard
          totalPrestado={dashboardData?.total_prestado ?? 0}
          totalSaldo={dashboardData?.total_saldo ?? 0}
          totalRecuperado={dashboardData?.total_recuperado ?? 0}
          prendasEnInventario={dashboardData?.prendas_en_inventario ?? 0}
          lotesDisponibles={dashboardData?.lotes_disponibles ?? 0}
          lotesReservados={dashboardData?.lotes_reservados ?? 0}
          lotesVendidos={dashboardData?.lotes_vendidos ?? 0}
          totalIngresos={dashboardData?.total_ingresos ?? 0}
          totalEgresos={dashboardData?.total_egresos ?? 0}
          saldoNeto={dashboardData?.saldo_neto ?? 0}
          resumenIngresos={dashboardData?.resumen_ingresos}
          resumenEgresos={dashboardData?.resumen_egresos}
          cargando={cargandoDashboard}
          modoBienvenida={Boolean(dashboardData?.modo_bienvenida)}
          mensajeBienvenida={dashboardData?.mensaje_bienvenida}
        />
    }
  }

  const handleLogout = () => {
    toast.success('Sesión cerrada correctamente')
    onLogout()
  }

  const handleCambiarSucursal = async (sucursalId: string | null) => {
    const rol = userSession.role || userSession.userData?.rol
    const puedeRotarSucursales = rol === 'superadmin'

    if (!puedeRotarSucursales) {
      toast.error('No tienes permisos para cambiar de sucursal')
      return
    }

    setCambiandoSucursal(true)
    try {
      const response = await authService.cambiarSucursal(sucursalId ? parseInt(sucursalId) : null)

      if (response.success) {
        setSucursalActiva(sucursalId)
        toast.success(`Sucursal ${sucursalId ? 'cambiada' : 'restablecida'} exitosamente`)

        // Recargar dashboard con la nueva sucursal
        const dashResponse = await dashboardService.getEstadisticas()
        if (dashResponse.success && dashResponse.data) {
          setDashboardData(dashResponse.data)
        }
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al cambiar de sucursal')
    } finally {
      setCambiandoSucursal(false)
    }
  }

  const aplicacionInstalada = window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  const esIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const mostrarAvisoInstalacion = avisoInstalacion && !aplicacionInstalada && Boolean(instalacion || esIos)

  return (
    <div className="min-h-screen bg-background">
      <header className="modern-header">
        <div className="container mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              {/* Botón de hamburguesa */}
              {!isDesktop ? (
                <Sheet open={menuAbierto} onOpenChange={setMenuAbierto}>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="icon">
                      <List size={24} />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[min(86vw,320px)] p-0 sheet-modern-content">
                    <SheetHeader className="p-4 pb-2 border-b border-border/10">
                      <SheetTitle className="text-base">Menú de Navegación</SheetTitle>
                    </SheetHeader>
                    <nav className="modern-sidebar modern-scrollbar p-2 space-y-0.5 overflow-y-auto max-h-[calc(100vh-5rem)]">
                      <button
                        className={`sidebar-nav-item ${moduloActivo === 'dashboard' ? 'active' : ''}`}
                        onClick={() => handleNavegacion('dashboard')}
                      >
                        <span className="nav-icon"><ChartBar size={20} weight={moduloActivo === 'dashboard' ? 'fill' : 'duotone'} /></span>
                        Dashboard
                      </button>
                      <div className="sidebar-separator" />
                      {filteredNavigation.map(item => {
                        const Icon = item.icon
                        return (
                          <button
                            key={item.id}
                            className={`sidebar-nav-item ${moduloActivo === item.id ? 'active' : ''}`}
                            onClick={() => handleNavegacion(item.id)}
                          >
                            <span className="nav-icon"><Icon size={20} weight={moduloActivo === item.id ? 'fill' : 'duotone'} /></span>
                            {item.label}
                          </button>
                        )
                      })}
                      {puedeVerWebExterna && (
                        <>
                          <div className="sidebar-separator my-3" />
                          <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Enlaces Públicos Externos</div>
                          <button
                            className="sidebar-nav-item text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                            onClick={() => window.open('/catalogo', '_blank')}
                          >
                            <span className="nav-icon"><Compass size={20} weight="bold" /></span>
                            Ver Catálogo Web
                          </button>
                          <button
                            className="sidebar-nav-item text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            onClick={() => window.open('/registro', '_blank')}
                          >
                            <span className="nav-icon"><ShareNetwork size={20} weight="bold" /></span>
                            Formulario Redes (Leads)
                          </button>
                        </>
                      )}
                      <div className="sidebar-separator my-3" />
                      <button
                        className="sidebar-nav-item text-destructive hover:bg-destructive/10"
                        onClick={handleLogout}
                      >
                        <span className="nav-icon"><SignOut size={20} weight="duotone" /></span>
                        Cerrar Sesión
                      </button>
                      <div className="h-10" />
                    </nav>
                  </SheetContent>
                </Sheet>
              ) : (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setSidebarColapsado(!sidebarColapsado)}
                >
                  <List size={24} />
                </Button>
              )}
              <div className="flex items-center gap-2 sm:gap-3 cursor-pointer min-w-0" onClick={() => setModuloActivo('dashboard')}>
                {empresaConfig.logoUrl && !logoError ? (
                  <div className="h-8 sm:h-10 max-w-[72px] sm:max-w-[120px] shrink-0 flex items-center justify-center p-1 rounded-xl bg-card border border-border/80 shadow-sm overflow-hidden">
                    <img
                      src={resolveLogoUrl(empresaConfig.logoUrl) || empresaConfig.logoUrl}
                      alt={empresaConfig.nombreEmpresa || 'Logo'}
                      className="max-h-full max-w-full object-contain"
                      onError={() => setLogoError(true)}
                    />
                  </div>
                ) : (
                  <div className="modern-header-logo shrink-0">
                    <Wallet className="text-white" size={22} weight="duotone" />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-foreground truncate">{empresaConfig.nombreEmpresa || 'Parcelia'}</h1>
                  <p className="text-[0.6875rem] text-muted-foreground hidden sm:block tracking-wide truncate">{empresaConfig.slogan || 'Administración y venta de terrenos'}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              {puedeVerWebExterna && (
                <>
                  {/* Acceso Rápido al Catálogo Público Web Externo */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open('/catalogo', '_blank')}
                    className="hidden sm:inline-flex items-center gap-1.5 text-xs h-8 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shadow-2xs"
                    title="Abrir Catálogo Público de Terrenos en una pestaña nueva"
                  >
                    <Compass size={15} weight="bold" />
                    <span>Catálogo Web</span>
                  </Button>

                  {/* Acceso Rápido al Formulario de Captura para Redes Sociales */}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open('/registro', '_blank')}
                    className="hidden md:inline-flex items-center gap-1.5 text-xs h-8 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 shadow-2xs"
                    title="Abrir Formulario de Captura de Leads (Redes Sociales) en pestaña nueva"
                  >
                    <ShareNetwork size={15} weight="bold" />
                    <span>Formulario Redes</span>
                  </Button>
                </>
              )}

              <Button
                variant="outline"
                size="icon"
                className="lg:hidden h-9 w-9"
                aria-label="Asistente"
                onClick={() => window.dispatchEvent(new Event('terracloud-chat'))}
              >
                <Chats size={18} />
              </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="user-avatar-btn">
                  <div className="user-avatar-icon overflow-hidden rounded-full flex items-center justify-center bg-muted">
                    {userSession.userData?.foto_url ? (
                      <img src={userSession.userData.foto_url} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <UserCircle size={20} weight="duotone" />
                    )}
                  </div>
                  <div className="text-left hidden sm:block">
                    <div className="text-sm font-semibold leading-tight">{userSession.username}</div>
                    <div className="text-[0.6875rem] text-muted-foreground">{userSession.role}</div>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl border-border/50 shadow-lg">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{userSession.username}</p>
                    <p className="text-xs text-muted-foreground">{userSession.role}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    {theme === 'dark' ? <Moon size={16} /> : theme === 'light' ? <Sun size={16} /> : <Monitor size={16} />}
                    Tema
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem onClick={() => setTheme('light')}>
                      <Sun size={16} />
                      Claro
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setTheme('dark')}>
                      <Moon size={16} />
                      Oscuro
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setTheme('system')}>
                      <Monitor size={16} />
                      Sistema
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Storefront size={16} />
                    Sucursal Activa
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    {cargandoSucursales || cambiandoSucursal ? (
                      <DropdownMenuItem disabled>
                        {cambiandoSucursal ? 'Cambiando...' : 'Cargando...'}
                      </DropdownMenuItem>
                    ) : (
                      <>
                        <DropdownMenuItem
                          onClick={() => handleCambiarSucursal(null)}
                          className={!sucursalActiva ? 'bg-accent' : ''}
                          disabled={!esSuperAdmin}
                        >
                          Todas las Sucursales
                          {!sucursalActiva && ' ✓'}
                        </DropdownMenuItem>
                        {sucursales.map((sucursal) => (
                          <DropdownMenuItem
                            key={sucursal.id}
                            onClick={() => handleCambiarSucursal(sucursal.id)}
                            className={sucursalActiva === sucursal.id ? 'bg-accent' : ''}
                            disabled={!esSuperAdmin}
                          >
                            {sucursal.codigo} - {sucursal.nombre}
                            {sucursalActiva === sucursal.id && ' ✓'}
                          </DropdownMenuItem>
                        ))}
                      </>
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                {puedeVerWebExterna && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => window.open('/catalogo', '_blank')} className="cursor-pointer gap-2">
                      <Compass size={16} weight="bold" className="text-emerald-600" />
                      <span>Ver Catálogo Web (Público)</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => window.open('/registro', '_blank')} className="cursor-pointer gap-2">
                      <ShareNetwork size={16} weight="bold" className="text-blue-600" />
                      <span>Formulario Redes (Captura)</span>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setModuloActivo('perfil')} className="cursor-pointer">
                  <UserCircle size={16} weight="duotone" className="mr-2" />
                  Mi Perfil
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive cursor-pointer">
                  <SignOut size={16} />
                  Cerrar Sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-3 sm:px-6 py-3 sm:py-6 relative z-10">
        <div className="flex gap-6 lg:gap-8 items-start">
          {/* Sidebar colapsable para desktop - Estilo Tarjeta Flotante */}
          {isDesktop && (
            <aside
              className={`shrink-0 sticky top-4 max-h-[calc(100vh-7rem)] overflow-hidden transition-all duration-300 ease-in-out modern-sidebar-card ${sidebarColapsado ? 'w-[4.5rem] px-2' : 'w-56 md:w-64'
                }`}
            >
              <nav className="modern-sidebar modern-scrollbar overflow-y-auto space-y-1 max-h-[calc(100vh-8rem)]">
                <button
                  className={`sidebar-nav-item ${moduloActivo === 'dashboard' ? 'active' : ''} ${sidebarColapsado ? 'justify-center px-2' : ''}`}
                  onClick={() => handleNavegacion('dashboard')}
                  title={sidebarColapsado ? "Dashboard" : undefined}
                >
                  <span className="nav-icon"><ChartBar size={24} weight={moduloActivo === 'dashboard' ? 'fill' : 'duotone'} /></span>
                  {!sidebarColapsado && <span>Dashboard</span>}
                </button>
                <div className="sidebar-separator my-2" />
                {filteredNavigation.map((item, idx) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      className={`sidebar-nav-item animate-slide-in-right ${moduloActivo === item.id ? 'active' : ''} ${sidebarColapsado ? 'justify-center px-2' : ''}`}
                      style={{ animationDelay: `${idx * 0.03}s` }}
                      onClick={() => handleNavegacion(item.id)}
                      title={sidebarColapsado ? item.label : undefined}
                    >
                      <span className="nav-icon"><Icon size={24} weight={moduloActivo === item.id ? 'fill' : 'duotone'} /></span>
                      {!sidebarColapsado && <span>{item.label}</span>}
                    </button>
                  )
                })}
                <div className="sidebar-separator my-2" />
                <button
                  className={`sidebar-nav-item mt-auto text-destructive hover:bg-destructive/10 ${sidebarColapsado ? 'justify-center px-2' : ''}`}
                  onClick={handleLogout}
                  title={sidebarColapsado ? "Cerrar Sesión" : undefined}
                >
                  <span className="nav-icon"><SignOut size={24} weight="duotone" /></span>
                  {!sidebarColapsado && <span>Cerrar Sesión</span>}
                </button>
              </nav>
            </aside>
          )}

          <main className="flex-1 min-w-0 page-transition pb-28 lg:pb-0" key={moduloActivo}>
            <Suspense fallback={<ModuloCargando />}>
              {renderModulo()}
            </Suspense>
          </main>
        </div>
      </div>
      {mostrarAvisoInstalacion && (
        <div className="app-install">
          <p>
            {instalacion
              ? 'Instala TerraCloud en este teléfono, tableta o computadora.'
              : 'En iPhone o iPad: Compartir y luego Agregar a inicio.'}
          </p>
          <div className="flex gap-2 shrink-0">
            {instalacion && (
              <Button size="sm" onClick={async () => {
                await instalacion.prompt()
                setInstalacion(null)
                setAvisoInstalacion(false)
              }}>Instalar</Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => {
              localStorage.setItem('kv:ocultar-instalacion', '1')
              setAvisoInstalacion(false)
              setInstalacion(null)
            }}>Ahora no</Button>
          </div>
        </div>
      )}
      {!isDesktop && (
        <nav className="mobile-tabbar" style={{ gridTemplateColumns: `repeat(${atajosMovil.length + 1}, minmax(0, 1fr))` }} aria-label="Accesos del celular">
          {atajosMovil.map((item) => {
            const Icon = item.icon
            const activo = moduloActivo === item.id
            return (
              <button key={item.id} type="button" className={activo ? 'active' : ''} onClick={() => handleNavegacion(item.id)}>
                <Icon size={22} weight={activo ? 'fill' : 'duotone'} />
                <span>{item.label}</span>
              </button>
            )
          })}
          <button type="button" onClick={() => setMenuAbierto(true)}>
            <List size={22} weight="duotone" />
            <span>Más</span>
          </button>
        </nav>
      )}
      <ChatbotHelper rol={userSession.userData?.rol || userSession.role} />
    </div>
  )
}

function ModuloCargando() {
  return (
    <div className="space-y-4 p-1" aria-busy="true" aria-live="polite">
      <div className="h-8 w-56 max-w-full rounded-md bg-muted animate-pulse" />
      <div className="h-4 w-80 max-w-full rounded-md bg-muted animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="h-28 rounded-xl bg-muted animate-pulse" />
        <div className="h-28 rounded-xl bg-muted animate-pulse" />
      </div>
    </div>
  )
}

function Dashboard({
  totalPrestado,
  totalSaldo,
  totalRecuperado,
  prendasEnInventario,
  lotesDisponibles,
  lotesReservados,
  lotesVendidos,
  totalIngresos = 0,
  totalEgresos = 0,
  saldoNeto = 0,
  resumenIngresos,
  resumenEgresos,
  cargando,
  modoBienvenida,
  mensajeBienvenida,
}: {
  totalPrestado: number
  totalSaldo: number
  totalRecuperado?: number
  prendasEnInventario?: number
  lotesDisponibles?: number
  lotesReservados?: number
  lotesVendidos?: number
  totalIngresos?: number
  totalEgresos?: number
  saldoNeto?: number
  resumenIngresos?: DashboardData['resumen_ingresos']
  resumenEgresos?: DashboardData['resumen_egresos']
  cargando?: boolean
  modoBienvenida?: boolean
  mensajeBienvenida?: string
}) {
  const esPositivo = saldoNeto >= 0

  if (modoBienvenida) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">Bienvenido</h1>
          <p className="text-xs sm:text-sm md:text-base text-muted-foreground">
            Acceso al dashboard restringido por permisos
          </p>
        </div>

        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Lock size={18} />
              Resumen General
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm sm:text-base text-muted-foreground">
            <p>{mensajeBienvenida || 'Bienvenido a Parcelia. Tu perfil no tiene acceso a este módulo.'}</p>
            <p>Puedes continuar trabajando con los módulos permitidos desde el menú lateral.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header responsive */}
      <div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-xs sm:text-sm md:text-base text-muted-foreground">
          {cargando ? 'Cargando estadísticas...' : 'Resumen general del sistema'}
        </p>
      </div>

      {/* Stats cards principales (5 columnas en escritorio) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <StatCard
          title="Total de Ingresos"
          value={<MoneyDisplay amount={totalIngresos} size="lg" />}
          icon={<TrendUp size={16} />}
          variant="success"
          loading={cargando}
        />
        <StatCard
          title="Total de Egresos"
          value={<MoneyDisplay amount={totalEgresos} size="lg" />}
          icon={<TrendDown size={16} />}
          variant="danger"
          loading={cargando}
        />
        <StatCard
          title="Lotes en Inventario"
          value={prendasEnInventario}
          icon={<TreeStructure size={16} />}
          variant="muted"
          loading={cargando}
        />
        <StatCard
          title="Cartera Financiada"
          value={<MoneyDisplay amount={totalPrestado} size="lg" />}
          icon={<CurrencyDollar size={16} />}
          loading={cargando}
        />
        <StatCard
          title={esPositivo ? 'SALDO' : 'DEUDA'}
          value={<MoneyDisplay amount={Math.abs(saldoNeto)} size="lg" />}
          icon={<Scales size={16} />}
          variant={esPositivo ? 'success' : 'danger'}
          loading={cargando}
        />
      </div>

      {/* Cards de detalle: Cartera y Lotes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 md:gap-6">
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <CardTitle className="text-sm sm:text-base md:text-lg">Estado de la Cartera de Terrenos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 sm:space-y-3">
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Capital Financiado</span>
              <MoneyDisplay amount={totalPrestado} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Saldo Pendiente de Cobro</span>
              <MoneyDisplay amount={totalSaldo} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground font-medium">Enganches & Cuotas Recuperadas</span>
              <MoneyDisplay amount={totalRecuperado ?? 0} className="font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <CardTitle className="text-sm sm:text-base md:text-lg">Disponibilidad de Lotes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 sm:space-y-3">
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Lotes Disponibles</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{cargando ? '…' : `${lotesDisponibles ?? 0} lotes`}</span>
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Lotes Reservados</span>
              <span className="font-bold text-amber-600 dark:text-amber-400">{cargando ? '…' : `${lotesReservados ?? 0} lotes`}</span>
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Lotes Vendidos / Financiados</span>
              <span className="font-bold text-blue-600 dark:text-blue-400">{cargando ? '…' : `${lotesVendidos ?? 0} lotes`}</span>
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base pt-2 border-t font-semibold">
              <span className="text-foreground">Total Inventario de Terrenos</span>
              <span className="font-bold text-foreground">{cargando ? '…' : `${prendasEnInventario ?? 0} lotes`}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cards de detalle: Resumen de Ingresos y Resumen de Egresos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 md:gap-6">
        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <CardTitle className="text-sm sm:text-base md:text-lg flex items-center gap-2">
              <TrendUp size={18} className="text-emerald-600" />
              Resumen de Ingresos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 sm:space-y-3">
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Ventas al Contado</span>
              <MoneyDisplay amount={resumenIngresos?.ventas_contado ?? 0} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Enganches y Cuotas Recuperadas</span>
              <MoneyDisplay amount={resumenIngresos?.enganches_cuotas ?? 0} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Otros Ingresos</span>
              <MoneyDisplay amount={resumenIngresos?.otros_ingresos ?? 0} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Financiamientos</span>
              <MoneyDisplay amount={resumenIngresos?.financiamientos ?? 0} />
            </div>
            {(resumenIngresos?.otros_ingresos_caja ?? 0) > 0 && (
              <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
                <span className="text-muted-foreground">Otros Ingresos en Caja</span>
                <MoneyDisplay amount={resumenIngresos?.otros_ingresos_caja ?? 0} />
              </div>
            )}
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base pt-2 border-t">
              <span className="text-foreground font-semibold">Total Ingresos</span>
              <MoneyDisplay amount={totalIngresos} className="font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 sm:pb-3">
            <CardTitle className="text-sm sm:text-base md:text-lg flex items-center gap-2">
              <TrendDown size={18} className="text-red-600" />
              Resumen de Egresos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 sm:space-y-3">
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Gastos / Otros Egresos</span>
              <MoneyDisplay amount={resumenEgresos?.gastos ?? 0} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Pago de Comisiones</span>
              <MoneyDisplay amount={resumenEgresos?.pago_comisiones ?? 0} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Pago de Financiamientos</span>
              <MoneyDisplay amount={resumenEgresos?.pago_financiamientos ?? 0} />
            </div>
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
              <span className="text-muted-foreground">Compra de Fincas</span>
              <MoneyDisplay amount={resumenEgresos?.compra_fincas ?? 0} />
            </div>
            {(resumenEgresos?.gastos_urbanizacion ?? 0) > 0 && (
              <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
                <span className="text-muted-foreground">Gastos de Urbanización</span>
                <MoneyDisplay amount={resumenEgresos?.gastos_urbanizacion ?? 0} />
              </div>
            )}
            {(resumenEgresos?.otros_egresos_caja ?? 0) > 0 && (
              <div className="flex justify-between items-center text-xs sm:text-sm md:text-base">
                <span className="text-muted-foreground">Otros Egresos en Caja</span>
                <MoneyDisplay amount={resumenEgresos?.otros_egresos_caja ?? 0} />
              </div>
            )}
            <div className="flex justify-between items-center text-xs sm:text-sm md:text-base pt-2 border-t">
              <span className="text-foreground font-semibold">Total Egresos</span>
              <MoneyDisplay amount={totalEgresos} className="font-bold text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 rounded border border-red-200 dark:border-red-800" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chatbot Helper moved to MainApp level */}
    </div>
  )
}

function PlaceholderModule({ icon: Icon, titulo, descripcion }: { icon: React.ElementType, titulo: string, descripcion: string }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
        <p className="text-muted-foreground">{descripcion}</p>
      </div>
      <Card className="p-12 text-center">
        <Icon className="mx-auto mb-4 text-muted-foreground" size={64} />
        <p className="text-lg font-medium mb-2">Módulo en desarrollo</p>
        <p className="text-muted-foreground">Este módulo está disponible y listo para ser implementado</p>
      </Card>
    </div>
  )
}
