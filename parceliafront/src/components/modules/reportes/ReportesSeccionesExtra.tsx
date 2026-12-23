import { useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import {
  TrendUp,
  TrendDown,
  ListBullets,
  Wallet,
  Buildings,
  Users,
  Bank,
  UserCircle,
  CurrencyDollar,
  CheckCircle,
  Clock,
  Scales,
} from '@phosphor-icons/react'
import type { OtroGastoMovimiento } from '@/types/otrosGastos.types'
import type { ComisionItem, ComisionistaItem, FinancistaItem } from '@/lib/api'

export interface CompraFincaReporteItem {
  id: number
  codigo?: string
  nombre: string
  vendedor_nombre?: string | null
  ubicacion?: string | null
  municipio?: string | null
  departamento?: string | null
  precio_compra: number
  gastos_escrituracion?: number
  tipo_compra: string
  enganche?: number
  numero_cuotas?: number
  pagado: number
  pendiente: number
  urbanizacion?: number
  escrituras?: number
  area_total_m2?: number
  estado: string
}

const fmtQ = (valor: number | string | null | undefined) =>
  `Q${Number(valor || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fmtFecha = (valor?: string | null) => {
  if (!valor) return '—'
  const s = String(valor).slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('es-GT')
  }
  return s
}

// ── SECCIÓN 2: OTROS INGRESOS ────────────────────────────────────────────────

export function ReporteOtrosIngresosSection({
  movimientos,
  cargando,
}: {
  movimientos: OtroGastoMovimiento[]
  cargando: boolean
}) {
  const [subTab, setSubTab] = useState<'todos' | 'ingreso' | 'egreso'>('todos')

  const resumen = useMemo(() => {
    const vigentes = movimientos.filter((m) => m.estado !== 'anulado')
    const ingresos = vigentes.filter((m) => m.tipo === 'ingreso')
    const egresos = vigentes.filter((m) => m.tipo === 'egreso')
    const montoIngresos = ingresos.reduce((s, m) => s + Number(m.monto || 0), 0)
    const montoEgresos = egresos.reduce((s, m) => s + Number(m.monto || 0), 0)
    return {
      totalMovimientos: vigentes.length,
      cantIngresos: ingresos.length,
      cantEgresos: egresos.length,
      montoIngresos,
      montoEgresos,
      balance: montoIngresos - montoEgresos,
      ingresos,
      egresos,
    }
  }, [movimientos])

  const lista = useMemo(() => {
    if (subTab === 'ingreso') return movimientos.filter((m) => m.tipo === 'ingreso')
    if (subTab === 'egreso') return movimientos.filter((m) => m.tipo === 'egreso')
    return movimientos
  }, [movimientos, subTab])

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <ListBullets size={16} className="text-primary" />
              Cantidad de Movimientos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-foreground">{resumen.totalMovimientos}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.cantIngresos} ingreso{resumen.cantIngresos === 1 ? '' : 's'} · {resumen.cantEgresos} egreso{resumen.cantEgresos === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <TrendUp size={16} className="text-emerald-600" />
              Monto de Ingresos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-emerald-600">{fmtQ(resumen.montoIngresos)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.cantIngresos} movimiento{resumen.cantIngresos === 1 ? '' : 's'} de ingreso
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <TrendDown size={16} className="text-red-600" />
              Monto de Egresos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-red-600">{fmtQ(resumen.montoEgresos)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.cantEgresos} movimiento{resumen.cantEgresos === 1 ? '' : 's'} de egreso
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Scales size={16} className="text-blue-600" />
              Balance Neto
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-black ${resumen.balance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {fmtQ(resumen.balance)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Ingresos menos egresos aplicados</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as any)} className="space-y-4">
        <TabsList className="bg-muted/80 p-1 rounded-xl flex-wrap h-auto">
          <TabsTrigger value="todos" className="rounded-lg gap-2 text-xs">
            <ListBullets size={15} /> Todos ({movimientos.length})
          </TabsTrigger>
          <TabsTrigger value="ingreso" className="rounded-lg gap-2 text-xs">
            <TrendUp size={15} className="text-emerald-600" /> Ingresos ({movimientos.filter((m) => m.tipo === 'ingreso').length})
          </TabsTrigger>
          <TabsTrigger value="egreso" className="rounded-lg gap-2 text-xs">
            <TrendDown size={15} className="text-red-600" /> Egresos ({movimientos.filter((m) => m.tipo === 'egreso').length})
          </TabsTrigger>
        </TabsList>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Detalle de {subTab === 'ingreso' ? 'Ingresos' : subTab === 'egreso' ? 'Egresos' : 'Ingresos y Egresos'} ({lista.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Movimientos registrados en el módulo de Otros Ingresos / Gastos.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {cargando ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Cargando movimientos...</div>
            ) : lista.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">No hay movimientos registrados en esta vista.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Categoría / Concepto</TableHead>
                      <TableHead>Recibo</TableHead>
                      <TableHead>Forma Pago</TableHead>
                      <TableHead>Usuario</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lista.map((m) => (
                      <TableRow key={m.id} className={m.estado === 'anulado' ? 'opacity-60' : ''}>
                        <TableCell className="text-xs whitespace-nowrap">{fmtFecha(m.fecha)}</TableCell>
                        <TableCell>
                          {m.tipo === 'ingreso' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30">Ingreso</Badge>
                          ) : (
                            <Badge className="bg-red-500/15 text-red-700 border-red-500/30">Egreso</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-sm">{m.concepto}</p>
                          {(m.tipo_gasto?.nombre || m.descripcion) && (
                            <p className="text-xs text-muted-foreground">
                              {[m.tipo_gasto?.nombre, m.descripcion].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{m.numero_recibo || '—'}</TableCell>
                        <TableCell className="text-xs capitalize">{m.forma_pago || 'efectivo'}</TableCell>
                        <TableCell className="text-xs">{m.user?.name || '—'}</TableCell>
                        <TableCell>
                          <Badge variant={m.estado === 'anulado' ? 'outline' : 'secondary'} className="capitalize text-xs">
                            {m.estado}
                          </Badge>
                        </TableCell>
                        <TableCell className={`text-right font-bold whitespace-nowrap ${m.tipo === 'ingreso' ? 'text-emerald-600' : 'text-red-600'}`}>
                          {m.tipo === 'ingreso' ? '+' : '-'}{fmtQ(m.monto)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </Tabs>
    </div>
  )
}

// ── SECCIÓN 3: COMPRAS / FINCAS ──────────────────────────────────────────────

export function ReporteComprasFincasSection({
  fincas,
  cargando,
}: {
  fincas: CompraFincaReporteItem[]
  cargando: boolean
}) {
  const [subTab, setSubTab] = useState<'todas' | 'contado' | 'credito'>('todas')

  const resumen = useMemo(() => {
    const contado = fincas.filter((f) => (f.tipo_compra || 'contado').toLowerCase() === 'contado')
    const credito = fincas.filter((f) => (f.tipo_compra || 'contado').toLowerCase() !== 'contado')
    const totalCompra = fincas.reduce((s, f) => s + Number(f.precio_compra || 0), 0)
    const totalContado = contado.reduce((s, f) => s + Number(f.precio_compra || 0), 0)
    const totalCredito = credito.reduce((s, f) => s + Number(f.precio_compra || 0), 0)
    const totalPagado = fincas.reduce((s, f) => s + Number(f.pagado || 0), 0)
    const totalPendiente = fincas.reduce((s, f) => s + Number(f.pendiente || 0), 0)
    return {
      cantidad: fincas.length,
      cantContado: contado.length,
      cantCredito: credito.length,
      totalCompra,
      totalContado,
      totalCredito,
      totalPagado,
      totalPendiente,
    }
  }, [fincas])

  const lista = useMemo(() => {
    if (subTab === 'contado') return fincas.filter((f) => (f.tipo_compra || 'contado').toLowerCase() === 'contado')
    if (subTab === 'credito') return fincas.filter((f) => (f.tipo_compra || 'contado').toLowerCase() !== 'contado')
    return fincas
  }, [fincas, subTab])

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Buildings size={16} className="text-primary" />
              Cantidad de Fincas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-foreground">{resumen.cantidad}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.cantContado} al contado · {resumen.cantCredito} al crédito
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <CurrencyDollar size={16} className="text-teal-600" />
              Total Compra
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-foreground">{fmtQ(resumen.totalCompra)}</div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Contado: {fmtQ(resumen.totalContado)} · Crédito: {fmtQ(resumen.totalCredito)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <CheckCircle size={16} className="text-emerald-600" />
              Total Pagado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-emerald-600">{fmtQ(resumen.totalPagado)}</div>
            <p className="text-xs text-muted-foreground mt-1">Abonado a propietarios de fincas</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Clock size={16} className="text-amber-600" />
              Falta por Pagar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-amber-600">{fmtQ(resumen.totalPendiente)}</div>
            <p className="text-xs text-muted-foreground mt-1">Saldo pendiente de compra</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as any)} className="space-y-4">
        <TabsList className="bg-muted/80 p-1 rounded-xl flex-wrap h-auto">
          <TabsTrigger value="todas" className="rounded-lg gap-2 text-xs">
            <Buildings size={15} /> Todas las Fincas ({resumen.cantidad})
          </TabsTrigger>
          <TabsTrigger value="contado" className="rounded-lg gap-2 text-xs">
            Al Contado ({resumen.cantContado})
          </TabsTrigger>
          <TabsTrigger value="credito" className="rounded-lg gap-2 text-xs">
            Al Crédito ({resumen.cantCredito})
          </TabsTrigger>
        </TabsList>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Detalle de Compras de Fincas ({lista.length})</CardTitle>
            <CardDescription className="text-xs">
              Valor de compra, pagos realizados, saldo pendiente y gastos de urbanización por finca.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {cargando ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Cargando compras de fincas...</div>
            ) : lista.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">No hay compras de fincas en esta categoría.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Finca</TableHead>
                      <TableHead>Vendedor</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead className="text-right">Precio Compra</TableHead>
                      <TableHead className="text-right">Pagado</TableHead>
                      <TableHead className="text-right">Falta por Pagar</TableHead>
                      <TableHead className="text-right">Urbanización</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lista.map((f) => (
                      <TableRow key={f.id}>
                        <TableCell>
                          <p className="font-semibold text-sm">{f.nombre}</p>
                          <p className="text-xs text-muted-foreground">
                            {[f.codigo, f.municipio, f.departamento].filter(Boolean).join(' · ') || f.ubicacion || '—'}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs">{f.vendedor_nombre || '—'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize text-xs">
                            {f.tipo_compra === 'contado' ? 'Al Contado' : 'Al Crédito'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-bold whitespace-nowrap">{fmtQ(f.precio_compra)}</TableCell>
                        <TableCell className="text-right font-semibold text-emerald-600 whitespace-nowrap">{fmtQ(f.pagado)}</TableCell>
                        <TableCell className="text-right font-bold text-amber-600 whitespace-nowrap">{fmtQ(f.pendiente)}</TableCell>
                        <TableCell className="text-right text-xs whitespace-nowrap">{fmtQ(f.urbanizacion || 0)}</TableCell>
                        <TableCell>
                          <Badge
                            className={
                              f.pendiente <= 0.01
                                ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-700 border-amber-500/30'
                            }
                          >
                            {f.estado}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </Tabs>
    </div>
  )
}

// ── SECCIÓN 4: COMISIONISTAS ─────────────────────────────────────────────────

export function ReporteComisionistasSection({
  comisionistas,
  comisiones,
  cargando,
}: {
  comisionistas: ComisionistaItem[]
  comisiones: ComisionItem[]
  cargando: boolean
}) {
  const [subTab, setSubTab] = useState<'resumen' | 'todas' | 'pendientes' | 'pagadas'>('resumen')

  const resumen = useMemo(() => {
    const totalComisiones = comisiones.reduce((s, c) => s + Number(c.monto_comision || 0), 0)
    const totalPagado = comisiones.reduce((s, c) => s + Number(c.pagado || 0), 0)
    const totalPendiente = comisiones.reduce((s, c) => s + Number(c.pendiente || 0), 0)

    const porPersonaMap = new Map<number, {
      id: number
      nombre: string
      telefono?: string | null
      dpi?: string | null
      cantidad: number
      total: number
      pagado: number
      pendiente: number
    }>()

    for (const p of comisionistas) {
      porPersonaMap.set(p.id, {
        id: p.id,
        nombre: p.nombre,
        telefono: p.telefono,
        dpi: p.dpi,
        cantidad: 0,
        total: 0,
        pagado: 0,
        pendiente: 0,
      })
    }

    for (const c of comisiones) {
      const existing = porPersonaMap.get(c.comisionista_id) || {
        id: c.comisionista_id,
        nombre: c.comisionista?.nombre || `Comisionista #${c.comisionista_id}`,
        telefono: c.comisionista?.telefono,
        dpi: c.comisionista?.dpi,
        cantidad: 0,
        total: 0,
        pagado: 0,
        pendiente: 0,
      }
      existing.cantidad += 1
      existing.total += Number(c.monto_comision || 0)
      existing.pagado += Number(c.pagado || 0)
      existing.pendiente += Number(c.pendiente || 0)
      porPersonaMap.set(c.comisionista_id, existing)
    }

    return {
      cantComisionistas: comisionistas.length || porPersonaMap.size,
      cantComisiones: comisiones.length,
      totalComisiones,
      totalPagado,
      totalPendiente,
      porPersona: Array.from(porPersonaMap.values()).sort((a, b) => b.total - a.total),
    }
  }, [comisionistas, comisiones])

  const comisionesFiltradas = useMemo(() => {
    if (subTab === 'pendientes') return comisiones.filter((c) => Number(c.pendiente || 0) > 0.01)
    if (subTab === 'pagadas') return comisiones.filter((c) => Number(c.pendiente || 0) <= 0.01)
    return comisiones
  }, [comisiones, subTab])

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Users size={16} className="text-primary" />
              Cantidad de Comisionistas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-foreground">{resumen.cantComisionistas}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.cantComisiones} comisión{resumen.cantComisiones === 1 ? '' : 'es'} registrada{resumen.cantComisiones === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <CurrencyDollar size={16} className="text-teal-600" />
              Total de Comisiones
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-foreground">{fmtQ(resumen.totalComisiones)}</div>
            <p className="text-xs text-muted-foreground mt-1">Monto total generado en comisiones</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <CheckCircle size={16} className="text-emerald-600" />
              Total Pagado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-emerald-600">{fmtQ(resumen.totalPagado)}</div>
            <p className="text-xs text-muted-foreground mt-1">Comisiones liquidadas o abonadas</p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Clock size={16} className="text-amber-600" />
              Falta por Pagar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-amber-600">{fmtQ(resumen.totalPendiente)}</div>
            <p className="text-xs text-muted-foreground mt-1">Saldo pendiente a comisionistas</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as any)} className="space-y-4">
        <TabsList className="bg-muted/80 p-1 rounded-xl flex-wrap h-auto">
          <TabsTrigger value="resumen" className="rounded-lg gap-2 text-xs">
            <Users size={15} /> Por Comisionista ({resumen.porPersona.length})
          </TabsTrigger>
          <TabsTrigger value="todas" className="rounded-lg gap-2 text-xs">
            Detalle de Comisiones ({comisiones.length})
          </TabsTrigger>
          <TabsTrigger value="pendientes" className="rounded-lg gap-2 text-xs">
            Pendientes ({comisiones.filter((c) => Number(c.pendiente || 0) > 0.01).length})
          </TabsTrigger>
          <TabsTrigger value="pagadas" className="rounded-lg gap-2 text-xs">
            Pagadas ({comisiones.filter((c) => Number(c.pendiente || 0) <= 0.01).length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="resumen">
          <Card className="border-border/80 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Resumen por Comisionista ({resumen.porPersona.length})</CardTitle>
              <CardDescription className="text-xs">Acumulado de comisiones, pagado y pendiente por cada asesor.</CardDescription>
            </CardHeader>
            <CardContent>
              {cargando ? (
                <div className="py-10 text-center text-sm text-muted-foreground">Cargando comisionistas...</div>
              ) : resumen.porPersona.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">No hay comisionistas registrados.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Comisionista</TableHead>
                        <TableHead>Contacto</TableHead>
                        <TableHead className="text-center">Comisiones</TableHead>
                        <TableHead className="text-right">Total Comisión</TableHead>
                        <TableHead className="text-right">Pagado</TableHead>
                        <TableHead className="text-right">Falta por Pagar</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {resumen.porPersona.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-semibold text-sm">{p.nombre}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {[p.telefono, p.dpi ? `DPI: ${p.dpi}` : null].filter(Boolean).join(' · ') || '—'}
                          </TableCell>
                          <TableCell className="text-center font-semibold">{p.cantidad}</TableCell>
                          <TableCell className="text-right font-bold whitespace-nowrap">{fmtQ(p.total)}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-600 whitespace-nowrap">{fmtQ(p.pagado)}</TableCell>
                          <TableCell className="text-right font-bold text-amber-600 whitespace-nowrap">{fmtQ(p.pendiente)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {(['todas', 'pendientes', 'pagadas'] as const).map((tabKey) => (
          <TabsContent key={tabKey} value={tabKey}>
            <Card className="border-border/80 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Detalle de Comisiones ({comisionesFiltradas.length})</CardTitle>
                <CardDescription className="text-xs">Detalle por venta/contrato con monto pagado y saldo pendiente.</CardDescription>
              </CardHeader>
              <CardContent>
                {cargando ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">Cargando comisiones...</div>
                ) : comisionesFiltradas.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">No hay comisiones en esta vista.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Comisionista</TableHead>
                          <TableHead>Contrato / Lote</TableHead>
                          <TableHead>Regla / Concepto</TableHead>
                          <TableHead className="text-right">Monto Venta</TableHead>
                          <TableHead className="text-right">Comisión</TableHead>
                          <TableHead className="text-right">Pagado</TableHead>
                          <TableHead className="text-right">Pendiente</TableHead>
                          <TableHead>Estado</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {comisionesFiltradas.map((c) => (
                          <TableRow key={c.id}>
                            <TableCell className="font-medium text-sm">{c.comisionista?.nombre || `#${c.comisionista_id}`}</TableCell>
                            <TableCell className="text-xs">
                              <span className="font-mono font-bold text-primary block">{c.negociacion?.codigo_negociacion || '—'}</span>
                              {c.lote?.numero_lote || c.lote?.codigo_unico || ''}
                            </TableCell>
                            <TableCell className="text-xs">{c.regla?.nombre || c.descripcion || '—'}</TableCell>
                            <TableCell className="text-right text-xs whitespace-nowrap">{fmtQ(c.monto_venta)}</TableCell>
                            <TableCell className="text-right font-bold whitespace-nowrap">{fmtQ(c.monto_comision)}</TableCell>
                            <TableCell className="text-right font-semibold text-emerald-600 whitespace-nowrap">{fmtQ(c.pagado)}</TableCell>
                            <TableCell className="text-right font-bold text-amber-600 whitespace-nowrap">{fmtQ(c.pendiente)}</TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  Number(c.pendiente || 0) <= 0.01
                                    ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 capitalize'
                                    : 'bg-amber-500/15 text-amber-700 border-amber-500/30 capitalize'
                                }
                              >
                                {c.estado || (Number(c.pendiente || 0) <= 0.01 ? 'Pagada' : 'Pendiente')}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}

// ── SECCIÓN 5: FINANCIAMIENTOS ───────────────────────────────────────────────

export function ReporteFinanciamientosSection({
  financistas,
  cargando,
}: {
  financistas: FinancistaItem[]
  cargando: boolean
}) {
  const [subTab, setSubTab] = useState<'todos' | 'cooperativa' | 'particular' | 'banco'>('todos')

  const resumen = useMemo(() => {
    const cooperativas = financistas.filter((f) => (f.tipo || '').toLowerCase() === 'cooperativa')
    const particulares = financistas.filter((f) => (f.tipo || '').toLowerCase() === 'particular')
    const bancos = financistas.filter((f) => (f.tipo || '').toLowerCase() === 'banco')

    const totalMonto = financistas.reduce((s, f) => s + Number(f.monto || 0), 0)
    const totalInteres = financistas.reduce((s, f) => s + Number(f.interes_total || 0), 0)
    const capitalPagado = financistas.reduce((s, f) => s + Number(f.capital_pagado || 0), 0)
    const interesPagado = financistas.reduce((s, f) => s + Number(f.interes_pagado || 0), 0)
    const moraPagada = financistas.reduce((s, f) => s + Number(f.mora_pagada || 0), 0)
    const saldoCapital = financistas.reduce((s, f) => s + Number(f.saldo_capital || 0), 0)
    const interesPendiente = financistas.reduce((s, f) => s + Number(f.interes_pendiente || 0), 0)

    return {
      cantidad: financistas.length,
      cantCooperativas: cooperativas.length,
      cantParticulares: particulares.length,
      cantBancos: bancos.length,
      totalMonto,
      totalInteres,
      totalPagado: capitalPagado + interesPagado + moraPagada,
      capitalPagado,
      interesPagado,
      totalPendiente: saldoCapital + interesPendiente,
      saldoCapital,
      interesPendiente,
    }
  }, [financistas])

  const lista = useMemo(() => {
    if (subTab === 'todos') return financistas
    return financistas.filter((f) => (f.tipo || '').toLowerCase() === subTab)
  }, [financistas, subTab])

  const etiquetaTipo = (tipo?: string) => {
    const t = (tipo || '').toLowerCase()
    if (t === 'cooperativa') return 'Cooperativa'
    if (t === 'particular') return 'Persona Particular'
    if (t === 'banco') return 'Banco'
    return tipo || 'Otro'
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Bank size={16} className="text-primary" />
              Cantidad de Financiamientos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-foreground">{resumen.cantidad}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {resumen.cantCooperativas} coop. · {resumen.cantParticulares} part. · {resumen.cantBancos} bancos
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Wallet size={16} className="text-teal-600" />
              Total de Financiamiento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-foreground">{fmtQ(resumen.totalMonto)}</div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Interés proyectado: {fmtQ(resumen.totalInteres)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <CheckCircle size={16} className="text-emerald-600" />
              Total Pagado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-emerald-600">{fmtQ(resumen.totalPagado)}</div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Capital: {fmtQ(resumen.capitalPagado)} · Interés: {fmtQ(resumen.interesPagado)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
              <Clock size={16} className="text-amber-600" />
              Falta por Pagar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-amber-600">{fmtQ(resumen.totalPendiente)}</div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Capital: {fmtQ(resumen.saldoCapital)} · Interés: {fmtQ(resumen.interesPendiente)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as any)} className="space-y-4">
        <TabsList className="bg-muted/80 p-1 rounded-xl flex-wrap h-auto">
          <TabsTrigger value="todos" className="rounded-lg gap-2 text-xs">
            Todos ({resumen.cantidad})
          </TabsTrigger>
          <TabsTrigger value="cooperativa" className="rounded-lg gap-2 text-xs">
            <Buildings size={15} /> Cooperativas ({resumen.cantCooperativas})
          </TabsTrigger>
          <TabsTrigger value="particular" className="rounded-lg gap-2 text-xs">
            <UserCircle size={15} /> Personas Particulares ({resumen.cantParticulares})
          </TabsTrigger>
          <TabsTrigger value="banco" className="rounded-lg gap-2 text-xs">
            <Bank size={15} /> Bancos ({resumen.cantBancos})
          </TabsTrigger>
        </TabsList>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Detalle de Financiamientos {subTab === 'todos' ? '' : `— ${etiquetaTipo(subTab)}`} ({lista.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Capital financiado, intereses, abonos realizados y saldo pendiente por acreedor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {cargando ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Cargando financiamientos...</div>
            ) : lista.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">No hay financiamientos registrados en esta categoría.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Financista / Acreedor</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Finca / Destino</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-xs">Tasa / Plazo</TableHead>
                      <TableHead className="text-right">Pagado</TableHead>
                      <TableHead className="text-right">Falta por Pagar</TableHead>
                      <TableHead>Vencimiento</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lista.map((f) => {
                      const pagado = Number(f.capital_pagado || 0) + Number(f.interes_pagado || 0) + Number(f.mora_pagada || 0)
                      const pendiente = Number(f.saldo_capital || 0) + Number(f.interes_pendiente || 0)
                      return (
                        <TableRow key={f.id}>
                          <TableCell>
                            <p className="font-semibold text-sm">{f.nombre}</p>
                            {f.dpi && <p className="text-xs text-muted-foreground">DPI: {f.dpi}</p>}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{etiquetaTipo(f.tipo)}</Badge>
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-medium block">{f.finca?.nombre || '—'}</span>
                            <span className="text-muted-foreground capitalize">{f.destino || ''}</span>
                          </TableCell>
                          <TableCell className="text-right font-bold whitespace-nowrap">{fmtQ(f.monto)}</TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            {f.tasa_anual ? `${f.tasa_anual}%` : '0%'} · {f.plazo ? `${f.plazo}m` : '—'}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-emerald-600 whitespace-nowrap">
                            {fmtQ(pagado)}
                            <span className="block text-[10px] font-normal text-muted-foreground">
                              Cap: {fmtQ(f.capital_pagado)}
                            </span>
                          </TableCell>
                          <TableCell className="text-right font-bold text-amber-600 whitespace-nowrap">
                            {fmtQ(pendiente)}
                            <span className="block text-[10px] font-normal text-muted-foreground">
                              Cap: {fmtQ(f.saldo_capital)}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">{fmtFecha(f.fecha_vencimiento)}</TableCell>
                          <TableCell>
                            <Badge
                              className={
                                f.estado === 'liquidado' || pendiente <= 0.01
                                  ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 capitalize'
                                  : 'bg-amber-500/15 text-amber-700 border-amber-500/30 capitalize'
                              }
                            >
                              {f.estado || (pendiente <= 0.01 ? 'Liquidado' : 'Vigente')}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </Tabs>
    </div>
  )
}
