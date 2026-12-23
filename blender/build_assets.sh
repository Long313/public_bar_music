#!/usr/bin/env bash
# Rebuild every 3D asset from the bpy scripts (Blender 4.2+ / 5.x).
set -e
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
cd "$(dirname "$0")/.."
"$BLENDER" -b -P blender/scripts/build_environment.py -- "$@"
"$BLENDER" -b -P blender/scripts/build_characters.py -- "$@"
"$BLENDER" -b -P blender/scripts/build_vehicles.py
cp public/models/*.glb blender/exports/
echo "Assets rebuilt -> public/models"
