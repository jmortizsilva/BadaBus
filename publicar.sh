#!/bin/zsh
# Comprueba, compila, firma y sube BadaBus a TestFlight desde este Mac, sin EAS ni Xcode abierto.
#
#    ./publicar.sh            # sube la compilación siguiente
#    ./publicar.sh --solo-ipa # se queda en el .ipa, sin subir
#
# El número de compilación se le pregunta a Apple y se suma uno. La versión visible (`version` en
# app.json) se cambia a mano. Al grupo externo no lo manda: eso se hace después, en TestFlight.
set -euo pipefail

cd "$(dirname "$0")"
salida=.build-publicar
app_id=6790164771
solo_ipa=0
[[ "${1:-}" == "--solo-ipa" ]] && solo_ipa=1
# El número lo decide este guion y la variante de desarrollo cambiaría el identificador.
unset APP_VARIANT

datos=~/.appstoreconnect/clave-api.json
clave=$(plutil -extract clave raw "$datos")
emisor=$(plutil -extract emisor raw "$datos")
equipo=$(plutil -extract equipo raw "$datos")
firma=(-allowProvisioningUpdates -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_$clave.p8
       -authenticationKeyID $clave -authenticationKeyIssuerID $emisor)

llavero=~/Library/Keychains/guardalo-firma.keychain-db
desbloquear() { security unlock-keychain -p "$(cat ~/.appstoreconnect/llavero-firma.txt)" "$llavero"; }
desbloquear
security list-keychains -d user -s "$llavero" ~/Library/Keychains/login.keychain-db

echo "== Comprobaciones =="
mkdir -p "$salida"
npm run verificar > "$salida/verificar.log" 2>&1 || { echo "No pasan. Mira $salida/verificar.log" >&2; exit 1; }

echo "== Número de compilación =="
ultimo=$(python3 -I herramientas/asc.py GET "/v1/builds?filter%5Bapp%5D=$app_id&sort=-uploadedDate&limit=1&fields%5Bbuilds%5D=version" \
    | python3 -I -c 'import json,sys; sys.stdin.readline(); d=json.load(sys.stdin)["data"]; print(d[0]["attributes"]["version"] if d else 0)')
# Apple tarda unos minutos en enseñar una compilación recién subida: se recuerda la última de aquí.
subida=$(cat "$salida/ultima" 2>/dev/null || echo 0)
(( subida > ultimo )) && ultimo=$subida
siguiente=$((ultimo + 1))
echo "   la última es la $ultimo, esta es la $siguiente"

echo "== Proyecto nativo =="
# --clean porque prebuild no rehace un ios/ que ya existe. Y cambia los guiones "ios" y "android"
# de package.json, así que se deja como estaba.
cp package.json "$salida/package.json"
npx expo prebuild -p ios --clean > "$salida/prebuild.log" 2>&1 || {
    cp "$salida/package.json" package.json; echo "Falla. Mira $salida/prebuild.log" >&2; exit 1; }
cp "$salida/package.json" package.json
# Expo escribe el número en el Info.plist, así que CURRENT_PROJECT_VERSION no serviría.
plutil -replace CFBundleVersion -string "$siguiente" ios/BadaBus/Info.plist

echo "== Archivando =="
rm -rf "$salida/BadaBus.xcarchive" "$salida/ipa"
desbloquear
xcodebuild -workspace ios/BadaBus.xcworkspace -scheme BadaBus -configuration Release \
    -destination 'generic/platform=iOS' -archivePath "$salida/BadaBus.xcarchive" \
    -derivedDataPath "$salida/datos" DEVELOPMENT_TEAM=$equipo CODE_SIGN_STYLE=Automatic \
    "${firma[@]}" -quiet archive > "$salida/archivar.log" 2>&1 || {
    grep -E 'error:' "$salida/archivar.log" >&2; echo "Falla. Mira $salida/archivar.log" >&2; exit 1; }

echo "== Exportando el .ipa =="
desbloquear
cp herramientas/opciones-exportar.plist "$salida/opciones.plist"
plutil -insert teamID -string "$equipo" "$salida/opciones.plist"
xcodebuild -exportArchive -archivePath "$salida/BadaBus.xcarchive" -exportPath "$salida/ipa" \
    -exportOptionsPlist "$salida/opciones.plist" "${firma[@]}" -quiet
ipa=$(find "$salida/ipa" -name '*.ipa' | head -1)
echo "   $PWD/$ipa"

if (( solo_ipa )); then echo "Hecho, sin subir."; exit 0; fi

echo "== Subiendo a App Store Connect =="
xcrun altool --upload-app --type ios --file "$ipa" --apiKey $clave --apiIssuer $emisor
echo "$siguiente" > "$salida/ultima"
echo "Subida la compilación $siguiente. Apple tarda unos minutos en procesarla."
