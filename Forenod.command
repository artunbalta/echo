#!/bin/bash
# Çift tıkla, Forenod bu Mac'te açılsın. Durdurmak için bu pencereyi kapat ya da Ctrl+C'ye bas.
cd "$(dirname "$0")" || exit 1
printf '\n  Forenod\n\n'

# Finder'dan açılan pencere, Node'un nerede olduğunu her zaman bilmez
for d in /opt/homebrew/bin /usr/local/bin "$HOME/.volta/bin" "$HOME/.local/bin"; do [ -d "$d" ] && PATH="$PATH:$d"; done
export PATH
command -v node >/dev/null 2>&1 || { [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1; }
dur() { printf '\n  %s\n\n' "$1"; read -r -p "  Kapatmak için Enter'a bas. " _; exit 1; }

command -v node >/dev/null 2>&1 || dur "Node bulunamadı. https://nodejs.org adresinden kur, sonra bu dosyaya yeniden çift tıkla."
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 18) ? 0 : 1)' || dur "Node $(node -v) eski kalmış. 22.18 ya da daha yenisi gerekiyor: https://nodejs.org"
if [ ! -d node_modules/next ]; then
  echo "  Parçalar indiriliyor. Bu yalnız ilk seferde olur ve birkaç dakika sürer."
  npm ci --no-fund --no-audit || dur "İndirme bitmedi. İnternetin var mı? Yeniden çift tıkla."
fi

export PORT="${PORT:-4747}"; ADRES="http://localhost:$PORT"
hazir() { curl -fs -m 2 -o /dev/null "$ADRES/v1/health"; }
if hazir; then
  # açık olan en yeni haliyse yalnız tarayıcıyı aç; eskiyse o kapanır, yenisi açılır
  node infra/start.mjs --make-way >/dev/null; ESKI=$?
  [ "$ESKI" -eq 0 ] && { echo "  Zaten açık: $ADRES"; open "$ADRES"; exit 0; }
  [ "$ESKI" -eq 3 ] || dur "Eski hali hâlâ açık. Onun penceresini kapat, sonra bu dosyaya yeniden çift tıkla."
  echo "  Eski hali kapandı, yenisi açılıyor."
fi

echo "  Açılıyor. İlk seferde bir dakika kadar sürer, sonra tarayıcın kendiliğinden açılır."
node infra/start.mjs & SUNUCU=$!
KAPAT=; trap 'KAPAT=1; kill -TERM "$SUNUCU" 2>/dev/null' INT TERM HUP
( while kill -0 "$SUNUCU" 2>/dev/null; do hazir && { open "$ADRES"; break; }; sleep 1; done ) &
wait "$SUNUCU"; KOD=$?
[ -n "$KAPAT" ] && { wait "$SUNUCU" 2>/dev/null; printf '\n  Forenod kapandı.\n'; exit 0; }
[ "$KOD" -eq 0 ] || dur "Forenod açılmadı. Nedeni yukarıdaki satırda yazıyor."
