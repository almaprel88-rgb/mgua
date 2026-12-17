#!/bin/sh
# Install the three data files for the Latin cards, on a running or mounted system.
set -eu
base=https://raw.githubusercontent.com/almaprel88-rgb/mgua/728a5d7494c5b75ff79793b474e03b4e38faa452
dest=${1:-/opt/mgua}
umask 077
mnt=
mounted=no
cleanup() {
    if [ "$mounted" = yes ]; then umount "$mnt" || return 1; fi
    if [ -n "$mnt" ]; then rmdir "$mnt"; fi
}
trap cleanup EXIT
if [ ! -d "$dest" ] && [ "$#" -eq 0 ]; then
    mnt=$(mktemp -d /mnt/latin-XXXXXX)
    if command -v vgchange >/dev/null; then vgchange -ay >/dev/null || true; fi
    for dev in /dev/mapper/hk-root /dev/mapper/*root* /dev/vda2 /dev/vda1 /dev/sda2 /dev/sda1; do
        [ -b "$dev" ] || continue
        if findmnt -rn -S "$dev" >/dev/null; then continue; fi
        mount -o ro,nosuid,nodev,noexec "$dev" "$mnt" 2>/dev/null || continue
        mounted=yes
        if [ -f "$mnt/opt/mgua/public/index.html" ] && [ -f "$mnt/opt/mgua/app.py" ]; then
            dest=$mnt/opt/mgua
            [ "$(realpath "$dest/public")" = "$dest/public" ] || exit 1
            break
        fi
        umount "$mnt"
        mounted=no
    done
fi
for file in public/index.html public/sw.js materials_kb.json; do
    [ -f "$dest/$file" ] && [ ! -L "$dest/$file" ] || {
        echo "Missing regular file: $dest/$file" >&2
        exit 1
    }
done
old=$(sed -n "s/.*IPPU_VERSION='\([0-9.]*\)'.*/\1/p" "$dest/public/index.html" | head -1)
echo "MGUA: $old"
[ -n "$old" ] && [ "$(printf '%s\n' "$old" 7.11.1 | sort -V | tail -1)" = 7.11.1 ] || {
    echo "Unknown or newer version. Stopped."; exit 1
}
if [ "$mounted" = yes ]; then mount -o remount,rw,nosuid,nodev,noexec "$mnt"; fi
work=$(mktemp -d "$dest/.latin-XXXXXX")
mkdir "$work/public"
for name in index.html sw.js; do
    curl --retry 2 -fsSL "$base/docs/$name" -o "$work/public/$name"
done
curl --retry 2 -fsSL "$base/server/materials_kb.json" -o "$work/materials_kb.json"
(
    cd "$work"
    sha256sum -c - <<'HASHES'
85b8c2a398e52eb716bcb0be03df6a30f614ec984775b388cf1778ac36beddbf  public/index.html
069a1b11f29e1aba122ee9214cbbd8300dfb40f9b3ca05251d3d84910360f920  public/sw.js
0e08a89376a239bc8fffe8fc0d6327502186700d427552f6f881595e77fa4d3b  materials_kb.json
HASHES
)
mkdir -p "$work/backup/public"
for file in materials_kb.json public/index.html public/sw.js; do
    cp -p "$dest/$file" "$work/backup/$file"
    chown --reference="$dest/$file" "$work/$file"
    chmod --reference="$dest/$file" "$work/$file"
done
echo "Backup: $work/backup"
for file in materials_kb.json public/index.html public/sw.js; do
    mv -f "$work/$file" "$dest/$file"
done
sync
cleanup
trap - EXIT
echo "OK: Latin 45 / 7.11.1"
