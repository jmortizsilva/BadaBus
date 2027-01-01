# Llamadas a la API de App Store Connect con la clave de ~/.appstoreconnect (el mismo método que Guardar Enlaces).
# Uso: asc.py GET /v1/bundleIds?filter[identifier]=x   |   asc.py POST /v1/bundleIds '{"data":...}'
import base64, json, os, subprocess, sys, time, urllib.error, urllib.request

# Este repositorio es público: los identificadores de la clave se leen de fuera.
with open(os.path.expanduser("~/.appstoreconnect/clave-api.json")) as fichero:
    DATOS = json.load(fichero)
CLAVE, EMISOR = DATOS["clave"], DATOS["emisor"]
FICHERO = os.path.expanduser(f"~/.appstoreconnect/private_keys/AuthKey_{CLAVE}.p8")

def b64(datos):
    return base64.urlsafe_b64encode(datos).rstrip(b"=")

def entero_der(datos, i):
    assert datos[i] == 0x02
    largo = datos[i + 1]
    valor = datos[i + 2:i + 2 + largo]
    return valor.lstrip(b"\x00").rjust(32, b"\x00"), i + 2 + largo

def token():
    ahora = int(time.time())
    cabecera = b64(json.dumps({"alg": "ES256", "kid": CLAVE, "typ": "JWT"}).encode())
    carga = b64(json.dumps({"iss": EMISOR, "iat": ahora, "exp": ahora + 1200, "aud": "appstoreconnect-v1"}).encode())
    firmado = cabecera + b"." + carga
    der = subprocess.run(["openssl", "dgst", "-sha256", "-sign", FICHERO], input=firmado,
                         capture_output=True, check=True).stdout
    # openssl da la firma en DER; ES256 quiere r y s crudos de 32 bytes cada uno.
    inicio = 3 if der[1] & 0x80 == 0 else 4
    r, siguiente = entero_der(der, inicio - 1)
    s, _ = entero_der(der, siguiente)
    return (firmado + b"." + b64(r + s)).decode()

metodo, ruta = sys.argv[1], sys.argv[2]
cuerpo = sys.argv[3].encode() if len(sys.argv) > 3 else None
peticion = urllib.request.Request("https://api.appstoreconnect.apple.com" + ruta, data=cuerpo, method=metodo,
                                  headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
try:
    respuesta = urllib.request.urlopen(peticion, timeout=30)
    print(respuesta.status)
    print(json.dumps(json.loads(respuesta.read() or b"{}"), indent=1, ensure_ascii=False)[:int(os.environ.get("LIMITE", "3000"))])
except urllib.error.HTTPError as error:
    print(error.code)
    print(error.read().decode()[:3000])
