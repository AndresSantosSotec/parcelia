<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\Sucursal;
use App\Models\Finca;
use App\Models\Lote;
use App\Models\OtroGastoTipo;
use App\Models\OtroGastoMovimiento;
use App\Models\PlanPagoTerreno;
use App\Models\Prospecto;
use Carbon\Carbon;

class MockTestingDataSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::where('rol', 'administrador')->first() ?? User::first();
        $sucursal = Sucursal::first();
        if (!$user) {
            $this->command?->warn('No hay usuarios en la BD; ejecuta DatabaseSeeder primero.');
            return;
        }

        // 1. Catálogo variado de Tipos de Ingresos y Egresos (para probar buscador con texto)
        $tiposSeed = [
            ['nombre' => 'Combustibles y Lubricantes', 'tipo' => 'egreso', 'grupo' => 'Operación', 'tipo_linea' => 'bien'],
            ['nombre' => 'Tubería y Materiales de Obra', 'tipo' => 'egreso', 'grupo' => 'Infraestructura', 'tipo_linea' => 'bien'],
            ['nombre' => 'Mantenimiento de Maquinaria', 'tipo' => 'egreso', 'grupo' => 'Operación', 'tipo_linea' => 'servicio'],
            ['nombre' => 'Publicidad y Redes Sociales', 'tipo' => 'egreso', 'grupo' => 'Mercadeo', 'tipo_linea' => 'servicio'],
            ['nombre' => 'Papelería y Útiles de Oficina', 'tipo' => 'egreso', 'grupo' => 'Administración', 'tipo_linea' => 'bien'],
            ['nombre' => 'Honorarios Contables y Legales', 'tipo' => 'egreso', 'grupo' => 'Administración', 'tipo_linea' => 'servicio'],
            ['nombre' => 'Alquiler de Maquinaria / Retroexcavadora', 'tipo' => 'ingreso', 'grupo' => 'Servicios', 'tipo_linea' => 'servicio'],
            ['nombre' => 'Ingresos por Certificaciones y Trámites', 'tipo' => 'ingreso', 'grupo' => 'Administración', 'tipo_linea' => 'servicio'],
        ];

        $tiposCreados = [];
        foreach ($tiposSeed as $item) {
            $tiposCreados[] = OtroGastoTipo::firstOrCreate(
                ['nombre' => $item['nombre']],
                [
                    'tipo' => $item['tipo'],
                    'grupo' => $item['grupo'],
                    'tipo_linea' => $item['tipo_linea'],
                    'activo' => true,
                ]
            );
        }

        // 2. Movimientos de Otros Ingresos / Egresos en distintas fechas (para probar intervalo de fechas)
        if (OtroGastoMovimiento::count() < 10) {
            $hoy = Carbon::now();
            $movsMock = [
                ['tipo_idx' => 0, 'monto' => 450.00, 'concepto' => 'Combustible tractor finca', 'fecha' => $hoy->copy()->subDays(1), 'forma_pago' => 'efectivo'],
                ['tipo_idx' => 1, 'monto' => 2440.00, 'concepto' => 'Tubería PVC 4 pulgadas', 'fecha' => $hoy->copy()->subDays(4), 'forma_pago' => 'transferencia'],
                ['tipo_idx' => 6, 'monto' => 1800.00, 'concepto' => 'Renta retroexcavadora 4h', 'fecha' => $hoy->copy()->subDays(8), 'forma_pago' => 'efectivo'],
                ['tipo_idx' => 3, 'monto' => 750.00, 'concepto' => 'Pauta Facebook Lotificación', 'fecha' => $hoy->copy()->subMonth(), 'forma_pago' => 'transferencia'],
                ['tipo_idx' => 2, 'monto' => 1250.00, 'concepto' => 'Servicio preventivo chapadora', 'fecha' => $hoy->copy()->subMonths(2), 'forma_pago' => 'efectivo'],
                ['tipo_idx' => 7, 'monto' => 600.00, 'concepto' => 'Trámite plano catastral', 'fecha' => $hoy->copy()->subMonths(4), 'forma_pago' => 'cheque'],
            ];

            foreach ($movsMock as $idx => $m) {
                $t = $tiposCreados[$m['tipo_idx']];
                OtroGastoMovimiento::firstOrCreate(
                    ['concepto' => $m['concepto'], 'fecha' => $m['fecha']->toDateString()],
                    [
                        'user_id' => $user->id,
                        'sucursal_id' => $sucursal?->id,
                        'otro_gasto_tipo_id' => $t->id,
                        'tipo' => $t->tipo,
                        'monto' => $m['monto'],
                        'descripcion' => 'Dato de prueba generado por MockTestingDataSeeder',
                        'numero_recibo' => 'MOCK-' . str_pad((string) ($idx + 1), 4, '0', STR_PAD_LEFT),
                        'forma_pago' => $m['forma_pago'],
                        'estado' => 'aplicado',
                    ]
                );
            }
        }

        // 3. Asegurar cuotas próximas a vencer (en los próximos 1, 3 y 6 días) para probar Cobros y Cuotas
        $pendientesFuturas = PlanPagoTerreno::where('estado', 'pendiente')
            ->whereDate('fecha_vencimiento', '>', Carbon::now()->addDays(7)->toDateString())
            ->orderBy('fecha_vencimiento', 'asc')
            ->limit(3)
            ->get();

        $offsets = [1, 3, 6];
        foreach ($pendientesFuturas as $i => $cuota) {
            $cuota->update([
                'fecha_vencimiento' => Carbon::now()->addDays($offsets[$i] ?? 5)->toDateString(),
            ]);
        }

        // 4. Prospectos de prueba
        $finca = Finca::first();
        $lote = Lote::where('estado', 'disponible')->first() ?? Lote::first();
        $prospectosMock = [
            ['nombres' => 'Andrea Lucía', 'apellidos' => 'Ramírez Méndez', 'telefono' => '5511-2233', 'estado' => 'nuevo', 'origen' => 'catalogo_publico'],
            ['nombres' => 'Mario Antonio', 'apellidos' => 'Chávez Morales', 'telefono' => '4488-9900', 'estado' => 'contactado', 'origen' => 'whatsapp'],
            ['nombres' => 'Sofía Isabel', 'apellidos' => 'Pérez Alvarado', 'telefono' => '5599-1122', 'estado' => 'visita_agendada', 'origen' => 'referido'],
            ['nombres' => 'Diego Alejandro', 'apellidos' => 'Gómez López', 'telefono' => '3344-5566', 'estado' => 'nuevo', 'origen' => 'facebook'],
        ];

        foreach ($prospectosMock as $p) {
            Prospecto::firstOrCreate(
                ['telefono' => $p['telefono']],
                [
                    'sucursal_id' => $sucursal?->id,
                    'nombre_completo' => $p['nombres'] . ' ' . $p['apellidos'],
                    'nombres' => $p['nombres'],
                    'apellidos' => $p['apellidos'],
                    'email' => strtolower(str_replace(' ', '.', $p['nombres'])) . '@ejemplo.gt',
                    'finca_id' => $finca?->id,
                    'lote_id' => $lote?->id,
                    'asesor_id' => $user->id,
                    'estado' => $p['estado'],
                    'origen' => $p['origen'],
                    'presupuesto_estimado' => 95000,
                    'notas' => 'Prospecto de prueba para validación de flujo',
                ]
            );
        }
    }
}
