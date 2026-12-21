import { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTablePagination } from '@/components/ui/DataTablePagination'
import {
  Wallet,
  MagnifyingGlass,
  WarningCircle,
  CalendarBlank,
  CheckCircle,
  Clock,
  Receipt,
  Printer,
  FilePdf,
  FileText,
  DownloadSimple,
  ArrowsClockwise,
  XCircle,
  Phone,
  Calculator,
  Calendar,
  Funnel,
} from '@phosphor-icons/react'
import { toast } from 'sonner'
import { negociacionService, pagoTerrenoService, Negociacion } from '@/lib/api'
import { cajaService, Caja } from '@/lib/services/caja.service'

interface CobrosTerrenosPanelProps {
  cajaActual: Caja | null
  simboloMoneda?: string
  onIrAAbrirCaja: () => void
  onPagoRegistrado: () => void
  onConteoVencidasChange?: (count: number) => void
}

interface CuotaConContrato {
  negociacion: Negociacion
  cuotaId: number
  numeroCuota: number
  fechaVencimiento: string
  diasDiferencia: number
  montoPendiente: number
  moraPendiente: number
  estado: string
}

function formatMoneda(valor: number, simbolo = 'Q') {
  return `${simbolo}${Number(valor || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatFechaCorta(valor?: string | null) {
  if (!valor) return '—'
  const soloFecha = String(valor).slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(soloFecha)) {
    const [anio, mes, dia] = soloFecha.split('-').map(Number)
    const dLocal = new Date(anio, mes - 1, dia)
    if (!Number.isNaN(dLocal.getTime())) {
      return dLocal.toLocaleDateString('es-GT')
    }
  }
  const d = new Date(valor)
  return Number.isNaN(d.getTime()) ? soloFecha : d.toLocaleDateString('es-GT')
}

function fechaLocalHoy() {
  const hoy = new Date()
  const y = hoy.getFullYear()
  const m = String(hoy.getMonth() + 1).padStart(2, '0')
  const d = String(hoy.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function cuotasPlan(neg: any): any[] {
  const rows = neg?.planPagos ?? neg?.plan_pagos ?? []
  return Array.isArray(rows) ? rows : []
}

function nombreComprador(neg: Negociacion) {
  return `${neg.comprador?.nombres || ''} ${neg.comprador?.apellidos || ''}`.trim() || 'Sin comprador'
}

function nombreLote(neg: Negociacion) {
  const lote = neg.lote?.numero_lote || neg.lote?.codigo_unico || `Lote #${neg.lote_id}`
  const finca = neg.lote?.parcela?.finca?.nombre
  return finca ? `${lote} · ${finca}` : lote
}

function porcentajeProgreso(neg: Negociacion) {
  const plazo = Number(neg.plazo_meses || 0)
  const pagadas = Number(neg.cuotas_pagadas || 0)
  if (plazo <= 0) return neg.saldo_capital_pendiente <= 0 ? 100 : 0
  return Math.min(100, Math.round((pagadas / plazo) * 100))
}

export function CobrosTerrenosPanel({
  cajaActual,
  simboloMoneda = 'Q',
  onIrAAbrirCaja,
  onPagoRegistrado,
  onConteoVencidasChange,
}: CobrosTerrenosPanelProps) {
  const [negociaciones, setNegociaciones] = useState<Negociacion[]>([])
  const [loading, setLoading] = useState(true)
  const [subTab, setSubTab] = useState<'general' | 'vencidas' | 'proximas'>('general')
  const [busqueda, setBusqueda] = useState('')
  const [filtroTipo, setFiltroTipo] = useState<'' | 'contado' | 'credito' | 'reserva'>('')
  const [filtroEstado, setFiltroEstado] = useState<string>('')
  const [filtroFinca, setFiltroFinca] = useState<string>('')
  const [filtroFechaDesde, setFiltroFechaDesde] = useState('')
  const [filtroFechaHasta, setFiltroFechaHasta] = useState('')
  const [ordenContratos, setOrdenContratos] = useState<'recientes' | 'primeras' | 'cliente' | 'saldo' | 'precio'>('recientes')
  const [paginaActual, setPaginaActual] = useState(1)
  const [registrosPorPagina, setRegistrosPorPagina] = useState(10)
  const [diasProximos, setDiasProximos] = useState<7 | 15 | 30>(7)
  const [descargandoDoc, setDescargandoDoc] = useState<string | null>(null)

  // Modal Registrar Pago
  const [modalPago, setModalPago] = useState(false)
  const [negSeleccionada, setNegSeleccionada] = useState<Negociacion | null>(null)
  const [cuotaBaseSugerida, setCuotaBaseSugerida] = useState(0)
  const [moraCalculada, setMoraCalculada] = useState(0)
  const [moraEditada, setMoraEditada] = useState(0)
  const [cargandoMora, setCargandoMora] = useState(false)
  const [guardandoPago, setGuardandoPago] = useState(false)
  const [formPago, setFormPago] = useState({
    tipo_pago: 'cuota_normal',
    monto: 0,
    metodo_pago: 'efectivo',
    referencia_bancaria: '',
    observaciones: '',
    fecha_pago: fechaLocalHoy(),
  })

  // Modal Estado de Cuenta completo (Recibos & Kardex / Plan de Cuotas / Condiciones)
  const [modalEstado, setModalEstado] = useState(false)
  const [tabEstado, setTabEstado] = useState<'kardex' | 'plan' | 'resumen'>('kardex')
  const [cargandoEstado, setCargandoEstado] = useState(false)
  const [kardexMovimientos, setKardexMovimientos] = useState<any[]>([])
  const [planDetalle, setPlanDetalle] = useState<any[]>([])

  const cargarContratos = useCallback(async () => {
    setLoading(true)
    try {
      const res = await negociacionService.getAll({ per_page: 'all' })
      if (res.success && Array.isArray(res.data)) {
        setNegociaciones(res.data)
      }
    } catch (e: any) {
      toast.error(e?.message || 'No se pudieron cargar los contratos para cobro')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    cargarContratos()
  }, [cargarContratos])

  // Contratos cobrables (activos, no rescindidos ni liquidados)
  const contratosCobrables = useMemo(() => {
    return negociaciones.filter((n) => {
      if (n.estado === 'rescindida' || n.estado === 'pagada_total') return false
      if (n.tipo_negociacion === 'contado' && Number(n.saldo_capital_pendiente || 0) <= 0.05) return false
      return true
    })
  }, [negociaciones])

  // Analizar cuotas vencidas y próximos vencimientos
  const { cuotasVencidas, proximosVencimientos, resumen } = useMemo(() => {
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    const hoyMs = hoy.getTime()

    const vencidas: CuotaConContrato[] = []
    const proximas: CuotaConContrato[] = []
    const contratosConMora = new Set<number>()
    let carteraTotal = 0
    let carteraAlDia = 0

    for (const neg of contratosCobrables) {
      const saldo = Number(neg.saldo_capital_pendiente || 0)
      carteraTotal += saldo
      let tieneMora = false

      const plan = cuotasPlan(neg)
      for (const c of plan) {
        if (!['pendiente', 'parcial', 'vencida', 'pagada_parcial'].includes(c.estado)) continue
        const soloFecha = String(c.fecha_vencimiento || '').slice(0, 10)
        if (!/^\d{4}-\d{2}-\d{2}$/.test(soloFecha)) continue

        const [y, m, d] = soloFecha.split('-').map(Number)
        const fVenc = new Date(y, m - 1, d)
        fVenc.setHours(0, 0, 0, 0)
        const diffDias = Math.round((fVenc.getTime() - hoyMs) / (1000 * 60 * 60 * 24))

        const montoCuota = Number(c.cuota_monto_total ?? c.monto_cuota ?? 0)
        const pagado = Number(c.monto_pagado ?? 0)
        const montoPendiente = Math.max(0, montoCuota - pagado)
        const moraPend = Math.max(0, Number(c.mora_generada ?? c.mora_proyectada ?? 0) - Number(c.mora_pagada ?? 0))

        if (diffDias < 0 || c.estado === 'vencida') {
          tieneMora = true
          contratosConMora.add(neg.id)
          vencidas.push({
            negociacion: neg,
            cuotaId: c.id,
            numeroCuota: Number(c.numero_cuota || 0),
            fechaVencimiento: soloFecha,
            diasDiferencia: diffDias,
            montoPendiente,
            moraPendiente: moraPend,
            estado: c.estado,
          })
        } else if (diffDias >= 0 && diffDias <= diasProximos) {
          proximas.push({
            negociacion: neg,
            cuotaId: c.id,
            numeroCuota: Number(c.numero_cuota || 0),
            fechaVencimiento: soloFecha,
            diasDiferencia: diffDias,
            montoPendiente,
            moraPendiente: moraPend,
            estado: c.estado,
          })
        }
      }

      if (!tieneMora) {
        carteraAlDia += saldo
      }
    }

    vencidas.sort((a, b) => a.diasDiferencia - b.diasDiferencia)
    proximas.sort((a, b) => a.diasDiferencia - b.diasDiferencia)

    return {
      cuotasVencidas: vencidas,
      proximosVencimientos: proximas,
      resumen: {
        carteraTotal,
        carteraAlDia,
        contratosActivos: contratosCobrables.length,
        contratosAlDia: Math.max(0, contratosCobrables.length - contratosConMora.size),
        montoVencido: vencidas.reduce((s, i) => s + i.montoPendiente + i.moraPendiente, 0),
        contratosConMora: contratosConMora.size,
        montoProximo: proximas.reduce((s, i) => s + i.montoPendiente, 0),
      },
    }
  }, [contratosCobrables, diasProximos])

  useEffect(() => {
    onConteoVencidasChange?.(cuotasVencidas.length)
  }, [cuotasVencidas.length, onConteoVencidasChange])

  const fincasDisponibles = useMemo(() => {
    const set = new Set<string>()
    for (const n of contratosCobrables) {
      const finca = n.lote?.parcela?.finca?.nombre?.trim()
      if (finca) set.add(finca)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [contratosCobrables])

  const hayFiltrosActivos = Boolean(
    busqueda.trim() || filtroTipo || filtroEstado || filtroFinca || filtroFechaDesde || filtroFechaHasta
  )

  const limpiarFiltros = () => {
    setBusqueda('')
    setFiltroTipo('')
    setFiltroEstado('')
    setFiltroFinca('')
    setFiltroFechaDesde('')
    setFiltroFechaHasta('')
    setPaginaActual(1)
  }

  useEffect(() => {
    setPaginaActual(1)
  }, [subTab, busqueda, filtroTipo, filtroEstado, filtroFinca, filtroFechaDesde, filtroFechaHasta, ordenContratos, diasProximos])

  const coincideFiltros = useCallback((n: Negociacion) => {
    if (filtroTipo && n.tipo_negociacion !== filtroTipo) return false
    if (filtroEstado && n.estado !== filtroEstado) return false
    if (filtroFinca) {
      const finca = n.lote?.parcela?.finca?.nombre?.trim() || ''
      if (finca !== filtroFinca) return false
    }
    const fechaVenta = String(n.fecha_negociacion || '').slice(0, 10)
    if (filtroFechaDesde && (!fechaVenta || fechaVenta < filtroFechaDesde)) return false
    if (filtroFechaHasta && (!fechaVenta || fechaVenta > filtroFechaHasta)) return false

    const q = busqueda.trim().toLowerCase()
    if (!q) return true

    const texto = [
      n.codigo_negociacion,
      nombreComprador(n),
      n.comprador?.nombre_completo,
      n.comprador?.dpi,
      n.comprador?.nit,
      n.comprador?.telefono,
      n.lote?.numero_lote,
      n.lote?.codigo_unico,
      n.lote?.parcela?.nombre,
      n.lote?.parcela?.finca?.nombre,
      n.observaciones,
      n.tipo_negociacion,
      n.estado,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return texto.includes(q)
  }, [busqueda, filtroTipo, filtroEstado, filtroFinca, filtroFechaDesde, filtroFechaHasta])

  const contratosFiltrados = useMemo(() => {
    const lista = contratosCobrables.filter(coincideFiltros)
    lista.sort((a, b) => {
      if (ordenContratos === 'primeras') return Number(a.id) - Number(b.id)
      if (ordenContratos === 'cliente') return nombreComprador(a).localeCompare(nombreComprador(b), 'es')
      if (ordenContratos === 'saldo') return Number(b.saldo_capital_pendiente || 0) - Number(a.saldo_capital_pendiente || 0)
      if (ordenContratos === 'precio') return Number(b.precio_final || 0) - Number(a.precio_final || 0)
      return Number(b.id) - Number(a.id)
    })
    return lista
  }, [contratosCobrables, coincideFiltros, ordenContratos])

  const vencidasFiltradas = useMemo(() => {
    return cuotasVencidas.filter((item) => coincideFiltros(item.negociacion))
  }, [cuotasVencidas, coincideFiltros])

  const proximasFiltradas = useMemo(() => {
    return proximosVencimientos.filter((item) => coincideFiltros(item.negociacion))
  }, [proximosVencimientos, coincideFiltros])

  const contratosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * registrosPorPagina
    return contratosFiltrados.slice(inicio, inicio + registrosPorPagina)
  }, [contratosFiltrados, paginaActual, registrosPorPagina])

  const vencidasPaginadas = useMemo(() => {
    const inicio = (paginaActual - 1) * registrosPorPagina
    return vencidasFiltradas.slice(inicio, inicio + registrosPorPagina)
  }, [vencidasFiltradas, paginaActual, registrosPorPagina])

  const proximasPaginadas = useMemo(() => {
    const inicio = (paginaActual - 1) * registrosPorPagina
    return proximasFiltradas.slice(inicio, inicio + registrosPorPagina)
  }, [proximasFiltradas, paginaActual, registrosPorPagina])

  const handleCambiarRegistrosPorPagina = (valor: string) => {
    setRegistrosPorPagina(Number(valor) || 10)
    setPaginaActual(1)
  }

  const abrirCobro = async (neg: Negociacion) => {
    if (!cajaActual?.id) {
      toast.error('Debes aperturar tu caja antes de registrar un cobro', {
        action: { label: 'Abrir Caja', onClick: onIrAAbrirCaja },
      })
      return
    }
    setNegSeleccionada(neg)
    const esContado = neg.tipo_negociacion === 'contado'
    const cuotaSugerida = neg.saldo_capital_pendiente > 0 ? (neg.cuota_mensual || neg.saldo_capital_pendiente) : 0
    const esEnganche = !esContado && neg.enganche_pagado < neg.enganche_pactado
    const tipoInicial = esContado ? 'pago_total' : esEnganche ? 'enganche' : 'cuota_normal'
    const montoInicial = esContado ? Number(neg.saldo_capital_pendiente || 0) : cuotaSugerida

    setCuotaBaseSugerida(montoInicial)
    setMoraCalculada(0)
    setMoraEditada(0)
    setCargandoMora(true)
    setFormPago({
      tipo_pago: tipoInicial,
      monto: montoInicial,
      metodo_pago: 'efectivo',
      referencia_bancaria: '',
      observaciones: '',
      fecha_pago: fechaLocalHoy(),
    })
    setModalPago(true)

    try {
      const resEstado = await negociacionService.getEstadoCuenta(neg.id)
      if (resEstado?.data?.plan_pagos && Array.isArray(resEstado.data.plan_pagos)) {
        const moraPend = resEstado.data.plan_pagos
          .filter((c: any) => ['pendiente', 'parcial', 'vencida', 'pagada_parcial'].includes(c.estado))
          .reduce((sum: number, c: any) => sum + Math.max(0, (Number(c.mora_proyectada) || 0) - (Number(c.mora_pagada) || 0)), 0)
        const moraRedondeada = Math.round(moraPend * 100) / 100
        setMoraCalculada(moraRedondeada)
        setMoraEditada(moraRedondeada)
        if (moraRedondeada > 0 && tipoInicial === 'cuota_normal') {
          setFormPago((prev) => ({
            ...prev,
            monto: Math.round((cuotaSugerida + moraRedondeada) * 100) / 100,
          }))
        }
      }
    } catch {
      // Sin mora precargada
    } finally {
      setCargandoMora(false)
    }
  }

  const handleConfirmarPago = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!negSeleccionada) return

    let cajaId = cajaActual?.id
    if (!cajaId) {
      try {
        const estado = await cajaService.checkEstado()
        if (estado?.estado === 'abierta' && estado.caja?.id) {
          cajaId = estado.caja.id
        }
      } catch {
        cajaId = undefined
      }
    }
    if (!cajaId) {
      toast.error('No hay una caja abierta para registrar este cobro')
      return
    }

    setGuardandoPago(true)
    try {
      const res = await pagoTerrenoService.registrar({
        negociacion_id: negSeleccionada.id,
        tipo_pago: formPago.tipo_pago,
        monto: Number(formPago.monto),
        metodo_pago: formPago.metodo_pago,
        referencia_bancaria: formPago.referencia_bancaria,
        observaciones: formPago.observaciones,
        caja_apertura_cierre_id: Number(cajaId),
        fecha_pago: formPago.fecha_pago || undefined,
        mora: ['cuota_normal', 'abono_capital', 'pago_total', 'pago_anticipado'].includes(formPago.tipo_pago)
          ? Number(moraEditada)
          : undefined,
      })

      if (res.success) {
        toast.success('Cobro registrado e ingresado a tu caja')
        if (res.data?.id) {
          pagoTerrenoService.descargarTicketPdf(res.data.id, res.data.numero_recibo).catch(() => {})
        }
        setModalPago(false)
        await cargarContratos()
        onPagoRegistrado()
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al registrar el cobro')
    } finally {
      setGuardandoPago(false)
    }
  }

  const abrirEstadoCuenta = async (neg: Negociacion, tabInicial: 'kardex' | 'plan' | 'resumen' = 'kardex') => {
    setNegSeleccionada(neg)
    setTabEstado(tabInicial)
    setKardexMovimientos([])
    setPlanDetalle(cuotasPlan(neg))
    setModalEstado(true)
    setCargandoEstado(true)
    try {
      const res = await negociacionService.getEstadoCuenta(neg.id)
      if (res.success) {
        if (Array.isArray(res.data?.kardex_movimientos)) {
          setKardexMovimientos(res.data.kardex_movimientos)
        }
        if (Array.isArray(res.data?.plan_pagos)) {
          setPlanDetalle(res.data.plan_pagos)
        }
        if (res.data?.negociacion) {
          setNegSeleccionada(res.data.negociacion)
        }
      }
    } catch {
      toast.error('No se pudo cargar el estado de cuenta de este contrato')
    } finally {
      setCargandoEstado(false)
    }
  }

  const descargarDoc = async (tipo: 'estado' | 'plan' | 'contrato', neg: Negociacion) => {
    setDescargandoDoc(`${tipo}-${neg.id}`)
    try {
      if (tipo === 'estado') {
        await negociacionService.descargarEstadoCuentaPdf(neg.id, neg.codigo_negociacion)
      } else if (tipo === 'plan') {
        await negociacionService.descargarPlanPagosPdf(neg.id, neg.codigo_negociacion)
      } else {
        await negociacionService.descargarContratoPdf(neg.id, neg.codigo_negociacion)
      }
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo descargar el documento')
    } finally {
      setDescargandoDoc(null)
    }
  }

  const renderBadgeEstado = (estado: string) => {
    if (estado === 'activa') return <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30">Al Día</Badge>
    if (estado === 'en_mora') return <Badge className="bg-red-500/15 text-red-600 border-red-500/30">En mora</Badge>
    if (estado === 'pagada_total') return <Badge className="bg-teal-500/15 text-teal-600 border-teal-500/30">Liquidado</Badge>
    if (estado === 'reservada') return <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/30">Reservado</Badge>
    return <Badge variant="outline">{estado}</Badge>
  }

  return (
    <div className="space-y-5">
      {/* Aviso si caja está cerrada */}
      {!cajaActual && (
        <Card className="border-amber-500/50 bg-amber-500/10">
          <CardContent className="py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm">
              <WarningCircle size={20} className="text-amber-600 shrink-0" weight="fill" />
              <span>
                <strong>Caja cerrada:</strong> Puedes consultar historial, plan de pagos, cuotas vencidas y próximos vencimientos, pero debes aperturar tu caja para cobrar.
              </span>
            </div>
            <Button size="sm" onClick={onIrAAbrirCaja} className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white">
              <Wallet size={15} className="mr-1.5" /> Aperturar Caja
            </Button>
          </CardContent>
        </Card>
      )}

      {/* 4 Tarjetas de Resumen estilo Microsystem */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <Card className="border-border/80">
          <CardContent className="p-4 text-center sm:text-left">
            <p className="text-xs font-medium text-muted-foreground">Cartera Activa</p>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
              {formatMoneda(resumen.carteraTotal, simboloMoneda)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.contratosActivos} contrato{resumen.contratosActivos !== 1 ? 's' : ''} por cobrar
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardContent className="p-4 text-center sm:text-left">
            <p className="text-xs font-medium text-muted-foreground">Cartera al Día</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {resumen.contratosAlDia}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatMoneda(resumen.carteraAlDia, simboloMoneda)} sin atraso
            </p>
          </CardContent>
        </Card>

        <Card
          className="border-red-500/30 bg-red-500/5 cursor-pointer hover:border-red-500/60 transition-colors"
          onClick={() => setSubTab('vencidas')}
        >
          <CardContent className="p-4 text-center sm:text-left">
            <p className="text-xs font-medium text-red-700 dark:text-red-400">Cuotas Vencidas</p>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
              {formatMoneda(resumen.montoVencido, simboloMoneda)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {cuotasVencidas.length} cuota{cuotasVencidas.length !== 1 ? 's' : ''} en {resumen.contratosConMora} contrato{resumen.contratosConMora !== 1 ? 's' : ''}
            </p>
          </CardContent>
        </Card>

        <Card
          className="border-blue-500/30 bg-blue-500/5 cursor-pointer hover:border-blue-500/60 transition-colors"
          onClick={() => setSubTab('proximas')}
        >
          <CardContent className="p-4 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400">
              <CalendarBlank size={14} weight="bold" />
              <span>Próximos Vencimientos ({diasProximos}d)</span>
            </div>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
              {proximosVencimientos.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Total {diasProximos}d: {formatMoneda(resumen.montoProximo, simboloMoneda)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Sub-pestañas + Buscador */}
      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as any)} className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <TabsList className="w-full lg:w-auto">
            <TabsTrigger value="general" className="gap-1.5">
              <Wallet size={15} /> Vista General ({contratosCobrables.length})
            </TabsTrigger>
            <TabsTrigger value="vencidas" className="gap-1.5">
              <WarningCircle size={15} className="text-red-500" />
              Cuotas Vencidas
              {cuotasVencidas.length > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[11px]">
                  {cuotasVencidas.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="proximas" className="gap-1.5">
              <Clock size={15} className="text-blue-500" />
              Próximos Vencimientos
              <Badge className="ml-1 h-5 px-1.5 text-[11px] bg-blue-600 text-white">
                {proximosVencimientos.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2 w-full lg:w-[420px]">
            <div className="relative flex-1">
              <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por contrato, cliente, DPI, NIT, tel., lote, finca..."
                className="pl-9 pr-8 h-9 text-sm"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <XCircle size={16} weight="fill" />
                </button>
              )}
            </div>
            <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={cargarContratos} title="Actualizar cartera">
              <ArrowsClockwise size={16} className={loading ? 'animate-spin' : ''} />
            </Button>
          </div>
        </div>

        {/* Barra de filtros avanzados */}
        <div className="rounded-lg border bg-card p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground mr-1 inline-flex items-center gap-1">
              <Funnel size={13} /> Tipo:
            </span>
            <Button
              type="button"
              size="sm"
              variant={filtroTipo === '' ? 'default' : 'outline'}
              className="h-7 text-xs px-2.5"
              onClick={() => setFiltroTipo('')}
            >
              Todos ({contratosCobrables.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filtroTipo === 'credito' ? 'default' : 'outline'}
              className={`h-7 text-xs px-2.5 ${filtroTipo === 'credito' ? 'bg-violet-600 hover:bg-violet-700 text-white' : 'border-violet-500/40 text-violet-800 dark:text-violet-200'}`}
              onClick={() => setFiltroTipo(filtroTipo === 'credito' ? '' : 'credito')}
            >
              A plazo ({contratosCobrables.filter((n) => n.tipo_negociacion === 'credito').length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filtroTipo === 'contado' ? 'default' : 'outline'}
              className={`h-7 text-xs px-2.5 ${filtroTipo === 'contado' ? 'bg-sky-600 hover:bg-sky-700 text-white' : 'border-sky-500/40 text-sky-800 dark:text-sky-200'}`}
              onClick={() => setFiltroTipo(filtroTipo === 'contado' ? '' : 'contado')}
            >
              Contado ({contratosCobrables.filter((n) => n.tipo_negociacion === 'contado').length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filtroTipo === 'reserva' ? 'default' : 'outline'}
              className="h-7 text-xs px-2.5"
              onClick={() => setFiltroTipo(filtroTipo === 'reserva' ? '' : 'reserva')}
            >
              Reserva ({contratosCobrables.filter((n) => n.tipo_negociacion === 'reserva').length})
            </Button>

            <span className="text-muted-foreground/40 mx-1 hidden sm:inline">|</span>

            <span className="text-xs text-muted-foreground mr-1">Estado:</span>
            <Button
              type="button"
              size="sm"
              variant={filtroEstado === '' ? 'secondary' : 'ghost'}
              className="h-7 text-xs px-2"
              onClick={() => setFiltroEstado('')}
            >
              Cualquiera
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filtroEstado === 'activa' ? 'default' : 'ghost'}
              className={`h-7 text-xs px-2 ${filtroEstado === 'activa' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'text-emerald-700 dark:text-emerald-400'}`}
              onClick={() => setFiltroEstado(filtroEstado === 'activa' ? '' : 'activa')}
            >
              Al Día
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filtroEstado === 'en_mora' ? 'default' : 'ghost'}
              className={`h-7 text-xs px-2 ${filtroEstado === 'en_mora' ? 'bg-red-600 hover:bg-red-700 text-white' : 'text-red-700 dark:text-red-400'}`}
              onClick={() => setFiltroEstado(filtroEstado === 'en_mora' ? '' : 'en_mora')}
            >
              En Mora
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filtroEstado === 'reservada' ? 'default' : 'ghost'}
              className={`h-7 text-xs px-2 ${filtroEstado === 'reservada' ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'text-amber-700 dark:text-amber-400'}`}
              onClick={() => setFiltroEstado(filtroEstado === 'reservada' ? '' : 'reservada')}
            >
              Reservado
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/50">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Finca:</span>
              <Select value={filtroFinca || '__all__'} onValueChange={(v) => setFiltroFinca(v === '__all__' ? '' : v)}>
                <SelectTrigger className="h-8 w-[180px] text-xs">
                  <SelectValue placeholder="Todas las fincas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todas las fincas</SelectItem>
                  {fincasDisponibles.map((f) => (
                    <SelectItem key={f} value={f}>{f}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Venta desde:</span>
              <Input
                type="date"
                value={filtroFechaDesde}
                onChange={(e) => setFiltroFechaDesde(e.target.value)}
                className="h-8 w-[138px] text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Hasta:</span>
              <Input
                type="date"
                value={filtroFechaHasta}
                onChange={(e) => setFiltroFechaHasta(e.target.value)}
                className="h-8 w-[138px] text-xs"
              />
            </div>

            {subTab === 'general' && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Ordenar:</span>
                <Select value={ordenContratos} onValueChange={(v) => setOrdenContratos(v as any)}>
                  <SelectTrigger className="h-8 w-[165px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recientes">Más recientes</SelectItem>
                    <SelectItem value="primeras">Más antiguos</SelectItem>
                    <SelectItem value="cliente">Cliente (A - Z)</SelectItem>
                    <SelectItem value="saldo">Mayor saldo pendiente</SelectItem>
                    <SelectItem value="precio">Mayor precio final</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {hayFiltrosActivos && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={limpiarFiltros}
                className="h-8 text-xs px-2.5 text-muted-foreground hover:text-foreground ml-auto"
              >
                <XCircle size={14} className="mr-1" /> Limpiar filtros
              </Button>
            )}
          </div>
        </div>

        {/* ── TAB 1: VISTA GENERAL (TODOS LOS CONTRATOS COBRABLES) ── */}
        <TabsContent value="general">
          <Card>
            <CardHeader className="py-3.5 px-4 border-b">
              <CardTitle className="text-base">Contratos disponibles para cobro</CardTitle>
              <CardDescription className="text-xs">
                Cobra cuotas, consulta historial de pagos, plan de cuotas o descarga documentos PDF directamente desde aquí.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-6 text-center text-sm text-muted-foreground">Cargando cartera de cobros...</div>
              ) : contratosFiltrados.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">No hay contratos pendientes con ese criterio.</div>
              ) : (
                <>
                  {/* Móvil */}
                  <div className="md:hidden divide-y">
                    {contratosPaginados.map((neg) => {
                      const pct = porcentajeProgreso(neg)
                      return (
                        <div key={neg.id} className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-xs font-bold text-primary">{neg.codigo_negociacion}</span>
                                {renderBadgeEstado(neg.estado)}
                              </div>
                              <p className="font-semibold text-sm truncate mt-0.5">{nombreComprador(neg)}</p>
                              <p className="text-xs text-muted-foreground truncate">{nombreLote(neg)}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-[11px] text-muted-foreground">Saldo</p>
                              <p className="font-bold text-sm text-amber-600">{formatMoneda(neg.saldo_capital_pendiente, simboloMoneda)}</p>
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] mb-1">
                              <span>{pct}%</span>
                              <span className="text-muted-foreground">{neg.cuotas_pagadas}/{neg.plazo_meses} cuotas</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                              <div className="bg-primary h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <Button size="sm" onClick={() => abrirCobro(neg)} className="col-span-2 h-9 bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 text-xs font-semibold">
                              <Wallet size={15} /> Cobrar
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => abrirEstadoCuenta(neg, 'kardex')} className="h-8 gap-1 text-xs">
                              <Receipt size={14} /> Estado Cuenta
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => abrirEstadoCuenta(neg, 'plan')} className="h-8 gap-1 text-xs">
                              <Calendar size={14} /> Plan de Pagos
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => descargarDoc('contrato', neg)} disabled={descargandoDoc === `contrato-${neg.id}`} className="h-8 gap-1 text-xs">
                              <FileText size={14} /> Promesa PDF
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => descargarDoc('plan', neg)} disabled={descargandoDoc === `plan-${neg.id}`} className="h-8 gap-1 text-xs">
                              <DownloadSimple size={14} /> Plan PDF
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* Escritorio */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40">
                          <TableHead>Código / Contrato</TableHead>
                          <TableHead>Comprador</TableHead>
                          <TableHead>Lote Asignado</TableHead>
                          <TableHead className="text-right">Precio Final</TableHead>
                          <TableHead className="text-right">Enganche</TableHead>
                          <TableHead className="text-right">Saldo Pendiente</TableHead>
                          <TableHead>Progreso</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead className="text-right sticky right-0 z-10 bg-muted/95 backdrop-blur-sm border-l border-border/60 shadow-[-8px_0_16px_-8px_rgba(0,0,0,0.08)]">Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {contratosPaginados.map((neg) => {
                          const pct = porcentajeProgreso(neg)
                          return (
                            <TableRow key={neg.id}>
                              <TableCell className="whitespace-nowrap">
                                <span className="font-mono text-xs font-bold text-primary block">
                                  {neg.codigo_negociacion}
                                </span>
                                <span className="text-[11px] text-muted-foreground capitalize">
                                  {neg.tipo_negociacion} · {neg.plazo_meses}m
                                </span>
                                <span className="block text-[11px] text-muted-foreground">
                                  Venta: {formatFechaCorta(neg.fecha_negociacion)}
                                </span>
                              </TableCell>
                              <TableCell>
                                <p className="font-medium text-sm">{nombreComprador(neg)}</p>
                                {neg.comprador?.dpi && (
                                  <p className="text-[11px] text-muted-foreground">DPI: {neg.comprador.dpi}</p>
                                )}
                                {neg.comprador?.telefono && (
                                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                                    <Phone size={11} /> {neg.comprador.telefono}
                                  </p>
                                )}
                              </TableCell>
                              <TableCell className="text-xs">{nombreLote(neg)}</TableCell>
                              <TableCell className="text-right font-semibold whitespace-nowrap">
                                {formatMoneda(neg.precio_final, simboloMoneda)}
                              </TableCell>
                              <TableCell className="text-right text-xs whitespace-nowrap">
                                <span className="text-emerald-600 font-semibold block">
                                  {formatMoneda(neg.enganche_pagado || 0, simboloMoneda)}
                                </span>
                                <span className="text-muted-foreground">
                                  / {formatMoneda(neg.enganche_pactado || 0, simboloMoneda)}
                                </span>
                              </TableCell>
                              <TableCell className="text-right font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                {formatMoneda(neg.saldo_capital_pendiente, simboloMoneda)}
                              </TableCell>
                              <TableCell>
                                <div className="w-24">
                                  <div className="flex justify-between text-[11px] mb-1">
                                    <span>{pct}%</span>
                                    <span className="text-muted-foreground">{neg.cuotas_pagadas}/{neg.plazo_meses}</span>
                                  </div>
                                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                                    <div className="bg-primary h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>{renderBadgeEstado(neg.estado)}</TableCell>
                              <TableCell className="py-3 px-3 text-right sticky right-0 z-10 bg-card/95 backdrop-blur-sm border-l border-border/60 shadow-[-8px_0_16px_-8px_rgba(0,0,0,0.08)]">
                                <div className="flex flex-col items-end gap-1.5 min-w-[200px]">
                                  <div className="flex items-center justify-end gap-1.5 w-full">
                                    <Button size="sm" onClick={() => abrirCobro(neg)} className="h-8 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs flex-1 justify-center">
                                      <Wallet size={14} /> Cobrar
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => abrirEstadoCuenta(neg, 'kardex')} className="h-8 gap-1 text-xs">
                                      <Receipt size={14} /> Estado Cuenta
                                    </Button>
                                  </div>
                                  <div className="flex items-center justify-end gap-1 flex-wrap">
                                    <Button size="sm" variant="outline" onClick={() => descargarDoc('contrato', neg)} disabled={descargandoDoc === `contrato-${neg.id}`} className="h-7 px-2 gap-1 text-[11px] text-emerald-700 hover:text-emerald-800 border-emerald-300 dark:border-emerald-800">
                                      <FileText size={13} /> Promesa PDF
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={() => descargarDoc('plan', neg)} disabled={descargandoDoc === `plan-${neg.id}`} className="h-7 px-2 gap-1 text-[11px] text-muted-foreground hover:text-foreground">
                                      <DownloadSimple size={13} /> Plan
                                    </Button>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  <DataTablePagination
                    totalRegistros={contratosFiltrados.length}
                    paginaActual={paginaActual}
                    registrosPorPagina={registrosPorPagina}
                    onCambiarPagina={setPaginaActual}
                    onCambiarRegistrosPorPagina={handleCambiarRegistrosPorPagina}
                    opcionesPorPagina={[10, 20, 100]}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 2: CUOTAS VENCIDAS ── */}
        <TabsContent value="vencidas">
          <Card className="border-red-500/20">
            <CardHeader className="py-3.5 px-4 border-b">
              <CardTitle className="text-base text-red-700 dark:text-red-400 flex items-center gap-2">
                <WarningCircle size={18} weight="fill" /> Cuotas Vencidas ({vencidasFiltradas.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Ordenadas de mayor a menor atraso para priorizar la gestión de cobro.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {vencidasFiltradas.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
                  <CheckCircle size={28} className="text-emerald-500" />
                  <span>¡Excelente! No hay cuotas vencidas en este momento.</span>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-red-500/5">
                        <TableHead>Contrato / Cuota</TableHead>
                        <TableHead>Comprador</TableHead>
                        <TableHead>Lote / Finca</TableHead>
                        <TableHead>Venció</TableHead>
                        <TableHead className="text-right">Monto + Mora</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vencidasPaginadas.map((item) => (
                        <TableRow key={`${item.negociacion.id}-${item.cuotaId}`}>
                          <TableCell className="whitespace-nowrap">
                            <span className="font-mono text-xs font-bold text-primary block">
                              {item.negociacion.codigo_negociacion}
                            </span>
                            <Badge variant="outline" className="text-[11px] mt-0.5">
                              Cuota #{item.numeroCuota}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <p className="font-medium text-sm">{nombreComprador(item.negociacion)}</p>
                            {item.negociacion.comprador?.telefono && (
                              <p className="text-xs text-muted-foreground">{item.negociacion.comprador.telefono}</p>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">{nombreLote(item.negociacion)}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className="text-xs block">{formatFechaCorta(item.fechaVencimiento)}</span>
                            <Badge variant="destructive" className="text-[10px] mt-0.5">
                              {Math.abs(item.diasDiferencia)} días atraso
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-bold text-red-600 dark:text-red-400 whitespace-nowrap">
                            {formatMoneda(item.montoPendiente + item.moraPendiente, simboloMoneda)}
                            {item.moraPendiente > 0 && (
                              <span className="block text-[10px] font-normal text-muted-foreground">
                                Mora: {formatMoneda(item.moraPendiente, simboloMoneda)}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button size="sm" onClick={() => abrirCobro(item.negociacion)} className="h-8 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                                <Wallet size={14} /> Cobrar
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => abrirEstadoCuenta(item.negociacion, 'plan')} className="h-8 gap-1 text-xs">
                                <Receipt size={14} /> Estado Cuenta
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <DataTablePagination
                    totalRegistros={vencidasFiltradas.length}
                    paginaActual={paginaActual}
                    registrosPorPagina={registrosPorPagina}
                    onCambiarPagina={setPaginaActual}
                    onCambiarRegistrosPorPagina={handleCambiarRegistrosPorPagina}
                    opcionesPorPagina={[10, 20, 100]}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 3: PRÓXIMOS VENCIMIENTOS ── */}
        <TabsContent value="proximas">
          <Card className="border-blue-500/20">
            <CardHeader className="py-3.5 px-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base text-blue-700 dark:text-blue-400 flex items-center gap-2">
                  <CalendarBlank size={18} weight="bold" /> Próximos Vencimientos ({proximasFiltradas.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Cuotas por vencer en los próximos {diasProximos} días.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1 bg-muted rounded-lg p-1 self-start">
                {([7, 15, 30] as const).map((d) => (
                  <Button
                    key={d}
                    type="button"
                    size="sm"
                    variant={diasProximos === d ? 'secondary' : 'ghost'}
                    className={`h-7 px-2.5 text-xs ${diasProximos === d ? 'bg-background shadow-xs font-semibold' : ''}`}
                    onClick={() => setDiasProximos(d)}
                  >
                    {d} días
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {proximasFiltradas.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  No hay cuotas próximas a vencer en los siguientes {diasProximos} días.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-blue-500/5">
                        <TableHead>Contrato / Cuota</TableHead>
                        <TableHead>Comprador</TableHead>
                        <TableHead>Lote / Finca</TableHead>
                        <TableHead>Fecha Vencimiento</TableHead>
                        <TableHead className="text-right">Monto Cuota</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {proximasPaginadas.map((item) => (
                        <TableRow key={`${item.negociacion.id}-${item.cuotaId}`}>
                          <TableCell className="whitespace-nowrap">
                            <span className="font-mono text-xs font-bold text-primary block">
                              {item.negociacion.codigo_negociacion}
                            </span>
                            <Badge variant="outline" className="text-[11px] mt-0.5">
                              Cuota #{item.numeroCuota}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <p className="font-medium text-sm">{nombreComprador(item.negociacion)}</p>
                            {item.negociacion.comprador?.telefono && (
                              <p className="text-xs text-muted-foreground">{item.negociacion.comprador.telefono}</p>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">{nombreLote(item.negociacion)}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className="text-xs block">{formatFechaCorta(item.fechaVencimiento)}</span>
                            <Badge className="text-[10px] mt-0.5 bg-blue-600 text-white">
                              {item.diasDiferencia === 0 ? 'Vence hoy' : `En ${item.diasDiferencia} día${item.diasDiferencia === 1 ? '' : 's'}`}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            {formatMoneda(item.montoPendiente, simboloMoneda)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button size="sm" onClick={() => abrirCobro(item.negociacion)} className="h-8 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                                <Wallet size={14} /> Cobrar
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => abrirEstadoCuenta(item.negociacion, 'plan')} className="h-8 gap-1 text-xs">
                                <Receipt size={14} /> Estado Cuenta
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <DataTablePagination
                    totalRegistros={proximasFiltradas.length}
                    paginaActual={paginaActual}
                    registrosPorPagina={registrosPorPagina}
                    onCambiarPagina={setPaginaActual}
                    onCambiarRegistrosPorPagina={handleCambiarRegistrosPorPagina}
                    opcionesPorPagina={[10, 20, 100]}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── MODAL: REGISTRAR PAGO / COBRO ── */}
      <Dialog open={modalPago} onOpenChange={setModalPago}>
        <DialogContent className="w-[min(95vw,520px)] max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet size={20} className="text-emerald-600" />
              Registrar Cobro — {negSeleccionada?.codigo_negociacion}
            </DialogTitle>
            <DialogDescription>
              {negSeleccionada ? `${nombreComprador(negSeleccionada)} · ${nombreLote(negSeleccionada)}` : ''}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmarPago} className="space-y-4">
            {negSeleccionada && (
              <div className="rounded-lg bg-muted/50 border p-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-muted-foreground block">Saldo Pendiente</span>
                  <span className="font-bold text-sm">{formatMoneda(negSeleccionada.saldo_capital_pendiente, simboloMoneda)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Cuota Sugerida</span>
                  <span className="font-bold text-sm">{formatMoneda(cuotaBaseSugerida, simboloMoneda)}</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tipo de Pago</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  value={formPago.tipo_pago}
                  onChange={(e) => {
                    const tp = e.target.value
                    setFormPago((prev) => ({
                      ...prev,
                      tipo_pago: tp,
                      monto: tp === 'pago_total' && negSeleccionada
                        ? Number(negSeleccionada.saldo_capital_pendiente || 0) + Number(moraEditada || 0)
                        : tp === 'cuota_normal'
                          ? Math.round((cuotaBaseSugerida + Number(moraEditada || 0)) * 100) / 100
                          : prev.monto,
                    }))
                  }}
                >
                  {negSeleccionada?.tipo_negociacion === 'contado' ? (
                    <option value="pago_total">Pago total (Contado)</option>
                  ) : (
                    <>
                      <option value="cuota_normal">Cuota mensual</option>
                      <option value="enganche">Enganche</option>
                      <option value="abono_capital">Abono a capital</option>
                      <option value="pago_total">Cancelación total</option>
                    </>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Fecha de Pago</Label>
                <Input
                  type="date"
                  value={formPago.fecha_pago}
                  onChange={(e) => setFormPago((prev) => ({ ...prev, fecha_pago: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Monto a Cobrar ({simboloMoneda}) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={formPago.monto}
                  onChange={(e) => setFormPago((prev) => ({ ...prev, monto: Number(e.target.value) }))}
                  className="font-bold text-base"
                />
              </div>

              {['cuota_normal', 'abono_capital', 'pago_total', 'pago_anticipado'].includes(formPago.tipo_pago) && (
                <div className="space-y-1.5">
                  <Label>Mora incluida ({cargandoMora ? 'calculando...' : `calc. ${formatMoneda(moraCalculada, simboloMoneda)}`})</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={moraEditada}
                    onChange={(e) => setMoraEditada(Math.max(0, Number(e.target.value)))}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Método de Pago</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  value={formPago.metodo_pago}
                  onChange={(e) => setFormPago((prev) => ({ ...prev, metodo_pago: e.target.value }))}
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="deposito">Depósito bancario</option>
                  <option value="cheque">Cheque</option>
                  <option value="tarjeta">Tarjeta</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Referencia Bancaria</Label>
                <Input
                  placeholder="Opcional"
                  value={formPago.referencia_bancaria}
                  onChange={(e) => setFormPago((prev) => ({ ...prev, referencia_bancaria: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Observaciones</Label>
              <Textarea
                rows={2}
                placeholder="Notas opcionales del cobro..."
                value={formPago.observaciones}
                onChange={(e) => setFormPago((prev) => ({ ...prev, observaciones: e.target.value }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalPago(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={guardandoPago} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5">
                <CheckCircle size={16} />
                {guardandoPago ? 'Registrando...' : 'Confirmar Cobro e Imprimir Ticket'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: ESTADO DE CUENTA COMPLETO (HISTORIAL, PLAN DE CUOTAS, CONDICIONES Y PDFs) ── */}
      <Dialog open={modalEstado} onOpenChange={setModalEstado}>
        <DialogContent className="w-[98vw] sm:w-[94vw] max-w-[1050px] max-h-[90vh] p-3 sm:p-6 overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-base sm:text-lg font-bold">
                  Estado de Cuenta: {negSeleccionada?.codigo_negociacion}
                </span>
                {negSeleccionada && (
                  <span className="block text-xs font-normal text-muted-foreground mt-0.5">
                    {nombreComprador(negSeleccionada)} · {nombreLote(negSeleccionada)} · Venta: {formatFechaCorta(negSeleccionada.fecha_negociacion)}
                  </span>
                )}
              </div>
              {negSeleccionada && renderBadgeEstado(negSeleccionada.estado)}
            </DialogTitle>
          </DialogHeader>

          {negSeleccionada && (
            <div className="space-y-3 py-1 text-sm">
              {/* Cabecera financiera rápida */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 bg-muted/40 rounded-xl border">
                  <span className="text-[11px] text-muted-foreground block">Precio del Lote</span>
                  <span className="font-bold text-sm">{formatMoneda(negSeleccionada.precio_final, simboloMoneda)}</span>
                </div>
                <div className="p-2.5 bg-muted/40 rounded-xl border">
                  <span className="text-[11px] text-muted-foreground block">Enganche Pagado</span>
                  <span className="font-bold text-sm text-emerald-600">{formatMoneda(negSeleccionada.enganche_pagado || 0, simboloMoneda)}</span>
                </div>
                <div className="p-2.5 bg-muted/40 rounded-xl border">
                  <span className="text-[11px] text-muted-foreground block">Capital Amortizado</span>
                  <span className="font-bold text-sm text-primary">{formatMoneda(negSeleccionada.total_capital_pagado || 0, simboloMoneda)}</span>
                </div>
                <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                  <span className="text-[11px] text-amber-700 dark:text-amber-400 block font-semibold">Saldo Pendiente</span>
                  <span className="font-extrabold text-amber-700 dark:text-amber-400 text-sm sm:text-base">
                    {formatMoneda(negSeleccionada.saldo_capital_pendiente, simboloMoneda)}
                  </span>
                </div>
              </div>

              {/* Pestañas */}
              <Tabs value={tabEstado} onValueChange={(v) => setTabEstado(v as any)} className="w-full">
                <TabsList className="grid grid-cols-3 w-full h-10 p-1 bg-muted/70 rounded-xl">
                  <TabsTrigger value="kardex" className="text-xs sm:text-sm font-semibold gap-1.5">
                    <Printer size={15} className="text-emerald-600" />
                    <span>Historial / Recibos</span>
                    {kardexMovimientos.length > 0 && (
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">{kardexMovimientos.length}</Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="plan" className="text-xs sm:text-sm font-semibold gap-1.5">
                    <Calendar size={15} />
                    <span>Plan de Pagos</span>
                    {planDetalle.length > 0 && (
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">{planDetalle.length}</Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="resumen" className="text-xs sm:text-sm font-semibold gap-1.5">
                    <Calculator size={15} />
                    <span>Condiciones</span>
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: HISTORIAL / KARDEX */}
                <TabsContent value="kardex" className="mt-3">
                  {cargandoEstado ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">Cargando historial de pagos...</p>
                  ) : kardexMovimientos.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground border rounded-xl">
                      No hay pagos registrados aún para este contrato.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
                      {kardexMovimientos.map((mov: any, idx: number) => (
                        <div key={`${mov.documento || 'mov'}-${idx}`} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border text-xs">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-sm">{mov.documento || `Mov #${idx + 1}`}</span>
                              <Badge variant="outline" className="text-[11px]">{formatFechaCorta(mov.fecha)}</Badge>
                              {mov.anulado && <Badge variant="destructive" className="text-[10px]">ANULADO</Badge>}
                            </div>
                            <p className="text-muted-foreground">{mov.concepto}</p>
                            <p className="text-foreground font-medium">
                              Abono: <span className="text-emerald-600 font-bold">{formatMoneda(mov.abono || 0, simboloMoneda)}</span>
                              {' · '}
                              Saldo restante: <span className="font-bold">{formatMoneda(mov.saldo || 0, simboloMoneda)}</span>
                            </p>
                          </div>
                          {mov.pago_id && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                size="sm"
                                className="h-8 px-2.5 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={() => pagoTerrenoService.descargarTicketPdf(mov.pago_id, mov.documento)}
                              >
                                <Printer size={14} /> Ticket 80mm
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-xs gap-1"
                                onClick={() => pagoTerrenoService.descargarReciboPdf(mov.pago_id, mov.documento)}
                              >
                                <FilePdf size={14} /> Recibo PDF
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* TAB 2: PLAN DE PAGOS */}
                <TabsContent value="plan" className="mt-3">
                  {planDetalle.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground border rounded-xl">
                      Este contrato no tiene plan de cuotas (venta de contado o reserva sin financiamiento).
                    </p>
                  ) : (
                    <div className="max-h-[45vh] overflow-auto border rounded-xl">
                      <Table>
                        <TableHeader className="bg-muted/60 sticky top-0">
                          <TableRow>
                            <TableHead className="text-xs">No.</TableHead>
                            <TableHead className="text-xs">Vencimiento</TableHead>
                            <TableHead className="text-xs text-right">Capital</TableHead>
                            <TableHead className="text-xs text-right">Interés</TableHead>
                            <TableHead className="text-xs text-right">Cuota Total</TableHead>
                            <TableHead className="text-xs text-right">Saldo</TableHead>
                            <TableHead className="text-xs">Estado</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {planDetalle.map((c: any) => (
                            <TableRow key={c.id || c.numero_cuota} className="text-xs">
                              <td className="p-2 font-mono font-semibold">{c.numero_cuota}</td>
                              <td className="p-2 whitespace-nowrap">{formatFechaCorta(c.fecha_vencimiento)}</td>
                              <td className="p-2 text-right">{formatMoneda(c.cuota_capital || 0, simboloMoneda)}</td>
                              <td className="p-2 text-right">{formatMoneda(c.cuota_interes || 0, simboloMoneda)}</td>
                              <td className="p-2 text-right font-bold">{formatMoneda(c.cuota_monto_total ?? c.monto_cuota ?? 0, simboloMoneda)}</td>
                              <td className="p-2 text-right">{formatMoneda(c.saldo_capital_restante || 0, simboloMoneda)}</td>
                              <td className="p-2">
                                <Badge variant={c.estado === 'pagada' ? 'default' : c.estado === 'vencida' ? 'destructive' : 'outline'} className="text-[10px] uppercase">
                                  {c.estado}
                                </Badge>
                              </td>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </TabsContent>

                {/* TAB 3: CONDICIONES */}
                <TabsContent value="resumen" className="mt-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl border bg-muted/20 text-xs">
                    <div>
                      <span className="text-muted-foreground block">Comprador</span>
                      <span className="font-semibold text-sm">{nombreComprador(negSeleccionada)}</span>
                      {negSeleccionada.comprador?.dpi && <span className="block text-muted-foreground">DPI: {negSeleccionada.comprador.dpi}</span>}
                      {negSeleccionada.comprador?.telefono && <span className="block text-muted-foreground">Tel: {negSeleccionada.comprador.telefono}</span>}
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Lote / Proyecto</span>
                      <span className="font-semibold text-sm">{nombreLote(negSeleccionada)}</span>
                      <span className="block text-muted-foreground capitalize">
                        Modalidad: {negSeleccionada.tipo_negociacion} · Plazo: {negSeleccionada.plazo_meses} meses
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Cuota Mensual Pactada</span>
                      <span className="font-bold text-sm">{formatMoneda(negSeleccionada.cuota_mensual || 0, simboloMoneda)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Tasa de Interés Anual</span>
                      <span className="font-bold text-sm">{Number(negSeleccionada.tasa_interes || 0)}%</span>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              {/* Acciones de descarga y cobro rápido */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => descargarDoc('estado', negSeleccionada)}
                    disabled={descargandoDoc === `estado-${negSeleccionada.id}`}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <FilePdf size={14} className="text-red-500" /> Estado de Cuenta PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => descargarDoc('plan', negSeleccionada)}
                    disabled={descargandoDoc === `plan-${negSeleccionada.id}`}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <DownloadSimple size={14} /> Plan de Pagos PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => descargarDoc('contrato', negSeleccionada)}
                    disabled={descargandoDoc === `contrato-${negSeleccionada.id}`}
                    className="h-8 gap-1.5 text-xs text-emerald-700 border-emerald-300"
                  >
                    <FileText size={14} /> Promesa PDF
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  {negSeleccionada.estado !== 'rescindida' && negSeleccionada.estado !== 'pagada_total' && (
                    <Button
                      size="sm"
                      className="h-8 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      onClick={() => {
                        setModalEstado(false)
                        abrirCobro(negSeleccionada)
                      }}
                    >
                      <Wallet size={14} /> Cobrar este contrato
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => setModalEstado(false)} className="h-8 text-xs">
                    Cerrar
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
