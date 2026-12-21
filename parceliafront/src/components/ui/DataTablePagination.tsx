import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'

interface DataTablePaginationProps {
  totalRegistros: number
  paginaActual: number
  registrosPorPagina: number
  onCambiarPagina: (pagina: number) => void
  onCambiarRegistrosPorPagina: (valor: string) => void
  opcionesPorPagina?: number[]
}

export function DataTablePagination({
  totalRegistros = 0,
  paginaActual = 1,
  registrosPorPagina = 10,
  onCambiarPagina,
  onCambiarRegistrosPorPagina,
  opcionesPorPagina = [10, 25, 50, 100]
}: DataTablePaginationProps) {
  const safeRegistrosPorPagina = registrosPorPagina || 10
  const totalPaginas = Math.max(1, Math.ceil(totalRegistros / safeRegistrosPorPagina))
  const paginaSegura = Math.min(Math.max(1, paginaActual), totalPaginas)
  const indiceInicio = (paginaSegura - 1) * safeRegistrosPorPagina
  const indiceFin = indiceInicio + safeRegistrosPorPagina

  if (!totalRegistros || totalRegistros === 0) return null

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20">
      <div className="flex items-center gap-2">
        <span className="text-xs sm:text-sm text-muted-foreground">
          Mostrando <strong className="text-foreground">{indiceInicio + 1}</strong> - <strong className="text-foreground">{Math.min(indiceFin, totalRegistros)}</strong> de <strong className="text-foreground">{totalRegistros}</strong> registros
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm text-muted-foreground">Filas por página:</span>
          <Select value={safeRegistrosPorPagina.toString()} onValueChange={onCambiarRegistrosPorPagina}>
            <SelectTrigger className="w-[80px] h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {opcionesPorPagina.map((opcion) => (
                <SelectItem key={opcion} value={opcion.toString()}>
                  {opcion}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onCambiarPagina(paginaSegura - 1)}
            disabled={paginaSegura <= 1}
          >
            <CaretLeft className="h-4 w-4" />
          </Button>
          
          <span className="text-xs sm:text-sm whitespace-nowrap">
            Página <strong>{paginaSegura}</strong> de <strong>{totalPaginas}</strong>
          </span>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => onCambiarPagina(paginaSegura + 1)}
            disabled={paginaSegura >= totalPaginas}
          >
            <CaretRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
