#!/usr/bin/env bash
set -euo pipefail

CLAMOR_PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CLAMOR_AWS_STATE="$CLAMOR_PROJECT_ROOT/.local-tools/aws"
umask 077
mkdir -p "$CLAMOR_AWS_STATE/login-cache"
# Evitar credenciales, destinos y opciones AWS heredados de otro proyecto.
for CLAMOR_INHERITED_NAME in "${!AWS_@}"; do
  unset "$CLAMOR_INHERITED_NAME"
done
export AWS_CONFIG_FILE="$CLAMOR_AWS_STATE/config"
export AWS_SHARED_CREDENTIALS_FILE="$CLAMOR_AWS_STATE/credentials"
export AWS_LOGIN_CACHE_DIRECTORY="$CLAMOR_AWS_STATE/login-cache"
export AWS_PROFILE=clamor-conecta
export AWS_REGION=us-east-2
export AWS_DEFAULT_REGION=us-east-2
export AWS_PAGER=""
export AWS_AMPLIFY_TELEMETRY=0
exec "$CLAMOR_PROJECT_ROOT/.local-tools/bin/aws" "$@"
