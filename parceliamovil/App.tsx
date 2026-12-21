import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, BackHandler, PermissionsAndroid, Platform, StyleSheet, Text, View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import * as FileSystem from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { StatusBar } from 'expo-status-bar'

const APP_URL = 'https://publivela.stockgenius-sotecpro.com/dashboard'
const APP_NOMBRE = 'Publivela'

export default function App() {
  const web = useRef<WebView>(null)
  const [puedeVolver, setPuedeVolver] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [ubicacionLista, setUbicacionLista] = useState(Platform.OS !== 'android')

  useEffect(() => {
    if (Platform.OS !== 'android') return
    let vivo = true
    const pedirUbicacion = async () => {
      try {
        const permiso = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        const ya = await PermissionsAndroid.check(permiso)
        if (!ya) {
          await PermissionsAndroid.request(permiso, {
            title: 'Ubicación del lote',
            message: `${APP_NOMBRE} usa la ubicación del teléfono para marcar el lote en el mapa.`,
            buttonPositive: 'Permitir',
            buttonNegative: 'Ahora no',
          })
        }
      } catch {
        // Si no se concede, la app abre igual y el lote se puede marcar a mano.
      } finally {
        if (vivo) setUbicacionLista(true)
      }
    }
    pedirUbicacion()
    return () => { vivo = false }
  }, [])

  useEffect(() => {
    if (Platform.OS !== 'android') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (puedeVolver) {
        web.current?.goBack()
        return true
      }
      return false
    })
    return () => sub.remove()
  }, [puedeVolver])

  async function alMensaje(evento: WebViewMessageEvent) {
    try {
      const datos = JSON.parse(evento.nativeEvent.data) as {
        tipo?: string
        url?: string
        nombre?: string
        token?: string
      }
      if (datos.tipo !== 'descarga' || !datos.url) return
      const nombre = String(datos.nombre || 'documento.pdf').replace(/[^\w.\-]+/g, '_')
      const destino = `${FileSystem.cacheDirectory}${nombre}`
      const resultado = await FileSystem.downloadAsync(datos.url, destino, {
        headers: {
          Authorization: datos.token ? `Bearer ${datos.token}` : '',
          Accept: 'application/pdf',
        },
      })
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(resultado.uri, {
          mimeType: 'application/pdf',
          dialogTitle: nombre,
        })
      }
    } catch {
      // La pantalla de TerraCloud sigue abierta si la descarga falla.
    }
  }

  return (
    <View style={estilos.pantalla}>
      <StatusBar style="light" />
      {ubicacionLista ? (
      <WebView
        ref={web}
        source={{ uri: APP_URL }}
        applicationNameForUserAgent="TerraCloudApp"
        onLoadEnd={() => setCargando(false)}
        onNavigationStateChange={(estado) => setPuedeVolver(estado.canGoBack)}
        onMessage={alMensaje}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
      />
      ) : null}
      {cargando ? (
        <View style={estilos.carga}>
          <ActivityIndicator size="large" color="#047857" />
          <Text style={estilos.texto}>Abriendo {APP_NOMBRE}</Text>
        </View>
      ) : null}
    </View>
  )
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0c1f18' },
  carga: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0c1f18',
    gap: 12,
  },
  texto: { color: '#d1fae5', fontSize: 16 },
})
