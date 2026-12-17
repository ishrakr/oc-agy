#!/usr/bin/env bash
# Installs oc-agy-acp on Linux and macOS for OpenCode and OpenChamber.
#
#   curl -fsSL https://raw.githubusercontent.com/ishrakr/oc-agy-acp/main/install.sh | bash
#
# What it does, all inside your home folder (no sudo):
#   1. Downloads the latest release zip (or the version in OC_AGY_ACP_VERSION, such as "v0.8.0")
#      into ~/.config/opencode/oc-agy-acp, replacing an earlier copy.
#   2. Adds "./oc-agy-acp" to "plugins" in your global opencode.json, keeping every other setting.
#   3. Links an `oc-agy-acp` command into ~/.local/bin for adding Google accounts.
#   4. If OpenChamber is installed and running, adds its Antigravity quota extension.
# Set OC_AGY_ACP_NO_QUOTA=1 to skip step 4.
set -euo pipefail

repo="ishrakr/oc-agy-acp"
version="${OC_AGY_ACP_VERSION:-latest}"
case "$version" in latest|v*) ;; *) version="v$version" ;; esac
config_dir="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
target="$config_dir/oc-agy-acp"
bin_dir="$HOME/.local/bin"

say() { printf '\033[36m==>\033[0m %s\n' "$*"; }
note() { printf '    %s\n' "$*"; }
warn() { printf '    \033[33m%s\033[0m\n' "$*"; }
die() { printf '\033[31merror:\033[0m %s\n' "$*" >&2; exit 1; }

command -v curl >/dev/null || die "curl is required."

# Unzips with whatever the machine has: unzip, bsdtar, or Python.
extract() {
  if command -v unzip >/dev/null; then unzip -q "$1" -d "$2"
  elif command -v bsdtar >/dev/null; then bsdtar -xf "$1" -C "$2"
  elif command -v python3 >/dev/null; then python3 -c 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])' "$1" "$2"
  else die "Install unzip (or Python 3) to unpack the download."
  fi
}

# A JavaScript runtime for the `oc-agy-acp` command: Node.js, or the Bun inside OpenCode.
runtime=() runtime_env=""
if command -v node >/dev/null; then runtime=("$(command -v node)")
elif command -v opencode >/dev/null; then runtime=("$(command -v opencode)") runtime_env="BUN_BE_BUN=1"
elif [ -x "$HOME/.opencode/bin/opencode" ]; then runtime=("$HOME/.opencode/bin/opencode") runtime_env="BUN_BE_BUN=1"
fi

say "Downloading oc-agy-acp ($version)"
if [ "$version" = latest ]; then url="https://github.com/$repo/releases/latest/download/oc-agy-acp.zip"
else url="https://github.com/$repo/releases/download/$version/oc-agy-acp.zip"; fi
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl -fsSL "$url" -o "$work/oc-agy-acp.zip"
if curl -fsSL "$url.sha256" -o "$work/sum" 2>/dev/null; then
  expected="$(cut -d' ' -f1 < "$work/sum")"
  if command -v sha256sum >/dev/null; then actual="$(sha256sum "$work/oc-agy-acp.zip" | cut -d' ' -f1)"
  else actual="$(shasum -a 256 "$work/oc-agy-acp.zip" | cut -d' ' -f1)"; fi
  [ "$expected" = "$actual" ] || die "Checksum mismatch for $url"
else
  warn "No checksum published for this release; skipped the check."
fi
extract "$work/oc-agy-acp.zip" "$work/out"
[ -f "$work/out/oc-agy-acp/dist/server/index.js" ] || die "The release zip is missing dist/server/index.js."

say "Installing into $target"
mkdir -p "$config_dir"
if [ -e "$target" ]; then
  mv "$target" "$work/previous"
fi
mv "$work/out/oc-agy-acp" "$target"
chmod +x "$target/bin/oc-agy-acp.js"
note "Installed version $(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$target/package.json" | head -n 1)."

say "Adding the oc-agy-acp command"
if [ ${#runtime[@]} -gt 0 ]; then
  mkdir -p "$bin_dir"
  {
    echo '#!/bin/sh'
    [ -n "$runtime_env" ] && echo "export $runtime_env"
    printf 'exec "%s" "%s" "$@"\n' "${runtime[0]}" "$target/bin/oc-agy-acp.js"
  } > "$bin_dir/oc-agy-acp"
  chmod +x "$bin_dir/oc-agy-acp"
  case ":$PATH:" in
    *":$bin_dir:"*) ;;
    *) warn "$bin_dir is not on your PATH. Add it to use oc-agy-acp: export PATH=\"$bin_dir:\$PATH\"" ;;
  esac
else
  warn "Found no Node.js or OpenCode to run the oc-agy-acp command; skipped it."
fi

say "Turning the plugin on in OpenCode"
config="$config_dir/opencode.jsonc"
[ -f "$config" ] || config="$config_dir/opencode.json"
if [ ${#runtime[@]} -gt 0 ]; then
  "$bin_dir/oc-agy-acp" enable "$config"
elif [ ! -f "$config" ]; then
  printf '{\n  "$schema": "https://opencode.ai/config.json",\n  "plugins": ["./oc-agy-acp"]\n}\n' > "$config"
  note "Created $config."
else
  warn "Add \"./oc-agy-acp\" to \"plugins\" in $config."
fi

# OpenChamber's local server answers on the port in its settings; the quota extension is
# added through its API the same way Settings > Extensions adds a folder.
if [ -z "${OC_AGY_ACP_NO_QUOTA:-}" ] && [ -f "$HOME/.config/openchamber/settings.json" ]; then
  say "Adding the Antigravity quota extension to OpenChamber"
  quota="$target/openchamber-quota"
  port="$(sed -n 's/.*"desktopLocalPort": *\([0-9]*\).*/\1/p' "$HOME/.config/openchamber/settings.json" | head -n 1)"
  added=""
  if [ -n "$port" ] && guests="$(curl -fsS --max-time 5 "http://127.0.0.1:$port/api/guests" 2>/dev/null)"; then
    if printf '%s' "$guests" | grep -q '"id":"antigravity-quota"'; then
      note "Already added."
    else
      body="$(printf '{"path":"%s"}' "$(printf '%s' "$quota" | sed 's/\\/\\\\/g; s/"/\\"/g')")"
      curl -fsS --max-time 15 -H 'Content-Type: application/json' -d "$body" "http://127.0.0.1:$port/api/guests" >/dev/null
      note "Added. Open Settings > Extensions and allow its local service."
    fi
    added=1
  fi
  if [ -z "$added" ]; then
    note "OpenChamber isn't running. To add it later: Settings > Extensions > add this folder:"
    note "  $quota"
  fi
fi

echo
printf '\033[32mDone.\033[0m\n'
echo '  1. Sign in to Antigravity once, if you have not:  agy'
echo '  2. Restart OpenCode (opencode service restart) or OpenChamber and pick a model under "Antigravity (ACP)".'
echo '  More Google accounts:  oc-agy-acp add "Work"'
