<?php

namespace App\Http\Controllers;

use App\Models\Cliente;
use App\Models\CreditoPrendario;
use App\Models\Venta;
use App\Models\Prenda;
use App\Models\User;
use App\Models\Negociacion;
use App\Models\Lote;
use App\Models\PagoTerreno;
use App\Models\OtroGastoMovimiento;
use App\Models\Financista;
use App\Models\FinancistaPago;
use App\Models\ComisionPago;
use App\Models\Finca;
use App\Models\FincaGastoUrbanizacion;
use App\Models\MovimientoCaja;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Carbon\Carbon;

class DashboardController extends Controller
{
    /**
     * Cuando el usuario no tiene permiso de dashboard, se devuelve
     * un payload seguro para que frontend muestre bienvenida genérica.
     */
    private function getWelcomeDashboardData(): array
    {
        return [
            'total_clientes' => 0,
            'creditos_activos' => 0,
            'creditos_vencidos' => 0,
            'total_prestado' => 0,
            'total_saldo' => 0,
            'total_recuperado' => 0,
            'creditos_por_estado' => [],
            'ventas_mes_actual' => 0,
            'prendas_en_inventario' => 0,
            'creditos_proximos_vencer' => 0,
            'fecha_consulta' => Carbon::now()->toIso8601String(),
            'modo_bienvenida' => true,
            'mensaje_bienvenida' => '¡Bienvenido a DigiPrenda! 👋, Todo está listo para comenzar.Utiliza el menú lateral para acceder a las herramientas disponibles.',
        ];
    }

    private function userCanViewDashboard(): bool
    {
        /** @var User|null $user */
        $user = Auth::user();

        if (!$user instanceof User) {
            return false;
        }

        return $user->hasPermission('dashboard', 'ver');
    }

    /**
     * Obtiene las estadísticas generales del dashboard
     */
    public function index(): JsonResponse
    {
        if (!$this->userCanViewDashboard()) {
            return response()->json([
                'success' => true,
                'message' => 'Acceso al dashboard restringido. Mostrando bienvenida.',
                'data' => $this->getWelcomeDashboardData(),
            ]);
        }

        try {
            // Total de clientes activos
            $totalClientes = Cliente::where('estado', 'activo')
                ->where('eliminado', false)
                ->count();

            // Métricas Inmobiliarias (Negociaciones de Terrenos)
            $totalNegociaciones = Negociacion::count();

            if ($totalNegociaciones > 0 || Lote::count() > 0) {
                // Modo Inmobiliario / Parcelia
                $creditosActivos = Negociacion::whereIn('estado', ['activa', 'en_mora'])->count();
                $creditosVencidos = Negociacion::where('estado', 'en_mora')->count();
                $totalPrestado = (float) Negociacion::whereIn('estado', ['activa', 'en_mora', 'pagada_total'])->sum('precio_final');
                $totalSaldo = (float) Negociacion::whereIn('estado', ['activa', 'en_mora'])->sum('saldo_capital_pendiente');
                $totalRecuperado = (float) PagoTerreno::where('anulado', false)->sum('monto_total');
                $prendasEnInventario = Lote::count();

                $lotesDisponibles = Lote::where('estado', 'disponible')->count();
                $lotesReservados = Lote::where('estado', 'reservado')->count();
                $lotesVendidos = Lote::whereIn('estado', ['vendido', 'en_negociacion', 'pagado'])->count();

                $ventasMesActual = (float) PagoTerreno::where('anulado', false)
                    ->whereMonth('fecha_pago', Carbon::now()->month)
                    ->whereYear('fecha_pago', Carbon::now()->year)
                    ->sum('monto_total');

                $creditosPorEstado = Negociacion::select('estado', DB::raw('count(*) as total'))
                    ->groupBy('estado')
                    ->get()
                    ->pluck('total', 'estado');

                $creditosProximosVencer = 0;

                // ── Resumen de Ingresos del sistema ──────────────────────────────
                $ingresosContado = (float) PagoTerreno::query()
                    ->join('negociaciones', 'negociaciones.id', '=', 'pago_terrenos.negociacion_id')
                    ->where('pago_terrenos.anulado', false)
                    ->whereNull('negociaciones.deleted_at')
                    ->where('negociaciones.estado', '!=', 'rescindida')
                    ->where('negociaciones.tipo_negociacion', 'contado')
                    ->sum('pago_terrenos.monto_total');

                $ingresosEnganchesCuotas = (float) PagoTerreno::query()
                    ->join('negociaciones', 'negociaciones.id', '=', 'pago_terrenos.negociacion_id')
                    ->where('pago_terrenos.anulado', false)
                    ->whereNull('negociaciones.deleted_at')
                    ->where('negociaciones.estado', '!=', 'rescindida')
                    ->where('negociaciones.tipo_negociacion', '!=', 'contado')
                    ->sum('pago_terrenos.monto_total');

                $otrosIngresos = Schema::hasTable('otro_gasto_movimientos')
                    ? (float) OtroGastoMovimiento::where('tipo', 'ingreso')->where('estado', 'aplicado')->sum('monto')
                    : 0.0;

                $ingresosFinanciamientos = Schema::hasTable('financistas')
                    ? (float) Financista::sum('monto')
                    : 0.0;

                $otroMovIds = Schema::hasTable('otro_gasto_movimientos')
                    ? OtroGastoMovimiento::whereNotNull('movimiento_caja_id')->pluck('movimiento_caja_id')->all()
                    : [];

                $otrosIngresosCaja = Schema::hasTable('movimiento_cajas')
                    ? (float) MovimientoCaja::where('estado', 'aplicado')
                        ->whereIn('tipo', ['ingreso', 'incremento'])
                        ->when(!empty($otroMovIds), fn ($q) => $q->whereNotIn('id', $otroMovIds))
                        ->where('concepto', 'not like', 'Inversión recibida%')
                        ->sum('monto')
                    : 0.0;

                // ── Resumen de Egresos del sistema ───────────────────────────────
                $egresosGastos = Schema::hasTable('otro_gasto_movimientos')
                    ? (float) OtroGastoMovimiento::where('tipo', 'egreso')->where('estado', 'aplicado')->sum('monto')
                    : 0.0;

                $egresosComisiones = Schema::hasTable('comision_pagos')
                    ? (float) ComisionPago::sum('monto')
                    : 0.0;

                $egresosFinanciamientos = Schema::hasTable('financista_pagos')
                    ? (float) FinancistaPago::selectRaw('COALESCE(SUM(monto_capital + monto_interes + monto_mora), 0) as total')->value('total')
                    : 0.0;

                $egresosCompraFincas = 0.0;
                if (Schema::hasTable('fincas')) {
                    $fincasPagos = Finca::query()
                        ->withSum('pagosCompra as pagado_estado', 'monto')
                        ->withSum('cuotasCompra as pagado_cuotas', 'monto_pagado')
                        ->get();
                    foreach ($fincasPagos as $f) {
                        $egresosCompraFincas += max((float) ($f->pagado_estado ?? 0), (float) ($f->pagado_cuotas ?? 0));
                    }
                }

                $egresosUrbanizacion = Schema::hasTable('finca_gastos_urbanizacion')
                    ? (float) FincaGastoUrbanizacion::sum('monto')
                    : 0.0;

                $otrosEgresosCaja = Schema::hasTable('movimiento_cajas')
                    ? (float) MovimientoCaja::where('estado', 'aplicado')
                        ->whereIn('tipo', ['egreso', 'retiro', 'gasto'])
                        ->when(!empty($otroMovIds), fn ($q) => $q->whereNotIn('id', $otroMovIds))
                        ->where('concepto', 'not like', 'Anulación%')
                        ->where('concepto', 'not like', 'Pago financista%')
                        ->where('concepto', 'not like', 'Pago comisión%')
                        ->where('concepto', 'not like', 'Pago compra finca%')
                        ->where('concepto', 'not like', 'Gasto urbanización%')
                        ->sum('monto')
                    : 0.0;

                $resumenIngresos = [
                    'ventas_contado' => round($ingresosContado, 2),
                    'enganches_cuotas' => round($ingresosEnganchesCuotas, 2),
                    'otros_ingresos' => round($otrosIngresos, 2),
                    'financiamientos' => round($ingresosFinanciamientos, 2),
                    'otros_ingresos_caja' => round($otrosIngresosCaja, 2),
                ];
                $totalIngresosSistema = round(array_sum($resumenIngresos), 2);

                $resumenEgresos = [
                    'gastos' => round($egresosGastos, 2),
                    'pago_comisiones' => round($egresosComisiones, 2),
                    'pago_financiamientos' => round($egresosFinanciamientos, 2),
                    'compra_fincas' => round($egresosCompraFincas, 2),
                    'gastos_urbanizacion' => round($egresosUrbanizacion, 2),
                    'otros_egresos_caja' => round($otrosEgresosCaja, 2),
                ];
                $totalEgresosSistema = round(array_sum($resumenEgresos), 2);
                $saldoNetoSistema = round($totalIngresosSistema - $totalEgresosSistema, 2);
            } else {
                // Modo Empeños / Prendario (Legacy)
                $creditosActivos = CreditoPrendario::whereIn('estado', [
                    'vigente',
                    'en_mora',
                    'vencido'
                ])->count();

                $creditosVencidos = CreditoPrendario::where('estado', 'vencido')
                    ->orWhere('estado', 'en_mora')
                    ->count();

                $totalPrestado = (float) CreditoPrendario::whereIn('estado', [
                    'vigente',
                    'en_mora',
                    'vencido'
                ])->sum('monto_desembolsado');

                $totalCapitalPendiente = (float) CreditoPrendario::whereIn('estado', [
                    'vigente',
                    'en_mora',
                    'vencido'
                ])->sum('capital_pendiente');

                $totalInteresPendiente = CreditoPrendario::whereIn('estado', [
                    'vigente',
                    'en_mora',
                    'vencido'
                ])->get()->sum(function ($credito) {
                    return $credito->interes_generado - $credito->interes_pagado;
                });

                $totalMoraPendiente = CreditoPrendario::whereIn('estado', [
                    'vigente',
                    'en_mora',
                    'vencido'
                ])->get()->sum(function ($credito) {
                    return $credito->mora_generada - $credito->mora_pagada;
                });

                $totalSaldo = $totalCapitalPendiente + $totalInteresPendiente + $totalMoraPendiente;
                $totalRecuperado = max(0, $totalPrestado - $totalSaldo);

                $creditosPorEstado = CreditoPrendario::select('estado', DB::raw('count(*) as total'))
                    ->groupBy('estado')
                    ->get()
                    ->pluck('total', 'estado');

                $ventasMesActual = (float) Venta::whereYear('created_at', Carbon::now()->year)
                    ->whereMonth('created_at', Carbon::now()->month)
                    ->where('estado', 'pagada')
                    ->sum('total_final');

                $prendasEnInventario = Prenda::whereIn('estado', ['en_custodia', 'en_venta'])
                    ->count();

                $lotesDisponibles = 0;
                $lotesReservados = 0;
                $lotesVendidos = 0;

                $creditosProximosVencer = CreditoPrendario::where('estado', 'vigente')
                    ->whereBetween('fecha_vencimiento', [
                        Carbon::now(),
                        Carbon::now()->addDays(7)
                    ])
                    ->count();
            }

            return response()->json([
                'success' => true,
                'data' => [
                    // Datos principales del dashboard
                    'total_clientes' => $totalClientes,
                    'creditos_activos' => $creditosActivos,
                    'creditos_vencidos' => $creditosVencidos,
                    'total_prestado' => (float) $totalPrestado,
                    'total_saldo' => (float) $totalSaldo,
                    'total_recuperado' => (float) $totalRecuperado,

                    // Lotes inmobiliarios
                    'lotes_disponibles' => $lotesDisponibles ?? 0,
                    'lotes_reservados' => $lotesReservados ?? 0,
                    'lotes_vendidos' => $lotesVendidos ?? 0,

                    // Resumen financiero global (Ingresos, Egresos y Saldo/Deuda)
                    'total_ingresos' => $totalIngresosSistema ?? 0.0,
                    'total_egresos' => $totalEgresosSistema ?? 0.0,
                    'saldo_neto' => $saldoNetoSistema ?? 0.0,
                    'resumen_ingresos' => $resumenIngresos ?? [
                        'ventas_contado' => 0,
                        'enganches_cuotas' => 0,
                        'otros_ingresos' => 0,
                        'financiamientos' => 0,
                        'otros_ingresos_caja' => 0,
                    ],
                    'resumen_egresos' => $resumenEgresos ?? [
                        'gastos' => 0,
                        'pago_comisiones' => 0,
                        'pago_financiamientos' => 0,
                        'compra_fincas' => 0,
                        'gastos_urbanizacion' => 0,
                        'otros_egresos_caja' => 0,
                    ],

                    // Estadísticas adicionales
                    'creditos_por_estado' => $creditosPorEstado,
                    'ventas_mes_actual' => (float) $ventasMesActual,
                    'prendas_en_inventario' => $prendasEnInventario,
                    'creditos_proximos_vencer' => $creditosProximosVencer,

                    // Metadata
                    'fecha_consulta' => Carbon::now()->toIso8601String(),
                ]
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Error al obtener estadísticas del dashboard: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Error al obtener estadísticas del dashboard',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Obtiene gráficas y reportes para el dashboard
     */
    public function graficas(): JsonResponse
    {
        if (!$this->userCanViewDashboard()) {
            return response()->json([
                'success' => true,
                'message' => 'Acceso al dashboard restringido. Gráficas no disponibles.',
                'data' => [
                    'creditos_por_mes' => [],
                    'ventas_por_mes' => [],
                    'modo_bienvenida' => true,
                ]
            ]);
        }

        try {
            // Créditos por mes (últimos 6 meses)
            $creditosPorMes = CreditoPrendario::select(
                DB::raw('DATE_FORMAT(created_at, "%Y-%m") as mes'),
                DB::raw('count(*) as total'),
                DB::raw('sum(monto_aprobado) as monto_total')
            )
                ->where('created_at', '>=', Carbon::now()->subMonths(6))
                ->groupBy('mes')
                ->orderBy('mes')
                ->get();

            // Ventas por mes (últimos 6 meses)
            $ventasPorMes = Venta::select(
                DB::raw('DATE_FORMAT(created_at, "%Y-%m") as mes'),
                DB::raw('count(*) as total'),
                DB::raw('sum(total_final) as monto_total')
            )
                ->where('created_at', '>=', Carbon::now()->subMonths(6))
                ->where('estado', 'pagada')
                ->groupBy('mes')
                ->orderBy('mes')
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'creditos_por_mes' => $creditosPorMes,
                    'ventas_por_mes' => $ventasPorMes,
                ]
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Error al obtener estadísticas del dashboard: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Error al obtener gráficas del dashboard',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    /**
     * Obtiene los créditos que requieren atención inmediata
     */
    public function alertas(): JsonResponse
    {
        if (!$this->userCanViewDashboard()) {
            return response()->json([
                'success' => true,
                'message' => 'Acceso al dashboard restringido. Alertas no disponibles.',
                'data' => [
                    'creditos_vencidos_hoy' => [],
                    'creditos_en_mora' => [],
                    'creditos_proximos_vencer' => [],
                    'modo_bienvenida' => true,
                ]
            ]);
        }

        try {
            // Créditos vencidos hoy
            $creditosVencidosHoy = CreditoPrendario::whereDate('fecha_vencimiento', Carbon::today())
                ->where('estado', 'vigente')
                ->with(['cliente', 'prendas'])
                ->get();

            // Créditos en mora
            $creditosEnMora = CreditoPrendario::where('estado', 'en_mora')
                ->with(['cliente', 'prendas'])
                ->orderBy('fecha_vencimiento', 'asc')
                ->limit(10)
                ->get();

            // Créditos próximos a vencer (próximos 3 días)
            $creditosProximosVencer = CreditoPrendario::where('estado', 'vigente')
                ->whereBetween('fecha_vencimiento', [
                    Carbon::tomorrow(),
                    Carbon::now()->addDays(3)
                ])
                ->with(['cliente', 'prendas'])
                ->orderBy('fecha_vencimiento', 'asc')
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'creditos_vencidos_hoy' => $creditosVencidosHoy,
                    'creditos_en_mora' => $creditosEnMora,
                    'creditos_proximos_vencer' => $creditosProximosVencer,
                ]
            ]);
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Error al obtener estadísticas del dashboard: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Error al obtener alertas del dashboard',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
