#!/bin/sh
# MGUA VPS updater: pulls latest server + site files from GitHub.
# Works both in normal OS and in HostVDS Rescue mode.
B=https://raw.githubusercontent.com/almaprel88-rgb/mgua/main
R=""
if [ -d /opt/mgua/public ] && systemctl list-unit-files 2>/dev/null | grep -q '^mgua'; then
  D=/opt/mgua
  echo "Normal mode: /opt/mgua"
else
  vgchange -ay >/dev/null 2>&1 || true
  R=/mnt/r
  mkdir -p $R
  if ! mountpoint -q $R; then
    for dev in /dev/mapper/hk-root /dev/mapper/*root* /dev/vda2 /dev/vda1 /dev/sda2 /dev/sda1; do
      [ -b "$dev" ] || continue
      mount "$dev" $R 2>/dev/null || continue
      [ -d $R/opt/mgua/public ] && break
      umount $R 2>/dev/null
    done
  fi
  D=$R/opt/mgua
  echo "Rescue mode: $D"
fi
[ -d $D/public ] || { echo "ERROR: /opt/mgua not found"; exit 1; }
ok=1
for f in ai_engine.py materials_kb.json app.py; do
  curl -fsSL "$B/server/$f" -o "$D/$f.new" && mv -f "$D/$f.new" "$D/$f" || ok=0
done
for f in index.html sw.js manifest.webmanifest; do
  curl -fsSL "$B/docs/$f" -o "$D/public/$f.new" && mv -f "$D/public/$f.new" "$D/public/$f" || ok=0
done
chown 995:988 $D/ai_engine.py $D/materials_kb.json $D/app.py $D/public/index.html $D/public/sw.js $D/public/manifest.webmanifest 2>/dev/null
grep -o 'Student Edition [0-9.]*' $D/public/index.html | head -1
if [ -z "$R" ]; then
  systemctl restart mgua && sleep 2 && systemctl is-active mgua
else
  sync; umount $R 2>/dev/null
fi
[ $ok = 1 ] && echo "=== GOTOVO / DONE ===" || echo "=== ERROR: some files failed ==="
