# 📦 Arquivamento Completo da VPS Azure & Guia de Restauração (`v0.72.1`)

**Data da Coleta e Verificação:** `2026-12-08`  
**Servidor de Origem (Azure VPS):** `azureuser@40.65.63.193` (`Ubuntu 24.04 aarch64`, Node `v18.19.1`, PostgreSQL `16.16`, Caddy HTTPS + `etheria-campus.service`)  
**Commit Base em Produção no Momento do Backup:** `9328aaf` (`v0.72.0`) → consolidado em **`v0.72.1`** no repositório `SeytaniR/etheria-campus` (`main`).

---

## 1. Mapa de Separação: GitHub Público vs. Backup Local Seguro

Como o repositório GitHub (`https://github.com/SeytaniR/etheria-campus`) é **público**, nenhum segredo (`.env`, senhas, `ADMIN_SESSION_SECRET`, chaves SSH) nem dump contendo hashes de contas (`user_accounts.password_hash`) é enviado ao GitHub.

### 🌐 A) O que está preservado no GitHub (`origin/main` — `v0.72.1`)
1. **Todo o código-fonte, monorepo e testes automatizados** (`apps/server`, `packages/shared`, `packages/database`, `scripts`, `tests`).
2. **Todos os assets estáticos e customizados do cliente e do estúdio** em `apps/server/public/`:
   * Mapas enviados via upload na VPS (`apps/server/public/assets/maps/uploaded/`):
     * `map_1795124803622_1000861571.jpg` (usado por `map_18`)
     * `map_1795142988864_1000861873.jpg`
     * `map_1795145241668_1000861894.jpg` (usado por `map_50`)
     * `map_1795158946186_1000861907.jpg` (usado por `map_20`)
   * 60 ícones PNG transparentes de pesca (`apps/server/public/play/assets/fishing/{fish,baits,rods}/*.png`), banners/ícones de eventos (`apps/server/public/play/assets/events/`), HUD mobile (`apps/server/public/play/assets/hud/`), essências e baús.
3. **Snapshot JSON completo das 35 tabelas Low-Code** (`packages/database/snapshots/lowcode.snapshot.json`), agora cobrindo também `game_event_templates` (`gameEventTemplates`) e `crystal_shop_offers` (`crystalShopOffers`) em `packages/database/src/SnapshotManager.ts`.
4. **Templates sanitizados de infraestrutura** (sem credenciais):
   * `deploy/.env.example`
   * `deploy/etheria-campus.service.example`
   * `deploy/Caddyfile.example`

### 💾 B) O que está salvo exclusivamente no Backup Local deste PC
Pasta: `C:\Users\Dani\Backups\etheria-campus-vps-2026-12-08\`

```text
C:\Users\Dani\Backups\etheria-campus-vps-2026-12-08\
├── db\
│   ├── etheria_campus_full.sql          # Dump SQL plano UTF-8 completo (todas as 43 tabelas, incluindo contas/personagens)
│   ├── etheria_campus_full.sql.gz       # Versão compactada gzip do dump SQL
│   ├── etheria_campus_full.dump         # Dump binário PostgreSQL (-Fc) para pg_restore rápido
│   ├── lowcode.snapshot.json            # Cópia idêntica do snapshot Low-Code (35 tabelas)
│   └── db_table_counts.txt              # Auditoria exata de linhas das 43 tabelas
├── vps_config\
│   ├── .env                             # Variáveis reais de produção da VPS (MANTIDO APENAS LOCALMENTE)
│   ├── etheria-campus.service           # Unit systemd real da VPS
│   └── Caddyfile                        # Configuração real do Caddy
├── vps_files\
│   ├── uploaded_maps\                   # Os 4 JPGs enviados via upload em apps/server/public/assets/maps/uploaded/
│   ├── mcrework_cache.tar.gz            # Cópia completa do cache espelhado em disco (apps/server/cache/, ~180 MB bruto)
│   └── vps_extra_untracked.tar.gz       # Arquivos extras fora do Git da VPS (apps/server/assets, scripts/_tmp_ms2.ts, etc.)
├── repo\
│   └── etheria-campus.bundle            # Bundle completo do repositório Git (--all refs/branches/commits)
└── MANIFEST_AND_SHA256.txt              # Lista de arquivos, tamanhos e hashes SHA-256 verificados
```

---

## 2. Inventário Exato do Banco PostgreSQL Preservado (`etheria_campus` — 15 MB, 43 tabelas)

### 2.1. Tabelas Low-Code / Curadoria (35 tabelas — presentes no `lowcode.snapshot.json` + dumps SQL)
| Tabela | Registros | Tabela | Registros |
|---|---:|---|---:|
| `i18n_translations` | 5.153 | `npc_templates` | 35 |
| `item_templates` | 1.011 | `client_ui_layout_templates` | 30 |
| `level_experience_templates` | 400 | `attribute_conversions` | 27 |
| `monster_biomes` | 199 | `element_matchups` | 25 |
| `race_matchups` | 121 | `combat_attributes` | 23 |
| `quest_templates` | 105 | `equipment_slots` | 22 |
| `skill_templates` | 101 | `map_npcs` | 19 |
| `monster_templates` | 93 | `class_templates` | 12 |
| `equipment_sets` | 81 | `races` | 11 |
| `maps` | 49 | `hunter_pet_cost_rules` | 7 |
| `map_portals` | 44 | `map_types` | 7 |
| `biomes` | 40 | `base_attributes` | 6 |
| `monster_rarities` | 6 | `monster_global_configs` | 1 |
| `status_effect_templates` | 38 | `shop_templates` | 1 |
| `elements` | 5 | `arena_formations` | 0 |
| `dungeon_chest_configs` | 3 | `crystal_shop_offers` | 0 |
| `game_event_templates` | 2 | `mini_boss_global_reward_configs` | 0 |
| `world_map_templates` | 2 | | |

### 2.2. Tabelas de Runtime / Jogadores (8 tabelas — presentes nos dumps completos locais em `db/`)
| Tabela | Registros |
|---|---:|
| `character_quest_progress` | 1.356 |
| `character_inventory_items` | 89 |
| `character_pets` | 16 |
| `player_characters` | 13 |
| `dungeon_runs` | 13 |
| `user_accounts` | 3 |
| `character_event_progress` | 2 |
| `crystal_transactions` | 0 |

---

## 3. Como Restaurar / Reativar o Servidor no Futuro

### Opção A — Subir em uma Nova VPS Ubuntu (Restauração 100% Idêntica, com Contas e Personagens)
1. Provisionar Ubuntu 24.04 com Node.js >= 18, PostgreSQL 16 e Caddy.
2. Clonar o repositório (ou extrair o `etheria-campus.bundle`):
   ```bash
   git clone https://github.com/SeytaniR/etheria-campus.git /home/azureuser/etheria-campus
   cd /home/azureuser/etheria-campus
   ```
3. Copiar o `.env` real de `C:\Users\Dani\Backups\etheria-campus-vps-2026-12-08\vps_config\.env` para `/home/azureuser/etheria-campus/.env` (ajustando o domínio se o IP mudar).
4. Extrair opcionalmente o cache offline (evita baixar os ~1.500 assets do `mcrework` novamente):
   ```bash
   tar -xzf mcrework_cache.tar.gz -C /home/azureuser/etheria-campus
   ```
5. Criar banco e restaurar o dump completo (todas as 43 tabelas):
   ```bash
   sudo -u postgres psql -c "CREATE USER etheria WITH PASSWORD 'SUA_SENHA';"
   sudo -u postgres psql -c "CREATE DATABASE etheria_campus OWNER etheria;"
   pg_restore --no-owner --no-acl -d etheria_campus etheria_campus_full.dump
   ```
   *(Ou com SQL plano: `psql -d etheria_campus -f etheria_campus_full.sql`.)*
6. Instalar dependências, compilar e subir via systemd:
   ```bash
   npm ci
   npx prisma generate --schema=packages/database/prisma/schema.prisma
   npm run build:packages
   npm --workspace=@etheria/server run build
   sudo cp deploy/etheria-campus.service.example /etc/systemd/system/etheria-campus.service
   sudo systemctl daemon-reload && sudo systemctl enable --now etheria-campus.service
   ```

### Opção B — Subir Localmente no PC (ou Novo Banco Limpo apenas via GitHub)
Se você quiser subir apenas com o que está no GitHub (sem o dump privado de contas/personagens):
1. `git clone https://github.com/SeytaniR/etheria-campus.git`
2. Copie `deploy/.env.example` para `.env` e configure `DATABASE_URL` apontando para seu PostgreSQL local.
3. Rode:
   ```powershell
   npm ci
   npm run db:generate
   npm run db:push
   npm run build:packages
   npm run db:snapshot:restore
   npm --workspace=@etheria/server run build
   npm --workspace=@etheria/server run start
   ```
4. O `SnapshotManager` importará automaticamente todas as **35 tabelas Low-Code** (mapas, itens, peixes, varas, iscas, monstros, quests, habilidades, eventos, layouts e traduções) a partir de `packages/database/snapshots/lowcode.snapshot.json`.

---

## 4. Migração para a Nova VPS Oracle Cloud Always Free ARM64 (`v0.72.2`)

* **Servidor de Destino:** `ubuntu@149.130.184.176` (`servidor-arm`, `VM.Standard.A1.Flex` ARM64 `aarch64`, 2 OCPUs / 11 GiB RAM + 4 GB Swap / 145 GB disco).
* **Pasta Isolada:** `/srv/apps/mmorpg` (backups em `/srv/backups/mmorpg/`), em conformidade estrita com `/srv/SERVER_RULES.md`.
* **Stack Docker (`deploy/docker-compose.oracle.yml` + `Dockerfile` ARM64):**
  * `mmorpg-db` (`postgres:16-alpine`, `2g` RAM / `0.5` CPU, rede privada `mmorpg_internal` `internal: true`, sem portas no host).
  * `mmorpg-api` (`node:20-bookworm-slim` ARM64, `4g` RAM / `1.0` CPU, usuário não-root `1001:1001`, conectado a `mmorpg_internal` + `proxy_net`, sem portas no host).
* **Publicação HTTPS:** `/srv/infra/caddy/sites/mmorpg.caddy` roteando `https://etheria.149.130.184.176.sslip.io` para `mmorpg-api:4000` via Caddy 2 (`proxy_net`).
* **Restauração Integral:** Todas as 43 tabelas do `etheria_campus_full.dump` e o cache offline `mcrework_cache.tar.gz` (180 MB) foram restaurados diretamente do backup privado local antes da subida do container da API, e futuros deploys usam `python scripts/deploy_vps.py`.
