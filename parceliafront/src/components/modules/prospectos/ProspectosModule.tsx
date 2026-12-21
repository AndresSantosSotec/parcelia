import React, { useState, useEffect, useMemo } from 'react'
import {
  UsersThree,
  UserPlus,
  Phone,
  WhatsappLogo,
  WarningCircle,
  ClockCountdown,
  MagnifyingGlass,
  ArrowsClockwise,
  PencilSimple,
  Trash,
  CheckCircle,
  XCircle,
  CalendarCheck,
  FunnelSimple,
  CurrencyDollar,
  Buildings,
  MapPin,
  CaretRight,
  CaretLeft,
  ChatCircleText,
  Handshake,
  UserCheck,
  IdentificationCard,
  HouseLine,
  UploadSimple,
  DownloadSimple,
  ShareNetwork,
  Copy,
  Plus,
  Compass,
  ArrowSquareOut,
  FileXls,
  FileArrowDown,
  Table,
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { formatCurrency } from '@/lib/helpers'
import { usePermissions } from '@/hooks/use-permissions'
import { EVENTO_NAVEGAR_MODULO } from '@/hooks/use-navigate-module'
import { api, geoNamesService, Departamento, Municipio } from '@/lib/api'
import {
  prospectoService,
  Prospecto,
  EstadoProspecto,
  FiltrosProspectos,
  ProspectoEstadisticas,
} from '@/services/prospectoService'

interface FincaOption {
  id: number
  nombre: string
}

interface LoteOption {
  id: number
  numero_lote: string
  codigo_unico: string
  finca_id?: number
  precio_venta?: number
}

interface AsesorOption {
  id: number
  name: string
  email: string
}

const COLUMNAS_KANBAN: { id: EstadoProspecto; titulo: string; color: string; badgeClass: string }[] = [
  { id: 'nuevo', titulo: 'Nuevos Leads', color: 'border-t-blue-500', badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' },
  { id: 'contactado', titulo: 'Contactados', color: 'border-t-indigo-500', badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300' },
  { id: 'visita_agendada', titulo: 'Visita Agendada', color: 'border-t-purple-500', badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' },
  { id: 'negociacion', titulo: 'En Negociación', color: 'border-t-amber-500', badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  { id: 'ganado', titulo: 'Venta Concretada', color: 'border-t-emerald-500', badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  { id: 'perdido', titulo: 'Descartados / Perdidos', color: 'border-t-rose-500', badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' },
]

export interface ProspectosModuleProps {
  userSession?: any
}

export function ProspectosModule({ userSession }: ProspectosModuleProps = {}) {
  // Resolver permisos: prop userSession, kv:user-session, o fallback seguro
  const sessionData = useMemo(() => {
    if (userSession?.userData) return userSession.userData
    if (userSession) {
      return {
        ...userSession,
        rol: userSession.role || userSession.rol || 'administrador',
      }
    }
    try {
      const kv = localStorage.getItem('kv:user-session')
      if (kv) {
        const parsed = JSON.parse(kv)
        const u = parsed?.userData || parsed
        return {
          ...u,
          rol: u?.role || u?.rol || 'administrador',
        }
      }
    } catch {}
    return { rol: 'administrador' }
  }, [userSession])

  const { hasPermission, isSuperAdmin } = usePermissions(sessionData)

  // Control estricto de permisos para funciones del CRM (exclusivo superadmin o con permiso explícito)
  const puedeVer = isSuperAdmin || hasPermission('prospectos', 'ver')
  const puedeCrear = isSuperAdmin || hasPermission('prospectos', 'crear')
  const puedeEditar = isSuperAdmin || hasPermission('prospectos', 'editar')
  const puedeEliminar = isSuperAdmin || hasPermission('prospectos', 'eliminar')
  const puedeCambiarEstado = isSuperAdmin || hasPermission('prospectos', 'cambiar_estado')
  const puedeAsignar = isSuperAdmin || hasPermission('prospectos', 'asignar')
  const puedeImportar = isSuperAdmin || hasPermission('prospectos', 'crear')
  const puedeExportar = isSuperAdmin || hasPermission('prospectos', 'ver')

  // Estado general
  const [prospectos, setProspectos] = useState<Prospecto[]>([])
  const [estadisticas, setEstadisticas] = useState<ProspectoEstadisticas | null>(null)
  const [cargando, setCargando] = useState(false)

  // Filtros
  const [busqueda, setBusqueda] = useState('')
  const [fincaFiltro, setFincaFiltro] = useState<string>('')
  const [asesorFiltro, setAsesorFiltro] = useState<string>('')
  const [soloSinSeguimiento, setSoloSinSeguimiento] = useState(false)

  // Catálogos auxiliares
  const [fincas, setFincas] = useState<FincaOption[]>([])
  const [lotes, setLotes] = useState<LoteOption[]>([])
  const [asesores, setAsesores] = useState<AsesorOption[]>([])

  // Departamentos y Municipios para prospectos (igual que en clientes)
  const DEPARTAMENTOS_GT_FALLBACK = useMemo(() => [
    'Alta Verapaz', 'Baja Verapaz', 'Chimaltenango', 'Chiquimula', 'El Progreso',
    'Escuintla', 'Guatemala', 'Huehuetenango', 'Izabal', 'Jalapa', 'Jutiapa',
    'Petén', 'Quetzaltenango', 'Quiché', 'Retalhuleu', 'Sacatepéquez', 'San Marcos',
    'Santa Rosa', 'Sololá', 'Suchitepéquez', 'Totonicapán', 'Zacapa'
  ], [])
  const [departamentos, setDepartamentos] = useState<Departamento[]>([])
  const [municipios, setMunicipios] = useState<Municipio[]>([])
  const [cargandoDepartamentos, setCargandoDepartamentos] = useState(false)
  const [cargandoMunicipios, setCargandoMunicipios] = useState(false)
  const [departamentoSeleccionadoId, setDepartamentoSeleccionadoId] = useState<number | null>(null)

  // Archivo para carga masiva
  const [nombreArchivoCargado, setNombreArchivoCargado] = useState<string>('')
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  // Modal Crear / Editar
  const [modalAbierto, setModalAbierto] = useState(false)
  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [tabFormulario, setTabFormulario] = useState('personales')

  const [formData, setFormData] = useState({
    nombres: '',
    apellidos: '',
    nombre_completo: '',
    dpi: '',
    nit: '',
    fecha_nacimiento: '',
    genero: 'masculino' as 'masculino' | 'femenino' | 'otro',
    estado_civil: '',
    profesion: '',
    telefono: '',
    telefono_secundario: '',
    email: '',
    direccion: '',
    municipio: '',
    departamento: '',
    finca_id: '',
    lote_id: '',
    asesor_id: '',
    estado: 'nuevo' as EstadoProspecto,
    origen: 'whatsapp',
    presupuesto_estimado: '',
    notas: '',
    fecha_proximo_contacto: '',
  })

  // Modal Registrar Contacto
  const [modalContactoAbierto, setModalContactoAbierto] = useState(false)
  const [prospectoSeleccionado, setProspectoSeleccionado] = useState<Prospecto | null>(null)
  const [formContacto, setFormContacto] = useState({
    tipo_interaccion: 'llamada' as const,
    detalle: '',
    fecha_proximo_contacto: '',
    nuevo_estado: '' as EstadoProspecto | '',
  })

  // Modal Convertir a Comprador Oficial (Venta)
  const [modalConvertirAbierto, setModalConvertirAbierto] = useState(false)
  const [convirtiendo, setConvirtiendo] = useState(false)
  const [formConvertir, setFormConvertir] = useState({
    prospecto_id: 0,
    nombres: '',
    apellidos: '',
    dpi: '',
    nit: 'CF',
    telefono: '',
    telefono_secundario: '',
    email: '',
    direccion: 'Ciudad de Guatemala',
    municipio: 'Guatemala',
    departamento: 'Guatemala',
    genero: 'masculino',
    fecha_nacimiento: '1990-01-01',
    estado_civil: 'soltero',
    profesion: 'comerciante',
    finca_id: '',
    lote_id: '',
  })

  // Modal Carga Masiva de Prospectos
  const [modalImportarAbierto, setModalImportarAbierto] = useState(false)
  const [tabImportacion, setTabImportacion] = useState<'csv' | 'pegar'>('pegar')
  const [textoMasivo, setTextoMasivo] = useState('')
  const [asesorImportacion, setAsesorImportacion] = useState('')
  const [distribuirEquitativo, setDistribuirEquitativo] = useState(true)
  const [fincaImportacion, setFincaImportacion] = useState('')
  const [origenImportacion, setOrigenImportacion] = useState('importacion_masiva')
  const [importandoMasivo, setImportandoMasivo] = useState(false)

  // Modal Formulario de Captura para Redes Sociales
  const [modalRedesAbierto, setModalRedesAbierto] = useState(false)
  const [canalRed, setCanalRed] = useState('facebook')
  const [formPruebaRed, setFormPruebaRed] = useState({
    nombre_completo: '',
    telefono: '',
    email: '',
    departamento_interes: 'Guatemala',
    presupuesto_estimado: '',
    medio_contacto_preferido: 'whatsapp',
    mensaje: '',
  })
  const [enviandoRed, setEnviandoRed] = useState(false)

  // Carga inicial
  useEffect(() => {
    cargarCatalogos()
    cargarProspectos()
  }, [])

  // Recarga al cambiar filtros clave
  useEffect(() => {
    cargarProspectos()
  }, [fincaFiltro, asesorFiltro, soloSinSeguimiento])

  const cargarCatalogos = async () => {
    try {
      // Fincas
      const resFincas = await api.get<any>('/fincas')
      const itemsFincas = resFincas.data?.data || resFincas.data || []
      setFincas(itemsFincas.map((f: any) => ({ id: f.id, nombre: f.nombre })))

      // Lotes disponibles
      const resLotes = await api.get<any>('/lotes?estado=disponible')
      const itemsLotes = resLotes.data?.data || resLotes.data || []
      setLotes(
        itemsLotes.map((l: any) => ({
          id: l.id,
          numero_lote: l.numero_lote,
          codigo_unico: l.codigo_unico,
          finca_id: l.parcela?.finca_id,
          precio_venta: l.precio_venta,
        }))
      )

      // Asesores / Usuarios
      const resUsers = await api.get<any>('/usuarios')
      const itemsUsers = resUsers.data?.data || resUsers.data || []
      setAsesores(
        itemsUsers.map((u: any) => ({
          id: u.id,
          name: u.name || u.nombre,
          email: u.email,
        }))
      )

      // Cargar Departamentos oficiales de Guatemala
      setCargandoDepartamentos(true)
      geoNamesService.getDepartamentos()
        .then(res => {
          if (res.success && Array.isArray(res.data) && res.data.length > 0) {
            setDepartamentos(res.data)
            const deptoGuate = res.data.find((d: any) => d.name?.toLowerCase() === 'guatemala')
            if (deptoGuate) {
              setDepartamentoSeleccionadoId(deptoGuate.geonameId)
              cargarMunicipios(deptoGuate.geonameId)
            }
          }
        })
        .catch(err => console.error('Error cargando departamentos:', err))
        .finally(() => setCargandoDepartamentos(false))
    } catch {
      // Catálogos auxiliares opcionales
    }
  }

  // Cargar Municipios según departamento seleccionado
  const cargarMunicipios = async (departamentoId: number) => {
    setCargandoMunicipios(true)
    try {
      const res = await geoNamesService.getMunicipios(departamentoId)
      if (res.success && Array.isArray(res.data)) {
        setMunicipios(res.data)
      }
    } catch (e) {
      console.error('Error cargando municipios:', e)
    } finally {
      setCargandoMunicipios(false)
    }
  }

  const handleDepartamentoChange = (deptoNombreOrId: string) => {
    if (!deptoNombreOrId) {
      setDepartamentoSeleccionadoId(null)
      setFormData(prev => ({ ...prev, departamento: '', municipio: '' }))
      setMunicipios([])
      return
    }

    const deptoEncontrado = departamentos.find(
      d => String(d.geonameId) === deptoNombreOrId || d.name.toLowerCase() === deptoNombreOrId.toLowerCase()
    )

    if (deptoEncontrado) {
      setDepartamentoSeleccionadoId(deptoEncontrado.geonameId)
      setFormData(prev => ({
        ...prev,
        departamento: deptoEncontrado.name,
        municipio: '',
      }))
      cargarMunicipios(deptoEncontrado.geonameId)
    } else {
      setDepartamentoSeleccionadoId(null)
      setFormData(prev => ({
        ...prev,
        departamento: deptoNombreOrId,
        municipio: '',
      }))
      setMunicipios([])
    }
  }

  const handleMunicipioChange = (munNombreOrId: string) => {
    const munEncontrado = municipios.find(
      m => String(m.geonameId) === munNombreOrId || m.name.toLowerCase() === munNombreOrId.toLowerCase()
    )
    setFormData(prev => ({
      ...prev,
      municipio: munEncontrado ? munEncontrado.name : munNombreOrId,
    }))
  }

  const cargarProspectos = async () => {
    if (!puedeVer) return
    setCargando(true)
    try {
      const filtros: FiltrosProspectos = {}
      if (fincaFiltro) filtros.finca_id = Number(fincaFiltro)
      if (asesorFiltro) filtros.asesor_id = Number(asesorFiltro)
      if (soloSinSeguimiento) filtros.solo_sin_seguimiento = true
      if (busqueda.trim()) filtros.busqueda = busqueda.trim()

      const res = await prospectoService.getProspectos(filtros)
      setProspectos(res.data || [])
      setEstadisticas(res.estadisticas || null)
    } catch (err: any) {
      toast.error('Error al cargar prospectos: ' + (err.message || 'Error de conexión'))
    } finally {
      setCargando(false)
    }
  }

  // Filtrado local por búsqueda de texto
  const prospectosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return prospectos
    const q = busqueda.toLowerCase().trim()
    return prospectos.filter(
      p =>
        p.nombre_completo.toLowerCase().includes(q) ||
        p.telefono.toLowerCase().includes(q) ||
        (p.dpi && p.dpi.toLowerCase().includes(q)) ||
        (p.finca && p.finca.nombre.toLowerCase().includes(q)) ||
        (p.lote && p.lote.numero_lote.toLowerCase().includes(q))
    )
  }, [prospectos, busqueda])

  // Lotes filtrados por la finca seleccionada en el formulario
  const lotesDisponiblesForm = useMemo(() => {
    if (!formData.finca_id) return lotes
    return lotes.filter(l => !l.finca_id || l.finca_id === Number(formData.finca_id))
  }, [lotes, formData.finca_id])

  // Manejador apertura nuevo
  const abrirModalNuevo = () => {
    setEditandoId(null)
    setTabFormulario('personales')
    setFormData({
      nombres: '',
      apellidos: '',
      nombre_completo: '',
      dpi: '',
      nit: '',
      fecha_nacimiento: '',
      genero: 'masculino',
      estado_civil: '',
      profesion: '',
      telefono: '',
      telefono_secundario: '',
      email: '',
      direccion: '',
      municipio: '',
      departamento: '',
      finca_id: fincas[0] ? String(fincas[0].id) : '',
      lote_id: '',
      asesor_id: '',
      estado: 'nuevo',
      origen: 'whatsapp',
      presupuesto_estimado: '',
      notas: '',
      fecha_proximo_contacto: '',
    })
    setDepartamentoSeleccionadoId(null)
    setMunicipios([])
    setModalAbierto(true)
  }

  // Manejador apertura editar
  const abrirModalEditar = (p: Prospecto) => {
    setEditandoId(p.id)
    setTabFormulario('personales')

    // Si no tiene nombres separados, dividirlos de nombre_completo
    let nombres = p.nombres || ''
    let apellidos = p.apellidos || ''
    if (!nombres && p.nombre_completo) {
      const partes = p.nombre_completo.trim().split(/\s+/)
      nombres = partes[0] || ''
      apellidos = partes.slice(1).join(' ') || ''
    }

    const deptoExistente = departamentos.find(d => d.name.toLowerCase() === (p.departamento || '').toLowerCase())
    if (deptoExistente) {
      setDepartamentoSeleccionadoId(deptoExistente.geonameId)
      cargarMunicipios(deptoExistente.geonameId)
    }

    setFormData({
      nombres,
      apellidos,
      nombre_completo: p.nombre_completo,
      dpi: p.dpi || '',
      nit: p.nit || 'CF',
      fecha_nacimiento: p.fecha_nacimiento ? String(p.fecha_nacimiento).slice(0, 10) : '1990-01-01',
      genero: (p.genero as any) || 'masculino',
      estado_civil: p.estado_civil || 'soltero',
      profesion: p.profesion || 'comerciante',
      telefono: p.telefono,
      telefono_secundario: p.telefono_secundario || '',
      email: p.email || '',
      direccion: p.direccion || 'Ciudad de Guatemala',
      municipio: p.municipio || 'Guatemala',
      departamento: p.departamento || 'Guatemala',
      finca_id: p.finca_id ? String(p.finca_id) : '',
      lote_id: p.lote_id ? String(p.lote_id) : '',
      asesor_id: p.asesor_id ? String(p.asesor_id) : '',
      estado: p.estado,
      origen: p.origen || 'otro',
      presupuesto_estimado: p.presupuesto_estimado ? String(p.presupuesto_estimado) : '',
      notas: p.notas || '',
      fecha_proximo_contacto: p.fecha_proximo_contacto ? p.fecha_proximo_contacto.slice(0, 16) : '',
    })
    setModalAbierto(true)
  }

  // Guardar Prospecto (Crear o Editar)
  const handleSubmitProspecto = async (e: React.FormEvent) => {
    e.preventDefault()
    const nombreCompleto =
      formData.nombre_completo.trim() ||
      `${formData.nombres.trim()} ${formData.apellidos.trim()}`.trim()

    if (!nombreCompleto || !formData.telefono.trim()) {
      toast.error('El nombre del prospecto y el teléfono son campos obligatorios.')
      return
    }

    setGuardando(true)
    try {
      const payload: any = {
        nombre_completo: nombreCompleto,
        nombres: formData.nombres.trim() || null,
        apellidos: formData.apellidos.trim() || null,
        dpi: formData.dpi.trim().replace(/\D/g, '') || null,
        nit: formData.nit.trim() || 'CF',
        telefono: formData.telefono.trim(),
        telefono_secundario: formData.telefono_secundario.trim() || null,
        email: formData.email.trim() || null,
        direccion: formData.direccion.trim() || null,
        municipio: formData.municipio.trim() || null,
        departamento: formData.departamento.trim() || null,
        fecha_nacimiento: formData.fecha_nacimiento || null,
        genero: formData.genero,
        estado_civil: formData.estado_civil || null,
        profesion: formData.profesion || null,
        finca_id: formData.finca_id ? Number(formData.finca_id) : null,
        lote_id: formData.lote_id ? Number(formData.lote_id) : null,
        asesor_id: formData.asesor_id ? Number(formData.asesor_id) : null,
        estado: formData.estado,
        origen: formData.origen,
        presupuesto_estimado: formData.presupuesto_estimado ? Number(formData.presupuesto_estimado) : null,
        notas: formData.notas.trim() || null,
        fecha_proximo_contacto: formData.fecha_proximo_contacto || null,
      }

      if (editandoId) {
        await prospectoService.updateProspecto(editandoId, payload)
        toast.success('Prospecto actualizado exitosamente con datos de cliente.')
      } else {
        await prospectoService.createProspecto(payload)
        toast.success('Prospecto registrado en el CRM con éxito.')
      }

      setModalAbierto(false)
      cargarProspectos()
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Error al guardar el prospecto')
    } finally {
      setGuardando(false)
    }
  }

  // Cambiar de estado en el Kanban
  const handleMoverEstado = async (p: Prospecto, nuevoEstado: EstadoProspecto) => {
    if (!puedeCambiarEstado) {
      toast.error('No tienes permisos para cambiar el estado de los prospectos.')
      return
    }

    try {
      await prospectoService.cambiarEstado(p.id, nuevoEstado)
      toast.success(`Prospecto movido a ${nuevoEstado.replace('_', ' ')}`)
      cargarProspectos()
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Error al cambiar estado')
    }
  }

  // Abrir Modal Registrar Contacto
  const abrirModalContacto = (p: Prospecto) => {
    setProspectoSeleccionado(p)
    setFormContacto({
      tipo_interaccion: 'llamada',
      detalle: '',
      fecha_proximo_contacto: '',
      nuevo_estado: '',
    })
    setModalContactoAbierto(true)
  }

  // Enviar Contacto
  const handleGuardarContacto = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!prospectoSeleccionado) return
    if (!formContacto.detalle.trim()) {
      toast.error('Debes ingresar el resumen de la conversación o interacción.')
      return
    }

    try {
      await prospectoService.registrarContacto(prospectoSeleccionado.id, {
        tipo_interaccion: formContacto.tipo_interaccion,
        detalle: formContacto.detalle.trim(),
        fecha_proximo_contacto: formContacto.fecha_proximo_contacto || undefined,
        nuevo_estado: (formContacto.nuevo_estado as EstadoProspecto) || undefined,
      })

      toast.success('Contacto registrado. El cronómetro de seguimiento se ha reiniciado.')
      setModalContactoAbierto(false)
      cargarProspectos()
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Error al registrar contacto')
    }
  }

  // Abrir Modal Convertir a Comprador Oficial
  const abrirModalConvertir = (p: Prospecto) => {
    let nombres = p.nombres || ''
    let apellidos = p.apellidos || ''

    if (!nombres && p.nombre_completo) {
      const partes = (p.nombre_completo || '').trim().split(/\s+/)
      if (partes.length === 1) {
        nombres = partes[0]
        apellidos = ''
      } else if (partes.length === 2) {
        nombres = partes[0]
        apellidos = partes[1]
      } else if (partes.length === 3) {
        nombres = partes[0]
        apellidos = partes.slice(1).join(' ')
      } else {
        nombres = partes.slice(0, 2).join(' ')
        apellidos = partes.slice(2).join(' ')
      }
    }

    // Limpiar DPI (remover espacios y guiones)
    const dpiLimpio = (p.dpi || '').replace(/\D/g, '')

    setFormConvertir({
      prospecto_id: p.id,
      nombres,
      apellidos,
      dpi: dpiLimpio,
      nit: p.nit || 'CF',
      telefono: p.telefono || '',
      telefono_secundario: p.telefono_secundario || '',
      email: p.email || '',
      direccion: p.direccion || 'Ciudad de Guatemala',
      municipio: p.municipio || 'Guatemala',
      departamento: p.departamento || 'Guatemala',
      genero: (p.genero as any) || 'masculino',
      fecha_nacimiento: p.fecha_nacimiento ? String(p.fecha_nacimiento).slice(0, 10) : '1990-01-01',
      estado_civil: p.estado_civil || 'soltero',
      profesion: p.profesion || 'comerciante',
      finca_id: p.finca_id ? String(p.finca_id) : '',
      lote_id: p.lote_id ? String(p.lote_id) : '',
    })
    setProspectoSeleccionado(p)
    setModalConvertirAbierto(true)
  }

  // Ejecutar Conversión a Comprador Oficial
  const handleConvertirCliente = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formConvertir.nombres.trim() || !formConvertir.apellidos.trim()) {
      toast.error('Escribe nombres y apellidos antes de convertirlo en comprador.')
      return
    }
    if (!formConvertir.dpi || formConvertir.dpi.length !== 13) {
      toast.error('El DPI debe contener exactamente 13 dígitos numéricos.')
      return
    }

    setConvirtiendo(true)
    try {
      // 1. Crear cliente formal
      const resCliente = await api.post<any>('/clientes', {
        nombres: formConvertir.nombres.trim(),
        apellidos: formConvertir.apellidos.trim(),
        dpi: formConvertir.dpi.trim(),
        nit: formConvertir.nit.trim() || 'CF',
        telefono: formConvertir.telefono.trim(),
        telefono_secundario: formConvertir.telefono_secundario?.trim() || null,
        email: formConvertir.email.trim() || null,
        direccion: formConvertir.direccion.trim() || 'Ciudad de Guatemala',
        municipio: formConvertir.municipio?.trim() || 'Guatemala',
        genero: formConvertir.genero,
        fecha_nacimiento: formConvertir.fecha_nacimiento,
        estado_civil: formConvertir.estado_civil,
        profesion: formConvertir.profesion,
        tipo_cliente: 'regular',
        estado: 'activo',
      })

      const clienteCreado = resCliente.data?.data || resCliente.data

      if (clienteCreado?.id) {
        await prospectoService.updateProspecto(formConvertir.prospecto_id, {
          cliente_id: clienteCreado.id,
          nombres: formConvertir.nombres.trim(),
          apellidos: formConvertir.apellidos.trim(),
        })
      }

      // 2. Marcar prospecto como ganado (cerrado exitosamente)
      await prospectoService.cambiarEstado(
        formConvertir.prospecto_id,
        'ganado',
        undefined,
        `Convertido en Comprador Oficial (ID #${clienteCreado?.id || ''} - ${clienteCreado?.codigo_cliente || ''})`
      )

      toast.success('¡Prospecto convertido con éxito a Comprador Oficial!')
      setModalConvertirAbierto(false)
      cargarProspectos()

      // 3. Ofrecer redirección a Ventas & Contratos
      if (window.confirm('¿Deseas ir al módulo de Ventas & Contratos para iniciar la promesa de venta de este cliente?')) {
        window.dispatchEvent(new CustomEvent(EVENTO_NAVEGAR_MODULO, { detail: { modulo: 'negociaciones' } }))
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data?.error || err.message || 'Error al convertir en comprador'
      toast.error(msg)
    } finally {
      setConvirtiendo(false)
    }
  }

  // Eliminar Prospecto
  const handleEliminar = async (id: number) => {
    if (!puedeEliminar) {
      toast.error('No tienes permisos para eliminar prospectos.')
      return
    }
    if (!window.confirm('¿Estás seguro de eliminar este prospecto del embudo comercial?')) return

    try {
      await prospectoService.deleteProspecto(id)
      toast.success('Prospecto eliminado del sistema.')
      cargarProspectos()
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Error al eliminar')
    }
  }

  // Enlace directo WhatsApp
  const handleAbrirWhatsApp = (prospecto: Prospecto) => {
    let clean = prospecto.telefono.replace(/\D/g, '')
    if (clean.length === 8) clean = '502' + clean
    const texto = encodeURIComponent(
      `¡Hola ${prospecto.nombre_completo}! Te saludamos de Parcelia. ¿Tienes alguna consulta sobre nuestros lotes y facilidades de pago?`
    )
    window.open(`https://wa.me/${clean}?text=${texto}`, '_blank')
  }

  // Descargar plantilla oficial en formato Microsoft Excel (.xlsx) con columnas completas
  const handleDescargarPlantillaExcel = async () => {
    try {
      // 1. Intentar descargar mediante el endpoint oficial de backend (genera .xlsx binario estilizado con PhpSpreadsheet)
      await prospectoService.descargarPlantillaExcel()
      toast.success('Plantilla oficial de Excel (.xlsx) descargada correctamente.')
    } catch {
      // 2. Fallback de cliente con SheetJS generando un auténtico libro Microsoft Excel (.xlsx)
      try {
        const headers = [
          'nombre_completo',
          'nombres',
          'apellidos',
          'telefono',
          'telefono_secundario',
          'email',
          'dpi',
          'nit',
          'departamento',
          'municipio',
          'direccion',
          'presupuesto_estimado',
          'notas'
        ]

        const sampleRows = [
          [
            'Carlos Estuardo Morales Lopez',
            'Carlos Estuardo',
            'Morales Lopez',
            '55443322',
            '44332211',
            'carlos.morales@ejemplo.com',
            '2456789010101',
            '1234567-8',
            'Guatemala',
            'Guatemala',
            'Zona 10, Edificio Reforma',
            75000,
            'Interesado en lote esquinero con facilidades de pago'
          ],
          [
            'Maria Eugenia Perez Hernandez',
            'Maria Eugenia',
            'Perez Hernandez',
            '33221100',
            '',
            'maria.perez@ejemplo.com',
            '1987654320101',
            'CF',
            'Sacatepéquez',
            'Antigua Guatemala',
            'Calle Ancha #14',
            60000,
            'Pregunto por Facebook sobre enganche fraccionado'
          ],
          [
            'Jose Fernando Alvarez Ruiz',
            'Jose Fernando',
            'Alvarez Ruiz',
            '58990011',
            '',
            'jose.alvarez@ejemplo.com',
            '',
            'CF',
            'Escuintla',
            'Santa Lucía Cotzumalguapa',
            'Barrio El Carmen',
            50000,
            'Lead captado en feria inmobiliaria'
          ]
        ]

        const wb = XLSX.utils.book_new()
        const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows])
        ws['!cols'] = [
          { wch: 30 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 15 },
          { wch: 25 }, { wch: 16 }, { wch: 12 }, { wch: 15 }, { wch: 22 },
          { wch: 30 }, { wch: 20 }, { wch: 45 }
        ]
        XLSX.utils.book_append_sheet(wb, ws, 'Plantilla Prospectos')
        XLSX.writeFile(wb, 'plantilla_prospectos_parcelia.xlsx')
        toast.success('Plantilla oficial de Excel (.xlsx) generada correctamente.')
      } catch (clientErr) {
        console.error('Error generando Excel:', clientErr)
        toast.error('Error al generar la plantilla Excel.')
      }
    }
  }

  // Cargar archivo Microsoft Excel (.xlsx, .xls) o CSV seleccionado por el usuario
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setNombreArchivoCargado(file.name)
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls')

    if (isExcel) {
      try {
        const buffer = await file.arrayBuffer()
        const wb = XLSX.read(buffer, { type: 'array' })
        const sheetName = wb.SheetNames[0]
        const worksheet = wb.Sheets[sheetName]
        const csv = XLSX.utils.sheet_to_csv(worksheet)
        setTextoMasivo(csv.trim())
        const rowCount = csv.split('\n').filter(l => l.trim().length > 0).length - 1
        toast.success(`Libro Excel "${file.name}" cargado (${Math.max(0, rowCount)} filas detectadas).`)
      } catch (err) {
        console.error('Error leyendo archivo Excel:', err)
        toast.error('Error al procesar el archivo Excel. Verifica que sea un formato válido.')
      }
    } else {
      const reader = new FileReader()
      reader.onload = (event) => {
        const text = event.target?.result as string
        if (text) {
          setTextoMasivo(text.trim())
          const count = text.split('\n').filter(l => l.trim().length > 0).length - 1
          toast.success(`Archivo "${file.name}" cargado (${Math.max(0, count)} filas detectadas).`)
        }
      }
      reader.onerror = () => {
        toast.error('Error al leer el archivo seleccionado.')
      }
      reader.readAsText(file, 'UTF-8')
    }
  }

  // Exportar prospectos actuales a Microsoft Excel (.xlsx)
  const handleExportarExcel = async () => {
    if (prospectosFiltrados.length === 0) {
      toast.error('No hay prospectos para exportar con los filtros seleccionados.')
      return
    }

    try {
      // 1. Intentar descargar mediante el endpoint de backend oficial
      await prospectoService.exportarExcel({
        finca_id: fincaFiltro !== 'todas' ? fincaFiltro : undefined,
        asesor_id: asesorFiltro !== 'todos' ? asesorFiltro : undefined,
        estado: estadoFiltro !== 'todos' ? estadoFiltro : undefined,
        buscar: busquedaFiltro || undefined
      })
      toast.success(`${prospectosFiltrados.length} prospectos exportados a Excel (.xlsx) correctamente.`)
    } catch {
      // 2. Fallback de cliente con SheetJS generando auténtico .xlsx
      try {
        const headers = [
          'ID',
          'Fecha Registro',
          'Nombre Completo',
          'Nombres',
          'Apellidos',
          'Teléfono Principal',
          'Teléfono Secundario',
          'Correo',
          'DPI',
          'NIT',
          'Departamento',
          'Municipio',
          'Dirección Domiciliar',
          'Finca de Interés',
          'Lote',
          'Asesor Asignado',
          'Estado CRM',
          'Origen de Captación',
          'Presupuesto Estimado (Q)',
          'Notas',
          'Último Contacto'
        ]

        const rows = prospectosFiltrados.map(p => [
          p.id,
          p.created_at ? p.created_at.substring(0, 10) : '',
          p.nombre_completo || '',
          p.nombres || '',
          p.apellidos || '',
          p.telefono || '',
          p.telefono_secundario || '',
          p.email || '',
          p.dpi || '',
          p.nit || '',
          p.departamento || '',
          p.municipio || '',
          p.direccion || '',
          p.finca?.nombre || '',
          p.lote?.numero_lote || '',
          p.asesor?.name || 'Sin Asignar',
          p.estado,
          p.origen || '',
          p.presupuesto_estimado ?? '',
          p.notas || '',
          p.ultimo_contacto_at ? p.ultimo_contacto_at.substring(0, 16) : ''
        ])

        const wb = XLSX.utils.book_new()
        const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
        ws['!cols'] = [
          { wch: 6 }, { wch: 12 }, { wch: 28 }, { wch: 18 }, { wch: 18 },
          { wch: 16 }, { wch: 16 }, { wch: 25 }, { wch: 15 }, { wch: 12 },
          { wch: 16 }, { wch: 22 }, { wch: 30 }, { wch: 22 }, { wch: 10 },
          { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 20 }, { wch: 35 },
          { wch: 18 }
        ]
        XLSX.utils.book_append_sheet(wb, ws, 'Prospectos CRM')
        XLSX.writeFile(wb, `prospectos_crm_parcelia_${new Date().toISOString().slice(0, 10)}.xlsx`)
        toast.success(`${prospectosFiltrados.length} prospectos exportados a Excel (.xlsx) correctamente.`)
      } catch (err) {
        console.error('Error exportando Excel:', err)
        toast.error('Error al exportar prospectos a Excel.')
      }
    }
  }

  // Procesar importación masiva con asignación equitativa
  const handleProcesarCargaMasiva = async () => {
    if (!textoMasivo.trim()) {
      toast.error('Debes cargar un archivo o pegar al menos una fila con el nombre y teléfono del prospecto.')
      return
    }

    setImportandoMasivo(true)
    try {
      const lineas = textoMasivo.split('\n').filter(l => l.trim().length > 0)
      if (lineas.length === 0) {
        toast.error('No se detectaron líneas válidas.')
        return
      }

      // Omitir cabecera si viene incluida
      const primerLinea = lineas[0].toLowerCase()
      const lineasProcesar = (primerLinea.includes('nombre') || primerLinea.includes('telefono'))
        ? lineas.slice(1)
        : lineas

      const prospectosRows = lineasProcesar
        .map(linea => {
          const separador = linea.includes('\t') ? '\t' : (linea.includes(';') ? ';' : ',')
          const partes = linea.split(separador).map(p => p.trim().replace(/^["']|["']$/g, ''))

          // Detección inteligente si trae nombres separados (columna 3 es teléfono) o directo (columna 1 es teléfono)
          const esFormatoExtendido = partes.length >= 8 && /\d{7,}/.test(partes[3] || '')

          if (esFormatoExtendido) {
            return {
              nombre_completo: partes[0] || `${partes[1]} ${partes[2]}`.trim(),
              nombres: partes[1] || undefined,
              apellidos: partes[2] || undefined,
              telefono: partes[3] || '',
              telefono_secundario: partes[4] || undefined,
              email: partes[5] || undefined,
              dpi: partes[6] ? partes[6].replace(/\D/g, '') : undefined,
              nit: partes[7] || undefined,
              departamento: partes[8] || undefined,
              municipio: partes[9] || undefined,
              direccion: partes[10] || undefined,
              presupuesto_estimado: partes[11] ? Number(partes[11].replace(/[^\d.]/g, '')) : undefined,
              notas: partes[12] || undefined,
              finca_id: fincaImportacion ? Number(fincaImportacion) : undefined,
            }
          }

          return {
            nombre_completo: partes[0] || '',
            telefono: partes[1] || '',
            telefono_secundario: partes[2] || undefined,
            email: partes[3] || undefined,
            dpi: partes[4] ? partes[4].replace(/\D/g, '') : undefined,
            presupuesto_estimado: partes[5] ? Number(partes[5].replace(/[^\d.]/g, '')) : undefined,
            notas: partes[6] || undefined,
            finca_id: fincaImportacion ? Number(fincaImportacion) : undefined,
          }
        })
        .filter(p => p.nombre_completo && p.telefono)

      if (prospectosRows.length === 0) {
        toast.error('No se detectaron filas válidas con Nombre y Teléfono.')
        return
      }

      const res = await prospectoService.cargaMasiva({
        prospectos: prospectosRows,
        asesor_id: asesorImportacion ? Number(asesorImportacion) : undefined,
        distribuir_equitativo: distribuirEquitativo,
        asesores_ids: asesores.map(a => a.id),
        finca_id: fincaImportacion ? Number(fincaImportacion) : undefined,
        origen: origenImportacion,
      })

      if (res.success) {
        toast.success(`¡Éxito! Se importaron ${res.total_importados} prospectos correctamente.`)
        setTextoMasivo('')
        setNombreArchivoCargado('')
        setModalImportarAbierto(false)
        cargarProspectos()
      } else {
        toast.error(res.message || 'Error en la importación masiva.')
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Error al procesar la carga masiva')
    } finally {
      setImportandoMasivo(false)
    }
  }

  // Enviar lead de prueba redes
  const handleEnviarLeadPrueba = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formPruebaRed.nombre_completo.trim() || !formPruebaRed.telefono.trim()) {
      toast.error('Nombre y teléfono son obligatorios.')
      return
    }

    setEnviandoRed(true)
    try {
      await prospectoService.enviarFormularioRedes({
        nombre_completo: formPruebaRed.nombre_completo.trim(),
        telefono: formPruebaRed.telefono.trim(),
        email: formPruebaRed.email.trim() || undefined,
        departamento_interes: formPruebaRed.departamento_interes,
        presupuesto_estimado: formPruebaRed.presupuesto_estimado ? Number(formPruebaRed.presupuesto_estimado) : undefined,
        red_social: canalRed,
        medio_contacto_preferido: formPruebaRed.medio_contacto_preferido,
        mensaje: formPruebaRed.mensaje.trim() || undefined,
      })

      toast.success('¡Prospecto captado exitosamente desde Redes Sociales!')
      setFormPruebaRed({
        nombre_completo: '',
        telefono: '',
        email: '',
        departamento_interes: 'Guatemala',
        presupuesto_estimado: '',
        medio_contacto_preferido: 'whatsapp',
        mensaje: '',
      })
      cargarProspectos()
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'Error al procesar formulario')
    } finally {
      setEnviandoRed(false)
    }
  }

  if (!puedeVer) {
    return (
      <div className="p-8 text-center bg-card border rounded-xl max-w-lg mx-auto my-12 space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
          <WarningCircle size={28} />
        </div>
        <h2 className="text-lg font-bold">Acceso Restringido</h2>
        <p className="text-sm text-muted-foreground">
          No tienes permisos para visualizar o gestionar el Embudo de Prospectos & CRM. Consulta con el administrador del sistema.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 antialiased">
      {/* HEADER PRINCIPAL — APPLE CUPERTINO SURFACE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl p-5 sm:p-6 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-2xl flex items-center justify-center shadow-[0_6px_16px_rgba(16,185,129,0.28)] shrink-0">
            <UsersThree size={26} weight="duotone" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex flex-wrap items-center gap-2.5">
              <span>Embudo Comercial & CRM</span>
              {estadisticas && estadisticas.total_sin_seguimiento > 0 && (
                <Badge variant="destructive" className="rounded-full animate-pulse text-[11px] font-semibold gap-1 px-2.5 py-0.5 shadow-2xs">
                  <WarningCircle size={13} weight="fill" />
                  {estadisticas.total_sin_seguimiento} desatendidos (&gt;48h)
                </Badge>
              )}
            </h1>
            <p className="text-xs sm:text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Gestiona prospectos con perfil completo de cliente, programa visitas y monitorea tiempos de atención.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={cargarProspectos}
            disabled={cargando}
            className="rounded-xl gap-1.5 text-xs h-9 px-3.5 border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-zinc-800 hover:bg-zinc-50 transition-all active:scale-[0.98]"
          >
            <ArrowsClockwise size={15} className={cargando ? 'animate-spin text-emerald-600' : ''} />
            Actualizar
          </Button>

          {puedeExportar && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportarExcel}
              className="rounded-xl gap-1.5 text-xs h-9 px-3.5 border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-zinc-800 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-400 transition-all active:scale-[0.98]"
              title="Descargar todos los prospectos filtrados en formato Excel"
            >
              <FileXls size={16} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
              Exportar Excel
            </Button>
          )}

          {puedeImportar && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalImportarAbierto(true)}
              className="rounded-xl gap-1.5 text-xs h-9 px-3.5 border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-zinc-800 hover:border-emerald-500/50 hover:text-emerald-600 transition-all active:scale-[0.98]"
            >
              <UploadSimple size={15} weight="bold" />
              Importar Leads
            </Button>
          )}

          {puedeCrear && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalRedesAbierto(true)}
              className="rounded-xl gap-1.5 text-xs h-9 px-3.5 text-blue-600 dark:text-blue-400 border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 hover:bg-blue-50 transition-all active:scale-[0.98]"
            >
              <ShareNetwork size={15} weight="duotone" />
              Formulario Redes
            </Button>
          )}

          {puedeCrear && (
            <Button
              size="sm"
              onClick={abrirModalNuevo}
              className="rounded-xl gap-1.5 text-xs h-9 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-[0_4px_12px_rgba(16,185,129,0.28)] transition-all active:scale-[0.98]"
            >
              <UserPlus size={16} weight="bold" />
              Nuevo Prospecto
            </Button>
          )}
        </div>
      </div>

      {/* METRICAS DEL PIPELINE — APPLE BENTO KPI CARDS */}
      {estadisticas && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_20px_rgb(0,0,0,0.02)] flex items-center justify-between">
            <div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider">Prospectos Activos</p>
              <h3 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white mt-1 tabular-nums tracking-tight">
                {estadisticas.total_prospectos_activos}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">En proceso de atención</p>
            </div>
            <div className="h-12 w-12 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center shrink-0">
              <UsersThree size={24} weight="duotone" />
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_20px_rgb(0,0,0,0.02)] flex items-center justify-between">
            <div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider">Monto en Pipeline</p>
              <h3 className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums tracking-tight">
                {formatCurrency(estadisticas.monto_pipeline_estimado)}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">Presupuesto estimado acumulado</p>
            </div>
            <div className="h-12 w-12 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center shrink-0">
              <CurrencyDollar size={24} weight="duotone" />
            </div>
          </div>

          <div
            onClick={() => setSoloSinSeguimiento(!soloSinSeguimiento)}
            className={`rounded-3xl p-5 border cursor-pointer transition-all duration-200 flex items-center justify-between ${
              soloSinSeguimiento
                ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-400 ring-4 ring-rose-500/15'
                : 'bg-white dark:bg-zinc-900 border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_20px_rgb(0,0,0,0.02)] hover:border-rose-300'
            }`}
          >
            <div>
              <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold uppercase tracking-wider flex items-center gap-1">
                <WarningCircle size={13} weight="fill" /> Sin Contacto (+48h)
              </p>
              <h3 className="text-2xl sm:text-3xl font-bold text-rose-600 dark:text-rose-400 mt-1 tabular-nums tracking-tight">
                {estadisticas.total_sin_seguimiento}
              </h3>
              <p className="text-xs text-rose-500/80 mt-0.5">
                {soloSinSeguimiento ? '✓ Filtrando desatendidos' : 'Click para filtrar urgentes'}
              </p>
            </div>
            <div className="h-12 w-12 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center shrink-0 animate-pulse">
              <ClockCountdown size={24} weight="duotone" />
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_20px_rgb(0,0,0,0.02)] flex items-center justify-between">
            <div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider">Cierres Exitosos</p>
              <h3 className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums tracking-tight">
                {estadisticas.conteos_por_estado?.ganado || 0}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">Ventas formalizadas</p>
            </div>
            <div className="h-12 w-12 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center shrink-0">
              <CheckCircle size={24} weight="duotone" />
            </div>
          </div>
        </div>
      )}

      {/* BARRA DE FILTROS — SPOTLIGHT STYLE */}
      <div className="bg-white dark:bg-zinc-900 p-3.5 sm:p-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-[0_4px_20px_rgb(0,0,0,0.02)]">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <MagnifyingGlass size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <Input
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar por cliente, teléfono, DPI o lote..."
              className="pl-9 text-xs sm:text-sm h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-transparent focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500 focus-visible:ring-4 focus-visible:ring-emerald-500/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={fincaFiltro}
              onChange={e => setFincaFiltro(e.target.value)}
              aria-label="Filtrar por Proyecto o Finca"
              className="h-10 px-3.5 text-xs font-medium rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
            >
              <option value="">Todas las Fincas</option>
              {fincas.map(f => (
                <option key={f.id} value={f.id}>
                  {f.nombre}
                </option>
              ))}
            </select>

            <select
              value={asesorFiltro}
              onChange={e => setAsesorFiltro(e.target.value)}
              aria-label="Filtrar por Asesor Comercial"
              className="h-10 px-3.5 text-xs font-medium rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
            >
              <option value="">Todos los Asesores</option>
              {asesores.map(a => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <Button
              variant={soloSinSeguimiento ? 'destructive' : 'outline'}
              size="sm"
              onClick={() => setSoloSinSeguimiento(!soloSinSeguimiento)}
              className="h-10 rounded-xl text-xs gap-1.5 px-3.5 border-black/[0.08] dark:border-white/[0.1]"
            >
              <ClockCountdown size={15} weight="bold" />
              {soloSinSeguimiento ? 'Mostrando desatendidos' : 'Solo sin contacto (+48h)'}
            </Button>
          </div>
        </div>
      </div>

      {/* TABLERO KANBAN — APPLE STAGE MANAGER COLUMNS */}
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-[1280px]">
          {COLUMNAS_KANBAN.map(col => {
            const prospectosEnCol = prospectosFiltrados.filter(p => p.estado === col.id)
            return (
              <div
                key={col.id}
                className={`flex-1 min-w-[285px] max-w-[325px] bg-[#F5F5F7]/90 dark:bg-zinc-900/60 rounded-3xl border border-black/[0.05] dark:border-white/[0.07] border-t-4 ${col.color} p-3.5 flex flex-col gap-3 min-h-[520px]`}
              >
                {/* Cabecera de Columna */}
                <div className="flex items-center justify-between pb-2.5 px-1 border-b border-black/[0.06] dark:border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-xs tracking-tight text-zinc-800 dark:text-zinc-100">
                      {col.titulo}
                    </span>
                    <Badge variant="secondary" className={`rounded-full text-[11px] px-2 py-0.5 font-bold tabular-nums border-0 ${col.badgeClass}`}>
                      {prospectosEnCol.length}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditandoId(null)
                      setTabFormulario('personales')
                      setFormData(prev => ({ ...prev, estado: col.id }))
                      setModalAbierto(true)
                    }}
                    title={`Añadir prospecto a ${col.titulo}`}
                    className="h-7 w-7 rounded-full p-0 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                  >
                    <Plus size={14} weight="bold" />
                  </Button>
                </div>

                {/* Lista de Tarjetas */}
                <div className="space-y-3 flex-1 overflow-y-auto max-h-[680px] pr-1">
                  {prospectosEnCol.length === 0 ? (
                    <div className="h-36 flex flex-col items-center justify-center gap-2.5 border border-dashed border-black/[0.1] dark:border-white/[0.1] rounded-2xl text-xs text-zinc-400 text-center p-4 bg-white/40 dark:bg-zinc-900/30">
                      <span>Sin prospectos en esta etapa</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditandoId(null)
                          setTabFormulario('personales')
                          setFormData(prev => ({ ...prev, estado: col.id }))
                          setModalAbierto(true)
                        }}
                        className="h-8 rounded-xl text-[11px] gap-1 bg-white dark:bg-zinc-900 border-black/[0.08] hover:border-emerald-500 hover:text-emerald-600 shadow-2xs"
                      >
                        <UserPlus size={13} /> Registrar Lead
                      </Button>
                    </div>
                  ) : (
                    prospectosEnCol.map(p => {
                      const requiereAtencion = p.requiere_seguimiento
                      return (
                        <div
                          key={p.id}
                          className={`bg-white dark:bg-zinc-900 p-4 rounded-2xl border transition-all duration-200 hover:shadow-[0_8px_24px_rgb(0,0,0,0.06)] space-y-2.5 ${
                            requiereAtencion
                              ? 'border-rose-400/80 dark:border-rose-600/80 ring-2 ring-rose-500/15'
                              : 'border-black/[0.06] dark:border-white/[0.08] shadow-[0_2px_10px_rgb(0,0,0,0.02)]'
                          }`}
                        >
                          {/* ALERTA DE INACTIVIDAD (+48H) */}
                          {requiereAtencion && (
                            <div className="bg-rose-500/10 text-rose-700 dark:text-rose-300 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-between">
                              <span className="flex items-center gap-1">
                                <WarningCircle size={13} weight="fill" className="text-rose-500" />
                                Sin contacto (+{p.horas_sin_contacto}h)
                              </span>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => abrirModalContacto(p)}
                                className="h-5 px-2 rounded-full text-[10px] bg-rose-500 text-white hover:bg-rose-600 font-semibold"
                              >
                                Atender
                              </Button>
                            </div>
                          )}

                          {/* Nombre del Prospecto y Origen */}
                          <div className="flex items-start justify-between gap-1">
                            <div>
                              <h4 className="font-semibold text-[13px] sm:text-sm text-zinc-900 dark:text-white line-clamp-1 tracking-tight">
                                {p.nombre_completo}
                              </h4>
                              <p className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
                                <span className="capitalize font-medium text-zinc-500 dark:text-zinc-400">{p.origen.replace('_', ' ')}</span>
                                {p.dpi && <span className="tabular-nums">· DPI: {p.dpi}</span>}
                              </p>
                              {p.direccion && (
                                <p className="text-[10px] text-zinc-400 truncate mt-0.5">
                                  📍 {p.direccion}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5">
                              {puedeEditar && (
                                <button
                                  onClick={() => abrirModalEditar(p)}
                                  aria-label="Editar prospecto"
                                  className="text-zinc-400 hover:text-zinc-800 dark:hover:text-white p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                >
                                  <PencilSimple size={13} />
                                </button>
                              )}
                              {puedeEliminar && (
                                <button
                                  onClick={() => handleEliminar(p.id)}
                                  aria-label="Eliminar prospecto"
                                  className="text-zinc-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                >
                                  <Trash size={13} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Lote / Finca de Interés */}
                          {(p.finca || p.lote) && (
                            <div className="p-2.5 bg-[#F5F5F7] dark:bg-zinc-800/70 rounded-xl text-[11px] space-y-0.5">
                              {p.finca && (
                                <div className="flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200 font-medium">
                                  <Buildings size={12} className="text-emerald-600 shrink-0" />
                                  <span className="truncate">{p.finca.nombre}</span>
                                </div>
                              )}
                              {p.lote && (
                                <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 tabular-nums">
                                  <MapPin size={12} className="shrink-0" />
                                  <span>Lote #{p.lote.numero_lote} ({p.lote.codigo_unico})</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Presupuesto */}
                          {p.presupuesto_estimado && (
                            <div className="text-[11px] flex justify-between items-center text-zinc-500">
                              <span>Presupuesto:</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {formatCurrency(p.presupuesto_estimado)}
                              </span>
                            </div>
                          )}

                          {/* Asesor asignado */}
                          {p.asesor && (
                            <div className="text-[10px] text-zinc-400 truncate">
                              Asesor: <strong className="text-zinc-700 dark:text-zinc-300 font-medium">{p.asesor.name}</strong>
                            </div>
                          )}

                          {/* Teléfono y Botones de Acción */}
                          <div className="pt-2.5 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              <a
                                href={`tel:${p.telefono}`}
                                className="h-7 px-2.5 text-[11px] font-medium tabular-nums inline-flex items-center gap-1 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 transition-colors"
                                title="Llamar"
                              >
                                <Phone size={12} /> {p.telefono}
                              </a>

                              <button
                                onClick={() => handleAbrirWhatsApp(p)}
                                className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 hover:text-white transition-colors"
                                title="Abrir WhatsApp"
                              >
                                <WhatsappLogo size={14} weight="fill" />
                              </button>
                            </div>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => abrirModalContacto(p)}
                              className="h-7 px-2.5 rounded-lg text-[11px] gap-1 border-black/[0.08] dark:border-white/[0.1]"
                              title="Registrar llamada o reunión"
                            >
                              <ChatCircleText size={13} />
                              Seguimiento
                            </Button>
                          </div>

                          {/* BOTON CONVERTIR A COMPRADOR / INICIAR VENTA */}
                          {puedeCrear && p.estado !== 'ganado' && (
                            <div className="pt-0.5">
                              <Button
                                size="sm"
                                onClick={() => abrirModalConvertir(p)}
                                className="w-full h-8 rounded-xl text-[11px] gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-2xs transition-all active:scale-[0.98]"
                                title="Registrar como comprador oficial e iniciar contrato de venta"
                              >
                                <UserCheck size={14} weight="bold" />
                                Convertir a Comprador Oficial
                              </Button>
                            </div>
                          )}

                          {/* Movimiento entre columnas (Avanzar / Retroceder) */}
                          {puedeCambiarEstado && (
                            <div className="flex justify-between items-center pt-1 text-[11px]">
                              {col.id !== 'nuevo' ? (
                                <button
                                  onClick={() => {
                                    const currentIndex = COLUMNAS_KANBAN.findIndex(c => c.id === col.id)
                                    if (currentIndex > 0) {
                                      handleMoverEstado(p, COLUMNAS_KANBAN[currentIndex - 1].id)
                                    }
                                  }}
                                  className="text-zinc-400 hover:text-zinc-800 dark:hover:text-white flex items-center gap-0.5 font-medium"
                                >
                                  <CaretLeft size={11} /> Atrás
                                </button>
                              ) : <span />}

                              {col.id !== 'ganado' && col.id !== 'perdido' && (
                                <button
                                  onClick={() => {
                                    const currentIndex = COLUMNAS_KANBAN.findIndex(c => c.id === col.id)
                                    if (currentIndex < COLUMNAS_KANBAN.length - 2) {
                                      handleMoverEstado(p, COLUMNAS_KANBAN[currentIndex + 1].id)
                                    } else {
                                      handleMoverEstado(p, 'ganado')
                                    }
                                  }}
                                  className="text-emerald-600 hover:text-emerald-500 font-semibold flex items-center gap-0.5"
                                >
                                  Avanzar <CaretRight size={11} weight="bold" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* MODAL CREAR / EDITAR PROSPECTO CON PESTAÑAS COMPLETAS — APPLE SHEET DIALOG */}
      <Dialog open={modalAbierto} onOpenChange={setModalAbierto}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-900 border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2.5 text-zinc-900 dark:text-white">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <UserPlus size={20} weight="duotone" />
              </div>
              {editandoId ? 'Editar Prospecto & Datos de Cliente' : 'Nuevo Prospecto (Perfil de Cliente Completo)'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmitProspecto} className="space-y-5 pt-2">
            <Tabs value={tabFormulario} onValueChange={setTabFormulario} className="w-full">
              <TabsList className="grid grid-cols-3 w-full h-11 p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mb-4">
                <TabsTrigger value="personales" className="rounded-xl text-xs font-semibold gap-1.5 data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-900 data-[state=active]:shadow-xs">
                  <IdentificationCard size={15} />
                  1. Identificación
                </TabsTrigger>
                <TabsTrigger value="contacto" className="rounded-xl text-xs font-semibold gap-1.5 data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-900 data-[state=active]:shadow-xs">
                  <HouseLine size={15} />
                  2. Contacto & Domicilio
                </TabsTrigger>
                <TabsTrigger value="interes" className="rounded-xl text-xs font-semibold gap-1.5 data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-900 data-[state=active]:shadow-xs">
                  <Buildings size={15} />
                  3. Interés Inmobiliario
                </TabsTrigger>
              </TabsList>

              {/* PESTAÑA 1: IDENTIFICACIÓN Y DATOS PERSONALES */}
              <TabsContent value="personales" className="space-y-4 focus-visible:outline-none">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Nombres *</label>
                    <Input
                      required
                      value={formData.nombres}
                      onChange={e => setFormData({ ...formData, nombres: e.target.value })}
                      placeholder="Ej. Juan Carlos"
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Apellidos *</label>
                    <Input
                      required
                      value={formData.apellidos}
                      onChange={e => setFormData({ ...formData, apellidos: e.target.value })}
                      placeholder="Ej. Pérez Morales"
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">DPI / CUI (13 dígitos)</label>
                    <Input
                      maxLength={13}
                      value={formData.dpi}
                      onChange={e => setFormData({ ...formData, dpi: e.target.value.replace(/\D/g, '') })}
                      placeholder="Ej. 2450123450101"
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm font-mono tabular-nums focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                    <span className="text-[10px] text-zinc-400 pl-0.5 tabular-nums">{formData.dpi.length}/13 dígitos</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">NIT</label>
                    <Input
                      value={formData.nit}
                      onChange={e => setFormData({ ...formData, nit: e.target.value })}
                      placeholder="CF o número de NIT"
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Género</label>
                    <select
                      aria-label="Género"
                      value={formData.genero}
                      onChange={e => setFormData({ ...formData, genero: e.target.value as any })}
                      className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                    >
                      <option value="masculino">Masculino</option>
                      <option value="femenino">Femenino</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Fecha Nacimiento</label>
                    <Input
                      type="date"
                      value={formData.fecha_nacimiento}
                      onChange={e => setFormData({ ...formData, fecha_nacimiento: e.target.value })}
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Estado Civil</label>
                    <select
                      aria-label="Estado Civil"
                      value={formData.estado_civil}
                      onChange={e => setFormData({ ...formData, estado_civil: e.target.value })}
                      className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                    >
                      <option value="">Seleccione estado civil</option>
                      <option value="soltero">Soltero(a)</option>
                      <option value="casado">Casado(a)</option>
                      <option value="unido">Unido(a)</option>
                      <option value="divorciado">Divorciado(a)</option>
                      <option value="viudo">Viudo(a)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Profesión u Oficio</label>
                  <Input
                    value={formData.profesion}
                    onChange={e => setFormData({ ...formData, profesion: e.target.value })}
                    placeholder="Ej. Comerciante, Perito Contador, Agricultor..."
                    className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                  />
                </div>
              </TabsContent>

              {/* PESTAÑA 2: CONTACTO Y DOMICILIO */}
              <TabsContent value="contacto" className="space-y-4 focus-visible:outline-none">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Teléfono Principal (WhatsApp) *</label>
                    <Input
                      required
                      value={formData.telefono}
                      onChange={e => setFormData({ ...formData, telefono: e.target.value })}
                      placeholder="Ej. 5555-1234"
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Teléfono Secundario / Casa</label>
                    <Input
                      value={formData.telefono_secundario}
                      onChange={e => setFormData({ ...formData, telefono_secundario: e.target.value })}
                      placeholder="Ej. 7777-8899"
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Correo Electrónico</label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="cliente@ejemplo.com"
                    className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Dirección Domiciliar</label>
                  <Input
                    value={formData.direccion}
                    onChange={e => setFormData({ ...formData, direccion: e.target.value })}
                    placeholder="Ej. Cantón Central, Lote 5, Zona 1"
                    className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5 flex items-center justify-between">
                      <span>Departamento *</span>
                      {cargandoDepartamentos && <span className="text-[10px] text-emerald-600 animate-pulse">Cargando...</span>}
                    </label>
                    <select
                      aria-label="Departamento"
                      value={
                        departamentos.find(d => d.name === formData.departamento || String(d.geonameId) === String(departamentoSeleccionadoId))
                          ? String(departamentos.find(d => d.name === formData.departamento || String(d.geonameId) === String(departamentoSeleccionadoId))?.geonameId)
                          : formData.departamento
                      }
                      onChange={e => handleDepartamentoChange(e.target.value)}
                      disabled={cargandoDepartamentos}
                      className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                    >
                      <option value="">{cargandoDepartamentos ? 'Cargando departamentos...' : '-- Seleccionar Departamento --'}</option>
                      {departamentos.length > 0 ? (
                        departamentos.map(d => (
                          <option key={d.geonameId} value={String(d.geonameId)}>
                            {d.name}
                          </option>
                        ))
                      ) : (
                        DEPARTAMENTOS_GT_FALLBACK.map(dep => (
                          <option key={dep} value={dep}>
                            {dep}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5 flex items-center justify-between">
                      <span>Municipio</span>
                      {cargandoMunicipios && <span className="text-[10px] text-emerald-600 animate-pulse">Cargando...</span>}
                    </label>
                    {municipios.length > 0 ? (
                      <select
                        aria-label="Municipio"
                        value={
                          municipios.find(m => m.name.toLowerCase() === formData.municipio.toLowerCase())?.name || formData.municipio
                        }
                        onChange={e => handleMunicipioChange(e.target.value)}
                        disabled={cargandoMunicipios}
                        className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                      >
                        <option value="">{cargandoMunicipios ? 'Cargando municipios...' : '-- Seleccionar Municipio --'}</option>
                        {municipios.map(m => (
                          <option key={m.geonameId} value={m.name}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        value={formData.municipio}
                        onChange={e => setFormData({ ...formData, municipio: e.target.value })}
                        placeholder={cargandoMunicipios ? 'Cargando municipios...' : 'Ej. Guatemala, Quetzaltenango...'}
                        className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                      />
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* PESTAÑA 3: INTERÉS INMOBILIARIO Y SEGUIMIENTO */}
              <TabsContent value="interes" className="space-y-4 focus-visible:outline-none">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Proyecto / Finca de Interés</label>
                    <select
                      aria-label="Proyecto o Finca de Interés"
                      value={formData.finca_id}
                      onChange={e => setFormData({ ...formData, finca_id: e.target.value, lote_id: '' })}
                      className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                    >
                      <option value="">Seleccione Finca...</option>
                      {fincas.map(f => (
                        <option key={f.id} value={f.id}>
                          {f.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Lote Específico</label>
                    <select
                      aria-label="Lote Específico"
                      value={formData.lote_id}
                      onChange={e => setFormData({ ...formData, lote_id: e.target.value })}
                      className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                    >
                      <option value="">Sin lote específico / Indeciso</option>
                      {lotesDisponiblesForm.map(l => (
                        <option key={l.id} value={l.id}>
                          Lote {l.numero_lote} ({l.codigo_unico}) {l.precio_venta ? ` - Q ${Number(l.precio_venta).toLocaleString()}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Origen del Lead</label>
                    <select
                      aria-label="Origen del Lead"
                      value={formData.origen}
                      onChange={e => setFormData({ ...formData, origen: e.target.value })}
                      className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                    >
                      <option value="whatsapp">WhatsApp</option>
                      <option value="redes_sociales">Redes Sociales (Facebook / Instagram)</option>
                      <option value="recomendado">Recomendado / Familiar</option>
                      <option value="rotulo_campo">Rótulo en Terreno / Campo</option>
                      <option value="visita_oficina">Visita en Oficina</option>
                      <option value="otro">Otro medio</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Presupuesto Estimado (Q)</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.presupuesto_estimado}
                      onChange={e => setFormData({ ...formData, presupuesto_estimado: e.target.value })}
                      placeholder="Ej. 85000"
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm tabular-nums focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Asesor Comercial Asignado</label>
                    <select
                      aria-label="Asesor Comercial Asignado"
                      value={formData.asesor_id}
                      onChange={e => setFormData({ ...formData, asesor_id: e.target.value })}
                      className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                    >
                      <option value="">Asignar automáticamente a mí</option>
                      {asesores.map(a => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Fecha Próximo Contacto</label>
                    <Input
                      type="datetime-local"
                      value={formData.fecha_proximo_contacto}
                      onChange={e => setFormData({ ...formData, fecha_proximo_contacto: e.target.value })}
                      className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs focus-visible:bg-white dark:focus-visible:bg-zinc-900 focus-visible:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Notas y Requerimientos</label>
                  <textarea
                    rows={3}
                    value={formData.notas}
                    onChange={e => setFormData({ ...formData, notas: e.target.value })}
                    placeholder="Detalla lo que busca: medidas preferidas, enganche disponible, facilidades de pago..."
                    className="w-full p-3 text-xs sm:text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                  />
                </div>
              </TabsContent>
            </Tabs>

            <DialogFooter className="gap-2 pt-3 border-t border-black/[0.06] dark:border-white/[0.06]">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalAbierto(false)} className="rounded-xl h-10 px-4">
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={guardando} className="rounded-xl h-10 px-5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-xs">
                {guardando ? 'Guardando...' : editandoId ? 'Guardar Cambios' : 'Registrar Prospecto Completo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL REGISTRAR CONTACTO / SEGUIMIENTO — APPLE SHEET */}
      <Dialog open={modalContactoAbierto} onOpenChange={setModalContactoAbierto}>
        <DialogContent className="max-w-md rounded-3xl bg-white dark:bg-zinc-900 border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <ChatCircleText size={20} weight="duotone" />
              </div>
              Registrar Contacto de Seguimiento
            </DialogTitle>
          </DialogHeader>

          {prospectoSeleccionado && (
            <form onSubmit={handleGuardarContacto} className="space-y-4 pt-1">
              <div className="p-3.5 bg-[#F5F5F7] dark:bg-zinc-800/70 rounded-2xl text-xs space-y-1">
                <p className="font-semibold text-zinc-900 dark:text-white">{prospectoSeleccionado.nombre_completo}</p>
                <p className="text-zinc-500 tabular-nums">Teléfono: {prospectoSeleccionado.telefono}</p>
                {prospectoSeleccionado.finca && (
                  <p className="text-zinc-500">Interés: {prospectoSeleccionado.finca.nombre}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Tipo de Interacción *</label>
                <select
                  aria-label="Tipo de Interacción"
                  value={formContacto.tipo_interaccion}
                  onChange={e => setFormContacto({ ...formContacto, tipo_interaccion: e.target.value as any })}
                  className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                >
                  <option value="llamada">Llamada Telefónica</option>
                  <option value="whatsapp">Mensaje por WhatsApp</option>
                  <option value="visita">Visita al Terreno / Finca</option>
                  <option value="reunion_oficina">Reunión en Oficina</option>
                  <option value="correo">Correo Electrónico</option>
                  <option value="otro">Otro</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Resumen de la Conversación *</label>
                <textarea
                  required
                  rows={3}
                  value={formContacto.detalle}
                  onChange={e => setFormContacto({ ...formContacto, detalle: e.target.value })}
                  placeholder="Ej. Se le compartieron las fotos del lote 14. Indica que viajará el sábado para verlo en persona..."
                  className="w-full p-3 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Mover a Nueva Etapa (Opcional)</label>
                <select
                  aria-label="Mover a Nueva Etapa"
                  value={formContacto.nuevo_estado}
                  onChange={e => setFormContacto({ ...formContacto, nuevo_estado: e.target.value as any })}
                  className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                >
                  <option value="">Mantener en etapa actual ({prospectoSeleccionado.estado})</option>
                  <option value="contactado">Mover a Contactado</option>
                  <option value="visita_agendada">Mover a Visita Agendada</option>
                  <option value="negociacion">Mover a En Negociación</option>
                  <option value="ganado">Cerrar como Venta Ganada</option>
                  <option value="perdido">Marcar como Descartado / Perdido</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Fecha Próximo Contacto (Opcional)</label>
                <Input
                  type="datetime-local"
                  value={formContacto.fecha_proximo_contacto}
                  onChange={e => setFormContacto({ ...formContacto, fecha_proximo_contacto: e.target.value })}
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs"
                />
              </div>

              <DialogFooter className="gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setModalContactoAbierto(false)} className="rounded-xl h-10 px-4">
                  Cancelar
                </Button>
                <Button type="submit" size="sm" className="rounded-xl h-10 px-5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                  Registrar & Reiniciar 48h
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL CONVERTIR PROSPECTO EN COMPRADOR OFICIAL — APPLE SHEET */}
      <Dialog open={modalConvertirAbierto} onOpenChange={setModalConvertirAbierto}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-900 border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <Handshake size={22} weight="duotone" />
              </div>
              Convertir Prospecto a Comprador Oficial
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleConvertirCliente} className="space-y-4 pt-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Se creará la ficha formal del cliente en la base de datos de compradores para habilitar contratos, planes de amortización y facturación.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Nombres *</label>
                <Input
                  required
                  value={formConvertir.nombres}
                  onChange={e => setFormConvertir({ ...formConvertir, nombres: e.target.value })}
                  placeholder="Ej. Juan Carlos"
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Apellidos *</label>
                <Input
                  required
                  value={formConvertir.apellidos}
                  onChange={e => setFormConvertir({ ...formConvertir, apellidos: e.target.value })}
                  placeholder="Ej. Pérez Morales"
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">DPI / CUI (13 dígitos) *</label>
                <Input
                  required
                  maxLength={13}
                  value={formConvertir.dpi}
                  onChange={e => setFormConvertir({ ...formConvertir, dpi: e.target.value.replace(/\D/g, '') })}
                  placeholder="Ej. 2450123450101"
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm font-mono tabular-nums"
                />
                <span className="text-[10px] text-zinc-400 pl-0.5 tabular-nums">{formConvertir.dpi.length}/13 dígitos</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">NIT (Opcional)</label>
                <Input
                  value={formConvertir.nit}
                  onChange={e => setFormConvertir({ ...formConvertir, nit: e.target.value })}
                  placeholder="CF o número de NIT"
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Teléfono Principal *</label>
                <Input
                  required
                  value={formConvertir.telefono}
                  onChange={e => setFormConvertir({ ...formConvertir, telefono: e.target.value })}
                  placeholder="Ej. 55551234"
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Teléfono Secundario</label>
                <Input
                  value={formConvertir.telefono_secundario}
                  onChange={e => setFormConvertir({ ...formConvertir, telefono_secundario: e.target.value })}
                  placeholder="Ej. 77778899"
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Correo Electrónico</label>
              <Input
                type="email"
                value={formConvertir.email}
                onChange={e => setFormConvertir({ ...formConvertir, email: e.target.value })}
                placeholder="correo@ejemplo.com"
                className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Género *</label>
                <select
                  aria-label="Género"
                  value={formConvertir.genero}
                  onChange={e => setFormConvertir({ ...formConvertir, genero: e.target.value as any })}
                  className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                >
                  <option value="masculino">Masculino</option>
                  <option value="femenino">Femenino</option>
                  <option value="otro">Otro</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Fecha Nacimiento *</label>
                <Input
                  type="date"
                  required
                  value={formConvertir.fecha_nacimiento}
                  onChange={e => setFormConvertir({ ...formConvertir, fecha_nacimiento: e.target.value })}
                  className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Estado Civil</label>
                <select
                  aria-label="Estado Civil"
                  value={formConvertir.estado_civil}
                  onChange={e => setFormConvertir({ ...formConvertir, estado_civil: e.target.value })}
                  className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
                >
                  <option value="">Seleccione estado civil</option>
                  <option value="soltero">Soltero(a)</option>
                  <option value="casado">Casado(a)</option>
                  <option value="unido">Unido(a)</option>
                  <option value="divorciado">Divorciado(a)</option>
                  <option value="viudo">Viudo(a)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Profesión u Oficio</label>
              <Input
                value={formConvertir.profesion}
                onChange={e => setFormConvertir({ ...formConvertir, profesion: e.target.value })}
                placeholder="Ej. Comerciante"
                className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 pl-0.5">Dirección Domiciliar *</label>
              <Input
                required
                value={formConvertir.direccion}
                onChange={e => setFormConvertir({ ...formConvertir, direccion: e.target.value })}
                placeholder="Ej. Cantón Central, Lote 5, Zona 1"
                className="h-10 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 border-black/[0.08] dark:border-white/[0.1] text-xs sm:text-sm"
              />
            </div>

            <div className="p-3.5 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-2xl text-xs space-y-1 border border-emerald-500/20">
              <p className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle size={15} weight="fill" className="text-emerald-500" />
                Interés Inmobiliario Vinculado
              </p>
              <p className="text-zinc-600 dark:text-zinc-400">
                Proyecto: <strong>{prospectoSeleccionado?.finca?.nombre || 'General'}</strong> · Lote: <strong>{prospectoSeleccionado?.lote ? `Lote ${prospectoSeleccionado.lote.numero_lote} (${prospectoSeleccionado.lote.codigo_unico})` : 'Por definir en contrato'}</strong>
              </p>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalConvertirAbierto(false)} className="rounded-xl h-10 px-4">
                Cancelar
              </Button>
              <Button type="submit" size="sm" disabled={convirtiendo} className="rounded-xl h-10 px-5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                {convirtiendo ? 'Procesando conversión...' : 'Confirmar Comprador & Crear Venta'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: CARGA MASIVA DE PROSPECTOS & ASIGNACIÓN A ASESORES — APPLE SHEET */}
      <Dialog open={modalImportarAbierto} onOpenChange={setModalImportarAbierto}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-900 border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center justify-between gap-2 text-base sm:text-lg font-bold tracking-tight">
              <span className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <UploadSimple size={20} weight="bold" />
                </div>
                Carga Masiva de Leads & Asignación
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDescargarPlantillaExcel}
                className="rounded-xl text-xs gap-1.5 h-9 px-3.5 border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                title="Descargar archivo plantilla oficial en Microsoft Excel (.xlsx)"
              >
                <FileXls size={15} weight="duotone" className="text-emerald-600" /> Descargar Plantilla Excel (.xlsx)
              </Button>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-4 bg-blue-50/60 dark:bg-blue-950/30 border border-blue-500/20 rounded-2xl text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                  <Table size={15} className="text-blue-600" />
                  Estructura Oficial para Microsoft Excel (.xlsx):
                </span>
                <span className="text-[11px] text-blue-700 dark:text-blue-300 font-mono">
                  13 Columnas Compatibles
                </span>
              </div>
              <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-relaxed">
                Descarga la plantilla oficial en Excel (.xlsx) con el botón superior, llénala con los datos de tus prospectos y selecciónala aquí abajo.
                <br />
                <strong>Columnas:</strong> <code className="text-[10px]">nombre_completo, nombres, apellidos, telefono, telefono_secundario, email, dpi, nit, departamento, municipio, direccion, presupuesto_estimado, notas</code>
              </p>
            </div>

            {/* Selector de Archivo Excel / CSV */}
            <div className="p-4 bg-[#F5F5F7] dark:bg-zinc-800/50 border border-dashed border-black/[0.12] dark:border-white/[0.12] rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                  <UploadSimple size={15} className="text-emerald-600" />
                  Opción 1: Seleccionar Archivo Excel desde tu Equipo (.xlsx / .xls / .csv)
                </span>
                {nombreArchivoCargado && (
                  <Badge variant="outline" className="rounded-full text-[10px] text-emerald-600 border-emerald-300">
                    Cargado
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="file"
                  id="input-archivo-leads"
                  ref={fileInputRef}
                  accept=".csv,.txt,.xlsx,.xls"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3.5 rounded-xl gap-1.5 text-xs border-emerald-500/40 bg-white dark:bg-zinc-900 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                >
                  <FileArrowDown size={14} weight="bold" /> Seleccionar Archivo
                </Button>
                <span className="text-xs text-zinc-500 truncate">
                  {nombreArchivoCargado || 'Ningún archivo seleccionado todavía'}
                </span>
              </div>
            </div>

            {/* Parámetros de Asignación */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 bg-[#F5F5F7] dark:bg-zinc-800/60 rounded-2xl border border-black/[0.04] dark:border-white/[0.06]">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Asignar a Asesor</label>
                <select
                  aria-label="Asignar a Asesor"
                  value={asesorImportacion}
                  onChange={e => setAsesorImportacion(e.target.value)}
                  disabled={distribuirEquitativo}
                  className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-zinc-900 disabled:opacity-60"
                >
                  <option value="">-- Sin asesor inicial --</option>
                  {asesores.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Proyecto o Finca de Interés</label>
                <select
                  aria-label="Proyecto o Finca de Interés"
                  value={fincaImportacion}
                  onChange={e => setFincaImportacion(e.target.value)}
                  className="w-full h-10 px-3.5 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-zinc-900"
                >
                  <option value="">-- Asignar Finca General --</option>
                  {fincas.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 pt-2 flex items-center justify-between border-t border-black/[0.06] dark:border-white/[0.06]">
                <div className="space-y-0.5">
                  <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={distribuirEquitativo}
                      onChange={e => setDistribuirEquitativo(e.target.checked)}
                      className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    Distribuir equitativamente (Round-Robin) entre asesores
                  </label>
                  <p className="text-[11px] text-zinc-500">
                    Reparte los prospectos uno por uno entre todos los asesores activos para equilibrar la carga.
                  </p>
                </div>

                <select
                  aria-label="Origen de importación"
                  value={origenImportacion}
                  onChange={e => setOrigenImportacion(e.target.value)}
                  className="h-9 px-3 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-zinc-900"
                >
                  <option value="facebook_ads">Campaña Facebook</option>
                  <option value="feria_inmobiliaria">Feria Inmobiliaria</option>
                  <option value="base_datos_whatsapp">Base WhatsApp</option>
                  <option value="importacion_masiva">Importación General</option>
                </select>
              </div>
            </div>

            {/* Área de Texto Masivo */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Opción 2: O Pegar Filas Directamente (Copiar desde Excel / Google Sheets) *
                </label>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {textoMasivo.split('\n').filter(l => l.trim().length > 0).length} filas detectadas
                </span>
              </div>
              <textarea
                rows={7}
                value={textoMasivo}
                onChange={e => setTextoMasivo(e.target.value)}
                placeholder={`Ejemplo:\nJuan Perez, 55443322, 44332211, juan@gmail.com, 2456789010101, 75000, Interesado en lote esquinero\nMaria Gomez, 33221100, , maria@gmail.com, 1987654320101, 60000, Pregunto por Facebook`}
                className="w-full p-3.5 font-mono text-xs rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalImportarAbierto(false)} className="rounded-xl h-10 px-4">
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={handleProcesarCargaMasiva}
              disabled={importandoMasivo || !textoMasivo.trim()}
              className="rounded-xl h-10 px-5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              {importandoMasivo ? 'Importando en base de datos...' : 'Importar & Asignar Prospectos'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 5: FORMULARIO DE CAPTURA PARA REDES SOCIALES (LEAD MAGNET) — APPLE SHEET */}
      <Dialog open={modalRedesAbierto} onOpenChange={setModalRedesAbierto}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-zinc-900 border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-base sm:text-lg font-bold tracking-tight">
              <span className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                  <ShareNetwork size={20} weight="duotone" />
                </div>
                Formulario Seguro para Redes Sociales
              </span>
              <Badge className="rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 border-0 text-[10px] font-semibold px-2.5 py-0.5">
                Protección Anti-Bot Activa
              </Badge>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-4 bg-[#F5F5F7] dark:bg-zinc-800/60 rounded-2xl border border-black/[0.04] dark:border-white/[0.06] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Canal de Campaña:</span>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-zinc-900 border border-black/[0.05]">
                  {['facebook', 'instagram', 'tiktok', 'whatsapp'].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCanalRed(c)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold capitalize transition-all ${
                        canalRed === c
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Opción 1: Formulario directo para redes (Landing ultraligera) */}
              <div className="space-y-2 p-3.5 rounded-2xl border border-black/[0.05] dark:border-white/[0.06] bg-white dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                    <ShareNetwork size={14} className="text-blue-600" />
                    Enlace al Formulario Directo (Recomendado para Anuncios):
                  </span>
                  <Badge variant="outline" className="rounded-full text-[10px] text-blue-600 border-blue-200">
                    Mayor conversión
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={`${window.location.origin}/registro?origen=${canalRed}`}
                    className="h-9 rounded-xl text-xs font-mono bg-zinc-100/80 dark:bg-zinc-800 border-transparent"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/registro?origen=${canalRed}`)
                      toast.success(`Enlace de formulario copiado (${canalRed.toUpperCase()}).`)
                    }}
                    className="h-9 rounded-xl gap-1 text-xs shrink-0"
                    title="Copiar enlace"
                  >
                    <Copy size={14} /> Copiar
                  </Button>
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => window.open(`/registro?origen=${canalRed}`, '_blank')}
                    className="h-9 rounded-xl gap-1 text-xs shrink-0 bg-blue-600 hover:bg-blue-500 text-white"
                    title="Abrir en pestaña nueva"
                  >
                    <ArrowSquareOut size={14} /> Abrir
                  </Button>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Lleva al visitante directamente a un formulario móvil rápido sin distracciones, ideal para campañas de Meta Ads y TikTok.
                </p>
              </div>

              {/* Opción 2: Catálogo interactivo completo */}
              <div className="space-y-2 p-3.5 rounded-2xl border border-black/[0.05] dark:border-white/[0.06] bg-white dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                    <Compass size={14} className="text-emerald-600" />
                    Enlace al Catálogo Público Completo con Lotes:
                  </span>
                  <Badge variant="outline" className="rounded-full text-[10px] text-emerald-600 border-emerald-200">
                    Interactivo
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={`${window.location.origin}/catalogo?origen=${canalRed}`}
                    className="h-9 rounded-xl text-xs font-mono bg-zinc-100/80 dark:bg-zinc-800 border-transparent"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/catalogo?origen=${canalRed}`)
                      toast.success(`Enlace del catálogo copiado (${canalRed.toUpperCase()}).`)
                    }}
                    className="h-9 rounded-xl gap-1 text-xs shrink-0"
                    title="Copiar enlace"
                  >
                    <Copy size={14} /> Copiar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.open(`/catalogo?origen=${canalRed}`, '_blank')}
                    className="h-9 rounded-xl gap-1 text-xs shrink-0 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
                    title="Abrir en pestaña nueva"
                  >
                    <ArrowSquareOut size={14} /> Abrir
                  </Button>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Muestra la galería de fincas, filtros de precios y medidas, cotizador público y botón de contacto por WhatsApp.
                </p>
              </div>
            </div>

            {/* Formulario de Prueba en Vivo */}
            <form onSubmit={handleEnviarLeadPrueba} className="p-4 bg-[#F5F5F7] dark:bg-zinc-800/50 rounded-2xl border border-black/[0.04] dark:border-white/[0.06] space-y-3">
              <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <ChatCircleText size={15} className="text-blue-600" />
                Prueba del Formulario de Captura (Simulador de Lead)
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Nombre Completo *</label>
                  <Input
                    required
                    placeholder="Ej. Sofía Hernández"
                    value={formPruebaRed.nombre_completo}
                    onChange={e => setFormPruebaRed({ ...formPruebaRed, nombre_completo: e.target.value })}
                    className="h-9 rounded-xl bg-white dark:bg-zinc-900 border-black/[0.08] text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Teléfono / WhatsApp *</label>
                  <Input
                    required
                    placeholder="Ej. 55667788"
                    value={formPruebaRed.telefono}
                    onChange={e => setFormPruebaRed({ ...formPruebaRed, telefono: e.target.value })}
                    className="h-9 rounded-xl bg-white dark:bg-zinc-900 border-black/[0.08] text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Zona o Departamento</label>
                  <Input
                    placeholder="Ej. San Lucas, Sacatepéquez"
                    value={formPruebaRed.departamento_interes}
                    onChange={e => setFormPruebaRed({ ...formPruebaRed, departamento_interes: e.target.value })}
                    className="h-9 rounded-xl bg-white dark:bg-zinc-900 border-black/[0.08] text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Presupuesto Estimado (Q)</label>
                  <Input
                    type="number"
                    placeholder="Ej. 70000"
                    value={formPruebaRed.presupuesto_estimado}
                    onChange={e => setFormPruebaRed({ ...formPruebaRed, presupuesto_estimado: e.target.value })}
                    className="h-9 rounded-xl bg-white dark:bg-zinc-900 border-black/[0.08] text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Mensaje o Consulta</label>
                <Input
                  placeholder="Ej. Deseo información de enganche fraccionado en Finca El Roble"
                  value={formPruebaRed.mensaje}
                  onChange={e => setFormPruebaRed({ ...formPruebaRed, mensaje: e.target.value })}
                  className="h-9 rounded-xl bg-white dark:bg-zinc-900 border-black/[0.08] text-xs"
                />
              </div>

              <Button
                type="submit"
                disabled={enviandoRed}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-10 gap-1.5 shadow-xs"
              >
                {enviandoRed ? 'Procesando captura...' : `Enviar Prospecto de Prueba (${canalRed.toUpperCase()})`}
              </Button>
            </form>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setModalRedesAbierto(false)} className="rounded-xl h-9 px-4">
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ProspectosModule
