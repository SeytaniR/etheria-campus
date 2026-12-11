#!/usr/bin/env python3
"""
Script seguro de deploy para a VPS Oracle Always Free ARM64 do Etheria Campus (Regra #9 do AGENTS.md).

Autentica estritamente por chave SSH (~/.ssh/id_ed25519 ou VPS_SSH_KEY) ou por variável de
ambiente VPS_SSH_PASSWORD se explicitamente informada (nunca grava senhas no código).
Executa backup preventivo (snapshot + pg_dump gzip em /srv/backups/mmorpg), atualiza via Git,
rebuilda/reinicia o container Docker isolado em /srv/apps/mmorpg e valida HTTP 200 via HTTPS.
"""

import os
import pathlib
import sys
import paramiko


def main() -> int:
    host = os.environ.get('VPS_HOST', '149.130.184.176')
    port = int(os.environ.get('VPS_PORT', '22'))
    username = os.environ.get('VPS_USER', 'ubuntu')
    app_dir = os.environ.get('VPS_APP_DIR', '/srv/apps/mmorpg')
    backup_root = os.environ.get('VPS_BACKUP_DIR', '/srv/backups/mmorpg')
    public_url = os.environ.get('VPS_PUBLIC_URL', 'https://etheria.149.130.184.176.sslip.io').rstrip('/')
    default_key = str(pathlib.Path.home() / '.ssh' / 'id_ed25519')
    key_path = os.environ.get('VPS_SSH_KEY', default_key)
    env_password = os.environ.get('VPS_SSH_PASSWORD')

    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

    connect_kwargs = {
        'hostname': host,
        'port': port,
        'username': username,
        'timeout': 30,
    }
    if key_path and os.path.exists(key_path):
        connect_kwargs['key_filename'] = key_path
        connect_kwargs['look_for_keys'] = True
    elif env_password:
        connect_kwargs['password'] = env_password
        connect_kwargs['look_for_keys'] = False
    else:
        print(
            f'ERRO: Chave SSH não encontrada em "{key_path}" e VPS_SSH_PASSWORD não definida.',
            file=sys.stderr,
        )
        return 1

    deploy_cmd = f"""
set -e
cd "{app_dir}"

# 1. Backup preventivo do snapshot e do PostgreSQL antes de qualquer pull
BACKUP_DIR="{backup_root}/deploy-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"
if [ -f packages/database/snapshots/lowcode.snapshot.json ]; then
  cp packages/database/snapshots/lowcode.snapshot.json "$BACKUP_DIR/lowcode.snapshot.json"
fi
if [ -f .env ]; then
  set -a
  source .env
  set +a
fi
if docker ps --format '{{{{.Names}}}}' | grep -qx 'mmorpg-db'; then
  docker exec mmorpg-db pg_dump -U "${{POSTGRES_USER:-etheria}}" "${{POSTGRES_DB:-etheria_campus}}" | gzip > "$BACKUP_DIR/etheria_db.sql.gz"
fi
ls -1dt "{backup_root}"/deploy-* 2>/dev/null | tail -n +11 | xargs -r rm -rf || true
echo "BACKUP_OK=$BACKUP_DIR"

# 2. Atualização limpa via Git + diretórios persistentes
git checkout -- packages/database/snapshots/lowcode.snapshot.json || true
git pull origin main
mkdir -p \\
  apps/server/cache/mcrework \\
  apps/server/public/assets/maps/uploaded \\
  apps/server/public/play/assets/events/uploaded \\
  apps/server/public/play/assets/shop/uploaded \\
  packages/database/snapshots

# 3. Build ARM64 e restart isolado via Docker Compose
docker compose -f deploy/docker-compose.oracle.yml --env-file .env up -d --build
for i in $(seq 1 30); do
  STATUS=$(docker inspect -f '{{{{.State.Health.Status}}}}' mmorpg-api 2>/dev/null || echo "starting")
  if [ "$STATUS" = "healthy" ]; then
    break
  fi
  sleep 2
done
echo "CONTAINER_HEALTH=$(docker inspect -f '{{{{.State.Health.Status}}}}' mmorpg-api 2>/dev/null || echo unknown)"
test "$(docker inspect -f '{{{{.State.Health.Status}}}}' mmorpg-api 2>/dev/null)" = "healthy"

# 4. Sincronia segura do schema Prisma (sem --force-reset, sem --accept-data-loss e sem re-seed)
docker exec mmorpg-api npx prisma db push --skip-generate --schema=packages/database/prisma/schema.prisma

# 5. Verificação HTTP 200 obrigatória em /admin, /play e /api/i18n/meta
ADMIN_CODE=$(curl -s -o /dev/null -w "%{{http_code}}" "{public_url}/admin")
PLAY_CODE=$(curl -s -o /dev/null -w "%{{http_code}}" "{public_url}/play")
META_CODE=$(curl -s -o /dev/null -w "%{{http_code}}" "{public_url}/api/i18n/meta")
echo "HTTP_ADMIN=$ADMIN_CODE HTTP_PLAY=$PLAY_CODE HTTP_META=$META_CODE"
test "$ADMIN_CODE" = "200"
test "$PLAY_CODE" = "200"
test "$META_CODE" = "200"
"""

    ssh.connect(**connect_kwargs)
    try:
        _, stdout, stderr = ssh.exec_command(deploy_cmd)
        exit_code = stdout.channel.recv_exit_status()
        out_text = stdout.read().decode('utf-8', errors='replace')
        err_text = stderr.read().decode('utf-8', errors='replace')
        print('STDOUT:\n' + out_text)
        if err_text:
            print('STDERR:\n' + err_text, file=sys.stderr)
        return exit_code
    finally:
        ssh.close()


if __name__ == '__main__':
    sys.exit(main())
