# 📦 CHANGELOG — Etheria Campus

Todas as alterações notáveis deste projeto são documentadas neste arquivo seguindo **Semantic Versioning (`vMAJOR.MINOR.PATCH`)**.
Qualquer IA trabalhando neste repositório **DEVE** incrementar a versão e registrar suas entregas aqui antes de encerrar o turno.

---

## [v0.72.2] - 2026-12-11
### Migração para VPS Oracle Cloud Always Free ARM64, Docker Isolado & Caddy `proxy_net`
* **Containerização ARM64 (`Dockerfile`, `.dockerignore`, `deploy/docker-compose.oracle.yml`):**
  * Adicionado `Dockerfile` multi-stage em `node:20-bookworm-slim` (`linux/arm64`) com OpenSSL, `npm ci`, geração do Prisma Client, compilação `@etheria/shared` + `@etheria/database` + `@etheria/server` e execução não-root (`1001:1001`) sobre os diretórios persistentes (`cache/`, `uploaded/`, `snapshots/`).
  * Adicionado `deploy/docker-compose.oracle.yml` em estrita conformidade com `/srv/SERVER_RULES.md`: `mmorpg-db` (`postgres:16-alpine`, `2g` RAM / `0.5` CPU) isolado na rede `mmorpg_internal` (`internal: true`) sem portas publicadas no host; `mmorpg-api` (`4g` RAM / `1.0` CPU) conectado a `mmorpg_internal` + `proxy_net` sem portas no host; `restart: unless-stopped` e healthchecks em ambos.
* **Automação de Deploy & Documentação (`scripts/deploy_vps.py`, `deploy/.env.example`, `deploy/Caddyfile.example`, `AGENTS.md`, `docs/HANDOFF.md`, `docs/VPS_ARCHIVE_AND_RESTORE.md`):**
  * Atualizado `scripts/deploy_vps.py` para autenticar por chave SSH em `ubuntu@149.130.184.176`, salvar backups em `/srv/backups/mmorpg/deploy-*` (`lowcode.snapshot.json` + `pg_dump` do container `mmorpg-db`), reconstruir via Docker Compose e validar `HTTP 200` em `https://etheria.149.130.184.176.sslip.io` (`/admin`, `/play`, `/api/i18n/meta`).
  * Atualizados templates sanitizados (sem credenciais) e documentação oficial da arquitetura Oracle Always Free.

---

## [v0.72.1] - 2026-12-08
### Arquivamento Completo Pré-Desligamento da VPS, Mapas Customizados & Snapshot `v0.72`
* **Persistência & Snapshot Low-Code (`packages/database/src/SnapshotManager.ts`, `packages/database/snapshots/lowcode.snapshot.json`):**
  * Adicionado suporte em `SnapshotManager.ts` (exportação e restauração idempotente) para `game_event_templates` (`gameEventTemplates`) e `crystal_shop_offers` (`crystalShopOffers`), mantendo o arquivo abaixo de 1.000 linhas (Regra #7).
  * Sincronizado `lowcode.snapshot.json` com o PostgreSQL de produção (`etheria_campus`: todas as **35 tabelas Low-Code** atualizadas até a `v0.72.0`).
* **Assets Customizados de Mapas (`apps/server/public/assets/maps/uploaded/`):**
  * Incorporados ao repositório Git os 4 JPGs de mapas enviados via upload na VPS (`map_1795124803622_1000861571.jpg`, `map_1795142988864_1000861873.jpg`, `map_1795145241668_1000861894.jpg`, `map_1795158946186_1000861907.jpg`), garantindo restauração visual integral dos mapas 18, 20 e 50 apenas pelo repositório.
* **Infraestrutura Sanitizada & Manual de Restauração (`deploy/*.example`, `docs/VPS_ARCHIVE_AND_RESTORE.md`):**
  * Adicionados templates sanitizados (`deploy/.env.example`, `deploy/etheria-campus.service.example`, `deploy/Caddyfile.example`) sem quaisquer credenciais ou senhas reais.
  * Criado [docs/VPS_ARCHIVE_AND_RESTORE.md](docs/VPS_ARCHIVE_AND_RESTORE.md) documentando o inventário completo das 43 tabelas da VPS Azure, a localização do backup privado completo no PC (`pg_dump` SQL/binário com contas e personagens, `.env` e cache offline) e o passo a passo de restauração completa em nova VPS ou localmente.

---

## [v0.72.0] - 2026-11-28
### Sistema Global de Mini Bosses por Mapa, Tabela Admin & Substituição em Mochila Cheia
* **Schema & Snapshot (`schema.prisma`, `SnapshotManager.ts`):**
  * Adicionada tabela global única `mini_boss_global_reward_configs` (`MiniBossGlobalRewardConfig`) para configurar Ouro (`min/max/chancePct`), XP (`min/max/chancePct`), intervalo pós-morte (`60 min` padrão) e lista de itens dropáveis (`itemDropsJson`), com integração completa ao `SnapshotManager`.
* **Spawn por Mapa & Regras de Combate (`MiniBossService.ts`, `TemporaryCombatController.ts`, `TemporaryCombatTypes.ts`, `PlayCombatRouter.ts`):**
  * Scheduler automático spawna no máximo **1 Mini Boss vivo por mapa** elegível (`SUBURB`, `HOSTILE_ZONE`, `CONFLICT_ZONE`) respeitando colisão, pesca e portais, com respawn agendado **1 hora após cada morte**.
  * Composição **1 Principal** (sorteado entre todos os monstros elegíveis do mapa, atributos normais, **HP 10x**, escala visual **1.9x** em animação `idle`) + **4 Capangas do mesmo segundo monstro distinto** (atributos normais, **HP 2x**).
  * Bloqueio contra **Equipe (Party)**, trava **Anti-KS** exclusiva com restauração total de HP/estado caso o desafiante fuja ou morra, retorno automático da pesca/voo para o chão ao desafiar, e anúncio global no chat `SISTEMA` somente quando derrotado (`"💀 Mini boss ... foi derrotado pelo jogador ... no mapa ...!"`), sem exibição no minimapa.
* **Recompensa Global Exclusiva & Overflow Interativo (`MiniBossRewardService.ts`, `PlayRouter.ts`, `PlayerMapTravelService.ts`):**
  * Vitória concede **exclusivamente** a tabela global (regras Tudo-ou-Nada independentes para Ouro, XP e cada item).
  * Itens que excederem a capacidade da mochila geram `claimToken` temporário (`/api/play/mini-boss/claim-overflow` e `/discard-overflow`) permitindo escolha parcial/total e substituição por slots ocupados selecionados.
* **Interfaces `/play` & `/admin` (`PlayMiniBossController.js`, `PlayMiniBossOverflowModal.js`, `play_mini_boss.css`, `AdminMiniBossTab.js`, `AdminMiniBossController.ts`, `AdminRouter.ts`, `AdminAuth.js`):**
  * Renderização 2.5D Y-Sorted no mundo aberto, pathfinding até o chefe ao clicar, integração com `PlayWorldRenderer`, `PlayWorldInputController`, `ActionCombatArena` e `CombatOutcomeController`.
  * Nova aba **`👹 Mini Boss`** no `/admin` com CRUD global de recompensas e monitor ao vivo por mapa.
* **Testes (`tests/test_mini_boss_system.mjs`, `tests/run_all_tests.mjs`):** **6/6** verificações de Mini Boss e **12/12 suítes** em `npm test` aprovadas.

---

## [v0.71.1] - 2026-11-28
### Correção do Sistema de Pesca (`!important` CSSOM, Posição Live em RAM, Presença & Toasts `/play`)
* **Visibilidade da HUD de Pesca & CSSOM (`PlayUiLayoutApplier.js`, `PlayFishingController.js`):**
  * Corrigido o conflito CSSOM em que `PlayUiLayoutApplier.applyConfigToElement` aplicava `display: none !important` nos botões/barras contextuais (`#hudFishingActionBtn`, `#hudFishingStatusBar`, `#hudFlightToggleBtn`), impedindo que `el.style.display = 'flex'` reexibisse o botão `🎣 Pescar` ou a barra de status ao se aproximar da água ou iniciar a pesca.
  * Implementado `setElementDisplay` (usando `removeProperty('display')` + `setProperty('display', ..., '')`), marcação `uiLayoutContextHidden`, reaplicação automática do layout quando um controle volta a ficar visível em `syncHudVisibility()`, e preservação de `lastFishPoolCount` ao reordenar/marcar iscas.
* **Sincronização de Posição Live em RAM vs PostgreSQL (`MapRuntimeCacheService.ts`, `FishingService.ts`):**
  * Adicionado `MapRuntimeCacheService.getCachedCharacterState(characterId)` para expor mapa, posição (`posX`, `posY`) e `isFlying` autoritativos em RAM antes do flush periódico de 3s.
  * `FishingService.startFishing` e `FishingService.tickFishing` agora consultam o estado em RAM como fonte primária (com tolerância `drift <= 280px`), evitando falsas rejeições de distância/voo ao caminhar até áreas de pesca.
* **Limpeza de Combate na Presença (`DungeonService.ts`):**
  * `DungeonService.failDungeonRunOnDeath` agora chama `MapPresenceService.setCombatStatus(characterId, false)` junto com `exitCombat`, impedindo bloqueios residuais de pesca após derrota em Dungeon.
* **Feedback Visual & Cache-Busting (`play.js`, `index.html`):**
  * Implementado `EtheriaPlayClient.showNotification(message, type)` (`#playToastStack`) no `/play`, ativando todos os avisos/erros/capturas de pesca e demais módulos; query params atualizados para `?v=20261128_fishfix1`.
* **Testes (`tests/test_fishing_system.mjs`):**
  * Adicionadas 2 suítes de regressão cobrindo CSSOM real (`!important`) e `FishingService.startFishing` com posição live em RAM; **11/11** verificações de pesca e **11/11 suítes** em `npm test` aprovadas.

---

## [v0.71.0] - 2026-11-27
### Formação Tática de Batalha (Arena + Dungeon), Véu em Mapa Inteiro nas Dungeons & Correção de Equipes (Party)
* **Espaçamento e Formação Tática MELEE / RANGED (`ArenaPhysicsSolver.js`, `DungeonService.ts`, `ActionCombatArena.js`):**
  * Ampliadas as faixas de separação entre equipes (`findFairSpawnPositions`: `[560..200]px`) e espaçamento entre unidades na fila (`buildTeamFormationPositions`: `latStep=118`, `rowStep=98`, `stagger=38`) com distribuição automática de vanguarda **MELEE** e retaguarda **RANGED** tanto para aliados quanto para adversários.
  * Em Dungeons em mapa aberto (`DungeonService.generateDungeonSpawnCoords` + `assignDungeonFormationSpawns`), ampliada a distância de segurança e separação entre inimigos/boss e alocados os inimigos **MELEE** nos pontos de menor `bfsDist` (vanguarda) e **RANGED** atrás.
  * Ajustada a orientação inicial da formação dos pets aliados na Dungeon (`ActionCombatArena.js`) para mirar o inimigo mais próximo em vez do centro geométrico do mapa.
* **Efeitos do Véu Distribuídos em Todo o Mapa da Dungeon (`ActionVfxRenderer.js`):**
  * Substituída a inicialização concentrada no modo Dungeon por distribuição estratificada de esporos (`veilSpores`), bolsões abissais de névoa (`veilDungeonPockets`) e raízes/vinhas eldritch (`veilTendrils`) cobrindo os 4 quadrantes do mapa inteiro (`0..mapW` × `0..mapH`), com envoltória toroidal contínua e *viewport culling* para manter fluidez.
* **Correção Completa do Módulo de Equipes (`PartyService.ts`, `PartyRouter.ts`, `PlayPartyController.js`):**
  * Padronizadas todas as rotas de `/api/play/party/*` para retornarem `{ ok: true, success: true, ... }`, adicionando `try/catch`, lookup de coordenadas e cálculo real de distância em `/api/play/party/nearby` (`nearbyPlayers`).
  * Corrigidas divergências no frontend (`PlayPartyController.js`): carregamento inicial via `fetchPartyState()`, leitura de `leaderCharacterId`, `currentHp`/`currentMp`, campos de convite (`id`/`fromCharacterName`), fallback local `/play/assets/hud/player_avatar_frame.png` (Regra #10) e checagem consistente `res.ok || res.success` em criação, convite e saída da equipe.
* **Testes & Qualidade (`tests/test_combat_veil_and_party.mjs`, `tests/run_all_tests.mjs`):**
  * Nova suíte automatizada (`4/4` testes) cobrindo Arena/Dungeon spawns + formação MELEE/RANGED, distribuição full-map do Véu e fluxo completo de criação/saída de Party; **11/11 suítes** em `npm test` aprovadas.

---

## [v0.70.0] - 2026-11-26
### Moeda Cristal por Conta (`UserAccount.crystals`) & Loja Cristal Modular (`/play` e `/admin`)
* **Schema Prisma (`UserAccount.crystals`, `CrystalTransaction`, `CrystalShopOffer`):**
  * Adicionado saldo real de **Cristais (`crystals BigInt @default(0)`)** por Conta de Usuário, compartilhado entre todos os personagens da conta, com trilha de auditoria imutável (`crystal_transactions`) e catálogo de ofertas `crystal_shop_offers`.
* **Remoção de Placeholder & Propagação Real (`CrystalCurrencyService.ts`, `CharacterInventoryService.ts`, `GamePlayController.ts`, `PlayHudController.js`, `PlayBagController.js`):**
  * Removido o valor fictício `1.500` da HUD e do serviço de inventário; todas as novas contas começam com `0` Cristais reais sincronizados na HUD superior e na barra da Mochila.
  * Implementado débito atômico condicional CAS (`debitCrystalsAtomic`) impedindo saldo negativo e registrando toda operação no ledger.
* **Loja Cristal Autoritativa (`CrystalShopService.ts`, `AdminCrystalShopController.ts`, `PlayRouter.ts`, `AdminRouter.ts`, `AssetMirrorService.ts`):**
  * Endpoint `GET /api/play/characters/:charId/crystal-shop` separando Destaques (`isFeatured=true`) e Grid (`isFeatured=false`) com vigência opcional e metadados completos do item.
  * Endpoint `POST /api/play/characters/:charId/crystal-shop/:offerId/buy` validando espaço livre na mochila **antes** de debitar Cristais e entregando o pacote em transação única.
  * CRUD completo em `/api/admin/crystal-shop*` (permissão `SHOPS`) incluindo upload local de banner e ícone sob `/play/assets/shop/uploaded/`.
* **Interfaces `/play` & `/admin` (`PlayCrystalShopController.js`, `PlayCrystalShopItemModule.js`, `play_crystal_shop.css`, `AdminCrystalShopModalDom.js`, `AdminCrystalShopTab.js`):**
  * Botão `Loja` no menu inferior abre o Hub minimalista e responsivo (Desktop, Mobile Portrait e Landscape): Carrossel horizontal superior (swipe + bolinhas clicáveis) + Grid limpa abaixo (ícone + `xQtd` + preço discreto em Cristais) + Submódulo de ficha completa do item (nome, raridade, nível, slot/conjunto, descrição, bônus de combate, botão `← Voltar` e compra em Cristais).
  * Nova aba dedicada **`💎 Loja Cristal`** no `/admin`.
* **Testes (`tests/test_crystal_shop_system.mjs`, `tests/run_all_tests.mjs`):** **6/6** verificações da suíte da Loja Cristal e **10/10 suítes** em `npm test` aprovadas.

---

## [v0.69.0] - 2026-11-26
### Sistema Modular de Eventos (Carrossel de Destaques, Grid de Ícones, Check-in Diário 7d/30d & Admin CRUD)
* **Schema Prisma (`GameEventTemplate`, `CharacterEventProgress`):**
  * Adicionadas tabelas aditivas para templates de eventos (`isFeatured`, `sortOrder`, `startsAt`, `endsAt`, `bannerImageUrl`, `iconImageUrl`, `configJson`) e progresso por personagem (`claimedDaysCount`, `lastClaimDateKey`, `claimedHistoryJson`, `isCompleted`).
* **Backend Autoritário (`EventDateAndRewardHelper.ts`, `GameEventsService.ts`, `AdminEventsController.ts`, `AdminRouter.ts`, `PlayRouter.ts`, `AdminAuthService.ts`, `AssetMirrorService.ts`):**
  * Virada diária estrita às **00:00 Horário de Brasília (`America/Sao_Paulo`, UTC-3)**, regra acumulativa por personagem sem reset ao faltar dias e sem reinício ao concluir o evento.
  * Seed idempotente dos 2 eventos iniciais: **Login Seguido — 7 Dias** (`daily_login_7d`, Destaque no Carrossel) e **Jornada de Login — 30 Dias** (`daily_login_30d`, Grid de Ícones), com proteção de mochila cheia sem consumir o check-in e entrega atômica de Ouro, XP e Itens.
  * Adicionada permissão granular `'EVENTS'` no RBAC e rotas `/api/admin/events*` (CRUD + listagem/upload local de banners e ícones em `apps/server/public/play/assets/events/uploaded/`) e `/api/play/characters/:charId/events*`.
* **Assets Locais & UI `/play` (`PlayEventsController.js`, `PlayEventDailyLoginModule.js`, `play_events.css`, `PlayHudController.js`, `PlayLobbyController.js`, `play/index.html`):**
  * Geradas e hospedadas localmente 4 artes PNG em `apps/server/public/play/assets/events/` (`banner_login_7d.png`, `icon_login_7d.png`, `banner_login_30d.png`, `icon_login_30d.png`) registradas no manifesto de pré-cache.
  * Hub minimalista e responsivo (Desktop, Mobile Portrait e Landscape) com carrossel horizontal superior (swipe + bolinhas clicáveis) apenas para destaques, grid limpa somente com ícones abaixo, submódulo plugável `DAILY_LOGIN` com botão `← Voltar` e badge de pendências `#hudBottomEventsBadge` no menu inferior.
* **Admin `/admin` (`AdminEventsModalDom.js`, `AdminEventsTab.js`, `AdminAuth.js`, `AdminUsersTab.js`, `admin/index.html`):**
  * Nova aba `🎉 Eventos` para criar, editar, ordenar, alternar Carrossel/Grid, configurar vigência, subir/trocar banners e ícones locais e personalizar recompensas dia a dia.
* **Testes (`tests/test_events_system.mjs`, `tests/run_all_tests.mjs`):** **6/6** verificações da nova suíte e **9/9 suítes** em `npm test` aprovadas.

---

## [v0.68.1] - 2026-11-26
### Refatoração Modular Preventiva (Regra #7 `< 1.000` linhas)
* **`/admin` Equipamentos (`AdminEquipmentsTab.js` + `AdminEquipmentTableView.js`, `admin/index.html`):**
  * Extraídos injeção do botão/painel da aba `#tabEquipments`, filtros da tabela/galeria, badges de combate e renderização desktop/mobile para `apps/server/public/admin/js/AdminEquipmentTableView.js` (`348` linhas), reduzindo `AdminEquipmentsTab.js` de `986` para `585` linhas sem alterar comportamento.
* **Controlador de Combate (`TemporaryCombatController.ts` + `TemporaryCombatTypes.ts` + `TemporaryCombatActionResolver.ts`):**
  * Extraídos contratos DTO (`ActiveStatusInstance`, `CombatUnit`, `FloatingCombatNumber`, `TemporaryBattleState`) para `TemporaryCombatTypes.ts` (`124` linhas) com re-exportação compatível no controlador principal.
  * Extraídos resolução de acerto, execução de ações (`ATTACK`, `SKILL`, `DEFEND`), `autoResolve`, purificação de debuffs e consolidação de vitória em tempo real para `TemporaryCombatActionResolver.ts` (`268` linhas), reduzindo `TemporaryCombatController.ts` de `972` para `593` linhas.
* **`/play` HUD (`PlayHudController.js` + `PlayHudMinimapAndModals.js`, `play/index.html`):**
  * Extraídos `openSettingsMenu`, `openPetsWindow`, `updatePets` e `updateMinimap` para `apps/server/public/play/js/PlayHudMinimapAndModals.js` (`239` linhas) com delegação transparente na HUD, reduzindo `PlayHudController.js` de `961` para `656` linhas.
* **Validação & Cache-Busting:** Cache-buster `?v=20261126_mod1` em `admin/index.html` e `play/index.html`; `npm run build:packages`, build de `@etheria/server`, `npm run typecheck`, `node --check` e **8/8 suítes em `npm test`** aprovados sem regressões.

---

## [v0.68.0] - 2026-11-26
### Pacote Completo de Pesca (60 Ícones Transparentes + 36 Peixes, 12 Iscas & 12 Varas)
* **Extração & Transparência Real (`scripts/extract_fishing_assets.ps1`):**
  * Processadas as 5 folhas enviadas em grade 4×3 com remoção de fundo branco por BFS a partir das bordas, limpeza seletiva de bolsos internos nas linhas/anzóis, anti-aliasing/defringing de halo (preservando brancos internos de listras, asas e mostradores, além de auras translúcidas nas varas mágicas) e geração de **60 ícones PNG `160×160` RGBA transparentes** em `apps/server/public/play/assets/fishing/{fish,baits,rods}/`.
* **Suporte a Ícones Locais Customizados `/play/assets/` (`CharacterEquipmentService.ts`, `ItemContainerOpeningService.ts`, `AssetMirrorService.ts`, `AdminItemsTab.js`, `AdminFishingRodsTab.js`, `admin/index.html`):**
  * `CharacterEquipmentService` e `ItemContainerOpeningService` delegam para `AssetMirrorService.toSameOriginUrl()` em vez de prefixar `/api/assets/mcrework/`.
  * `AssetMirrorService.buildPlayAssetsManifest` passa a incluir ícones `/play/assets/*` cadastrados em `item_templates` no manifesto de pré-cache de `/play`.
  * Preview de ícones em `AdminItemsTab.js` e `AdminFishingRodsTab.js` suporta URLs locais diretas `/play/assets/*` (cache-buster `?v=20261126_fish2`).
* **Seed Idempotente em Produção (`scripts/seed_fishing_pack_v1.mjs`):**
  * Corrigido o ícone da isca `Minhoca` (`item_minhoca_rilyq`) para `/play/assets/fishing/baits/bait_minhoca_viva.png` (com bônus inicial leve `+4% fisgada, +4 D, +1 C` quando zerada), preservando integralmente `item_lambari_uutu9` e `rod_1`..`rod_6`.
  * Cadastrados **36 peixes (`FISH`)** distribuídos pelos 7 ranks (`F=6, D=6, C=6, B=6, A=5, S=4, SS=3`), **11 novas iscas (`FISHING_BAIT`)** completando 12 com a Minhoca, e **12 novas varas (`FISHING_ROD`, `rod_7`..`rod_18`, Nv.50–80)** com traduções completas em `pt-BR`, `en-US` e `es-ES`.
* **Testes:** `tests/test_fishing_system.mjs` ampliado para **9/9 verificações** validando os 60 PNGs 160×160 RGBA, resolução de URLs e consistência do catálogo (**8/8 suítes em `npm test` aprovadas**).

---

## [v0.67.2] - 2026-11-25
### Estado Único de Atividade (`EXPLORING` | `COMBAT` | `FISHING`) & Ocultação Total da Pesca em Batalha
* **Backend Autoritativo (`CharacterActivityStateService.ts`, `FishingService.ts`, `TemporaryCombatController.ts`, `DungeonService.ts`, `PlayCombatRouter.ts`, `MapPresenceService.ts`):**
  * Criado `CharacterActivityStateService` impondo exclusividade mútua entre `EXPLORING` (livre/andando/voando), `COMBAT` (batalha na arena ou dungeon) e `FISHING` (pesca contínua AFK), com bloqueio de transições diretas ilegais (`COMBAT` ⇄ `FISHING`) e TTL de segurança (20 min) em combates abandonados.
  * `FishingService.startFishing()` e `tickFishing()` agora rejeitam ou encerram automaticamente (`stoppedReason: 'IN_COMBAT'`) qualquer sessão quando o personagem entra em combate; `stopSession()` sincroniza retorno para `EXPLORING`.
  * `TemporaryCombatController`, `DungeonService` e `PlayCombatRouter` bloqueiam início de combate/encontro/quest-battle/GM/dungeon enquanto em `FISHING`, mantêm o estado `COMBAT` ativo na arena e expõem `POST /api/play/combat/leave` para limpeza limpa em recuo, derrota e retorno/F5.
  * `MapPresenceService` propaga `activityState` e `isFishing` em tempo real para presença multiplayer e limpa pesca/atividade no respawn.
* **Frontend & HUD (`/play` — `PlayFishingController.js`, `play.js`, `PlayHudController.js`, `PlayUiLayoutApplier.js`, `PlayClientHudEditor.js`, `ActionCombatArena.js`, `PlayWorldInputController.js`, `PlayQuestsController.js`, `PlayGmController.js`, `PlayFlightAndWingsController.js`, `PlayLobbyController.js`, `PlayMapPresenceController.js`, `play_chat_and_modals.css`, `play_fishing.css`):**
  * Adicionados `isInCombatState()` e `getActivityState()` centrais em `play.js`, garantindo ocultação imediata de `#hudFishingActionBtn`, `#hudFishingStatusBar` e `#fishingSetupModal` via CSS (`body.is-in-combat`, `display: none !important`), `PlayUiLayoutApplier`, `PlayHudController.setCombatMode()` e `PlayFishingController.onEnterCombat()`.
  * Corrigida dessincronização no `gameLoop` (que pulava `PlayFishingController.update` durante a arena), preview de editor HUD em combate, cliques em portais/NPCs durante pesca (`PlayWorldInputController.js` + limpeza de path em `updatePhysics`), bloqueio de voo e combates durante pesca, e indicador `🎣 PESCANDO` em jogadores remotos.
  * Cache-busting atualizado para `?v=20261125_state1` em `apps/server/public/play/index.html`.
* **Testes:** Suíte `tests/test_fishing_system.mjs` ampliada para **8/8 verificações** cobrindo `CharacterActivityStateService`, `FishingService` e `PlayFishingController` + CSS em memória (**8/8 suítes em `npm test` aprovadas**).

---

## [v0.67.1] - 2026-11-25
### Palco 2.5D Interativo no `/admin` para Armas Principais (`WEAPON_1`) & Simetria de Encaixe na Mão
* **Palco 2.5D de Calibração no `/admin` (`AdminEquipmentModalDom.js`, `AdminEquipmentVisualPreview.js`, `AdminEquipmentsTab.js`):**
  * Mapa real + seletor das 12 classes + botão **`👤 Base` / `✨ Reborn`** + pet seguidor no palco 2.5D dentro do modal de Equipamentos (`WEAPON_1`).
  * Zoom interativo **`1x` / `1.5x` / `2x` / `3x`** (padrão `2x` para armas, escalando mapa + herói + arma 1:1) e **arraste direto com mouse ou dedo no canvas** para posicionar a arma na mão em modo **Global** ou **Direção Atual** (`S/SE/L/NE/N/NO/O/SO`), com destaque visual dourado nos botões de direções já ajustadas.
  * Controles ergonômicos com sliders e botões **`-5 / -1 / +1 / +5 / ↩0`** para X, Y, Z, Escala, ajustes por direção (`dirOffsets` + camada `AUTO`/`BACK`/`FRONT`), seletor separado de modelo **Feminino (`equip_fc*`)** e dobra opcional **`👩 Ajuste Extra Feminino`**.
  * Corrigida ordem de exibição do modal ao abrir criação/edição (exibir modal antes de iniciar o `requestAnimationFrame` do preview) e checkbox `🪞 Espelhar par` desmarcado por padrão em armas (mantido marcado em asas).
* **Simetria Direcional de Armas (`PlayFlightAndWingsController.js`, `CharacterEquipmentService.ts`):**
  * Removida a inversão automática de sinal do `visualOffsetX` global nas direções esquerdas (`NO/O/SO`) em `computeWeaponTransform` e adicionado suporte a `femaleOffsetX` / `femaleOffsetY` opcionais por gênero do personagem.
* **Testes:** Atualizada suíte `tests/test_weapon_visuals.mjs` garantindo cobertura de assimetria direcional e offsets femininos (**8/8 suítes aprovadas**).

---

## [v0.67.0] - 2026-11-25
### Armas Principais (`WEAPON_1`) 2.5D na Mão do Personagem, Preview `/admin` & Backfill Automático
* **Resolução Autoritária & Presença Multiplayer (`CharacterEquipmentService.ts`, `GamePlayController.ts`, `MapPresenceService.ts`, `TemporaryCombatController.ts`):**
  * Adicionado `EquippedWeaponVisualDto` em `CharacterVisualAppearanceDto` (`equippedWeapon`) com seleção automática de modelo masculino (`equip_mc*`) ou feminino (`equip_fc*`) baseada no `mcreworkCharKey` ativo da classe (incluindo Reborn) e URLs estritamente same-origin (`/api/assets/mcrework/assets/weapons/*`, Regra #10).
  * Propagado `equippedWeapon` na serialização do personagem (`/play`), no cache de presença multiplayer (`MapPresenceService`) e na unidade de jogador na arena (`TemporaryCombatController`).
* **Renderização 2.5D Sincronizada em `/play` (`PlayFlightAndWingsController.js`, `PlayWorldRenderer.js`, `ActionCombatArena.js`, `PlayMapPresenceController.js`):**
  * `McreworkManifestSprite`: adicionada ancoragem adaptativa `computeWeaponAnchorY(rawH)` (pivô `110/150` em canvases compactos `<= 200px` e `(rawH / 2 + 46) / rawH` em canvases expandidos `240px–460px`), além de suporte a `clampLastFrame` em animações finais.
  * `PlayFlightAndWingsController`: `drawWeaponForUnit` e `computeWeaponTransform` sincronizados quadro a quadro com `opts.now` (incluindo ataques/caminhada/morte, espelhamento esquerdo X, camada `AUTO`/`BACK`/`FRONT`, voo em montaria e independência de `char.groundOffsetY`), integrados no mapa aberto, arena de combate e jogadores remotos.
* **Preview Interativo no `/admin`, Espelhamento Local & Backfill Automático (`AssetMirrorService.ts`, `AdminEquipmentsController.ts`, `AdminEquipmentsTab.js`, `AdminEquipmentModalDom.js`, `AdminEquipmentVisualPreview.js`, `scripts/backfill_weapon_visuals.mjs`):**
  * `AssetMirrorService`: adicionado `mirrorWeaponAssets` (reaproveitando `mirrorManifestFrames`) e inclusão automática nos manifests curados e pré-aquecimento sem duplicatas.
  * `AdminEquipmentsController`: exposta lista `weapons` em `/api/admin/equipments/visual-models` + `backfillMissingWeaponVisuals()` idempotente na inicialização (`index.ts`) e CLI (`scripts/backfill_weapon_visuals.mjs`) vinculando automaticamente as armas `WEAPON_1` existentes pelo ícone sem alterar atributos, nomes ou preços (Cláusula 0.2).
  * Estúdio `/admin`: palco 2.5D ao vivo, badge `⚔️ 2.5D` e calibração opcional (`scale`, `X`, `Y`, `Z`, `dirOffsets` e camada `BACK`/`FRONT`) para itens `WEAPON_1`.
* **Testes:** Criada suíte `tests/test_weapon_visuals.mjs` integrada ao `npm test` (**8/8 suítes aprovadas**).

---

## [v0.66.0] - 2026-11-25
### Sistema Completo de Pesca Contínua (AFK), Malha de Água, Varas Dedicadas & HUDs Editáveis
* **Malha Poligonal de Pesca no Mapa (`fishingMeshJson`):**
  * Adicionada coluna aditiva `maps.fishing_mesh_json` (Prisma + `SnapshotManager.ts`), ferramenta `🎣 +Pesca` no Editor Visual `/admin` (`AdminCanvasEditor.js`, `AdminLayersDrawer.js`, `admin.js`), retorno no `/api/play/map/:id` (`PlayerMapTravelService.ts`) e Raio-X GM em ciano (`#06b6d4`) no `/play` (`PlayWorldRenderer.js`).
  * Adicionado `findClosestPoint()` em `@etheria/shared` (`MapPolygonMesh.ts`) e `findClosestFishingPoint()` em `ClientPolygonMesh.js` para detecção de proximidade (borda ou interior até 96 px) e cálculo de direção para virar o personagem para a água.
* **Varas de Pesca Dedicadas (`AdminFishingRodsController.ts`, `AdminFishingRodsTab.js`):**
  * Separadas da aba de Equipamentos de Combate em aba exclusiva `🎣 Varas de Pesca` no `/admin` (auto-incremento `rod_N`, nível mínimo padrão `50`, zero bônus de combate), integrando as 12 varas do catálogo `mcrework` (`type === 1201`) com espelhamento local ao salvar.
  * Parametrização de ciclo (`castIntervalSec`), chance de fisgada (`catchChancePct`) e distribuição Rank-First por raridade (`F..SS`). Equipável no slot `FISHING_ROD` (`CharacterEquipmentService.ts`, `PlayBagController.js`, `PlayStatsModalController.js`).
* **Peixes (`FISH`) e Iscas (`FISHING_BAIT`) na Tabela de Itens (`AdminItemsController.ts`, `AdminItemsTab.js`):**
  * Adicionadas categorias `FISH` e `FISHING_BAIT`, filtros rápidos `🐟 Peixes` e `🪱 Iscas` na galeria `mcrework`, e painel de bônus de fisgada e raridade (`fishingBaitConfig`) no modal de Itens.
* **Motor Autoritário de Pesca AFK & Visuais 2.5D (`FishingService.ts`, `PlayRouter.ts`, `PlayFishingController.js`, `play_fishing.css`):**
  * Endpoints `/api/play/fishing/{status,start,tick,stop}` validando proximidade, chão (`!isFlying`), vara equipada, intervalo mínimo no servidor (`88%`), consumo atômico de 1 isca por ciclo seguindo exatamente a ordem configurada (`1 -> 2 -> 3...`), e sorteio global de peixes Rank-First com redistribuição automática entre ranks cadastrados.
  * No `/play`: botão contextual `🎣 Pescar` próximo à água, modal responsivo para ordenar as iscas da mochila, barra de status AFK com **`🛑 Parar de Pescar`** (travamento de movimento até clicar em parar), personagem virado para a água, ícone de vara animada + barra de progresso acima da cabeça e linha/boia com ondulações na água (zero `ctx.shadowBlur`).
* **Tabela de HUDs & Editor Pessoal do Cliente (`AdminUiLayoutsController.ts`, `AdminUiStageRenderer.js`, `PlayClientHudEditor.js`, `PlayUiLayoutApplier.js`):**
  * Registradas de forma aditiva as 3 novas interfaces (`HUD_FISHING_ACTION_BTN`, `HUD_FISHING_STATUS_BAR`, `MODAL_FISHING_SETUP`) editáveis nos 3 viewports no `/admin` e personalizáveis no editor particular do jogador no `/play`.
* **Testes & Qualidade:**
  * Criado `tests/test_fishing_system.mjs` (`6/6` testes) e integrado ao `npm test` (`7/7` suítes aprovadas).

---

## [v0.65.0] - 2026-11-25
### Asas 2.5D em 8 Direções com Profundidade + Baús de Dungeon Fixados no Chão com Y-Sorting Real
* **Asas (`WINGS`) Corrigidas em Todas as 8 Direções & Profundidade (`PlayFlightAndWingsController.js`, `CharacterEquipmentService.ts`, `PlayWorldRenderer.js`):**
  * `McreworkManifestSprite`: implementada resolução automática 5→8 direções com espelhamento horizontal (`NW 5 → NE 3`, `W 6 → E 2`, `SW 7 → SE 1` com `flipX = true`) quando o manifest não possui direções esquerdas próprias (preservando planadores/montarias de 8 direções nativas), além de fallback automático para a sequência animada de `idle` quando `action !== 0` (andar/atacar) possui apenas 1 frame estático.
  * `PlayFlightAndWingsController`: adicionados controle de profundidade 2.5D nas costas (`backDepth` projetado ao longo da direção contrária ao olhar), espelhamento simétrico automático de `visualOffsetX` nas direções esquerdas, overrides granulares por direção (`dirOffsets` `{ x, y, layer }`) e animação contínua das asas em combate (`wingNow`) sem reinício a cada golpe.
  * Studio `/admin` (`AdminEquipmentModalDom.js`, `AdminEquipmentVisualPreview.js`, `AdminEquipmentsTab.js`): adicionados seletor rápido das 8 direções, botão de giro `360°`, ação `Atacar`, controle de `backDepth` (`-50..+50px`), ajuste fino por direção com espelhamento simétrico automático de pares e escolha de camada (`AUTO`/`BACK`/`FRONT`).
* **Baús de Dungeon Fixos no Chão & Profundidade 2.5D Real (`PlayDungeonChestController.js`, `ActionCombatArena.js`, `PlayWorldRenderer.js`, `AdminDungeonChestsTab.js`):**
  * `PlayDungeonChestController.renderChestAt`: eliminada a flutuação contínua (`bobY`) após o breve pop de surgimento (`0.32s`), âncora alinhada à base real dos sprites `256×256` (`0.94`), sombra de contato + halo travados em `groundY` independentemente de `visualOffsetY`, e suporte a recorte pela malha de sobreposição (`overlapMesh`).
  * `ActionCombatArena.populateRenderQueue` + `PlayWorldRenderer.js`: o Baú (`DUNGEON_CHEST`) agora participa do **Y-Sorting 2.5D real** junto com jogador, pets e monstros (parando de desenhar sempre por cima em `renderActiveVfx`).
  * `/admin` (`AdminDungeonChestsTab.js` + `admin/index.html`): palco unificado usando `PlayDungeonChestController.renderChestAt` com botões de teste de profundidade (`⬆️ Herói Atrás` / `↔️ Ao Lado` / `⬇️ Na Frente`).
* **Testes & Conformidade:**
  * Criado `tests/test_wings_and_chests.mjs` (`4/4` testes) e integrado ao `npm test` (`6/6` suítes aprovadas). Mantidos 100% dos registros salvos no banco intactos (Cláusula 0.2).

---

## [v0.64.0] - 2026-11-24
### Onda P3 — Motor `i18n` Multi-Locale (`pt-BR`, `en-US`, `es-ES`), Cabeçalhos JSDoc (Regra #1) & Documentação Atualizada
* **Backups Preventivos Pré-P3:**
  * Local: `.backups/pre-p3-20261124-154338/` (`lowcode.snapshot.json` 4,980,671 bytes + `git-head.txt`).
  * VPS Azure: `/home/azureuser/backups/pre-p3-20261124-154338/` (`lowcode.snapshot.json` 4.8M + `etheria_db.sql.gz` 345K).
* **Motor Backend Multi-Locale `i18n` (Zero Mutação no Banco — Cláusula 0.2):**
  * `packages/database/src/I18nCache.ts`: evoluído com `AsyncLocalStorage<SupportedLocale>`, `SUPPORTED_LOCALES` (`['pt-BR', 'en-US', 'es-ES']`), `normalizeLocale()`, `isSupportedLocaleInput()`, `parseAcceptLanguage()`, `runWithLocale()`, `getCurrentLocale()` e carregamento com fallback em camadas em 1 única query por locale (`pt-BR` base → `'en'` legado + `'en-US'` para inglês; `'pt-BR'` → `'es-ES'` para espanhol), preservando intactas as linhas existentes em `i18n_translations` (`3.191` `pt-BR`, `1.440` `en`, `147` `en-US`).
  * `apps/server/src/index.ts`: propagação automática do idioma da requisição (`?locale=` → `X-Etheria-Locale` → `Accept-Language` → `'pt-BR'`) envolvendo todo o roteamento com `I18nCache.runWithLocale(...)`, e novo endpoint público `GET /api/i18n/meta`.
  * `apps/server/src/routes/PlayRouter.ts`: retornado `locale` e `activeLocale` em `GET /api/play/bootstrap` e adicionado endpoint autenticado `POST /api/play/locale` atualizando apenas a conta autenticada.
  * Removido `'pt-BR'` fixo de todas as leituras player-facing nos controladores e rotas (`GamePlayController`, `PlayerMapTravelService`, `CharacterEquipmentService`, `CharacterInventoryService`, `CharacterPetService`, `DungeonChestService`, `DungeonService`, `GmSandboxService`, `HunterPetController`, `ItemContainerOpeningService`, `QuestProgressService`, `QuestStepActionService`, `TemporaryCombatController`, `PlayCombatRouter`), mantendo `'pt-BR'` explícito apenas nos formulários de gravação do `/admin`.
* **Motor Frontend `EtheriaI18n.js` & Seletor de Idioma (`/play` e `/admin`):**
  * Criado `apps/server/public/shared/EtheriaI18n.js` (`385` linhas) com dicionários `pt-BR`, `en-US` e `es-ES` de paridade integral, `applyDomTranslations()`, interpolação `{var}`, persistência em `localStorage` e evento `etheria:locale-changed`.
  * Integrado em `/play` (`play/index.html`, `play/play.js`, `PlayHudController.js`) e `/admin` (`admin/index.html`, `AdminAuth.js`) com seletor rápido de idioma (`🇧🇷 PT-BR` / `🇺🇸 EN-US` / `🇪🇸 ES-ES`) e cabeçalho `X-Etheria-Locale` em todas as chamadas de API.
* **Conformidade Regra #1 & Documentação:**
  * Adicionadas tags JSDoc completas (`@file`, `@module`, `@description`, `@rules`, `@dependencies`) em todos os **40** arquivos `.ts` do núcleo ativo que estavam incompletos (`0` pendentes).
  * Atualizados `README.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `AGENTS.md`, `CHANGELOG.md` e `docs/HANDOFF.md` refletindo fielmente a arquitetura atual (`v0.64.0`, 34 modelos Prisma, 4 malhas, Action 2.5D, Regra #10 reforçada e Plano P0–P3 concluído).
* **Testes & Verificações:**
  * Criado `tests/test_p3_i18n.mjs` e integrado ao `tests/run_all_tests.mjs` (`npm test` agora valida 5 suítes).

---

## [v0.63.0] - 2026-11-24
### Onda P2 — Modularização Real (Regra #7), Regras Compartilhadas (`@etheria/shared`), Limpeza de Legado & Suíte `npm test`
* **Backups Preventivos Pré-P2:**
  * Local: `.backups/pre-p2-20261124-151620/` (`lowcode.snapshot.json` 4,980,671 bytes + `git-head.txt` 42 bytes).
  * VPS Azure: `/home/azureuser/backups/pre-p2-20261124-151620/` (`lowcode.snapshot.json` 4.8M + `etheria_db.sql.gz` 345K).
* **Centralização de Regras em `@etheria/shared` & Limpeza de Legado Morto:**
  * Criado `packages/shared/src/GameRulesConstants.ts` (zero dependências externas, compatível nativamente com ES Module nos navegadores) expondo `MAX_BATTLE_MOVE_SPEED` (`185`), `MIN_BATTLE_MOVE_SPEED` (`60`), `AUTHORITATIVE_BASE_MOVE_SPEED` (`168`), `ELEVATED_ROLES`, `ACTIVE_ELEMENTS`, os 16 `VALID_CHARACTER_EQUIPMENT_SLOTS`, `isElevatedRole()` e `clampBattleMoveSpeed()`.
  * Exposta a rota `/shared/GameRulesConstants.js` em `apps/server/src/index.ts` e integrada ao backend (`GamePlayController.ts`, `CharacterEquipmentService.ts`, `PlayerMapTravelService.ts`) e cliente `/play` (`play/index.html`, `ActionCombatArena.js`, `ArenaPhysicsSolver.js`, `PlayStatsModalController.js`).
  * Removidos os diretórios obsoletos sem uso `web/` (`web/index.html`) e `scratch/` (`scratch/monster_thumbs/`).
  * Removidas as 8 tabelas estáticas legadas mortas de `MonsterCombatBuilder.ts` (unificando fallback em `DEFAULT_MONSTER_GLOBAL_CONFIG.rankConfigsJson`) e corrigido arredondamento em ponto flutuante em `applyMapLevelingPenalty()`.
  * Mantidos intactos os modelos/colunas legados no PostgreSQL/Prisma (`ArenaFormation`, `MonsterRarity`, `apCost`, `cooldownTurns`) em respeito estrito à **Cláusula 0.2**.
* **Modularização Backend & Frontend (Regra #7 com Ampla Folga < 780 Linhas):**
  * `AdminMapsController.ts` (`988 → 683` linhas): extraído `apps/server/src/controllers/AdminClassesAndNpcsService.ts` (`366` linhas).
  * `GamePlayController.ts` (`910 → 609` linhas): extraído `apps/server/src/controllers/PlayerMapTravelService.ts` (`366` linhas).
  * `play/index.html` (`985 → 509` linhas): extraído `apps/server/public/play/css/play_core.css` (`482` linhas).
  * `PlayGmController.js` (`996 → 283` linhas): extraído `apps/server/public/play/js/PlayStatsModalController.js` (`732` linhas).
  * `play.js` (`996 → 656` linhas): extraídos `PlayWorldRenderer.js` (`255` linhas) e `PlayWorldInputController.js` (`114` linhas).
  * `ActionCombatArena.js` (`984 → 773` linhas): extraídos `ArenaProjectileResolver.js` (`144` linhas) e `ArenaHudControls.js` (`125` linhas).
  * `admin/admin.js` (`986 → 594` linhas): extraído `apps/server/public/admin/js/AdminMapPickerModal.js` (`406` linhas).
  * `AdminQuestsTab.js` (`976 → 620` linhas): extraído `apps/server/public/admin/js/AdminQuestsBoardView.js` (`369` linhas).
* **Expansão de Testes & Runner Unificado (`npm test`):**
  * Criados `tests/test_p2_shared_and_monsters.mjs` (5 suítes testando `@etheria/shared` e sorteio justo Rank-First + recompensas/penalidades em `MonsterCombatBuilder`) e `tests/run_all_tests.mjs` ligado ao script `"test"` no `package.json`.
  * Verificações finais aprovadas com exit `0`: `npm run typecheck`, builds de pacotes/servidor, `node --check` em todos os `.js`, `0` arquivos `>= 1.000` linhas (Regra #7), `0` URLs externas proibidas em `public/` (Regra #10) e `npm test` (`4/4` suítes: P0 `5/5`, P1 `5/5`, P2 `5/5`, ActionMotion `4/4`).

---

## [v0.62.0] - 2026-11-24
### Onda P1 — Independência Total Pós-Salvamento (`mcrework`), Snapshots Atômicos, Cache em RAM, Índices no Banco & Performance HTTP/Canvas 2D
* **Backups Preventivos Pré-P1:**
  * Local: `.backups/pre-p1-20261124-144840/` (`lowcode.snapshot.json` 4,980,671 bytes + `git-head.txt`).
  * VPS Azure: `/home/azureuser/backups/pre-p1-20261124-144840/` (`lowcode.snapshot.json` 4.8M + `etheria_db.sql.gz` 345K).
* **Regra #10 Reforçada (`mcrework` Apenas para Descoberta no `/admin` — Independência Total Pós-Salvamento):**
  * `apps/server/src/controllers/AssetMirrorService.ts`: cabeçalho completo Regra #1; bloqueio estrito de traversal (`..` / `\`) antes da normalização em `normalizeRelPath()`; endurecimento de `getDiskPath()`; normalização universal `toSameOriginUrl()`; métodos `mirrorWingAssets()` e `mirrorVisualModelAssets()` (download automático de `char_manifest.json`, `thumb.png`, `thumb.webp` e frames `bmp_*.png`); e pré-aquecimento local em `prewarmCuratedAssets()` incluindo efeitos VFX e ícones de habilidades de fallback.
  * Backend curado (`AdminMapsController.ts`, `AdminMonstersController.ts`, `AdminEquipmentsController.ts`, `AdminItemsController.ts`, `AdminSkillsController.ts`, `AdminShopsController.ts`, `GamePlayController.ts`, `TemporaryCombatController.ts`): todas as entidades salvas passaram a retornar `/api/assets/mcrework/*` em vez de `github.io` ou `mcrework.com`; galerias de descoberta de assets novos no `/admin` retornam lista vazia com segurança se o GitHub estiver inacessível.
  * Frontend (`/play` e `/admin`): removidas 100% das referências a `github.io`, `githubusercontent` e `mcrework.com` em `play.js`, `PortalTravelController.js` e nos 14 módulos `apps/server/public/admin/js/*.js`, preservando `/api/assets/mcrework/*` em todas as rotas.
* **Snapshots Atômicos & Integridade (`packages/database/src/SnapshotManager.ts`, `packages/database/prisma/schema.prisma`):**
  * Adicionados mutex estático com coalesce (`exportInFlight` / `exportQueued`), leitura paralela em 3 lotes `Promise.all`, gravação atômica (`.tmp` + `fs.rename`) e suporte completo de exportação/restauração para `dungeonChestConfigs` (`dungeon_chest_configs`) e sequência de `dungeon_runs`.
  * Adicionados 9 `@@index` aditivos em `DungeonRun`, `MapPortal`, `MapNpc`, `MonsterBiome`, `ItemTemplate`, `PlayerCharacter` e `CharacterPet`.
* **Performance Backend, Cache & HTTP (`MapRuntimeCacheService.ts`, `MapPresenceService.ts`, `index.ts`):**
  * Novo módulo `apps/server/src/controllers/MapRuntimeCacheService.ts`: cache de física de mapa (`MapPolygonMesh` + dimensões, TTL 5 min) e buffer de posição em RAM com coalesce de 3s para gravação no PostgreSQL (e flush imediato em transição `isFlying`), integrado em `GamePlayController.ts`, `AdminMapsController.ts`, `MapPresenceService.ts` e `CharacterEquipmentService.ts`.
  * `MapPresenceService.ts`: cabeçalho Regra #1, TTL de 5 minutos + teto de 2.000 entradas em `metadataCache`, e invalidação imediata em level up (`CharacterProgressionService.ts`), troca de pet ativo (`CharacterPetService.ts`) e troca de equipamento (`CharacterEquipmentService.ts`).
  * `apps/server/src/index.ts`: estáticos com `ETag` + `304 Not Modified`, compressão `gzip` (`node:zlib`) para arquivos textuais >= 1 KB, `Cache-Control: public, max-age=86400` para imagens/fontes locais (`assets/`, `play/assets/`), tratamento seguro de `HEAD`, e shutdown gracioso em `SIGTERM`/`SIGINT` descarregando `MapRuntimeCacheService.flushAll()`.
* **Performance Canvas 2D (`docs/PERFORMANCE_STANDARDS.md`):**
  * Eliminados todos os `ctx.shadowBlur` em `ActionVfxRenderer.js` (5 pontos) e `BattleTransitionController.js` (3 pontos), substituídos por halos concêntricos e contornos sem blur.
  * Substituídos gradientes radiais por frame por texturas em Canvas Offscreen em `PlayDungeonChestController.js` (`glowTexCache`) e `PlayHudController.js` (placeholder do minimap).
  * Atualizado cache-busting `?v=20261124_p1` nos scripts modificados em `play/index.html` e `admin/index.html`.
* **Qualidade & Verificações:**
  * Auditoria Regra #7 (`0` arquivos `>= 1.000` linhas), Regra #10 (`0` URLs externas em `public/` e `0` `mcrework.com`), `0` usos ativos de `ctx.shadowBlur` em `/play`, `npm run typecheck`, builds e `node --check` sem erros; suítes `test_p0_security.mjs` (5/5), `test_p1_assets_and_cache.mjs` (5/5) e `test_action_motion_engine.mjs` (4/4) 100% aprovadas.

---

## [v0.61.0] - 2026-11-24
### Onda P0 — Segurança Crítica, Regra #10 Reforçada (`mcrework`), Backups & Deploy Seguro via Chave SSH
* **Governança & Plano Mestre (`AGENTS.md`, `docs/HANDOFF.md`, `.gitignore`):**
  * Reforçada a **Regra #10** (`Independência Total Pós-Salvamento`): o repositório `mcrework` é apenas galeria bruta opcional no `/admin` para descoberta de **assets novos**; todo registro salvo no banco DEVE ser baixado imediatamente para `apps/server/cache/mcrework/` e servido 100% pelo servidor local em `/admin`, `/gm`, `/play` e backend (mantendo o jogo íntegro caso o `mcrework` seja excluído no futuro).
  * Adicionado `.backups/` ao `.gitignore` e registrados backups preventivos pré-P0 locais (`.backups/pre-p0-20261124-141915/`) e na VPS Azure (`/home/azureuser/backups/pre-p0-20261124-141915/` — snapshot + `pg_dump` gzip).
  * Documentado em `docs/HANDOFF.md` o Plano Mestre de Correção das 4 Ondas (**P0 → P3**).
* **Segurança de Infraestrutura & Deploy (`scripts/deploy_vps.py`, Chave SSH Ed25519):**
  * Removidos **17 scripts obsoletos** em `scripts/` que continham credenciais SSH em texto claro no Git (Regra #9.3).
  * Reescrito `scripts/deploy_vps.py` autenticando exclusivamente por chave SSH (`~/.ssh/id_ed25519`), executando backup preventivo automático antes do `git pull`, mantendo retenção de 10 backups e validando `HTTP 200` em `/admin` e `/play` sem re-executar seeds antigos nem `--force-reset`.
* **Novos Módulos de Segurança & Sub-Roteador de Combate (`@etheria/server`):**
  * `apps/server/src/security/RateLimiter.ts`: limitador em memória contra brute-force/spam no login Admin, login Play e envio no Chat.
  * `apps/server/src/security/InputSanitizer.ts`: validação estrita de nome de personagem e username contra XSS + sanitização de exceções internas Prisma/PostgreSQL.
  * `apps/server/src/security/CombatAntiCheatService.ts`: validação de `battleNonce` criptográfico, golpes mínimos, dano acumulado plausível vs HP dos monstros, tempo mínimo proporcional ao DPS da equipe e cooldown entre encontros.
  * `apps/server/src/routes/PlayCombatRouter.ts`: extração modular das rotas `/api/play/combat/*` e `/api/play/temporary-combat/*` (reduzindo `PlayRouter.ts`), exigindo posse ANTES de mutar estado no `/combat/victory`, corrigindo `characterId || 1` no `/combat/encounter` e bloqueando integralmente `/api/play/temporary-combat/*` com HTTP `403` para contas que não sejam `GM`/`ADMIN`/`DEV`.
* **Endurecimento Backend & Banco (`TemporaryCombatController.ts`, `PlayRouter.ts`, `GameChatService.ts`, `GamePlayController.ts`, `AdminAuthService.ts`, `AdminRouter.ts`, `HunterPetController.ts`, `DungeonChestService.ts`, `AdminUsersController.ts`, `index.ts`):**
  * `TemporaryCombatController.ts` emite `battleNonce` (`randomBytes(16)`) em toda instância de batalha.
  * `PlayRouter.ts`: distribuição de pontos (`distribute-stats`) atômica via `$transaction` + `updateMany` condicional; verificação de posse antes de `MapPresenceService.removePlayer` em `traverse-portal`/`unstuck`; eliminação de IDOR no `GET /api/play/chat/messages` (ignorando `guildId`/`factionId`/`teamId` da query string).
  * `GameChatService.ts`: cabeçalho completo Regra #1 e correção de bug de tipo em `teamId` (string UUID da party).
  * `GamePlayController.ts`: validação anti-XSS no `createCharacter` e restrição do endpoint `toggle-reborn` direto a `GM`/`ADMIN`/`DEV`.
  * `AdminAuthService.ts` & `AdminUsersController.ts`: comparação constante SHA-256 + `timingSafeEqual` nas credenciais `.env` locais e modo **fail-closed (`NONE`)** para permissões ausentes de `ADMIN`.
  * `AdminRouter.ts`, `HunterPetController.ts` & `DungeonChestService.ts`: proteção RBAC (`enforceTablePermission`) adicionada nas rotas de custos do Caçador (`MONSTERS`) e Baús de Dungeon (`MAPS`); limite de JSON aumentado para 15 MB apenas em rotas de mapa/upload.
  * `apps/server/src/index.ts`: limite JSON global reduzido de 25 MB para **1 MB**, adicionados headers de segurança (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), correção de path traversal com `path.sep`, remoção de CORS `*` wildcard em assets e sanitização de erros HTTP 500.
* **Endurecimento Frontend & Mitigação Stored XSS (`/play` e `/admin`):**
  * `PlaySecurityUtils.js` (`EtheriaSanitizer.escapeHtml`), escape HTML aplicado em `PlayLobbyController.js` (ocultando também botão Reborn para `PLAYER`), `PlayPartyController.js`, `PlayGmController.js`, `AdminAuth.js` e `AdminUsersTab.js` (substituindo interpolação insegura em `onclick` por `populateUserFormById`), além de correção de `containerMap`/`mounts` morto em `AdminAuth.js`.
  * `ActionCombatArena.js`: contabiliza dano e golpes reais em `dealDamageToUnit` e envia `{ battleId, battleNonce, totalDamageDealt, hitsCount }` para `/api/play/combat/victory`.
* **Qualidade & Verificações (`tests/test_p0_security.mjs`):**
  * `0` arquivos `>= 1.000` linhas (Regra #7), `0` ocorrências de senha em scripts, `npm run typecheck` e builds sem erros, suíte `test_p0_security.mjs` e `test_action_motion_engine.mjs` 100% aprovadas.

---

## [v0.60.0] - 2026-11-24
### Aba "Configuração de Monstros" (`monster_global_configs`) no `/admin` & Sorteio Justo Rank-First nos Mapas
* **Nova Tabela e Serviço Centralizado (`schema.prisma`, `SnapshotManager.ts`, `MonsterGlobalConfigService.ts`, `AdminRouter.ts`, `index.ts`):**
  * Criada a tabela `monster_global_configs` (`code = 'GLOBAL'`) com cache em memória sincronizado e backup automático em `lowcode.snapshot.json`.
  * Rotas `/admin`: `GET /api/admin/monster-config`, `PUT /api/admin/monster-config` e `POST /api/admin/monster-config/reset`.
* **Integração Total no Motor Procedural de Combate, Encontros e Dungeons (`MonsterCombatBuilder.ts`, `TemporaryCombatController.ts`, `DungeonService.ts`, `CombatUtilityHelper.ts`):**
  * Todos os parâmetros de monstros passam a ser lidos da Configuração Global: multiplicadores por Rank (`F..SS`: HP/MP, ATQ/Cura, DEF/MDEF, Crítico, Precisão, Peso de Spawn, XP e Ouro), Hierarquia (`Comum`, `Líder`, `Boss`: atributos, escala, rolagens de drop, XP, Ouro, chance de spawn, limite de Líderes e bloqueio por Boss), variação/escalonamento de nível, quantidade por encontro (solo e por aliado), penalidades de nível do mapa e modificadores específicos de Dungeons.
* **Correção no Sorteio de Spawn dos Mapas & Dungeons (Sorteio em 2 Etapas / Rank-First):**
  * Novo método `MonsterCombatBuilder.pickWeightedMonsterTemplate()` agrupa os monstros elegíveis por Rank (`F..SS`) e sorteia **primeiro o Rank** pelo seu `spawnWeight` único, sorteando só depois um template dentro do Rank escolhido — garantindo que colocar mais monstros raros em um mapa **não** aumente a chance desse Rank nascer.
* **Nova Aba no `/admin` (`AdminMonsterConfigTab.js`, `admin/index.html`, `AdminAuth.js`, `admin.js`):**
  * Adicionada a aba **`⚙️ Config. Monstros`** no painel `/admin` com edição completa de todos os parâmetros, cálculo em tempo real da chance `%` de cada Rank e botão de restauração de padrões (`?v=20261124_mcfg1`).
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (Regra #7), teste estatístico (20.000 amostras) comprovando sorteio Rank-First justo, `node --check`, `prisma generate` e builds TypeScript com 0 erros.

---

## [v0.59.1] - 2026-11-24
### Regra #12 — Guarda de Contexto do Chat (Parada Imediata em Pedidos Fora de Escopo)
* **Adicionada Regra #12 (`AGENTS.md`, `.gemini/rules/AGENTS.md`, `.gemini/rules/chat_scope_guard.md`, `C:\Users\Dell\.gemini\config\rules\chat_scope_guard.md` & `docs/HANDOFF.md`):**
  * Sempre que o usuário solicitar algo que não tenha relação com este chat/projeto, a IA deve interromper imediatamente o processamento e avisar: *"vc tem certeza que etá no chat correto?"*.

---

## [v0.59.0] - 2026-11-24
### Novas Malhas de Edição de Mapas: Construção (`BUILDING`) & Plantação (`PLANTATION`)
* **Banco de Dados & Snapshot (`schema.prisma`, `SnapshotManager.ts`):**
  * Adicionados os campos `buildingMeshJson` (`building_mesh_json`) e `plantationMeshJson` (`plantation_mesh_json`) ao modelo `GameMap` (`maps`), com persistência e restauração completas em snapshots.
* **Backend (`AdminMapsController.ts`, `GamePlayController.ts`):**
  * Suporte completo a leitura/gravação das malhas `buildingMeshJson` e `plantationMeshJson` no CRUD de mapas e envio no payload de carregamento de mapa em `/play` (`/api/play/map/:mapId`).
* **Editor Visual de Mapas `/admin` (`admin/index.html`, `admin.js`, `AdminCanvasEditor.js`, `AdminLayersDrawer.js`):**
  * Adicionadas ferramentas na barra superior (**`🏗️ +Construção`** / `➕ Nova Const.` e **`🌾 +Plantação`** / `➕ Nova Plant.`) com polígonos desenhados em **âmbar (`#f59e0b`)** e **verde (`#22c55e`)**, seções próprias na Gaveta de Camadas, contadores nos cards de mapas e suporte completo a edição de vértices e Undo/Redo (refatoração via `POLY_META` mantendo `< 1.000` linhas).
* **Runtime & Lógica das Malhas no `/play` (`ClientPolygonMesh.js`, `play.js`, `PortalTravelController.js`, `play/index.html`):**
  * **Malha de Construção (`BUILDING`):** comporta-se como **colisão** (bloqueio + recálculo automático da grade A* `initNavGrid` em `setOccupiedBuildings`) somente quando o polígono contiver construção ocupada (`hasBuilding` ou em `occupiedBuildingIds`); quando vazia, permite **livre passeio**.
  * **Malha de Plantação (`PLANTATION`):** comporta-se como **sobreposição** (opacidade + `getIntersectingOverlapPolygons` via `setOccupiedPlantations` / `hasPlantation`) somente quando houver plantação; quando vazia, permite **passeio livre sem sobreposição**.
  * Adicionada renderização das novas malhas no debug visual GM em `play.js` e atualizados os cache-busters `?v=20261124_mesh1`.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (Regra #7), testes unitários em `ClientPolygonMesh` validando estados vazio e ocupado, `node --check`, `prisma generate` e builds TypeScript com 0 erros, deploy na VPS verificado com HTTP 200.

---

## [v0.58.3] - 2026-11-24
### Remoção Definitiva da Tabela Obsoleta `flying_mount_templates` ("Montarias Voadoras") & Centralização Total na Tabela de Equipamentos
* **Remoção Completa do Modelo, Controlador, Rotas e Aba `/admin`:**
  * Removidos `model FlyingMountTemplate` (`flying_mount_templates`) de `packages/database/prisma/schema.prisma`, `SnapshotManager.ts` e `lowcode.snapshot.json`, além do `DROP TABLE` da tabela obsoleta e limpeza de chaves `flying_mount.*` no PostgreSQL da VPS.
  * Excluídos `apps/server/src/controllers/AdminFlyingMountsController.ts` e `apps/server/public/admin/js/AdminFlyingMountsTab.js`.
  * Removidas todas as referências e rotas obsoletas (`/api/admin/flying-mounts`, `/api/admin/mcrework/mounts`) em `apps/server/src/index.ts`, `AdminRouter.ts`, `AssetMirrorService.ts`, `CharacterEquipmentService.ts`, `MapPresenceService.ts`, `AdminAuth.js`, `AdminExperienceTab.js`, `admin.js` e `apps/server/public/admin/index.html`.
* **Centralização 100% na Tabela de Equipamentos (`item_templates`, slot `FLYING_MOUNT`):**
  * `AdminEquipmentsController.getMcreworkVisualModelsCatalog()` passa a ler os modelos de asas e montarias diretamente dos catálogos `mcrework` (`wings/catalog.json` + `mounts/catalog.json`), sem dependência da tabela removida.
  * Em `AdminEquipmentsTab.js`, ao selecionar o slot `FLYING_MOUNT`, todos os campos de combate fora dos 6 permitidos (`MAX_HP`, `MAX_MP`, `PHYS_ATK`, `MAG_ATK`, `PHYS_DEF`, `MAG_DEF`) são desabilitados e zerados automaticamente, alinhado à sanitização do backend.
  * Atualizados os cache-busters `?v=20261124_rmmount1` em `apps/server/public/admin/index.html`.
* **Governança e Cumprimento Estrito de Regras:**
  * Zero referências residuais à tabela `flying_mount_templates`, todos os arquivos < 1.000 linhas (Regra #7), `prisma generate`, `node --check` e builds TypeScript com 0 erros, deploy na VPS verificado com HTTP 200.

---

## [v0.58.2] - 2026-11-24
### Restrição Estrita de Atributos em Montarias Voadoras e Conjuntos de Equipamentos (Apenas HP, MP, ATQ/DEF Fís/Mág)
* **Sanitização Completa de Banco, Seeds e Snapshot (`sanitize_mounts_and_sets_stats.ts`, `equipment_sets_definitions.json`, `build_level60_data.mjs`, `build_level70_data.mjs`, `build_level70_batch2_data.mjs`, `lowcode.snapshot.json`, `deploy_vps.py`):**
  * Removidos todos os bônus de atributos fora do conjunto permitido (**`MAX_HP`**, **`MAX_MP`**, **`PHYS_ATK`**, **`MAG_ATK`**, **`PHYS_DEF`**, **`MAG_DEF`**) de **todas as Montarias Voadoras** (`flying_mount_templates` — limpando `baseAttributesJson` e atributos extras como `BATTLE_MOVE_SPEED`, `ATTACK_SPEED`, `PHYS_EVASION`, `MAG_EVASION`, `MAG_ACCURACY`) e de **todos os 81 Conjuntos de Equipamentos** (`equipment_sets` — removendo `BATTLE_MOVE_SPEED`, `CRIT_RATE`, `CRIT_DMG`, `ATTACK_SPEED`, `HEAL_POWER`, `PHYS_PEN`, `MAG_PEN`, `HP_REGEN`, `MP_REGEN`, `ATTACK_RANGE`, `PHYS_EVASION`).
* **Blindagem no Backend & Combate (`AdminFlyingMountsController.ts`, `AdminEquipmentSetsController.ts`, `AdminEquipmentsController.ts`, `CharacterEquipmentService.ts`, `TemporaryCombatController.ts`):**
  * Criação/atualização de Montarias Voadoras, itens de slot `FLYING_MOUNT` e Conjuntos de Equipamentos agora sanitizam automaticamente os JSONs para aceitar somente os 6 atributos permitidos (e normalizar eventuais chaves legadas `PDEF/MDEF` para `PHYS_DEF/MAG_DEF`).
  * Runtime de combate (`TemporaryCombatController` e `CharacterEquipmentService`) também filtra bônus de conjuntos para os 6 atributos centrais.
* **Limpeza dos Formulários no `/admin` (`AdminFlyingMountsTab.js`, `AdminEquipmentSetsTab.js`, `apps/server/public/admin/index.html`):**
  * Removidos os campos de atributos base e atributos secundários das telas de cadastro/edição de Montarias Voadoras e Conjuntos de Equipamentos, exibindo apenas os 6 atributos permitidos.
  * Atualizados os cache-busters `?v=20261124_ms1` no `/admin`.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (Regra #7), `node --check` e builds TypeScript com 0 erros, deploy na VPS Azure + validação pós-migração com 0 registros irregulares.

---

## [v0.58.1] - 2026-11-24
### Teto Máximo de Velocidade em Batalha (`185 px/s`) & Sincronização da Ficha de Atributos (`/play`)
* **Teto Saudável Global de Velocidade em Batalha (`MAX_BATTLE_MOVE_SPEED = 185`):**
  * **Backend (`TemporaryCombatController.ts`, `CharacterPetService.ts`, `MonsterCombatBuilder.ts`):** Aplicado o limite máximo de **`185`** (piso `60` para jogadores/pets, `40` para monstros) no cálculo de `battleMoveSpeed` em combate, evitando que personagens em níveis altos (ex.: Barda Lv 100 com AGI elevada + equipamentos + conjuntos) ou monstros/pets atinjam velocidades irreais na arena.
  * **Arena Action 2.5D (`ActionCombatArena.js`, `ArenaPhysicsSolver.js`, `ArenaUnitAiController.js`):** Aplicado o teto de **`185`** tanto no spawn das unidades quanto no tick de física/IA **após** multiplicadores de buffs de status (`BATTLE_MOVE_SPEED_PCT` e `SPEED_PCT`, ex.: *Ária da Bravura*, *Passo das Sombras*, *Instinto de Falcão*, *Fúria de Batalha*), preservando penalidades de lentidão (`SLOW`) e garantindo que nenhuma unidade ultrapasse `185 px/s`.
* **Fidelidade na Ficha de Atributos do Personagem (`PlayGmController.js` & `index.html`):**
  * A linha `BATTLE_MOVE_SPEED` (*Velocidade em Batalha*) da ficha de atributos agora calcula exatamente a mesma fórmula do combate (`base da classe + AGI × ratio + equipamentos/conjuntos`), aplicando o teto de **`185`** e exibindo o indicador `(Máx. 185)` quando o personagem atingir o limite.
  * Atualizados os cache-busters `?v=20261124_spd1` em `apps/server/public/play/index.html`.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (Regra #7), `node --check` e builds TypeScript com 0 erros, deploy na VPS Azure verificado com HTTP 200.

---

## [v0.58.0] - 2026-11-24
### Modal Minimalista Mobile da Caçadora (4 Abas + Correções) & Calibração 2.5D (Z/Chão, Protótipos e Montarias) no `/admin`
* **Redesign Minimalista & Correção de Bugs no Modal da Caçadora (`PlayHunterController.js`, `HunterPetController.ts`, `PlayQuestsController.js`):**
  * Modal unificado da Caçadora com visual limpo e confortável no mobile, contendo **4 seções discretas no topo**: **`Quests`** (exibe missões ativas/disponíveis/etapas com badge numérico e abre automaticamente quando houver quest pendente), **`Criar`** (invocação de companheiros por essências), **`Vender`** (reciclagem de companheiros por essências) e **`Upgrade`** (estrutura pronta para futura evolução de companheiros).
  * Corrigidos os bugs na criação e venda de pets: `selectRace()` agora atualiza imediatamente o saldo de essências exigido; `hunter-bootstrap` passou a retornar `petsPayload` completo (corrigindo lista vazia na aba Vender); criação e venda sincronizam `petsPayload`, `equippedPets` na HUD e inventário sem reabilitar indevidamente o botão quando faltar essência.
* **Correções & Controles Mobile-First de Distância ao Chão (Z) em Baús, Asas e Montarias (`/admin` & `/play`):**
  * **Correção do Preview de Personagem Protótipo (`AdminEquipmentVisualPreview.js`, `AdminDungeonChestsTab.js`, `AdminFlyingMountsTab.js`):** Substituída a chamada quebrada `/api/admin/classes` (404) e `app.mapsList` pela fonte oficial `/api/admin/maps/bootstrap` (`app.classTemplates` e `app.savedMaps`), adicionando seletor de classe protótipo e mapa real em todos os 3 palcos 2.5D.
  * **Correção do Preview de Montaria Voadora ao Selecionar na Lista (`AdminFlyingMountsController.ts`, `AdminFlyingMountsTab.js`, `AdminEquipmentsController.ts`, `AdminEquipmentVisualPreview.js`):** Corrigido `getMcreworkMountsGallery()` para incluir `mcreworkMountKey` e `suggestedName`, adicionado carregamento de todas as 20 montarias do catálogo `mcrework` no seletor de equipamentos `FLYING_MOUNT` e implementado `renderNow()` com atualização instantânea do sprite selecionado.
  * **Controle de Distância ao Chão (`Z` / `groundOffsetY`) & Botões Mobile-Friendly (`AdminEquipmentModalDom.js`, `AdminEquipmentsTab.js`, `AdminFlyingMountsTab.js`, `AdminDungeonChestsTab.js`, `CharacterEquipmentService.ts`, `PlayFlightAndWingsController.js`):** Adicionados sliders + botões táteis (`⬆ -5`, `-1`, `+1`, `+5 ⬇`, `↩0`), linha guia horizontal de solo (`Z = 0`) e persistência completa de `groundOffsetY` em Asas, Montarias Voadoras e Baús de Dungeon com fidelidade 1:1 entre `/admin` e `/play`.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (Regra #7), `node --check` e builds TypeScript com 0 erros, deploy na VPS Azure verificado com HTTP 200.

---

## [v0.57.2] - 2026-11-24
### Ícones Originais no Preview de Recompensas das Quests & Correção dos Previews de Companheiros na Caçadora
* **Preview de Recompensas com Ícones Originais (`QuestProgressService.ts`, `PlayQuestsController.js` & `PlayQuestStepModal.js`):**
  * `QuestProgressService.getCharacterQuestState` agora consulta `mcreworkIconKey` e `rarityTier` de `ItemTemplate`, resolvendo via `CharacterInventoryService.resolveIconUrl` e enviando `rewardItemsPreview[]` e `rewardItemIconUrl` nas recompensas das quests e `stepGrantItemsPreview[]` nas etapas `GRANT_AND_EQUIP` (Armeiro e Joalheira).
  * `renderRewardsSummaryHtml` e os modais de etapa / Diário de Quests / Metas de Caça passaram a exibir sempre o **ícone original do item** com moldura colorida conforme a raridade e badge de quantidade, além do ícone oficial de Ouro (`/play/assets/hud/gold_coin_icon.png`).
* **Correção das Imagens dos Companheiros na Caçadora (`QuestStepActionService.ts`, `HunterPetController.ts`, `AssetMirrorService.ts`, `PlayQuestStepModal.js` & `PlayHunterController.js`):**
  * Corrigido o formato de miniatura de monstros/pets de `thumb.png` (404 no repositório de assets) para o formato oficial **`thumb.webp`**, garantindo carregamento perfeito tanto no seletor inicial de 2 companheiros Rank F quanto no Santuário do Caçador.
  * Alinhado `HunterPetController` à Arquitetura Sagrada de Assets (servindo miniaturas exclusivamente do cache local `/api/assets/mcrework/...` em vez de domínio externo) e corrigido `AssetMirrorService` para espelhar `thumb.webp` no disco da VPS.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (Regra #7), build TypeScript com 0 erros e verificação de carregamento real das miniaturas na VPS.

---

## [v0.57.1] - 2026-11-24
### Menu Inferior Mobile-First, Remoção do Checklist Flutuante e Recolher Tudo nas Metas de Caça
* **Remoção do Widget Flutuante de Missão (`PlayQuestStepModal.js` & `PlayQuestsController.js`):**
  * Removido completamente o painel flutuante `#questChecklistHudWidget` da tela de exploração, mantendo o mapa 2.5D limpo e desobstruído.
  * Todo o status da missão atual, barra de progresso e checklist sequencial (`[X]` / `[▶]` / `[ ]`, contagem de equipamentos equipados e atalhos rápidos para Mochila / Treino no Véu) foi centralizado exclusivamente dentro do Modal de Quests (`#questLogModal`) no menu inferior.
* **Redesign Mobile-First do Menu Inferior (`PlayHudController.js`, `play_quests_and_menu.css` & `play_hud.css`):**
  * Visual remodelado para máximo conforto visual e ergonomia no celular: vidro fosco escuro translúcido (`backdrop-filter: blur(12px)`), borda dourada suave de baixa fadiga visual, suporte a `env(safe-area-inset-bottom)` (barras de gestos Android/iOS), grade responsiva em 6 colunas com ícones nítidos + rótulos legíveis (`Loja`, `Pets`, `Herói`, `Mochila`, `Quests`, `Eventos`) e badge numérico de missões prontas (`#hudBottomQuestsBadge`) diretamente sobre o botão `Quests`.
* **Metas de Caça com Concluídas no Topo e "Recolher Tudo" (`QuestStepActionService.ts` & `PlayQuestsController.js`):**
  * Nova ordenação automática na aba `Metas de Caça`: missões concluídas prontas para recolher (`READY_TO_TURN_IN`) aparecem sempre no topo, seguidas pelas em andamento ordenadas por porcentagem de progresso decrescente.
  * Criado endpoint autoritário `POST /api/play/characters/:charId/quests/claim-all-meta` e botão **`🎁 Recolher Tudo`** na barra superior das Metas de Caça, recolhendo em lote todas as metas concluídas (incluindo estágios encadeados já atingidos), consolidando EXP, Ouro, Pontos de Atributo, Level Up VFX e validação de espaço na mochila.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (`PlayRouter.ts`: 995, `play/index.html`: 984, `PlayHudController.js`: 946, `PlayQuestsController.js`: 874, `play_hud.css`: 824, `QuestStepActionService.ts`: 634, `PlayQuestStepModal.js`: 472, `play_quests_and_menu.css`: 380 — Regra #7).
  * Build TypeScript e `node --check` validados com 0 erros; deploy na VPS Azure (`40-65-63-193.sslip.io`) verificado com HTTP 200.

---

## [v0.57.0] - 2026-11-23
### Coeficientes Dinâmicos de XP/Ouro em Quests, Checklist Sequencial Comandado e Capítulo 1: O Chamado da Curadoria (Vila Izumo)
* **Coeficientes de XP e Ouro (`expCoefficient` / `goldCoefficient`) & Escalada Dinâmica por Faixa de Nível:**
  * Adicionadas as colunas `exp_coefficient` (padrão `1.0`) e `gold_coefficient` (padrão `1.0`) em `QuestTemplate` (`packages/database/prisma/schema.prisma`), aplicadas dinamicamente pelo servidor autoritário (`QuestStepActionService.resolveEffectiveRewards`) sobre todas as recompensas de XP e Ouro das quests e de suas etapas intermediárias.
  * Adicionado suporte ao modo de XP `LEVEL_RANGE_PCT` lendo diretamente `level_experience_templates` em tempo real (Nível 1 → Nível 10 = `1.890.000` XP), garantindo que qualquer ajuste futuro na tabela de XP escale automaticamente todas as missões sem edição manual quest a quest.
  * Criada barra de atualização em lote de Coeficientes (`POST /api/admin/quest-templates/coefficients`) e editor completo por quest e por etapa no estúdio `/admin` (`AdminQuestStepsEditor.js`, `AdminQuestsTab.js`, `AdminRouter.ts`).
* **Motor de Checklist Sequencial Comandado e Modais Interativos por Etapa (`QuestStepActionService.ts`, `QuestProgressService.ts`, `PlayQuestStepModal.js`):**
  * Quests principais agora suportam `sequentialObjectives: true`, botões personalizados de Aceite/Entrega (`acceptButtonLabelPtBr`, `turnInButtonLabelPtBr`), modais dedicados com texto de lore e botão próprio em cada NPC da cadeia (`stepActionType`: `DIALOGUE`, `GRANT_AND_EQUIP`, `CHOOSE_PETS`, `QUEST_BATTLE`) e distribuição progressiva de XP por etapa (`stepExpSharePct`).
  * **Validação Obrigatória de Equipamento (`GRANT_AND_EQUIP`):** Entrega os itens na mochila (validando slots livres) e sincroniza automaticamente ao equipar cada peça via `POST /api/play/characters/:charId/equipment/equip` (`syncEquipObjectivesForCharacter`), só marcando `[X]` quando 100% das peças obrigatórias estiverem equipadas.
  * **Seletor de Companheiros Iniciais (`CHOOSE_PETS`):** Modal dedicado (`GET /api/play/characters/:charId/quests/starter-pets` e `POST /api/play/characters/:charId/quests/:questId/confirm-step`) permitindo ao jogador escolher 2 Companheiros de Vínculo distintos de Rank F entre os 9 monstros domáveis disponíveis.
  * **Widget HUD de Checklist na Tela (`#questChecklistHudWidget`):** Exibe o progresso em tempo real `[X]` / `[ ]` da quest comandada na interface `/play`, além de direcionar o marcador sobre a cabeça do NPC exato da etapa ativa.
* **Reconstrução No-Code das Quests Narrativas e NPCs da Vila Izumo + Pantanal das Nuvens:**
  * Removidas as 5 quests narrativas antigas (`#30`–`#34`), preservando intactas todas as **104 Meta Quests (`META`)** no banco de dados.
  * Atualizados os 6 NPCs da Vila Izumo (`#1 Receptora Lin`, `#2 Sábio de Izumo`, `#3 Armeiro [ARMORER]`, `#4 Caçadora [HUNTER]`, `#5 Joalheira`, `#6 Treinador`) e posicionado **`#36 Vigia Kael`** (`npc_kael`) no Mapa 2 (`Pantanal das Nuvens`) em ponto livre de colisão próximo ao Portal #1.
  * Criado **Capítulo 1: O Chamado da Curadoria** (`#2273`, `q_cap1_izumo`) na íntegra: Receptora Lin → Sábio de Izumo (`8%`) → Armeiro com 8 peças do Conjunto do Aprendiz (`#45–#50, #55–#56`, `14%`) → Joalheira com 4 joias do Aprendiz (`#51–#54`, `17%`) → Caçadora com 2 Companheiros Rank F distintos (`18%`) → Treinador com luta no Véu contra 5x Duende Ladrão Lv 1 (`22%`) → Retorno à Receptora Lin (`21%`, `1.000` Ouro e Item `#4136 • Iniciado da Bruma`), somando exatamente `100%` do Nível 1 ao Nível 10 (`1.890.000` XP em `1.0x`).
  * Criada ponte para o **Capítulo 2: Apresentação ao Vigia Kael** (`#2274`, `q_cap2_kael_intro`) vinculada ao Vigia Kael no Mapa 2 com pré-requisito `#2273`.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos de código rigorosamente abaixo de 1.000 linhas (`PlayRouter.ts`: 995, `play/index.html`: 983, `AdminQuestsTab.js`: 976, `QuestProgressService.ts`: 873, `admin/index.html`: 873, `PlayQuestsController.js`: 747, `AdminRouter.ts`: 743, `AdminQuestsController.ts`: 691, `PlayBagController.js`: 688, `QuestStepActionService.ts`: 534, `PlayQuestStepModal.js`: 478, `AdminQuestStepsEditor.js`: 261 — Regra #7).
  * Build TypeScript validado com 0 erros nos 3 pacotes (`shared`, `database`, `server`), banco e snapshot sincronizados na VPS Azure (`40-65-63-193.sslip.io`, HTTP 200 em `/admin` e `/play`).

---

## [v0.56.0] - 2026-11-16
### Cinemática de Vitória, Derrota e Level Up com Transição Suave e Zero Emojis
* **Novo Controlador de Efeitos Especiais de Level Up (`LevelUpVfxController.js`):**
  * **Efeito Visual no Mapa de Exploração:** Em vez de modais intrusivos que interrompiam a jogabilidade, o Level Up agora manifesta-se diretamente no mundo 2.5D ao redor do herói por meio de uma aura sagrada no piso com anéis rúnicos rotativos, ondas de luz celestiais concêntricas ascendentes e 32 partículas/feixes estelares desenhados via texturas offscreen (60+ FPS sem `shadowBlur`).
  * **Tipografia Flutuante Heróica:** Banner rúnico flutuante translúcido (`✦ LEVEL UP! ✦ Nível X (+5 Pontos)`) com curvas cúbicas suaves de subida e dissipação elegante por 2.8s.
  * **Áudio Procedural Sagrado:** Síntese em tempo real de arpejo celestial límpido via Web Audio API (C5 -> E5 -> G5 -> C6).
  * **Pulso Dourado na HUD:** Efeito de pulsação dourada sincronizado no badge de nível do jogador no topo-esquerdo (`PlayHudController.pulseLevelBadge`).
  * **Isolamento e Encadeamento de Telas:** O efeito de Level Up é enfileirado (`pendingLevelUp`) durante o confronto e só é disparado no mapa após o fechamento da tela de vitória e dissolução da arena, garantindo que as interfaces nunca se sobreponham.
* **Novo Orquestrador de Desfecho de Combate (`CombatOutcomeController.js` e `play_combat_outcome.css`):**
  * **Substituição do Modal Genérico:** Eliminado o banner antigo com textos brutos e emojis. Implementado card cinematográfico em Glassmorphism com bordas douradas (vitória) ou carmesins (derrota).
  * **Brasões Artísticos Oficiais (Zero Emojis):** Criados brasões épicos dedicados de alta fidelidade:
    * `victory_crest.png`: Brasão dourado com asas angelicais, espadas rúnicas cruzadas, láureas e estrela radiante.
    * `defeat_crest.png`: Brasão sombrio de obsidiana partida com runas carmesins pulsantes e névoa abissal.
  * **Recompensas e Contadores Fluidos:** Barra animada de preenchimento de EXP com ícone de cristal arcano (`crystal_gem_icon.png`), tag de moedas de ouro cunhadas (`gold_coin_icon.png`), pílulas estilizadas para drops de tesouros e barra de timer automático (7s).
  * **Transição Suave de Derrota e Teleporte ao Santuário:** Ao sofrer derrota, o sistema executa fade out suave da arena, cobre a tela com névoa dimensional escura (`#respawnFadeOverlay`), comunica-se com `/api/play/characters/:id/respawn`, carrega o mapa da cidade mais próxima e materializa o herói no santuário com feixe de luz sagrada e dissipação da escuridão.
  * **Responsividade Multi-Plataforma:** Layouts específicos para Mobile Vertical (Portrait), Mobile Horizontal (Landscape de 2 colunas lado a lado) e Desktop.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os 7 arquivos de código rigorosamente abaixo de 1.000 linhas (`ActionCombatArena.js`: 993, `play.js`: 981, `index.html`: 966, `PlayHudController.js`: 959, `CombatOutcomeController.js`: 342, `LevelUpVfxController.js`: 271, `play_combat_outcome.css`: 410 - Regra #7).
  * Build TypeScript validado sem erros nos 3 pacotes (`shared`, `database`, `server`).

---

## [v0.55.0] - 2026-11-16
### Arquitetura de Alto Desempenho e Otimização Mobile 60+ FPS Estáveis (/play)
* **Eliminação de Passes de Blur Pesados no Canvas 2D (`ActionVfxRenderer.js` e `play.js`):**
  * **Texturas Bioluminescentes em Offscreen Canvas:** Criado gerador `createParticleGlowTexture()` que pré-compila texturas suaves de halo (32x32px) para os 3 tipos de esporos do Véu (`ash`, `cyan`, `crimson`). A renderização em tempo real foi substituída de `ctx.shadowBlur = 4` e `ctx.arc()` para `ctx.drawImage()`, reduzindo o tempo de desenho de 160 partículas de 12ms para menos de 0.2ms por frame na GPU Mali-G615.
  * **Ponta de Tentáculos e Relâmpagos em Dupla Camada:** Substituído `shadowBlur` nas pontas das raízes abissais e nas descargas elétricas por desenho concêntrico de duas camadas (halo translúcido largo + núcleo nítido incandescente), mantendo fidelidade estética idêntica com zero impacto na GPU.
  * **Remoção de Filtros e Sombras em Sprites de Boss/Leader:** Removido `ctx.filter` (`saturate/contrast`) e `shadowBlur` nos sprites de monstros especiais em `play.js`, mantendo o visual diferenciado por meio da aura elíptica vetorial concêntrica no piso da arena.
* **Delegação da Vinheta Fullscreen ao Compositor CSS Nativo da GPU (`index.html` e `play_hud.css`):**
  * Substituído o preenchimento de tela inteira `ctx.createRadialGradient` no Canvas (que repintava ~3.3 milhões de pixels em telas 1.5K a cada frame) pelo elemento HTML `<div id="veilVignetteOverlay"></div>` acelerado por hardware (`transform: translateZ(0)` e `pointer-events: none`).
  * O efeito agora roda no Compositor nativo do sistema operacional (SurfaceFlinger no Android) com custo computacional nulo para a thread do jogo.
* **Trava Estrita de 60 FPS no Loop Principal (`play.js`):**
  * Implementado controle de frame interval (`if (elapsed < 15.5) return;`) no `gameLoop`.
  * Em celulares modernos com telas de 90Hz ou 120Hz (como o Xiaomi Redmi Note 14 Pro), impede que o `requestAnimationFrame` dispare a 120 FPS em resolução 1.5K, dobrando o orçamento de tempo por frame (de 8.3ms para 16.6ms), prevenindo aquecimento excessivo e garantindo 60 FPS cravados sem quedas.
* **Alocação Zero (Zero-Alloc) e Object Pooling na Ordenação 2.5D (`play.js`, `ActionCombatArena.js`, `PlayMapPresenceController.js`):**
  * Substituída a criação contínua de novos arrays e objetos literais `{ type, y, data }` a cada frame por um pool estático reutilizável (`_renderPool` e `_renderQueue.pushItem`).
  * Elimina mais de 10.000 alocações por segundo na heap do V8, erradicando pausas de Garbage Collector (micro-stutters) tanto na exploração quanto no combate instanciado.
* **Documentação Permanente de Performance (`docs/PERFORMANCE_STANDARDS.md`):**
  * Criado guia permanente contendo as 5 Diretrizes de Ouro de Performance do Client, especificações de hardware de teste e checklist obrigatório para novos desenvolvimentos e efeitos gráficos.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos de código rigorosamente abaixo de 1.000 linhas (`play.js`: 974, `ActionCombatArena.js`: 994, `ActionVfxRenderer.js`: 802, `index.html`: 978, `play_hud.css`: 877, `PlayMapPresenceController.js`: 245 - Regra #7).
  * Build TypeScript validado sem erros nos 3 pacotes (`shared`, `database`, `server`).

---

## [v0.54.2] - 2026-11-16
### Padronização Visual: Retratos de Perfil (Busto / Avatar) na Seleção de Heróis Existentes
* **Alinhamento dos Retratos de Personagens no Lobby (`PlayLobbyController.js`):**
  * Corrigida a renderização na lista de heróis existentes (`renderHeroesList`) para utilizar prioritariamente a arte de perfil em busto / retrato de anime (`/play/assets/hud/avatars/${c.classCode}.png`), idêntica à já utilizada com sucesso na tela de criação de personagens.
  * Substituído o uso indevido da miniatura de corpo inteiro do sprite sheet (`thumbUrl`), conferindo um padrão visual homogêneo, nítido e esteticamente polido a todos os cards do Lobby.
* **Governança e Cumprimento Estrito de Regras:**
  * `PlayLobbyController.js` mantido em 401 linhas (< 1.000 linhas, Regra #7).
  * Build TypeScript validado com 0 erros.

---

## [v0.54.1] - 2026-11-16
### Remoção de Botões e Menções ao Studio Low-Code na Interface do Client (/play)
* **Remoção de Elementos de Interface do Studio na Rota `/play` (`index.html`):**
  * **Tela de Login:** Removido o link/botão `🛠️ Studio Low-Code` do rodapé do card de autenticação, preservando estritamente a identidade de jogo standalone e o indicador da versão do cliente.
  * **Barra Superior do Lobby de Heróis:** Removido o botão de atalho `🛠️ Studio`, mantendo apenas o controle de sessão `Sair` de forma limpa e segura.
  * **Barra Superior da HUD In-Game (`header.world-top-nav`):** Removido o botão `🛠️ /admin`, impedindo o escape acidental de jogadores para a área administrativa.
* **Refinamento de Textos de Lore (`PlayLobbyController.js`):**
  * Atualizada a notificação de visual Reborn indisponível para `"ℹ️ A forma Reborn desta classe ainda está sendo forjada nos santuários de Etheria. Em breve novos visuais alternativos estarão disponíveis!"`, eliminando qualquer menção ao Studio e preservando a imersão.
* **Governança e Cumprimento Estrito de Regras:**
  * `index.html` reduzido para 976 linhas e `PlayLobbyController.js` mantido em 399 linhas (< 1.000 linhas, Regra #7).
  * Build TypeScript validado sem erros nos 3 pacotes.

---

## [v0.54.0] - 2026-11-16
### Interface Cinematográfica de Login e Lobby de Heróis na rota /play
* **Nova Tela de Login Cinematográfica (`apps/server/public/play/css/play_lobby.css`):**
  * Fundo imersivo com wallpaper épico em tela cheia (`login_bg_etheria.jpg`), vinheta radial sombria e efeito Glassmorphism de alta fidelidade.
  * Card centralizado com `backdrop-filter: blur(20px)`, bordas douradas arcanas, badge *✦ ACESSO AO REINO ✦*, tipografia heroica e campos de entrada estilizados com ícones (`🛡️ Usuário` e `🔑 Senha`).
  * Botão de entrada com gradiente dourado/âmbar e brilho de alta intensidade ("⚔️ Entrar no Mundo").
  * Botão posicionado de auto-cadastro ("✨ Criar Nova Conta (Cadastro)") integrado com modal explicativo e amigável sobre o período de testes e a liberação de auto-registro na próxima fase beta.
  * Rodapé discreto com indicador da versão `v0.54.0` e atalho para o Studio Low-Code (`/admin`).
* **Novo Lobby Cinematográfico de Seleção, Edição, Exclusão e Criação de Heróis:**
  * Fundo temático com wallpaper do Santuário dos Heróis (`lobby_bg_etheria.jpg`) e barra superior translúcida com badge do usuário e atalhos rápidos.
  * Sistema de navegação por abas responsivas ("🧙 Meus Heróis" e "➕ Criar Herói"), eliminando rolagens infinitas em smartphones.
  * **Visualização Enriquecida para Heróis Existentes:**
    * Card de herói estilo MMORPG com retrato circular ornamentado, badge flutuante do elemento primordial (`🔥 Fogo`, `💧 Água`, `🌿 Terra`, `🌪️ Ar`, `⚪ Neutro`), tag `🌟 REBORN` (para personagens Reborn), nível, classe e raça.
    * Barra de progresso de EXP em tempo real com indicador numérico e percentual.
    * Chips de informações vitais: localização no mapa (`🗺️ [Nome do Mapa]`) e carteira de ouro (`🪙 [X] Ouro`).
    * Três ações táticas: "⚔️ Jogar" (acesso imediato ao mundo 2.5D), "✨ Alternar Visual" (troca dinâmica entre Skin Padrão e Skin Reborn via API com atualização instantânea) e "🗑️ Excluir" (com confirmação de segurança dialogada).
  * **Visualização Enriquecida para Criação de Novos Heróis:**
    * Campo de nome estilizado com validação de 2 a 24 caracteres.
    * Seletor de classes em grade responsiva com avatares e nomes oficiais.
    * Ficha técnica da classe selecionada destacando os **6 Atributos Primordiais de Base**: Vitalidade (`VIT`), Força (`STR`), Inteligência (`INT`), Sabedoria (`WIS`), Agilidade (`AGI`) e Destreza (`DEX`), com barras de proporção visual e taxas de ganho por nível (`+X/nv`).
    * Especificações de combate: estilo (Corpo a Corpo / À Distância), tipo de dano (Físico / Mágico) e alcance de ataque em pixels.
    * Infográfico explicativo do Sorteio Elemental Oficial: esclarecendo que o elemento primordial é concedido pelo servidor ao nascer (10% Neutro vs 20% para cada elemento ativo).
* **Compatibilidade Mobile e Isolamento Estrito de Controles:**
  * Preservação integral do joystick virtual e botões de ação touch no mundo de jogo.
  * Layout responsivo para telas estreitas de smartphones e tablets.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos de código rigorosamente mantidos abaixo de 1.000 linhas (Regra #7): `index.html` (981 linhas), `play.js` (984 linhas), `PlayLobbyController.js` (399 linhas), `play_lobby.css` (545 linhas).
  * Build TypeScript concluído com 0 erros nos workspaces `@etheria/shared`, `@etheria/database` e `@etheria/server`.

---
### Modo Janela Nativa de Jogo (Anti-Browser) e Controle Completo de Combate via Mouse no PC
* **Desativação Total de Funções Nativas de Navegador (`PlayNativeAppController.js`):**
  * Desenvolvido novo módulo modular de inicialização autônoma (`apps/server/public/play/js/PlayNativeAppController.js`), transformando o client em uma experiência 100% nativa de jogo desktop/mobile (como se não estivesse rodando dentro de um browser):
    1. **Bloqueio de Menu de Contexto do Botão Direito (`contextmenu`):** Interceptado em fase de captura global em toda a janela, impedindo menus indesejados de copiar, inspecionar, salvar imagem ou abrir links.
    2. **Bloqueio de Arrastar Elementos (`dragstart` / `dragover` / `drop`):** Proíbe o arraste acidental de imagens, botões, sprites e links internos, além de rejeitar drop de arquivos que pudessem navegar a aba para fora do jogo.
    3. **Eliminação de Seleção Nativa de Texto (CSS + JS `selectstart`):** Aplicação das regras `user-select: none`, `-webkit-user-drag: none` e `-webkit-touch-callout: none` em todos os elementos da janela, preservando exclusivamente a digitação legítima em inputs e textareas.
    4. **Bloqueio de Atalhos Interceptores de Navegador:** Prevenção de `Ctrl+S` (salvar página), `Ctrl+P` (imprimir), `Ctrl+U` (código-fonte), `Ctrl+F` e `F3` (barra nativa de busca do navegador) e `F1` (ajuda nativa).
* **Controle Completo de Batalha com o Mouse (PC / Desktop):**
  * **Clique Esquerdo no Chão da Arena:** Conduz o personagem suavemente para o ponto clicado dentro dos limites físicos da elipse da arena (`this.moveTargetX`, `this.moveTargetY`), cancelando automaticamente qualquer perseguição anterior.
  * **Clique Esquerdo sobre Monstro:** Seleciona o monstro como alvo travado (`selectedTargetMob = mob`) e desfere imediatamente o ataque básico (`triggerAttack()`), com aproximação automática orientada pela cinemática se o monstro estiver fora do alcance inicial de ataque.
* **Preservação Integral dos Controles Mobile (Smartphones / Tablets):**
  * O joystick virtual touch (`actionJoystickZone`) e todos os botões de ação na tela continuam operando 100% intactos e sem qualquer alteração no mobile.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos de código mantidos rigorosamente abaixo de 1.000 linhas (Regra #7): `PlayNativeAppController.js` (159 linhas), `play.js` (981 linhas), `ActionCombatArena.js` (991 linhas), `index.html` (987 linhas), `ActionVfxRenderer.js` (759 linhas).

---

## [v0.52.1] - 2026-11-16
### Expansão dos Efeitos do Véu para Tela Toda (Fullscreen Upside Down Atmosphere)
* **Atmosfera Global do Véu Cobrindo 100% da Tela Visível:**
  * Atendendo ao refinamento estético do usuário, a ambientação do Mundo Invertido de *Stranger Things* / *O Véu* foi expandida da elipse restrita para **toda a viewport do jogo**:
  * **1. Camada Sombria de Chão em Tela Cheia:** O mapa inteiro visível na tela recebe o filtro sombrio, frio e ectoplasmático do Véu (`rgba(7, 11, 24, 0.58)`), transformando todo o relevo, rios e margens no ambiente desolado do Mundo Invertido, enquanto a elipse da arena permanece como o ringue de combate tático demarcado por anéis dimensionais, arcos de choque e raízes rastejantes.
  * **2. 160 Esporos e Cinzas Flutuando por Toda a Tela:** Densidade de partículas dimensionais duplicada e espalhada por toda a viewport com wrap-around dinâmico contínuo na subida vertical e oscilações senoidais orgânicas.
  * **3. Vinheta Sombria Cinematográfica nas Bordas da Tela (Vignette):** Gradiente radial dinâmico centralizado na câmera escurecendo os 4 cantos e bordas da viewport (`canvas.width` x `canvas.height`), criando a sensação imersiva e claustrofóbica do Mundo Invertido.
  * **4. Relâmpagos Dimensionais Rasgando o Céu da Tela Toda:** Descargas elétricas avermelhadas cortam o topo visível de ponta a ponta com clarão atmosférico global cobrindo toda a tela.
* **Governança e Cumprimento Estrito de Regras:**
  * `ActionVfxRenderer.js` mantido em 763 linhas (< 1.000 linhas, Regra #7).
  * Build e testes 100% validados.

---

## [v0.52.0] - 2026-11-16
### Efeitos Atmosféricos do Véu / Mundo Invertido (Stranger Things) na Arena Instanciada (/play)
* **Atmosfera Sobrenatural e Enigmática do Véu (The Veil Lore & Upside Down Aesthetic):**
  * Desenvolvido sistema atmosférico completo e imersivo para a arena instanciada de combate livre (`/play`), reproduzindo fielmente o clima sombrio do Mundo Invertido de Stranger Things, condizente com a lore do Véu em Etheria.
  * **1. Esporos e Cinzas Dimensionais Flutuantes (Floating Spores & Ash Motes):**
    * 85 partículas etéreas flutuando e oscilando suavemente em 2.5D com profundidade de camadas (`depth: 0.35 - 1.2`), paralaxe vertical/horizontal, wrap-around contínuo e brilho bioluminescente pulsante.
    * Paleta cromática autêntica do Véu: 55% Cinza Ectoplasmático / Cinzas, 25% Ciano Necrótico Fantasmal e 20% Carmesim Dimensional.
  * **2. Piso Sombrio Abissal e Distorções Dimensionais do Solo:**
    * Gradiente radial sombrio delimitado na elipse da arena (ardósia escuro no núcleo, índigo profundo e bordas carmesim no vazio dimensional).
    * Ondas concêntricas de choque dimensional pulsando suavemente no chão da arena.
  * **3. Raízes e Tentáculos Eldritch Rastejantes (Creeping Vines/Tendrils):**
    * 22 raízes orgânicas vivas enraizadas no perímetro elíptico da arena rastejando em direção ao centro com ondulação senoidal em tempo real, veias avermelhadas e pontas bioluminescentes pulsantes.
  * **4. Barreira Elíptica com Descargas Estáticas:**
    * Arcos elétricos de energia estática alternando entre carmesim e ciano ao longo do perímetro da elipse da arena.
  * **5. Relâmpagos Dimensionais do Véu (Red Atmospheric Lightning in the Clouds):**
    * A cada 3.5 a 7.5 segundos, descargas elétricas ramificadas em tom carmesim elétrico com núcleo incandescente rasgam os céus do Véu acompanhadas de flash sutil e difuso de luz ambiente.
* **Controle, Usabilidade e Performance:**
  * Toggle no menu GM (`🌫️ Efeitos do Véu: Ligado / Desligado`) com sincronização em tempo real e persistência em `localStorage` (`etheria_veil_effects`).
  * Desempenho otimizado a 60 FPS com reuso de partículas sem geração de lixo para o garbage collector.
* **Governança e Cumprimento Estrito de Regras:**
  * Todos os arquivos rigorosamente abaixo de 1.000 linhas (Regra #7): `ActionVfxRenderer.js` (722 linhas), `ActionCombatArena.js` (991 linhas), `play.js` (982 linhas), `index.html` (986 linhas), `PlayGmController.js` (335 linhas).
  * Regra de Navegador em Segundo Plano / Modo Oculto rigorosamente respeitada.

---

## [v0.51.0] - 2026-11-16
### Motor de Transição Cinemática de Entrada em Batalha e Áudio Procedural no Jogo (/play)
* **Novo Motor Modular `BattleTransitionController.js` (Action RPG):**
  * Desenvolvido módulo cliente 100% autônomo e de alta performance no loop 60 FPS (`apps/server/public/play/js/BattleTransitionController.js`), rigorosamente abaixo de 1.000 linhas (751 linhas) conforme Regra #7.
  * **4 Estilos Visuais Cinemáticos de Entrada em Combate:**
    1. **💎 Fratura Dimensional de Cristal (`SHATTER`):** Congela o frame de exploração e fragmenta a tela em 48 cacos triangulares orgânicos com física de dispersão radial, rotação angular, gravidade, bordas fluorescentes de cristal e fagulhas luminosas.
    2. **⚔️ Corte de Lâminas Duplo (`SLASH`):** Dois cortes neon de alta velocidade em 'X' cruzam a tela com rastro de partículas e efeito de brasa incandescente, separando 4 fatias que deslizam e revelam a arena.
    3. **🌀 Vórtice Arcano (`VORTEX`):** Distorção gravitacional em espiral que puxa a cena de exploração para o núcleo dimensional com anéis de choque cósmicos e partículas orbitais.
    4. **⚡ Pulso Cósmico & Cortina de Aço (`PULSE`):** Flash estroboscópico duplo com abertura em feixe de laser horizontal que abre a tela verticalmente como uma cortina de teatro cósmico.
  * **Síntese Sonora Procedural via Web Audio API (Zero Dependência de Arquivos):**
    * Geração de áudio 100% sintetizado em tempo real no navegador: sub-bass impact kick (160Hz -> 32Hz), acordes de tensão orquestral (tétrades harmônicas) e efeitos específicos de quebra de vidro cristalino ou zunido de lâmina cortante.
    * Suporte a toggle de som (ligado/mudo) persistido em `localStorage`.
  * **Placa / Banner Cinemático de Encontro:**
    * Exibe dinamicamente o tipo de encontro (`ENCONTRO DE COMBATE!` ou `EMBOSCADA DE MONSTROS!`), nome do monstro, quantidade de inimigos, nível e badge de Rank/Tier (`BOSS`, `LEADER`, `NORMAL`).
  * **Interatividade e Acessibilidade:**
    * Pular transição a qualquer momento com um toque na tela ou pressionando `Espaço` / `Enter` / `Esc`.
    * Transição suave de opacidade (`transition: opacity 0.22s ease-out`) na HUD da arena para evitar pop-ins visuais abruptos.
* **Integração no Painel GM e Menu de Testes:**
  * Adicionado seletor de estilo de transição (`🎲 Aleatório`, `💎 Fratura`, `⚔️ Corte`, `🌀 Vórtice`, `⚡ Pulso`) e botão `🎬 Testar Efeito` no painel GM para testes sob demanda.
  * Botão de alternância rápida de SFX (`🔊 Ligado` / `🔇 Mudo`).
* **Conformidade Estrita com AGENTS.md e Governança:**
  * Todos os arquivos de código mantidos estritamente abaixo do limite de 1.000 linhas (`BattleTransitionController.js`: 751 linhas, `ActionCombatArena.js`: 991 linhas, `play.js`: 982 linhas, `index.html`: 982 linhas).
  * Build TypeScript e empacotamento validados com 100% de sucesso.
  * Deploy efetuado na VPS Azure com serviço `etheria-campus.service` ativo.

---

## [v0.50.0] - 2026-11-15
### Padronização de Raridades de Todos os Equipamentos e Conjuntos para Ranks Oficiais (SS, S, A, B, C, D, F) e Preservação de Customizações Manuais
* **Harmonização do Campo `rarityTier` em Toda a Base de Equipamentos (`item_templates`):**
  * Eliminação de tags textuais redundantes e alinhamento estrito com os Ranks canônicos do ecossistema de Etheria (`SS`, `S`, `A`, `B`, `C`, `D`, `F`).
  * **144 Peças de Nível 60:** Padronizadas para **Rank S** (`rarityTier: 'S'`).
  * **144 Peças de Nível 50:** Padronizadas para **Rank A** (`rarityTier: 'A'`).
  * **216 Peças de Nível 40:** Padronizadas para **Rank B** (`rarityTier: 'B'`).
  * **12 Peças de Nível 1 (Aprendiz):** Padronizadas para **Rank F** (`rarityTier: 'F'`).
  * **Preservação Sagrada de Customização Manual do Usuário (Cláusula 0.2 & Regra #9):** O item **Adagas do Ceifador Fantasma** (`equip_lv60_ghostreaper_weapon1`, ID `#700`), customizado pelo usuário no painel Admin, teve 100% de suas alterações manuais preservadas: `rarityTier: 'S'`, `requiredLevel: 150` e bônus de combate `MAG_ATK: 888`.
* **Harmonização da Tabela de Conjuntos de Equipamentos (`equipment_sets`):**
  * Todos os **43 conjuntos** da tabela agora utilizam estritamente os Ranks oficiais:
    * 12 Conjuntos de Nível 60 -> **Rank S** (`rarityTier: 'S'`).
    * 12 Conjuntos de Nível 50 -> **Rank A** (`rarityTier: 'A'`).
    * 18 Conjuntos de Nível 40 -> **Rank B** (`rarityTier: 'B'`).
    * 1 Conjunto de Nível 1 -> **Rank F** (`rarityTier: 'F'`).
* **Saneamento de Tags Textuais Redundantes em Traduções (`i18n_translations`):**
  * Atualização de 576 descrições de equipamentos em português e inglês substituindo tags antigas entre parênteses pelos Ranks oficiais: `(Lendário)` -> `(Rank S)`, `(Épico)` -> `(Rank A)`, `(Raro)` -> `(Rank B)` e `(Comum)` -> `(Rank F)`.
* **Atualização da Interface Studio Admin e Cliente de Jogo (`/play`):**
  * `AdminEquipmentModalDom.js`: Dropdown `equipRaritySelect` atualizado para conter exclusivamente as opções `SS, S, A, B, C, D, F`.
  * `AdminEquipmentsTab.js`: Badges visuais passam a exibir `Rank ${rarityTier}` com estilização cromática temática; dropdown de filtro e valor padrão do modal alinhados para Rank F.
  * `AdminEquipmentSetsTab.js`: Tabela de conjuntos renderiza badges `Rank ${rarityTier}`; filtros de busca por raridade e formulários CRUD atualizados para as opções de Rank oficiais.
  * `PlayBagController.js`: Paleta visual `RARITY_MAP` e algoritmo de filtragem da mochila alinhados para reconhecer `SS` (Mítico/Cósmico), `S` (Lendário), `A` (Épico), `B` (Raro), `C` (Incomum), `D` (Regular) e `F` (Básico).
* **Persistência, Banco de Dados na Nuvem e Governança:**
  * Script `scripts/migrate_equipment_rarity_to_ranks.mjs` executado diretamente no PostgreSQL 16 da VPS Azure (`40.65.63.193`).
  * Serviço de produção `etheria-campus.service` reiniciado e validado como ativo via systemd.
  * Snapshot canônico `packages/database/snapshots/lowcode.snapshot.json` atualizado e versionado (2.54 MB).
  * Arquivos JSON declarativos sincronizados (`scripts/equipment_sets_definitions.json`, `twelve_level40_equipment_sets.json`, `twelve_level50_equipment_sets.json`, `twelve_level60_equipment_sets.json`).
  * Todos os arquivos de código rigorosamente abaixo de 1.000 linhas conforme Regra #7.

---

## [v0.49.0] - 2026-11-15
### Montagem Declarativa de 12 Conjuntos Lendários de Nível 60 na Rota Admin (144 Peças Mais Fortes) e Categorias de Conjuntos
* **Estruturação de 12 Novos Conjuntos Lendários de Nível 60 (`equipment_sets`, `item_templates`, `i18n_translations`):**
  * Criação completa de **144 novas peças de combate de Nível 60** com poder ampliado (+35% a +50% em atributos em relação ao Nível 50 Épico) e raridade `LEGENDARY`, cobrindo exatamente os 12 slots de personagem (`HEAD`, `SHOULDER`, `CHEST`, `BELT`, `LEGS`, `FEET`, `ORNAMENT_1`, `ORNAMENT_2`, `RING`, `NECKLACE`, `WEAPON_1`, `WEAPON_2`), elevando o catálogo total de equipamentos para **516 equipamentos cadastrados**.
  * Criação de **12 novos registros de conjuntos em `equipment_sets`**, elevando o total da tabela de conjuntos para **43 conjuntos cadastrados**.
  * **Categorias de Conjuntos e Bônus Especializados por Par de Classes (Ponderação Assimétrica 75% / 25%):**
    * **Par 1 (Necromante + Barda):**
      * **1A. Conjunto do Eclipse Cósmico (Necromante 75% > Barda 25%):** Báculo do Eclipse Cósmico (650 MATK, 750 MP, 110 Crit, 95 Crit Dmg), Tomo do Fim dos Tempos e Seda Estelar Sombria (Série 04 Tier 09). Bônus de conjunto: `MAX_HP: 2400`, `MAG_ATK: 450`, `MAG_PEN: 165`, `MAG_DEF: 180`, `CRIT_RATE: 11.5%`, `CRIT_DMG: 25%`, `BATTLE_MOVE_SPEED: 45`.
      * **1B. Conjunto da Harmonia Estelar (Barda 75% > Necromante 25%):** Alaúde da Harmonia Cósmica (580 MATK, 360 Heal Power, 0.70 Aspd), Flauta Celestial de Éter e Seda de Gala Resonante (Série 04 Tier 10). Bônus de conjunto: `MAX_HP: 2200`, `MAG_ATK: 320`, `HEAL_POWER: 270`, `ATTACK_SPEED: 0.65`, `BATTLE_MOVE_SPEED: 75`, `CRIT_RATE: 9%`, `MP_REGEN: 45`.
    * **Par 2 (Mago + Curandeira):**
      * **2A. Conjunto da Singularidade Cósmica (Mago 75% > Curandeira 25%):** Cetro da Singularidade Cósmica (740 MATK, 800 MP, 120 Crit), Orbe da Singularidade Absoluta e Mantos Cósmicos (Série 03 Tier 09). Bônus de conjunto: `MAX_HP: 2000`, `MAG_ATK: 520`, `MAG_PEN: 180`, `MAG_DEF: 165`, `CRIT_RATE: 13%`, `CRIT_DMG: 30%`, `BATTLE_MOVE_SPEED: 45`.
      * **2B. Conjunto da Redenção Divina (Curandeira 75% > Mago 25%):** Báculo da Redenção Divina (550 MATK, 520 Heal Power, 850 MP), Relicário da Redenção Suprema e Mantos Sagrados Alabastro (Série 03 Tier 10). Bônus de conjunto: `MAX_HP: 2800`, `MAX_MP: 900`, `HEAL_POWER: 340`, `MAG_DEF: 240`, `PHYS_DEF: 190`, `BATTLE_MOVE_SPEED: 40`, `HP_REGEN: 60`.
    * **Par 3 (Guerreira + Lanceiro):**
      * **3A. Conjunto do Berserker Imortal (Guerreira 75% > Lanceiro 25%):** Espadão do Berserker Imortal (720 ATK, 1750 HP), Escudo Muralha do Berserker (520 DEF, 1450 HP) e Placas Vulcânicas Estelares (Série 01 Tier 09). Bônus de conjunto: `MAX_HP: 3600`, `PHYS_ATK: 360`, `PHYS_DEF: 310`, `MAG_DEF: 160`, `BATTLE_MOVE_SPEED: 35`, `HP_REGEN: 80`.
      * **3B. Conjunto do Rompedor de Galáxias (Lanceiro 75% > Guerreira 25%):** Lança Rompedora de Galáxias (760 ATK, 140 Pen, 95 Crit), Broquel de Impulso Galáctico e Placas Aerodinâmicas Meteóricas (Série 01 Tier 10). Bônus de conjunto: `MAX_HP: 2600`, `PHYS_ATK: 420`, `PHYS_PEN: 185`, `PHYS_DEF: 220`, `CRIT_RATE: 12%`, `CRIT_DMG: 22%`, `BATTLE_MOVE_SPEED: 65`.
    * **Par 4 (Espadachim + Lutadora):**
      * **4A. Conjunto da Lâmina do Trovão Primordial (Espadachim 75% > Lutadora 25%):** Katana do Trovão Primordial (730 ATK, 130 Crit, 115 Crit Dmg), Wakizashi do Trovão Primordial e Traje Tempestuoso Rubi (Série 05 Tier 09). Bônus de conjunto: `MAX_HP: 2400`, `PHYS_ATK: 450`, `CRIT_RATE: 15%`, `CRIT_DMG: 32%`, `ATTACK_SPEED: 0.75`, `BATTLE_MOVE_SPEED: 70`.
      * **4B. Conjunto da Fúria Elemental dos Titãs (Lutadora 75% > Espadachim 25%):** Manoplas da Fúria Elemental (680 ATK, 0.85 Aspd, 1450 HP), Braçadeiras Titânicas e Traje de Escamas Vulcânicas (Série 05 Tier 10). Bônus de conjunto: `MAX_HP: 3100`, `PHYS_ATK: 400`, `PHYS_DEF: 255`, `PHYS_PEN: 140`, `ATTACK_SPEED: 0.60`, `BATTLE_MOVE_SPEED: 50`.
    * **Par 5 (Paladino + Caçadora):**
      * **5A. Conjunto da Fortaleza Celestial (Paladino 75% > Caçadora 25%):** Martelo da Fortaleza Celestial (670 ATK, 280 Heal Power, 1500 HP), Pavês da Fortaleza Celestial (480 DEF, 360 MDEF) e Malha de Ouro Sagrado (Série 02 Tier 09). Bônus de conjunto: `MAX_HP: 3500`, `PHYS_DEF: 330`, `MAG_DEF: 250`, `PHYS_ATK: 270`, `HEAL_POWER: 150`, `BATTLE_MOVE_SPEED: 35`.
      * **5B. Conjunto do Caçador do Vácuo Astral (Caçadora 75% > Paladino 25%):** Arco do Caçador do Vácuo (740 ATK, 85 Alcance, 120 Crit), Aljava do Vácuo e Malha Élfica Estelar (Série 02 Tier 10). Bônus de conjunto: `MAX_HP: 2300`, `PHYS_ATK: 430`, `CRIT_RATE: 14%`, `CRIT_DMG: 28%`, `BATTLE_MOVE_SPEED: 85`, `ATTACK_RANGE: 40`.
    * **Par 6 (Atirador + Assassino):**
      * **6A. Conjunto do Aniquilador Orbital (Atirador 75% > Assassino 25%):** Rifle Aniquilador Orbital (780 ATK, 160 Pen, 105 Alcance), Canhão Secundário Orbital e Couro Balístico de Nanotubos (Série 06 Tier 09). Bônus de conjunto: `MAX_HP: 2100`, `PHYS_ATK: 510`, `PHYS_PEN: 195`, `CRIT_RATE: 13.5%`, `CRIT_DMG: 32%`, `BATTLE_MOVE_SPEED: 55`, `ATTACK_RANGE: 50`.
      * **6B. Conjunto do Ceifador Fantasma Cósmico (Assassino 75% > Atirador 25%):** Adagas do Ceifador Fantasma (710 ATK, 150 Crit, 135 Crit Dmg, 85 Evasão), Garra Sombria do Ceifador e Couro Negro Espectral (Série 06 Tier 10). Bônus de conjunto: `MAX_HP: 2200`, `PHYS_ATK: 465`, `CRIT_RATE: 18%`, `CRIT_DMG: 38%`, `PHYS_EVASION: 75`, `BATTLE_MOVE_SPEED: 85`.
* **Conformidade Estrita com Diretrizes e Arquitetura No-Code:**
  * **Requisito de Nível e Classes:** Todos configurados para `requiredLevel: 60` com raridade `LEGENDARY`, sem restrições de classe (`reqClassCodesJson: []`).
  * **Combate Puro:** Bônus configurados 100% em `combatStatBonusesJson` (`baseStatBonusesJson: {}`).
  * **Economia:** Preço em ouro zerado (`priceGold: 0`, `isTradable: false`).
  * **Sem Cosméticos/Utilitários:** Zero presença de Asas (`WINGS`), Modas (`FASHION`) ou Varas de Pesca (`FISHING_ROD`).
  * **Vinculação 100% Direta:** Cada uma das 144 peças vinculada ao seu respectivo `equipmentSetId` (12/12 peças por conjunto em todos os 12 conjuntos).
  * **Arquitetura Modular Conforme Regra #7:** Dados desacoplados em `twelve_level60_equipment_sets.json` e scripts com limites rígidos de linhas.
* **Persistência, Cache e Validação:**
  * Banco de dados PostgreSQL da VPS Azure sincronizado e 82 novos ícones espelhados em cache local permanente (totalizando 426 ícones em cache).
  * Snapshot canônico `lowcode.snapshot.json` atualizado para 2.55 MB com 43 conjuntos e 516 itens.
  * Validação ao vivo via Chrome DevTools MCP no Studio Admin: exatamente 43 conjuntos de equipamentos e 516 equipamentos ativos no catálogo.

---

## [v0.48.0] - 2026-11-15
### Tabela de Conjuntos de Equipamentos na Rota Admin, Mecânica de Bônus de Conjunto e Vinculação Total
* **Modelagem e Migração de Conjuntos de Equipamentos (`equipment_sets`):**
  * Criação do model `EquipmentSet` no Prisma (`packages/database/prisma/schema.prisma`) com atributos de combate em `bonusCombatStatsJson`, regras de ativação configuráveis (`minPiecesFull: 12`, `minPiecesHalf: 6`, `halfBonusRatioPct: 40.0`, `fullBonusRatioPct: 100.0`), níveis requeridos, raridade e relação 1:N com `ItemTemplate.equipmentSetId`.
  * Atualização do `SnapshotManager.ts` para exportação/importação idempotente de `equipmentSets` preservando integridade referencial com `itemTemplates`.
* **Motor Autoritário de Bônus de Conjunto no Servidor:**
  * Implementação em `CharacterEquipmentService.ts` e `TemporaryCombatController.ts`: cálculo em tempo real das peças equipadas agrupadas por `equipmentSetId`.
  * Ativação de bônus total (100% dos atributos) se o jogador equipar todas as 12 peças do conjunto.
  * Ativação de bônus parcial (40% dos atributos) se equipar 6 ou mais peças (50% do conjunto), permitindo combinações híbridas de 2 conjuntos (ex: 6 peças de Set A + 6 peças de Set B concedem 40% + 40% = 80% de bônus combinado).
* **Interface e CRUD Completo na Rota Admin (`/admin`):**
  * Nova aba "👑 Conjuntos de Equip." no menu superior com tabela reativa, badges de status, contagem dinâmica de peças vinculadas (ex: 12/12), filtros de busca, nível e raridade.
  * Modais completos para criação/edição de conjuntos com suporte a i18n (`pt-BR` e `en-US`), pré-visualização de atributos e modal de inspeção de todas as peças vinculadas.
  * Atualização da aba "Equipamentos": nova coluna "👑 Conjunto", filtro por conjunto no toolbar e campo seletor de conjunto no modal de cadastro de equipamentos.
* **Exibição Visual de Bônus Ativos no Cliente (`/play`):**
  * O painel de Paperdoll / Bag agora renderiza dinamicamente os bônus de conjunto ativos (12 peças dourado / 6 peças prateado) e exibe o nome do conjunto ao inspecionar cada peça equipada.
* **Seed Declarativo e Vinculação dos 372 Equipamentos Existentes:**
  * Cadastro de 31 conjuntos no banco de dados e vinculação de exatamente 12/12 peças por conjunto em 100% dos 372 equipamentos existentes (1 Aprendiz Lv. 1, 6 Balanceados Lv. 40, 12 Especializados Lv. 40 e 12 Épicos Lv. 50).
  * Snapshot canônico `lowcode.snapshot.json` sincronizado com 2.22 MB.

---

## [v0.47.0] - 2026-11-14
### Montagem Declarativa de 12 Conjuntos Épicos de Nível 50 na Rota Admin (144 Peças de Combate Mais Fortes)
* **Estruturação de 12 Novos Conjuntos Épicos de Nível 50 (`item_templates`, `i18n_translations`):**
  * Criação completa de **144 novas peças de combate de Nível 50** com poder ampliado (+45% a +60% em atributos em relação ao Nível 40) e raridade `EPIC`, cobrindo exatamente os 12 slots de personagem (`HEAD`, `SHOULDER`, `CHEST`, `BELT`, `LEGS`, `FEET`, `ORNAMENT_1`, `ORNAMENT_2`, `RING`, `NECKLACE`, `WEAPON_1`, `WEAPON_2`), elevando o catálogo total da rota `/admin` para **372 equipamentos cadastrados**.
  * **Par 1 (Necromante + Barda):**
    * **1A. Conjunto do Soberano Abissal (Necromante 75% > Barda 25%):** Seda Abissal (Série 04 Tier 07), Báculo do Soberano do Vazio, Crônicas do Fim dos Tempos e Joias do Senhor das Trevas. Foco em `MAG_ATK` colossal (arma de 440 MATK), `CRIT_RATE`, `CRIT_DMG`, `MAG_ACCURACY`, `MAX_MP` e drenagem vital contínua (`HP_REGEN`).
    * **1B. Conjunto da Melodia Imortal (Barda 75% > Necromante 25%):** Seda de Gala Ressoante (Série 04 Tier 08), Alaúde das Nove Esferas, Arco da Harmonia Celestial e Joias da Ressonância Divina. Foco em `MP_REGEN` massivo, `HEAL_POWER`, `BATTLE_MOVE_SPEED`, `ATTACK_SPEED`, `MAG_DEF` e evasão mágica.
  * **Par 2 (Mago + Curandeira):**
    * **2A. Conjunto do Arquimago Primordial (Mago 75% > Curandeira 25%):** Mantos de Safira Densa (Série 03 Tier 07), Cetro do Dragão Celestial (485 MATK), Orbe do Infinito Arcano e Joias do Éter Ancestral. Foco em explosões estelares, dano crítico massivo e penetração absoluta.
    * **2B. Conjunto da Transcendência Divina (Curandeira 75% > Mago 25%):** Manto da Pureza Suprema (Série 03 Tier 08), Báculo da Vida Eterna, Grimório da Criação Primordial e Joias da Luz Sagrada. Foco em milagres curativos contínuos (`HEAL_POWER` supremo), `MAX_MP`, `MP_REGEN`, `MAG_DEF` e `MAX_HP`.
  * **Par 3 (Guerreira + Lanceiro):**
    * **3A. Conjunto do Baluarte dos Titãs (Guerreira 75% > Lanceiro 25%):** Placas Pesadas de Aço Negro Vulcânico (Série 01 Tier 07), Maça Glacial dos Titãs (450 ATK, 1.150 HP), Escudo Titã dos Deuses (320 DEF, 950 HP) e Joias da Fortaleza Absoluta. Foco em absorção de impacto monumental, vida extrema e regeneração corporal.
    * **3B. Conjunto do Cometa Perfurador (Lanceiro 75% > Guerreira 25%):** Placas Meteóricas Aerodinâmicas (Série 01 Tier 08), Lança Meteórica do Dragão (490 ATK), Escudo dos Cruzados de Ferro e Joias da Estocada Cósmica. Foco em perfuração supersônica, precisão e velocidade de investida.
  * **Par 4 (Espadachim + Lutadora):**
    * **4A. Conjunto da Lâmina Celestial (Espadachim 75% > Lutadora 25%):** Couro e Placas de Aço Rubi Puro (Série 05 Tier 07), Lâmina Ancestral Soberana (465 ATK, 115 Crit), Adaga Sem Sombra do Destino e Joias do Vórtice de Aço. Foco em corte cirúrgico, multiplicador crítico avassalador e postura reflexiva.
    * **4B. Conjunto da Fúria do Dragão (Lutadora 75% > Espadachim 25%):** Traje de Escamas de Dragão Carmesim (Série 05 Tier 08), Manopla Destruidora de Céus (415 ATK, 130 Aspd), Manopla do Vácuo Absoluto e Joias do Impacto Fulminante. Foco em velocidade de ataque frenética, sequências consecutivas e esquiva visceral.
  * **Par 5 (Paladino + Caçadora):**
    * **5A. Conjunto da Cidadela Divina (Paladino 75% > Caçadora 25%):** Malha Dourada e Alabastro Sagrado (Série 02 Tier 07), Maça do Trovão Sagrado, Escudo Bastião de Ouro Imperial e Joias do Reino Sagrado. Foco em resistência mista sagrada impenetrável (`PHYS_DEF`, `MAG_DEF`), `MAX_HP`, `HEAL_POWER` e bênção regenerativa.
    * **5B. Conjunto da Sentinela dos Ermos (Caçadora 75% > Paladino 25%):** Malha Élfica Nobre Camuflada (Série 02 Tier 08), Lança Alada do Vento Sul, Braçadeira da Precisão Estelar e Joias da Presa Ancestral. Foco em alcance de projétil supremo (`ATTACK_RANGE`), precisão e emboscadas na mata.
  * **Par 6 (Atirador + Assassino):**
    * **6A. Conjunto da Devastação Balística (Atirador 75% > Assassino 25%):** Couro Balístico com Nanotubos (Série 06 Tier 07), Canhão de Partículas Noturno (515 ATK, 160 Alcance), Manopla Tática com Giroscópio e Joias do Mira-Laser. Foco em artilharia pesada, disparos de longa distância e mira térmica.
    * **6B. Conjunto do Espectro Letal (Assassino 75% > Atirador 25%):** Couro Negro Fosco de Óleo de Sombra (Série 06 Tier 08), Lâmina Corta-Almas Noturna, Adaga do Fim dos Tempos e Joias da Sombra Mortal. Foco em evasão extrema (`PHYS_EVASION`), velocidade de ataque, execução instantânea e locomoção invisível.
* **Conformidade Estrita com Diretrizes e Arquitetura No-Code:**
  * **Requisito de Nível e Classes:** Todos configurados para `requiredLevel: 50` com raridade `EPIC`, sem restrições de classe (`reqClassCodesJson: []`).
  * **Combate Puro:** Bônus configurados 100% em `combatStatBonusesJson` (`baseStatBonusesJson: {}`).
  * **Economia:** Preço em ouro zerado (`priceGold: 0`, `isTradable: false`).
  * **Sem Cosméticos/Utilitários:** Zero presença de Asas (`WINGS`), Modas (`FASHION`) ou Varas de Pesca (`FISHING_ROD`).
  * **Arquitetura Modular Conforme Regra #7:** Dados desacoplados em `twelve_level50_equipment_sets.json` e script de seed com apenas 183 linhas.
* **Persistência, Cache e Validação:**
  * Banco de dados PostgreSQL da VPS Azure sincronizado e 118 novos ícones espelhados em cache permanente (totalizando 344 ícones em cache).
  * Snapshot canônico `lowcode.snapshot.json` atualizado para 2.16 MB com as 144 novas entradas em `item_templates` e 288 em `i18n_translations`.
  * Total de equipamentos na rota `/admin` validado ao vivo: **372 equipamentos cadastrados**.

---

## [v0.46.0] - 2026-11-14
### Montagem Declarativa de 12 Conjuntos Especializados de Nível 40 na Rota Admin (144 Peças de Combate Ponderadas A > B e B > A)
* **Estruturação de 12 Novos Conjuntos Especializados de Nível 40 (`item_templates`, `i18n_translations`):**
  * Criação completa de **144 novas peças de equipamento de Nível 40** (12 peças por conjunto cobrindo os 12 slots de combate: `HEAD`, `SHOULDER`, `CHEST`, `BELT`, `LEGS`, `FEET`, `ORNAMENT_1`, `ORNAMENT_2`, `RING`, `NECKLACE`, `WEAPON_1`, `WEAPON_2`), elevando o acervo do painel `/admin` para **228 equipamentos cadastrados**.
  * **Par 1 (Necromante + Barda):**
    * **1A. Conjunto do Ceifador Profano (Necromante 75% > Barda 25%):** Seda Púrpura Maior (Série 04 Tier 05), Foice Espectral, Grimório das Almas e Joias da Morte. Foco em `MAG_ATK` colossal, `CRIT_RATE`, `CRIT_DMG`, `MAG_ACCURACY`, `MAX_MP` e dreno vital (`HP_REGEN`).
    * **1B. Conjunto da Sinfonia Serena (Barda 75% > Necromante 25%):** Seda Ágil (Série 04 Tier 03), Alaúde da Harmonia Celestial, Arco Sonoro da Ressonância e Joias Melódicas. Foco em `MP_REGEN` massivo, `HEAL_POWER`, `BATTLE_MOVE_SPEED`, `ATTACK_SPEED`, `MAG_DEF` e `MAG_EVASION`.
  * **Par 2 (Mago + Curandeira):**
    * **2A. Conjunto do Cataclismo Arcano (Mago 75% > Curandeira 25%):** Mantos Safira Maior (Série 03 Tier 05), Cetro do Cataclismo Cósmico, Orbe da Supernova e Joias Astrais. Foco em `MAG_ATK` colossal, `CRIT_DMG`, `CRIT_RATE`, `MAG_ACCURACY`, `MAX_MP` e quebra de resistências.
    * **2B. Conjunto da Graça da Aurora (Curandeira 75% > Mago 25%):** Manto Sagrado Safira Pura (Série 03 Tier 03), Cajado da Aurora Sagrada, Livro dos Preceitos e Joias da Aurora. Foco em `HEAL_POWER` supremo, `MAX_MP`, `MP_REGEN` extrema, `MAG_DEF`, `MAX_HP` e `MAG_EVASION`.
  * **Par 3 (Guerreira + Lanceiro):**
    * **3A. Conjunto do Colosso de Aço (Guerreira 75% > Lanceiro 25%):** Placas de Aço Maciço (Série 01 Tier 05), Maça de Guerra do Colosso, Escudo Bastião Imperial e Joias do Aço Indestrutível. Foco em `PHYS_DEF` e `MAX_HP` titânicos, `HP_REGEN`, `MAG_DEF` e bloqueio maciço.
    * **3B. Conjunto da Lança dos Céus (Lanceiro 75% > Guerreira 25%):** Placas Polidas (Série 01 Tier 03), Lança de Ruptura do Dragão, Broquel Pontiagudo e Joias do Falcão Perfurador. Foco em `PHYS_ATK`, `PHYS_ACCURACY`, `CRIT_RATE`, `CRIT_DMG`, perfuração e velocidade de investida (`BATTLE_MOVE_SPEED`).
  * **Par 4 (Espadachim + Lutadora):**
    * **4A. Conjunto do Fio Soberano (Espadachim 75% > Lutadora 25%):** Couro e Placas Rubi (Série 05 Tier 05), Katana da Flor Carmesim, Adaga de Aparo da Flor e Joias do Corte Preciso. Foco em `PHYS_ATK`, `CRIT_RATE`, `CRIT_DMG`, `PHYS_ACCURACY`, postura defensiva e contra-ataques reflexivos.
    * **4B. Conjunto do Punho de Fogo (Lutadora 75% > Espadachim 25%):** Couro Flexível e Faixas Rubi (Série 05 Tier 03), Manoplas do Punho de Fogo, Faixas do Tigre e Joias do Frenesi Corporal. Foco em `ATTACK_SPEED` explosiva, `BATTLE_MOVE_SPEED`, `PHYS_EVASION`, cadência ininterrupta de socos e `MAX_HP`.
  * **Par 5 (Paladino + Caçadora):**
    * **5A. Conjunto do Julgamento Solar (Paladino 75% > Caçadora 25%):** Malha Pesada Dourada (Série 02 Tier 05), Maça do Julgamento Solar, Escudo do Sol Radiante e Joias da Ordem Solar. Foco em resistência mista (`PHYS_DEF`, `MAG_DEF`), `MAX_HP`, `HEAL_POWER`, `HP_REGEN` e solidez templária.
    * **5B. Conjunto da Espreita Silvestre (Caçadora 75% > Paladino 25%):** Malha Nobre Leve (Série 02 Tier 03), Lança de Caça da Floresta, Braçadeira do Disparo Silvestre e Joias do Olho de Falcão. Foco em `ATTACK_RANGE`, `PHYS_ACCURACY`, `PHYS_EVASION`, `CRIT_RATE`, armadilhas e perseguição.
  * **Par 6 (Atirador + Assassino):**
    * **6A. Conjunto do Franco-Atirador Tático (Atirador 75% > Assassino 25%):** Couro Balístico Noturno (Série 06 Tier 05), Rifle Balístico de Alta Precisão, Manopla com Mira Estabilizadora e Joias do Alvo Travado. Foco em `ATTACK_RANGE` supremo, `PHYS_ATK` colossal, `PHYS_ACCURACY` extrema, `CRIT_DMG` e disparos a longas distâncias.
    * **6B. Conjunto da Lâmina Oculta (Assassino 75% > Atirador 25%):** Couro Furtivo Leve (Série 06 Tier 03), Cimitarra da Sombra Noturna, Garras da Penumbra Silenciosa e Joias do Toque Venenoso. Foco em `PHYS_EVASION` extrema, `ATTACK_SPEED`, `CRIT_RATE` e `CRIT_DMG` em rajada letal e `BATTLE_MOVE_SPEED`.
* **Conformidade Estrita com Diretrizes e Arquitetura No-Code:**
  * **Requisito de Nível e Classes:** Todos configurados para `requiredLevel: 40`, sem restrições de classe (`reqClassCodesJson: []`).
  * **Combate Puro:** Bônus configurados 100% em `combatStatBonusesJson` (sem contaminação de `baseStatBonusesJson: {}`).
  * **Economia:** Preço em ouro zerado (`priceGold: 0`, `isTradable: false`, `rarityTier: 'RARE'`).
  * **Sem Cosméticos/Utilitários:** Zero presença de Asas (`WINGS`), Modas (`FASHION`) ou Varas de Pesca (`FISHING_ROD`).
  * **Arquitetura Modular Conforme Regra #7:** Dados desacoplados em `twelve_level40_equipment_sets.json` e script de seed com apenas 183 linhas.
* **Persistência, Cache e Validação:**
  * Banco de dados PostgreSQL da VPS Azure sincronizado e 143 novos ícones espelhados em cache permanente (totalizando 226 ícones em cache).
  * Snapshot canônico `lowcode.snapshot.json` atualizado para 1.86 MB com as 144 novas entradas em `item_templates` e 288 em `i18n_translations`.
  * Total de equipamentos na rota `/admin` validado ao vivo: **228 equipamentos** (12 do Aprendiz + 72 Balanceados da v0.45.0 + 144 Especializados da v0.46.0).

---

## [v0.45.0] - 2026-11-14
### Montagem de 6 Conjuntos Oficiais de Equipamentos Nível 40 na Rota Admin (72 Peças de Combate No-Code)
* **Estruturação de 6 Conjuntos Temáticos de Nível 40 (`item_templates`, `i18n_translations`):**
  * Criação completa de **72 novos equipamentos de Nível 40** (12 peças por conjunto cobrindo os 12 slots de combate: `HEAD`, `SHOULDER`, `CHEST`, `BELT`, `LEGS`, `FEET`, `ORNAMENT_1`, `ORNAMENT_2`, `RING`, `NECKLACE`, `WEAPON_1`, `WEAPON_2`).
  * **1. Conjunto do Réquiem Noturno (Necromante + Barda):** Seda Espiritual Púrpura (Série 04), Alaúde Encantado, Cítara Espectral e Joias da Noite. Foco em `MAG_ATK`, `MAX_MP`, `MP_REGEN`, `HEAL_POWER`, `MAG_DEF`, `MAG_ACCURACY`, `MAG_EVASION`.
  * **2. Conjunto do Éter Celestial (Mago + Curandeira):** Mantos Safira e Ouro (Série 03), Cajado Vórtice, Grimório Sagrado e Joias Astrais. Foco em `MAG_ATK`, `HEAL_POWER`, `MAX_MP`, `MP_REGEN`, `MAG_DEF`, `CRIT_DMG`, `MAG_ACCURACY`.
  * **3. Conjunto da Vanguarda Titânica (Guerreira + Lanceiro):** Placas Pesadas de Aço Temperado (Série 01), Rompe-Montanhas, Escudo Torre e Joias de Ferro. Foco em `PHYS_ATK`, `MAX_HP`, `PHYS_DEF`, `MAG_DEF`, `HP_REGEN`, `CRIT_DMG`, `PHYS_ACCURACY`.
  * **4. Conjunto do Fluxo Carmesim (Espadachim + Lutadora):** Couro Laminado e Aço Rubi (Série 05), Lâmina Vorpal, Adaga de Aparar e Joias de Sangue. Foco em `PHYS_ATK`, `ATTACK_SPEED`, `CRIT_RATE`, `CRIT_DMG`, `PHYS_EVASION`, `PHYS_ACCURACY`, `BATTLE_MOVE_SPEED`.
  * **5. Conjunto da Sentinela Sagrada (Paladino + Caçadora):** Malha Nobre Dourada (Série 02), Lança Solar, Braçadeira de Precisão e Joias Nobres. Foco em `PHYS_DEF`, `MAG_DEF`, `MAX_HP`, `PHYS_ATK`, `PHYS_ACCURACY`, `CRIT_RATE`, `HEAL_POWER`, `PHYS_EVASION`.
  * **6. Conjunto da Sombra Letal (Atirador + Assassino):** Couro Negro Furtivo (Série 06), Mosquete Predador, Manoplas com Lâmina Oculta e Joias da Penumbra. Foco em `PHYS_ATK`, `CRIT_RATE`, `CRIT_DMG`, `PHYS_ACCURACY`, `ATTACK_SPEED`, `BATTLE_MOVE_SPEED`, `PHYS_EVASION`, `ATTACK_RANGE`.
* **Conformidade Estrita com Diretrizes e Arquitetura No-Code:**
  * **Requisito de Nível e Classes:** Todos configurados para `requiredLevel: 40`, sem restrições de classe (`reqClassCodesJson: []`).
  * **Combate Puro:** Bônus configurados 100% em `combatStatBonusesJson` (sem contaminação de `baseStatBonusesJson: {}`).
  * **Economia:** Preço em ouro zerado (`priceGold: 0`, `isTradable: false`, `rarityTier: 'RARE'`).
  * **Sem Itens Cosméticos/Acessórios Utilitários:** Ausência total de Asas (`WINGS`), Modas (`FASHION`) e Varas de Pesca (`FISHING_ROD`).
  * **Zero Injeção de Código:** Sem alterações em controladores de negócio ou lógicas do client/server — itens cadastrados de forma declarativa via banco de dados e persistidos em snapshot.
* **Persistência e Cache:**
  * Banco de dados PostgreSQL da VPS Azure sincronizado via script automatizado com commit em lote.
  * 72 ícones canônicos do catálogo `mcrework` cacheados localmente e na VPS em `apps/server/cache/mcrework/assets/equipment/icons/`.
  * Snapshot canônico `lowcode.snapshot.json` atualizado com as 72 novas entradas em `item_templates` e 144 em `i18n_translations` (totalizando 84 equipamentos na tabela).

---

## [v0.44.0] - 2026-11-14
### Presença Multiplayer Otimizada no Mapa, Ícone de Combate Estilo Magic Campus e Preservação de Posição / Respawn em Batalha
* **Presença e Sincronização Multiplayer em Tempo Real (`MapPresenceService.ts`, `PlayRouter.ts`):**
  * Gerenciador de presença em memória com batimento cardíaco (Heartbeat) a cada 1.4s via `/api/play/characters/:charId/sync-position`, eliminando sobrecarga no banco de dados e entregando resposta em < 2ms.
  * Descarte e poda automática de jogadores inativos (timeout de 15 segundos) e isolamento geográfico estrito por `mapId`.
* **Renderização de Outros Jogadores e Status de Combate (`PlayMapPresenceController.js`, `play.js`):**
  * Jogadores no mesmo mapa agora se enxergam em tempo real com profundidade 2.5D (Y-Sorting), sprites corretos de suas respectivas classes, direções e nameplates informativas com nível e cor ciano.
  * **Ícone de Combate Estilo Magic Campus:** Quando um jogador entra em combate e outro não, ele permanece parado em sua posição no mapa com a clássica animação de **duas espadas se batendo ritmicamente sobre a cabeça**, com faíscas douradas no momento do impacto e badge `[EM COMBATE]`.
* **Preservação de Posição em Combate e Teleporte por Morte (`ActionCombatArena.js`):**
  * Salvas as coordenadas e direção exatas do mapa (`preCombatWorldPos`) no milissegundo de início da batalha.
  * Ao vencer ou fugir da batalha, o jogador retorna **exatamente ao mesmo ponto do mapa** onde o combate se iniciou (corrigindo o bug anterior onde as coordenadas da grade da arena sobrescreviam as do mapa).
  * **Respawn em Cidade/Vila:** Se o jogador for derrotado (HP <= 0 / morte), ele é teletransportado autoritariamente pelo backend para o ponto de spawn (`spawnX, spawnY`) da Cidade ou Vila mais próxima (ex: Vila Izumo / Mapa 1).

---

## [v0.43.1] - 2026-11-14
### Correção de Vinculação do Personagem Ativo no Chat do Client
* **Resolução Robusta do Personagem Emissor (`PlayChatController.js`):**
  * Criados helpers autoritários de fallback no client (`getActiveChar()` e `getClient()`) que consultam `this.activeChar`, `this.client?.activeChar`, `window.PlayApp?.activeChar` e `window.PlayHudController?.state?.character`.
  * Adicionado método `updatePlayer(charData)` no `PlayChatController` para sincronizar o personagem ativo e carregar preferências do chat no exato momento da seleção.
  * Corrigida a inicialização do chat em `PlayHudController.js` para repassar `this.client` diretamente (resolvendo race-condition onde `window.PlayApp` ainda não estava instanciado na carga inicial).
  * Conectada a chamada `updatePlayer(found)` no `enterWorldWithCharacter` do `PlayLobbyController.js`, garantindo que o chat receba imediatamente o ID e dados do personagem ao entrar no mundo.

---

## [v0.43.0] - 2026-11-14
### Sistema Autoritário de Chat Multi-Canal, Filtros Personalizáveis e Moderação Comunitária 16+
* **Canais de Comunicação Oficiais (`GameChatService.ts`):**
  * `SISTEMA`: Canal oficial do servidor para avisos, notificações de level up e eventos. **Regra de Transmissão:** mensagens de sistema são visualizadas em todos os outros canais automaticamente.
  * `MUNDO`: Chat livre global para comunicação entre todos os jogadores online do continente.
  * `LOCAL`: Chat restrito por proximidade geográfica/mapa atual (`currentMapId`).
  * `GUILDA`: Chat exclusivo para membros da guilda do jogador.
  * `FACÇÃO`: Chat exclusivo para membros da facção do jogador.
  * `EQUIPE`: Chat exclusivo para aventureiros na mesma equipe/party.
* **Filtro Autoritário de Moderação 16+ (`ChatModerationFilter.ts`):**
  * Normalização avançada com remoção de acentos e decodificação seletiva de leetspeak (`@` -> `a`, `3` -> `e`, `b!tch` -> `bitch`, etc.).
  * **Nível Crítico (Zero Tolerância):** Bloqueio imediato de mensagens com discurso de ódio, racismo, homofobia, transfobia, capacitismo e ameaças graves de violência/suicídio com feedback educativo ao jogador.
  * **Nível Moderado (Censura com Asteriscos):** Identificação de termos de baixo calão e palavrões pesados em PT/EN, substituindo-os por asteriscos (`****`), com salvaguarda completa contra falsos positivos (efeito Scunthorpe).
* **Interface do Jogador e Painel de Filtros / Edição (`PlayChatController.js`, `play_chat_and_modals.css`):**
  * Modal completo de configurações (`⚙️`):
    * Habilitar/desabilitar exibição de qualquer uma das 6 categorias de canal.
    * Alternar se mensagens de Sistema devem aparecer em todos os chats.
    * Ativar/desativar exibição do horário (`[HH:MM]`).
    * Ajuste de tamanho de fonte (`Pequeno: 11px`, `Médio: 12px`, `Grande: 14px`).
    * Ajuste de altura (`100px`, `125px`, `170px`) e opacidade do painel.
    * Persistência individual das preferências do jogador via `localStorage`.
  * Badges coloridos por canal (`[Sistema]` em dourado, `[Mundo]` em ciano, `[Local]` em verde esmeralda, `[Guilda]` em roxo, `[Facção]` em laranja, `[Equipe]` em turquesa).
  * Polling autoritário inteligente com atualização instantânea ao enviar mensagens e rolagem automática ao final.

---

## [v0.42.0] - 2026-11-14
### Expansão da Mochila (100 / 200 / 300 Slots) e Ícone Seguidor no Arraste (Drag & Drop)
* **Expansão Autoritária dos Slots da Mochila (`CharacterInventoryService.ts`):**
  * Capacidade da mochila expandida para 300 slots no total:
    * **Mochila Nível 1:** 100 slots desbloqueados (índices 0 a 99).
    * **Mochila Nível 2:** 200 slots no total (100 slots adicionais bloqueados, índices 100 a 199, com aviso `"Libera na mochila nível 2"`).
    * **Mochila Nível 3:** 300 slots no total (100 slots adicionais bloqueados, índices 200 a 299, com aviso `"Libera na mochila nível 3"`).
  * Atualizado o cálculo padrão de slots livres (`countFreeSlots`) e busca de primeiro slot vazio (`findLowestEmptySlot`) para a base de 100 slots desbloqueados.
  * Atualizadas todas as proteções autoritárias de capacidade (`CharacterEquipmentService.ts`, `ItemContainerOpeningService.ts`, `QuestProgressService.ts`).
* **Melhorias no Drag & Drop e Experiência Visual (`PlayBagController.js`):**
  * Grade da mochila reestruturada visualmente em 3 seções de 100 slots cada (Nível 1 desbloqueado e Níveis 2 e 3 com cadeado monocromático preto).
  * **Ícone Flutuante Acompanhando o Cursor:** Criado elemento flutuante em tempo real (`#bagFloatingFollower`) e suporte ao preview nativo (`setDragImage`) para que o ícone do objeto arrastado acompanhe visivelmente a posição do cursor/toque durante todo o arraste.
  * Efeito de destaque visual nos slots sobrevoores (borda azul clara ciano com glow), facilitando a identificação clara do slot de destino.

---

## [v0.41.0] - 2026-11-14
### Sistema Autoritário de Inventário em Grade, Stacks Inteligentes, Drag & Drop e Blindagem de Equipamentos
* **Estrutura de Banco de Dados e Migração Sem Perda (`packages/database`):**
  * Atualizada a tabela `character_inventory_items` com a coluna `slot_index` e restrição única `@@unique([characterId, slotIndex])`, com índice auxiliar por `item_template_id`.
  * Migrados com segurança todos os itens existentes dos personagens para slots sequenciais (`0, 1, 2...`) sem qualquer perda ou exclusão de dados.
* **Serviço Autoritário de Inventário (`CharacterInventoryService.ts`):**
  * Implementada a grade de 150 slots: **Nível 1 com 50 slots desbloqueados**, **50 slots bloqueados Nv. 2** e **50 slots bloqueados Nv. 3** (com cadeados pretos monocromáticos e avisos explicativos).
  * **Regras de Stack Autoritárias:**
    * Itens normais/consumíveis/materiais: empilham até **999** por slot. Ao exceder, transbordam automaticamente para novos slots livres.
    * Armas, Equipamentos, Joias e Asas: **stack máximo estrito = 1** (cada item ocupa um slot individual exclusivo, blindando para futuros sistemas de gemas e refinamentos).
  * **Operações de Manipulação de Slots:**
    * `moveOrSwapSlot`: Drag & Drop autoritário para mover a slots vazios, juntar pilhas do mesmo item (até 999) ou trocar posições (swap).
    * `splitStack`: Divisão de pilhas com alocação em novo slot livre.
    * `deleteSlotItem`: Destruição definitiva com prévia confirmação no client.
    * `autoSort`: Reorganização inteligente (funde stacks, ordena por Categoria > Raridade > Nome alfabético e compacta nos menores slots).
* **Proteções e Blindagens de Capacidade:**
  * **Abertura Segura de Baús e Cápsulas (`ItemContainerOpeningService.ts`):** Validação prévia pelo pior cenário (máximo absoluto de novos slots que o baú pode gerar); se `freeSlots < maxNewSlots`, a abertura é bloqueada e informa o motivo ao jogador.
  * **Entrega de Missões (`QuestProgressService.ts`):** Bloqueia a conclusão de quests que entregam itens caso o jogador não possua slots livres suficientes para receber as recompensas.
  * **Desequipar Itens (`CharacterEquipmentService.ts`):** Impede desequipar armas/armaduras se a mochila estiver com os 50 slots cheios.
* **Interface Visual e Experiência do Usuário (`PlayBagController.js`):**
  * Grade limpa exibindo o ícone e quantidade discreta no canto inferior direito.
  * Borda colorida de acordo com a raridade: Comum/F (Branco), Incomum/D (Verde), Raro/C (Azul), Épico/B (Roxo), Lendário/A (Laranja), Mítico/S (Vermelho) e Cósmico/SS (Preto profundo com aura escura).
  * Modal completo de detalhes ao tocar em qualquer item: exibe atributos de combate, categoria, rank, quantidade e ações contextuais ("Equipar", "Usar/Abrir", "Dividir", "Mover", "Destruir").
  * Barra de busca instantânea por nome, abas de filtro por categoria (Todos, Equipamentos, Consumíveis, Materiais, Especiais) e seletor por raridade.
  * Suporte híbrido para Desktop (arrastar nativo com mouse) e Mobile (toque para selecionar e toque no slot de destino para mover).

---

## [v0.40.0] - 2026-11-14
### Sistema Centralizado de Progressão e Level Up do Jogador e Pets, Remoção de Itens de Teste e Ajuste de Interface
* **Remoção de Elementos de Teste e Ajustes Visuais na HUD (`PlayHudController.js`, `index.html`):**
  * Removido o badge de texto `"MOVER | AÇÃO"` (`.hud-joystick-hint-badge`) que ficava posicionado acima do joystick virtual.
  * Removidos os itens de poção de cura de HP e MP de teste que estavam pré-carregados na barra de atalhos e nos botões de combate (`btnActShortcut1`, `btnActShortcut2`), mantendo os slots vazios e os botões de atalho ocultos até que o jogador configure itens reais.
  * Otimização do arquivo `PlayHudController.js`, reduzindo de 1.011 para 985 linhas, mantendo estrita conformidade com a Regra #7 (< 1.000 linhas).
* **Serviço Centralizado de Progressão de Personagens e Pets (`CharacterProgressionService.ts`):**
  * Criado o serviço `CharacterProgressionService` para cálculo autoritário e unificado de Nível, Experiência (XP) e Pontos de Atributos:
    * Integração com as curvas e patamares da tabela `level_experience_templates`.
    * **Regra Sagrada de Atributos:** Concessão estrita de exatamente 5 pontos base distribuíveis (`unspentStatPoints += 5`) por cada Level Up do jogador, sem pontos avulsos.
    * Suporte a múltiplos level ups consecutivos em caso de grande ganho de XP.
    * Progressão e avanço de nível sincronizados para Pets ativos em combate e missões, atualizando `level` e `experience` em `character_pets`.
    * Persistência autoritária e atômica nas tabelas `player_characters` e `character_pets` sem qualquer destruição de dados existentes.
* **Integração no Combate e Missões (`PlayRouter.ts`, `QuestProgressService.ts`):**
  * Atualizada a rota `POST /api/play/combat/victory` e as resoluções de combate (`action`, `auto-resolve`) para persistir a XP ganha, calcular o level up do jogador e dos pets participantes e retornar os metadados de progressão.
  * Atualizada a entrega de missões (`QuestProgressService.ts`) para utilizar o `CharacterProgressionService` na concessão de XP e Level Up ao jogador e seus pets.
* **Sincronização em Tempo Real no Cliente (`ActionCombatArena.js`, `PlayQuestsController.js`, `GamePlayController.ts`):**
  * Ao vencer uma batalha ou concluir uma missão com Level Up:
    * Atualização imediata do nível, experiência e pontos livres (`unspentStatPoints`) no personagem e na HUD.
    * Atualização dos pets equipados com seus novos níveis e barras de XP.
    * Exibição de banner comemorativo de Level Up e notificações para o jogador e seus pets.

---

## [v0.39.1] - 2026-11-14
### Correção do Construtor de Baú/Cápsula e Roleta no Admin e Adição de Atalhos Rápidos
* **Correção de Carregamento no Frontend do Admin (`AdminItemContainerPanel.js`):**
  * Removidas anotações de TypeScript acidentais no arquivo `.js` que impediam a inicialização da classe `AdminItemContainerPanel` pelo navegador.
  * Validação com `node --check` em 100% dos scripts de cliente para assegurar ausência de erros de sintaxe.
* **Atalhos Rápidos de Criação e Ação Direta na Tabela (`AdminItemsTab.js`):**
  * Adicionados os botões **`🎁 Novo Baú / Cápsula`** e **`🎰 Nova Roleta`** diretamente no topo da tabela de itens, abrindo o modal já pré-configurado na categoria e efeito desejados.
  * Adicionado o botão de ação **`⚙️ Configurar Baú`** / **`⚙️ Configurar Roleta`** diretamente na coluna de ações das linhas de itens correspondentes na tabela.

## [v0.39.0] - 2026-11-14
### Sistema de Itens Baús/Cápsulas e Roleta da Sorte com Sorteio Autoritário e Interface Visual
* **Configurador No-Code de Baú / Cápsula e Roleta no Estúdio de Itens (`AdminItemContainerPanel.js`, `AdminItemsTab.js`):**
  * Adicionada a seção **`2.5 Configuração de Recompensas do Baú / Cápsula / Roleta`** ao selecionar os efeitos `OPEN_CHEST` ou `ROULETTE` no `/admin` -> `📦 Tabela de Itens`.
  * **Baús e Cápsulas (`CHEST` / `CAPSULE`):**
    * Permite configurar uma lista de itens entregues ao abrir, com probabilidade individual (0.01% a 100%, ex: 50% de 1 a 3 gemas, 100% de 1 arma de novato/equipamento) e quantidade mínima/máxima (ou fixa).
  * **Roleta da Sorte (`ROULETTE`):**
    * Permite configurar itens e fatias de probabilidade ponderadas somando até 100%, com barra de progresso em tempo real, aviso contra estouro de 100%, botão `⚖️ Distribuir Igualmente` e `🔄 Normalizar para 100%`.
    * Configuração de `Nº de Giros/Prêmios por Uso` e quantidade fixa ou intervalo (mín/máx) do item escolhido.
  * **Simulação Instantânea (`🎲 Testar Sorteio (Simulação)`):** Permite ao administrador testar e pré-visualizar rolagens imediatas diretamente no modal do admin antes de salvar.
* **Serviço Autoritário de Abertura no Servidor (`ItemContainerOpeningService.ts`, `PlayRouter.ts`):**
  * Rota segura `POST /api/play/characters/:charId/items/open-container` com validação estrita anti-BOLA/IDOR de posse de personagem.
  * Transação atômica que consome 1 unidade do baú/roleta na mochila, executa o sorteio autoritário e credita os itens obtidos e ouro bônus na carteira e mochila do personagem.
* **Modal Visual de Abertura e Roleta Animada no Cliente (`PlayContainerModal.js`, `PlayBagController.js`):**
  * Botões contextuais `🎁 Abrir Baú`, `💊 Abrir Cápsula` e `🎰 Girar Roleta` diretamente na Mochila do jogador.
  * Animação contínua da Roleta da Sorte com fita de itens desacelerando suavemente (ease-out) e parando exatamente no item premiado sob o marcador central.
  * Cartões de recompensa destacados com as cores oficiais de cada raridade de item e atualização em tempo real do inventário.

## [v0.38.0] - 2026-11-14
### Configuração Customizada da Função "Entrar em Luta" por Missão (`questBattleConfig`) no Estúdio de Quests
* **Painel Visual No-Code de Batalha Exclusiva da Missão (`AdminQuestBattlePanel.js`, `AdminQuestsModalDom.js`, `AdminQuestsTab.js`):**
  * Adicionada a seção **`⚔️ 4.5 Batalha Exclusiva da Missão — Configurar Função "Entrar em Luta"`** no modal de criação/edição de Quests em `/admin`.
  * Permite vincular/compartilhar qualquer monstro da tabela `monster_templates` (ou importar com 1 clique os monstros dos objetivos da quest) e customizar exclusivamente para a luta daquela missão (sem alterar o monstro original no banco):
    * **Quantidade de monstros a spawnar (`quantity`)**: `1` a `25`.
    * **Patamar na Luta (`variantTier`)**: `NORMAL` (Básico 1x), `LEADER` (`👑 [LÍDER]` 2x Status/Recompensa) ou `BOSS` (`💀 [BOSS]` 4x Status/Recompensa).
    * **Nível (`levelMode`: `FIXED` | `PLAYER_LEVEL`, `level`)**.
    * **Nome Customizado (`customNamePtBr`)**, **Elemento (`elementCode`)**, **Raça (`raceCode`)**, **Rank (`rarityTier`: `F..SS`)**, **Estilo (`combatStyle`: `MELEE` | `RANGED`)**, **Alcance (`attackRange`)** e **Natureza do Dano (`damageType`: `PHYSICAL` | `MAGICAL`)**.
    * **Atributos Base (`baseAttributes`: `VIT, STR, INT, WIS, AGI, DEX`)** e **Overrides Diretos de Status Finais de Combate (`combatOverrides`)**.
    * **Habilidades (`skillIds`)** equipadas pelo monstro especificamente nessa luta.
* **Geração Autoritária no Servidor e Integração no Cliente (`MonsterCombatBuilder.ts`, `PlayRouter.ts`, `PlayQuestsController.js`):**
  * `MonsterCombatBuilder.buildCustomQuestMonsterUnits` instancia os monstros customizados da missão preservando `monsterTemplateId`, `raceCode` e `variantTier` para que a vitória contabilize normalmente nos objetivos da quest.
  * `POST /api/play/combat/quest-battle` verifica `questBattleConfig.enabled` e inicia a luta no Véu com todos os grupos e atributos customizados configurados na missão.

## [v0.37.0] - 2026-11-14
### Requisito de Eliminar Líderes (`👑 [LÍDER]`) e Bosses (`💀 [BOSS]`) na Tabela e Estúdio No-Code de Quests
* **Objetivos de Eliminar Líderes e Bosses em Quests Normais e Meta (`AdminQuestsModalDom.js`, `AdminQuestsTab.js`, `AdminMetaQuestsPanel.js`):**
  * Adicionados os botões rápidos **`➕ 👑 Matar Líder`** e **`➕ 💀 Matar Boss`** no construtor visual de objetivos do `/admin`.
  * Adicionado o seletor **`👑/💀 Requisito de Líder ou Boss`** (`variantTier`: `ANY`, `LEADER`, `BOSS`, `NORMAL`) tanto em objetivos de **Monstro Específico** (ou Qualquer Monstro) quanto de **Raça** e em **Quests Meta Procedurais**, permitindo criar missões como *"Eliminar 1x 💀 Boss de Galinha Colorida"* ou *"Eliminar 2x 👑 Líder de Momo"*.
* **Validação Autoritária por Patamar no Servidor (`CombatUtilityHelper.ts`, `QuestProgressService.ts`, `MetaQuestProceduralEngine.ts`):**
  * `CombatUtilityHelper.buildDefeatedBatch` agrupa os abates preservando `variantTier` (`NORMAL`, `LEADER`, `BOSS`).
  * `QuestProgressService.recordBattleVictoryBatch` valida estritamente o patamar exigido (`LEADER` ou `BOSS`) antes de contabilizar o progresso do objetivo.

## [v0.36.0] - 2026-11-14
### Novo Sistema de Escalonamento de Nível (-10 a +10, +20%/Nv), Multiplicadores de Rank (F..SS) e Hierarquia de Monstros (Básico, Líder e Boss)
* **Variação de Nível de Monstros em Mapas (`MonsterCombatBuilder.resolveBalancedMapMonsterLevel`):**
  * Os monstros nascem com variação de **`-10` a `+10`** em relação ao nível do mapa (`requiredLevel`), com mínimo nível 1 e sem teto artificial em 100 (ex: mapa nível 100 gera monstros entre nível **90 e 110**).
* **Bônus de Atributos por Nível (`MonsterCombatBuilder.buildMonsterUnit`):**
  * Cada nível acima de 1 aplica **`+20%` nos atributos base** do monstro (`1 + (mobLvl - 1) * 0.20`).
* **Tabela Oficial de Multiplicadores e Bônus por Rank (`RARITY_PROFILES`):**
  * **Rank F:** `1.0x` em tudo (HP/MP, Ataque Físico/Mágico, Defesa Física/Mágica), `+0%` Crítico, `+0` Precisão.
  * **Rank D:** `1.3x` em tudo, `+0%` Crítico, `+0` Precisão.
  * **Rank C:** `1.5x` em tudo, `+5%` Crítico, `+0` Precisão.
  * **Rank B:** `1.8x` em tudo, `+5%` Crítico, `+5` Precisão.
  * **Rank A:** `2.1x` em tudo, `+10%` Crítico, `+5` Precisão.
  * **Rank S:** `2.7x` em tudo, `+15%` Crítico, `+5` Precisão.
  * **Rank SS:** `4.0x` em tudo, `+20%` Crítico, `+10` Precisão.
* **Hierarquia de Monstros em Encontros (`BÁSICO`, `LÍDER`, `BOSS` em `TemporaryCombatController.ts`, `CombatUtilityHelper.ts`, `CharacterInventoryService.ts`, `play.js`):**
  * **Básico (`NORMAL`):** Atributos `1x`, tamanho original (`1.0x`) e recompensa `1x`.
  * **Líder (`LEADER`):** `30%` de chance calculada individualmente para cada monstro spawnado (máximo de `2` por encontro quando não há Boss), **`2x` nos atributos base**, modelo levemente maior (`1.28x`), aura e nome em coloração diferenciada (`#38bdf8`) com tag `👑 [LÍDER]` e **`2x` mais recompensas** (Ouro, EXP e rolagens de Loot/Drops) ao ser derrotado.
  * **Boss (`BOSS`):** `5%` de chance de spawnar (limite de `1` por encontro e impede o nascimento de Líderes junto com ele), **`4x` nos atributos/status**, modelo significativamente maior (`1.65x`), aura/coloração diferenciada (`#fb7185`) com tag `💀 [BOSS]` no nome e **`4x` mais recompensas** (Ouro, EXP e rolagens de Loot/Drops) ao ser derrotado.

## [v0.35.0] - 2026-11-14
### Editor Visual de HUDs na Engrenagem de Configurações do Cliente (/play) com Persistência Local
* **Acesso Direto pelo Menu da Engrenagem (`#hudSettingsBtn` -> `#hudSettingsModal` em `PlayHudController.js`):**
  * Adicionada a opção **`📐 Personalizar Interface (HUDs)`** com o botão **`🎨 Editar HUDs`** dentro do modal de configurações do jogo (funciona tanto no modo exploração quanto durante batalhas no Véu).
* **Editor Visual No-Code no Próprio Cliente (`PlayClientHudEditor.js` & `PlayUiLayoutApplier.js`):**
  * **Click & Drag + 8 Alças de Redimensionamento/Escala:** O jogador pode clicar em qualquer HUD na tela e arrastar para mover (com guias de centro) ou puxar os 4 cantos (Escala `0.4x` a `2.2x`) e as 4 bordas (Largura/Altura em pixels).
  * **Estilo Visual sem Troca de Imagens:** Permite ao jogador personalizar Escala, Transparência (`opacity`), Visibilidade (`visible`), Cor de Fundo, Cor da Borda, Cor do Texto e Arredondamento (`borderRadiusPx`), bloqueando estritamente qualquer alteração de imagens ou ícones oficiais do servidor.
  * **Persistência Isolada por Cliente (`localStorage`):** Salva as preferências na chave `etheria_client_hud_overrides_v1` exclusivamente no navegador/dispositivo do jogador, mesclando sobre o layout base do servidor sem afetar o banco de dados global nem outros jogadores, com opção de restaurar o padrão original a qualquer momento.

## [v0.34.0] - 2026-11-14
### Studio Visual No-Code (Click & Drag, Redimensionamento, Cores e Troca de Ícones) e Criação da HUD de Chat
* **Nova HUD Visual de Chat Multi-Canal (`#hudChatSection` / `HUD_CHAT` em `PlayHudController.js` & `play_chat_and_modals.css`):**
  * Criada a HUD de Chat com abas de canal (`Geral`, `Mapa`, `Grupo`, `Sistema`), área de histórico de mensagens, barra de digitação com botão de envio (`➤`) e botão de minimizar/expandir (`▼` / `💬`).
  * Registrada automaticamente no banco (`HUD_CHAT`) para posicionamento e estilização visual nos 3 layouts (`Mobile Vertical`, `Mobile Horizontal` e `Desktop`).
* **Studio Visual No-Code WYSIWYG para HUDs, Modais e Interfaces (`AdminUiStageRenderer.js`, `AdminUiLayoutsTab.js`, `PlayUiLayoutApplier.js`):**
  * **Palco Visual Fiel em Tempo Real:** Exibe a interface real do jogo (HUDs de Exploração + Chat, HUDs de Batalha Wild Rift ou Modais) na resolução exata do layout selecionado (`📱 Mobile Vertical 390×844`, `📲 Mobile Horizontal 844×390` e `🖥️ Desktop 1280×720`).
  * **Click & Drag + 8 Alças de Redimensionamento/Escala:** Clique em qualquer HUD ou Modal no palco para selecioná-lo, arraste para mover livremente (com guias de alinhamento central e grade opcional de 5px) ou puxe os 4 cantos (escala) e as 4 bordas (largura/altura em pixels).
  * **Customizador Visual de Cores e Bordas:** Seletores visuais de cor (`<input type="color">`) para Fundo, Borda, Texto, Brilho/Sombra e Arredondamento (`borderRadiusPx`), com opção de sincronizar o estilo nos 3 layouts simultaneamente.
  * **Galeria Visual para Troca de Ícones e Imagens de Botões:** Permite trocar o ícone principal, textura de fundo ou ícones individuais de sub-botões (como cada um dos 6 botões do Menu Inferior, moldura/retrato do Avatar, moedas, anel/centro do Joystick e atalhos) clicando na galeria de assets ou enviando imagem do computador.

## [v0.33.0] - 2026-11-14
### Unificação de Pets com a Tabela de Monstros (Remoção de Captura) e Editor Admin de HUDs, Modais e Interfaces nos 3 Layouts
* **Remoção Completa do Sistema de Captura e da Tabela Separada de Pets (`schema.prisma`, `AdminRouter.ts`, `TemporaryCombatController.ts`, `AdminMonstersTab.js`):**
  * **Extinção da Tabela de Pets (`pet_templates`):** Removido o modelo `PetTemplate`, controlador `AdminPetsController.ts`, aba `AdminPetsTab.js` e todos os endpoints `/api/admin/pet-templates`.
  * **Remoção de Sistemas de Captura/Domesticação:** Removidos efeitos `CATCH_PET` de itens, objetivos de missão `TAME_PET` ("Domar Pet") e itens de cápsula de captura.
  * **Unificação Monstro + Pet na Tabela de Monstros (`monster_templates`):** Adicionado controle direto na tabela de Monstros (`🐾 Disponível como Pet`, checkbox rápido na tabela e filtro dedicado). Quando marcado, o monstro atua tanto como monstro quanto como pet disponível no jogo, herdando **100% dos mesmos atributos base, atributos de combate, habilidades (`skillIdsJson`), elemento, raça, raridade e rank**, mantendo o impacto integral da raridade (`MonsterCombatBuilder.buildMonsterUnit`) em seus atributos.
* **Nova Tabela Admin para Editar Posição e Tamanho de HUDs, Modais e Interfaces nos 3 Layouts (`ClientUiLayoutTemplate`, `AdminUiLayoutsController.ts`, `AdminUiLayoutsTab.js`, `PlayUiLayoutApplier.js`):**
  * **Persistência Autoritária no PostgreSQL + Snapshot (`client_ui_layout_templates`):** Catálogo com as 24 interfaces oficiais do cliente divididas em `EXPLORE_HUD` (8 HUDs de exploração), `COMBAT_HUD` (5 HUDs de batalha no Véu), `MODAL` (10 janelas/modais) e `INTERFACE` (gaveta GM).
  * **Edição Independente nos 3 Layouts (`📱 Mobile Vertical`, `📲 Mobile Horizontal` e `🖥️ Desktop`):** Permite configurar Âncora Horizontal/Vertical (`DEFAULT`, `LEFT`, `CENTER`, `RIGHT` / `TOP`, `CENTER`, `BOTTOM`), `offsetX (px)`, `offsetY (px)`, `scale`, `widthPx`, `heightPx`, `maxWidthVw`, `maxHeightVh`, `opacity` e `visible`, com pré-visualização gráfica proporcional em tempo real no `/admin`.
  * **Aplicador Dinâmico no Cliente (`PlayUiLayoutApplier.js`):** Aplica automaticamente as coordenadas, dimensões, escala e visibilidade do layout ativo (`MOBILE_PORTRAIT`, `MOBILE_LANDSCAPE`, `DESKTOP`) em tempo real no `/play`.

## [v0.32.0] - 2026-11-14
### Correção do Modal de Criação e Edição de Pets na Rota /admin
* **Implementação Canônica de `openModal` na Classe `EtheriaAdminStudio` (`admin.js`):**
  * Declarado o método canônico `openModal(id)` na classe base de administração, espelhando `closeModal(id)` e garantindo abertura limpa com `display = 'flex'`.
* **Blindagem e Injeção Defensiva na Aba de Pets (`AdminPetsTab.js`):**
  * Chamada de `AdminPetsTab.injectModalDom()` antes da abertura de criação ou edição, garantindo que o `#petModal` exista mesmo se a aba for aberta dinamicamente.
  * Adicionado fallback seguro tanto em `openCreatePetModal` e `openEditPetModal` quanto em `closeModal` ao salvar, prevenindo `TypeError: this.openModal is not a function`.
  * CRUD completo de Pets 100% operacional no painel administrativo `/admin`.

## [v0.31.0] - 2026-11-14
### Iniciação de Treino no Véu nas Missões, Mapa Mundo Pan & Zoom com Nomes Reais e Correção Visual/Numérica da Ficha do Personagem
* **Iniciação de Treino no Véu Diretamente nos NPCs e no Diário (`PlayRouter.ts` & `PlayQuestsController.js`):**
  * **Botão de Ação Imediata no NPC:** Ao conversar com a Sentinela/Batedora Ren (ou qualquer NPC de missão com objetivo de combate em andamento), o modal exibe o botão `⚔️ Entrar no Véu (Iniciar Treino / Combate)`.
  * **Disponibilidade no Diário de Missões:** O mesmo botão está presente no Diário de Missões (`📜 Missões`), permitindo acionar a fenda do Véu de qualquer ponto da vila.
  * **Rota Autoritária de Combate de Missão:** `POST /api/play/combat/quest-battle` instancia a arena do Véu com aberrações de treino escaladas ao nível inicial (Lv 1-3), eliminando a necessidade de tentar transitar para mapas de nível 10 (Pantanal das Nuvens).
* **Mapa Mundo Interativo com Pan & Drag, Zoom In/Out e Nomes Reais dos Pontos (`PlayMapModalController.js` & `play_hud.css`):**
  * **Nomes dos Pontos Corrigidos:** Resolução dos rótulos via `p.customLabel || mapName || p.refLabel`, eliminando o fallback genérico "Ponto" e exibindo "Vila Izumo", "Dong Xuen", "Subúrbio Leste", "Pantanal das Nuvens", etc.
  * **Pino de Localização do Jogador Corrigido:** Mapeamento de `p.gameMapId`, posicionando com precisão o pin `📍 VOCÊ ESTÁ AQUI` sobre Vila Izumo com pulso dourado.
  * **Motor de Pan & Drag (Arrastar):** O mapa agora pode ser arrastado livremente com o cursor do mouse (`cursor: grab / grabbing`) ou com 1 dedo no mobile.
  * **Zoom In/Out Fluido:** Suporte à roda do mouse, pinça com 2 dedos no mobile (pinch-to-zoom) e botões flutuantes táteis `[+]`, `[-]` e `[⟲ Reset]`.
  * **Remoção de Scrollbars Feias:** Eliminação de barras de rolagem nativas e compatibilidade total com mobile vertical, mobile horizontal e desktop.
* **Correção Numérica e Visual da Ficha do Personagem (`PlayBagController.js`):**
  * **Correção das Porcentagens Procedurais:** Eliminada multiplicação redundante por 100 em atributos já pontuados em base percentual (Chance Crítica ~11%, Dano Crítico ~130%, Precisão ~104%, Esquiva ~15%), erradicando números aberrantes de milhares de porcento.
  * **Prevenção de Extrapolação de Texto (Anti-Overflow):** Rótulos concisos e limpos com truncamento automático (`text-overflow: ellipsis`) e números fixos alinhados à direita, impedindo corte lateral ou estouro do modal.

---

## [v0.30.0] - 2026-11-14
### Ficha Completa do Personagem (Atributos Base e Combate), Distribuição Autoritária e Desbloqueio Canônico das Quests do Capítulo 1
* **Ficha Completa do Personagem na HUD (`PlayBagController.js`):**
  * **Exibição dos 6 Atributos Base:** `VIT`, `STR`, `INT`, `WIS`, `AGI`, `DEX` exibidos em cartões individuais com detalhamento de Base, Crescimento por Level Up e Pontos Distribuídos (`B + C + D = Total`).
  * **Distribuição Autoritária de Pontos Livres:** Quando o personagem possui pontos acumulados por Level Up (`unspentStatPoints > 0`), a HUD exibe um banner dourado de destaque e botões `+1` em cada atributo base.
  * **Endpoint Autoritário no Servidor (`PlayRouter.ts`):** `POST /api/play/characters/:id/distribute-stats` valida posse do personagem, desconta pontos disponíveis e atualiza atomicamente `distributedStatsJson` no PostgreSQL.
  * **Status de Combate Derivados:** Grid com 18 atributos de combate calculados proceduralmente via matriz de conversão (`attributeConversions`) somados aos bônus dos equipamentos equipados, com badges visuais `(+X)` em verde claro.
* **Desbloqueio e Correção Canônica da Linha de Quests do Capítulo 1 (`AdminQuestsController.ts`, snapshot e VPS):**
  * **Eliminação de Dependências Fantasma:** Purga completa das missões protótipo obsoletas `quest_23` e `quest_24` do banco PostgreSQL e de `lowcode.snapshot.json`, que impediam a liberação das missões canônicas `quest_main_02` e `quest_main_03`.
  * **Filtro Estrito de Quests Ativas:** `AdminQuestsController.ts` atualizado para exigir `q.isActive !== false` no cálculo de linearidade do capítulo.
  * **Progressão Fluida Validada em Produção:** Testada e validada a cadeia de Izumo (Ep 1-1 a 1-5) com transição imediata de NPC turn-in para giver da próxima missão e indicadores `!` e `?` dinâmicos sobre a cabeça dos NPCs.

---

## [v0.29.0] - 2026-11-14
### Interface de Equipamentos (Paperdoll 12 Slots), Batalha Tátil sem Dash, Impacto Melee/Ranged e Correções de Autenticação/Login
* **Correção do Erro 401 no Mapa Mundo (`PlayMapModalController.js`):**
  * Atualização do cabeçalho de autenticação para resolução em cascata de tokens (`this.playApp?.token || localStorage.getItem('etheria_play_token') || localStorage.getItem('etheria_admin_token') || ''`).
  * Requisições para `/api/play/world-maps` agora são enviadas com autorização válida, eliminando completamente respostas 401 Unauthorized.
* **Remoção Completa da Esquiva/Dash (`ActionCombatArena.js`, `ActionMotionEngine.js`, `index.html`, `play_hud.css`):**
  * Removido o botão `#btnActDash` da HUD de combate e limpas referências no layout em arco radial mobile.
  * Removidos os atalhos de teclado ('k' / 'Shift') e o método `triggerDash()` em `ActionCombatArena.js`.
  * Removido o branch `DASH` do buffer de inputs em `ActionMotionEngine.js`, mantendo movimentação e ataques focados no combate clássico.
* **Visual Distinto do Ataque Básico na Batalha (Melee vs Ranged) (`ActionMotionEngine.js`):**
  * **Melee (`combatStyle === 'MELEE'`):** Não dispara mais projétil voador no mapa. No cast point da animação de ataque, aplica o dano diretamente no alvo e aciona burst de VFX de impacto (`spawnBurst(vfxKey, target.x, target.y - 10)`) na posição do inimigo.
  * **Ranged (`combatStyle === 'RANGED'`):** Dispara projétil via motor balístico com viagem linear/parabólica e detonação de impacto ao colidir.
* **Interface de Equipamentos na Aba Personagem e Mochila (`PlayBagController.js` & `CharacterInventoryService.ts`):**
  * **Aba Personagem (`👤 Personagem`):** Implementação de Paperdoll com 12 slots distribuídos ergonomicamente ao redor da silhueta do herói (Defesa à esquerda: Elmo, Ombreiras, Peitoral, Cinto, Calças, Botas; Centro: Modelo do personagem e ficha técnica; Armas/Acessórios à direita: Arma Principal, Arma Secundária, Amuleto, Anel, Ornamento 1, Ornamento 2).
  * Exibição do ícone real de itens equipados e placeholders com moldura translúcida escura.
  * Modal interativo ao clicar em slot equipado com detalhes e botão de "Desequipar" (`POST /api/play/characters/:id/equipment/unequip`).
  * **Aba Mochila (`🎒 Mochila`):** Itens da categoria `CHARACTER_EQUIPMENT` exibem botão "⚔️ Equipar" com chamada a `POST /api/play/characters/:id/equipment/equip`, atualizando inventário e paperdoll em tempo real.
  * `CharacterInventoryService.ts` enriquecido para retornar `equipmentSlotCode` e `combatStatBonuses` no inventário da bolsa.
* **Correção da Tela de Login Duplicada (`play.js`):**
  * No método `init()`, adicionado `return` imediato após o carregamento bem-sucedido do bootstrap e chamada a `showLobby()`.
  * Previne a sobreposição indesejada de `#playLoginScreen` sobre o lobby ao autenticar ou restaurar sessão.

---

## [v0.28.0] - 2026-11-14
### Lore Oficial de Vila Izumo: O Manto da Restauração (Lv 1 ao 10), Curadoria dos 7 NPCs e Blindagem Sagrada de Pontos de Atributos
* **Blindagem Sistêmica Sagrada de Pontos de Atributos (`QuestProgressService.ts`, `AdminQuestsController.ts`, `MetaQuestProceduralEngine.ts`):**
  * **Regra Sagrada Mandatória Imposta pelo Usuário:** NADA no jogo concede pontos livres de atributo para distribuir além da evolução de nível (`Level Up`).
  * Cada Level Up confere exatamente **5 pontos de atributo base** para o jogador distribuir livremente (`newStatPoints += 5`).
  * Nenhuma missão (`MAIN`, `SIDE`, `EPIC`, `PROFICIENCY` ou `META`), item consumível ou função externa pode dar pontos livres de atributo (`statPointsGain = 0`, `freePointsBonus: 0`, `statPoints: 0`).
  * Todas as quests existentes no banco de dados e no snapshot foram sanitizadas e travadas em `statPoints: 0`.
  * Na conclusão de missões em `QuestProgressService.ts`, o motor consulta a curva matemática oficial de `levelExperienceTemplate` para progressão consistente de níveis.
* **Arco Narrativo de 5 Missões Principais (Capítulo 1: Nível 1 ao 10 em Vila Izumo):**
  * `quest_main_01`: **"O Chamado da Restauração"** (Cap 1, Ep 1, Nv 1, Kaori -> Genpaku). Recompensa: 220 EXP, 100 Ouro, 0 Pontos Livres e concessão integral das **12 peças do Conjunto Inicial do Aprendiz** (`equip_elmo_do_aprendiz` a `equip_foco_do_aprendiz`, IDs 45 a 56) diretamente na mochila.
  * `quest_main_02`: **"A Fenda e a Bolha Dimensional"** (Cap 1, Ep 2, Nv 2, Genpaku -> Ren). Ensina a natureza do Véu e combate tátil. Recompensa: 750 EXP, 250 Ouro, 0 Pontos Livres e 5x Poções HP + 5x Poções MP.
  * `quest_main_03`: **"Ecos do Éter e os Resíduos Censurados"** (Cap 1, Ep 3, Nv 4, Ren -> Mou). Introduz os resíduos etéreos e pistas de relatórios censurados do Conselho. Recompensa: 1.400 EXP, 500 Ouro, 0 Pontos Livres.
  * `quest_main_04`: **"O Sussurro da Dissidência"** (Cap 1, Ep 4, Nv 6, Mou -> Daisuke). Emboscada rebelde revelando que as bestas caçadas são na verdade âncoras vivas que mantêm o Véu selado. Recompensa: 2.100 EXP, 800 Ouro, 1 Ponto de Habilidade e 0 Pontos Livres.
  * `quest_main_05`: **"O Rompimento do Marco e a Passagem Proibida"** (Cap 1, Ep 5, Nv 8, Daisuke -> Kaori). Enfrentamento do Guardião Alfa de Izumo, abertura do portal para o Pantanal das Nuvens (`map_2`) e consagração como Agente de Nível 10 com 0 Pontos Livres.
  * Progressão total acumulada de 8.150 EXP garantindo alcance seguro do Nível 10 (45 pontos distribuíveis concedidos naturalmente pelo motor de level up ao longo dos 9 níveis).
* **Curadoria e Renomeação dos 7 NPCs de Vila Izumo (`i18n_translations` & `npc_templates`):**
  * `npc_1`: **Oficial Kaori (Acolhedora da Restauração)** (`npc_000001`) — Ponto de acolhimento e entrega do conjunto inicial.
  * `npc_2`: **Arquivista Mestre Genpaku (Sábio do Templo Ancestral)** (`npc_000014`) — Erudito cego do templo ancestral.
  * `npc_3`: **Armeiro Jinbei (Forjador de Véu)** (`npc_000024`) — Forjador ativo para missões (`isDecorationOnly: false`).
  * `npc_4`: **Sentinela Ren (Batedora do Bosque)** (`npc_000030`) — Batedora de fronteira ativa para missões (`isDecorationOnly: false`).
  * `npc_5`: **Lapidador Mou (Artífice de Essências)** (`npc_000057`) — Perito em resíduos etéreos e lapidação.
  * `npc_6`: **Comandante Daisuke (Capitão da Guarda)** (`npc_000010`) — Capitão da guarda do portão leste.
  * `npc_7`: **Alquimista Koji (Boticário de Izumo)** (`npc_000029`) — Alquimista e boticário local.
* **Persistência e Sincronização Autoritária:**
  * Banco PostgreSQL na VPS Azure (`40.65.63.193`) atualizado via migração dedicada.
  * Snapshot oficial `packages/database/snapshots/lowcode.snapshot.json` sincronizado com zero violações.

---

## [v0.27.0] - 2026-11-14
### Interface de Batalha Mobile Vertical (Mobile Portrait): Ocultação da HUD de Exploração, Overhead Bars (HP/MP) no Canvas 2.5D, Controles Táteis Wild Rift & Fuga Segura
* **Ocultação da HUD de Exploração ao Entrar em Batalha (`PlayHudController.js` & `play_hud.css`):**
  * Implementação da classe global de estado `is-in-combat` no `<body>` e método `setCombatMode(isActive)` em `PlayHudController`.
  * Ao iniciar o combate (`ActionCombatArena.openArena`), os seguintes elementos de exploração são ocultados automaticamente:
    * Mini Mapa (`#hudMinimapSection`)
    * Menus Inferiores de 6 botões (`#hudBottomMenuSection` / `#hudBottomDock`)
    * Perfil heráldico do jogador (`#hudPlayerSection` / `.hud-player-header-card`) e pets (`#hudPetsSection`)
    * Dock lateral de atalhos de exploração (`#hudShortcutsSection`)
    * D-Pad virtual touch legado e controles flutuantes de exploração (`#hudJoystickSection`, `#interactionPrompt`, `.touch-dpad`, `.hud-bottom-right`)
  * Ao encerrar o combate (`ActionCombatArena.closeArena`), todos os elementos de exploração retornam imediatamente sem flickers.
* **Barras de HP e MP Sobre a Cabeça do Modelo (Overhead Bars) no Canvas 2.5D (`play.js`):**
  * **Jogador (`COMBAT_PLAYER`):** Desenho dinâmico das barras de HP (54x5px, esmeralda `#22c55e` e vermelha sob dano crítico) e MP (54x3.5px, azul celeste `#38bdf8`) com fundo e moldura escuros (`rgba(2, 6, 23, 0.85)`), acompanhando rigorosamente as coordenadas `p.x` e `p.y` do herói conforme se move pela arena. Nome do herói mantido centralizado acima das barras.
  * **Pets (`COMBAT_PET`):** Adição de barra de MP logo abaixo da barra de HP do pet (azul celeste `#38bdf8`).
  * Remoção da barra fixa do topo `#actHudPlayerHpBar` e `#actHudPlayerMpBar` da visão do jogador, despoluindo a tela.
* **Controles Táteis Mobile-First Estilo Wild Rift / MOBA (`index.html` & `play_hud.css`):**
  * **Lado Esquerdo:** Joystick virtual de combate (`#actionJoystickZone`) posicionado de forma limpa e ergonômica para o polegar esquerdo (`bottom: 24px; left: 20px;`).
  * **Lado Direito (Layout Wild Rift Radial):**
    * **Botão de Ataque Básico (`#btnActAttack`):** Botão primário grande (70x70px), posicionado na base inferior direita (`bottom: 22px; right: 18px;`) com halo vermelho e borda chanfrada.
    * **Botão de Esquiva/Dash (`#btnActDash`):** Posicionado ergonomicamente à esquerda do ataque (`bottom: 20px; right: 98px;`).
    * **Botões de Habilidades (Slots 1 a 4):** Organizados em arco/leque radial ao redor do botão de ataque (`#btnActSkill1`, `#btnActSkill2`, `#btnActSkill3`, `#btnActSkill4` Ultimate no ápice superior direito).
  * **2 Primeiros Atalhos de Exploração em Combate (`#btnActShortcut1`, `#btnActShortcut2`):**
    * Posicionados estrategicamente à esquerda do arco de habilidades (`bottom: 74px; right: 162px;` e `bottom: 128px; right: 148px;`).
    * Exibição do ícone real do item (Poção de Vida Menor e Poção de Mana Menor) e quantidade disponível (`x5`).
    * Ativação tátil com um toque consumindo o item instantaneamente na arena com efeito de cura flutuante (`+150 HP`, `+80 MP`) sem sair da batalha.
* **Botão de Configurações (Engrenagem) & Sistema de Fuga em Batalha (`PlayHudController.js` & `ActionCombatArena.js`):**
  * **Engrenagem Preservada:** `#hudSettingsBtn` desvinculado do container interno do minimapa e fixado em `top: 12px; right: 12px; z-index: 100`, mantendo-se sempre acessível tanto na exploração quanto no meio do combate.
  * **Remoção do Botão Fixo de Fuga:** Removido o botão flutuante `.action-btn-flee` do topo da tela.
  * **Fuga Dentro da Engrenagem:** O botão `🏃 Fugir da Batalha` é renderizado de forma contextual dentro do modal de configurações (`#hudSettingsModal`) EXCLUSIVAMENTE quando o jogador estiver em combate (`isCombatActive === true`). Fora de combate, a opção de fuga não é exibida.
* **Auditoria de Linhas (Regra #7):**
  * `PlayHudController.js`: 957 linhas (estritamente < 1.000 linhas).
  * `ActionCombatArena.js`: 971 linhas (estritamente < 1.000 linhas).
  * `play.js`: 941 linhas (estritamente < 1.000 linhas).
  * `index.html`: 966 linhas (estritamente < 1.000 linhas).

---

## [v0.26.0] - 2026-11-14
### Conjunto Inicial de Equipamentos do Jogador (Nível 1): Balanceamento Universal de Combate das 12 Peças do Aprendiz
* **Adicionado & Calibrado (Game Design & Balanceamento de Sistemas):**
  * **Criação do "Conjunto do Aprendiz" (Nível 1):** Conjunto inicial completo de equipamentos cobrindo exatamente os 12 slots de combate para personagens (`ownerType = 'CHARACTER'`), sem incluir slots não-combate (vara de pesca, asa, moda ou montaria alada):
    1. 🧢 `HEAD` (`equip_elmo_do_aprendiz`): Elmo de Couro do Aprendiz (`MAX_HP: 25`, `PHYS_DEF: 4`, `MAG_DEF: 4`, `MAG_ACCURACY: 2`).
    2. 🛡️ `SHOULDER` (`equip_ombreiras_do_aprendiz`): Ombreiras de Treino do Aprendiz (`MAX_HP: 20`, `PHYS_DEF: 3`, `MAG_DEF: 3`, `PHYS_EVASION: 2`).
    3. 🥋 `CHEST` (`equip_peitoral_do_aprendiz`): Túnica Acolchoada do Aprendiz (`MAX_HP: 45`, `MAX_MP: 15`, `PHYS_DEF: 8`, `MAG_DEF: 8`).
    4. 🥋 `BELT` (`equip_cinto_do_aprendiz`): Cinto de Fivela do Aprendiz (`MAX_HP: 20`, `PHYS_DEF: 3`, `MAG_DEF: 3`, `MP_REGEN: 1`).
    5. 👖 `LEGS` (`equip_calcas_do_aprendiz`): Calças de Treino do Aprendiz (`MAX_HP: 35`, `PHYS_DEF: 6`, `MAG_DEF: 6`, `PHYS_EVASION: 2`).
    6. 👢 `FEET` (`equip_botas_do_aprendiz`): Botas de Caminhada do Aprendiz (`MAX_HP: 15`, `PHYS_DEF: 3`, `MAG_DEF: 3`, `BATTLE_MOVE_SPEED: 5`, `PHYS_EVASION: 3`).
    7. 🔮 `ORNAMENT_1` (`equip_amuleto_do_aprendiz`): Amuleto de Cobre do Aprendiz (`MAX_HP: 15`, `PHYS_ACCURACY: 4`, `MAG_ACCURACY: 4`, `CRIT_RATE: 2`).
    8. 🧿 `ORNAMENT_2` (`equip_talisma_do_aprendiz`): Talismã Protetor do Aprendiz (`MAX_MP: 15`, `PHYS_EVASION: 3`, `MAG_EVASION: 4`, `HEAL_POWER: 3`).
    9. 💍 `RING` (`equip_anel_do_aprendiz`): Anel de Latão do Aprendiz (`PHYS_ATK: 4`, `MAG_ATK: 4`, `CRIT_RATE: 3`, `CRIT_DMG: 5`).
    10. 📿 `NECKLACE` (`equip_colar_do_aprendiz`): Colar de Madeira do Aprendiz (`MAX_HP: 25`, `MAX_MP: 25`, `MP_REGEN: 1`, `HEAL_POWER: 4`).
    11. ⚔️ `WEAPON_1` (`equip_arma_do_aprendiz`): Lâmina Rúnica do Aprendiz (`PHYS_ATK: 14`, `MAG_ATK: 14`, `PHYS_ACCURACY: 6`, `MAG_ACCURACY: 6`, `ATTACK_SPEED: 0.05`, `ATTACK_RANGE: 10`).
    12. 📖 `WEAPON_2` (`equip_foco_do_aprendiz`): Grimório Protetor do Aprendiz (`MAX_MP: 20`, `PHYS_DEF: 5`, `MAG_DEF: 5`, `PHYS_EVASION: 3`, `MAG_EVASION: 3`, `HEAL_POWER: 3`).
  * **Conformidade Estrita com as Diretrizes de Balanceamento (v0.19.0+):**
    * **Universal para todas as 12 Classes:** `reqClassCodesJson: []` (livre para qualquer arquétipo: guerreiros, ladinos, curandeiros e magos).
    * **Atributos Exclusivos de Combate:** Concessão unicamente via `combatStatBonusesJson`, mantendo `baseStatBonusesJson: {}`.
    * **Economia Inicial Vinculada:** `priceGold: 0`, `isTradable: false`, `rarityTier: 'COMMON'`, `requiredLevel: 1`, `maxStack: 1`.
  * **Internacionalização Imersiva (i18n):**
    * 24 novas entradas cadastradas em `i18n_translations` com nomes e descrições ricamente contextualizados na lore da Academia de Etheria.
  * **Persistência, Snapshot e Automação:**
    * Script dedicado de seed e verificação em `scripts/seed_apprentice_equipment.mjs`.
    * Banco PostgreSQL da VPS sincronizado com os 12 novos templates de itens (`item_templates` IDs 45..56).
    * Espelhamento e cache de ícones permanentes em `apps/server/cache/mcrework/assets/equipment/icons/`.
    * Snapshot oficial `packages/database/snapshots/lowcode.snapshot.json` atualizado.

---

## [v0.25.0] - 2026-11-13
### Placa Real Unificada do Jogador: Homogeneização Esculpida de Avatar, Moldura Alada, Barras de HP/MP/XP, Metadados e Bandeja de Economia
* **Modificado & Esculpido (`play_hud.css` & `PlayHudController.js`):**
  * **Design Homogêneo e Esculpido de Peça Única:** Eliminação da separação visual entre avatar e barras. A coluna de status foi encaixada profundamente sob a asa direita da moldura (`margin-left: -26px; padding-left: 28px`), formando um único artefato heráldico contínuo.
  * **Acabamento Premium em Vidro Obsidiana e Ouro:** Fundo em gradiente suave de vidro naval escuro (`rgba(24, 32, 52, 0.96) -> rgba(7, 10, 18, 0.97)`), com bordas chanfradas em ouro trabalhado (`border-top: 1.5px solid rgba(245, 158, 11, 0.8)`, `border-right: 2px solid rgba(217, 119, 6, 0.85)`, `border-bottom: 1.5px solid rgba(180, 83, 9, 0.75)`), e chanfro interno (`box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.35)`).
  * **Linha Superior de Metadados Integrada:** Adicionado o Nome do Jogador (`#hudPlayerName`) em tipografia nobre com text-shadow dourado sutil, acompanhado de tag estilizada da Classe (`#hudPlayerClass`).
  * **Medidores Joia com Brilho de Cristal e Indicadores Numéricos:**
    * Pílulas de identificação compactas e de alto contraste (`HP`, `MP`, `XP`).
    * Medidores escavados com reflexo vítreo (`.hud-bar-sheen`).
    * Indicadores percentuais numéricos nítidos (`#hudTextHp`, `#hudTextMp`).
  * **Bandeja de Economia Integrada (Ouro & Cristais):** Ouro e Cristais agora repousam em um pedestal rebaixado esculpido na base da placa com divisor dourado sutil, eliminando qualquer aspecto de botões flutuantes soltos.
  * **Halo Sutil no Avatar (`.hud-avatar-glow`):** Gradiente radial áureo concêntrico sob a moldura alada que amarra a cuna circular à placa lateral.
* **Auditoria de Linhas (Regra #7):**
  * `PlayHudController.js`: 890 linhas (estritamente < 1.000 linhas).
  * `play.js`: 919 linhas (estritamente < 1.000 linhas).

---

## [v0.24.0] - 2026-11-13
### Integração dos 12 Avatares Oficiais de Personagens com Recorte de Precisão, Maximização de Enquadramento Facial e Suporte no HUD e Lobby
* **Adicionado & Integrado (`scripts/crop_character_portraits.py` & `apps/server/public/play/assets/hud/avatars/`):**
  * **Processamento dos 12 Heróis da Imagem Oficial:** Recorte de alta resolução dos 12 personagens seguindo fielmente a ordem oficial:
    1. `class_2` / `ladina.png`: Ladina (tranças espirais roxas, sorriso confiante).
    2. `class_1` / `espadachim.png`: Espadachim (cabelos prateados espetados, gola de armadura azul/rosa).
    3. `class_9` / `mago.png`: Mago (cabelos escuros, tiara dourada, manto verde cerimonial).
    4. `class_4` / `curandeira.png`: Curandeira (cabelos brancos, laço vermelho monumental com pena azul).
    5. `class_5` / `cacadora.png`: Caçadora (cabelos magenta com flor botânica tropical e olhos rubi).
    6. `class_10` / `paladino.png`: Paladino (cabelos azuis celestes, ombreira alada dourada de paladino).
    7. `class_7` / `barda.png`: Barda (chanel loiro com tiara floral, olhos violeta).
    8. `class_12` / `necromante.png`: Necromante (cabelos brancos, bandana rubi estampada e cachecol esmeralda).
    9. `class_11` / `atirador.png`: Atirador (cabelos lilás, máscara shinobi cobrindo o rosto e armadura azul marinho).
    10. `class_6` / `assassina.png`: Assassina (cabelos fúcsia com laço rosa, máscara amarela e ombreira espinhosa dourada).
    11. `class_3` / `guerreira.png`: Guerreira (coque tribal roxo com folhas, colar de ossos ancestrais e túnica verde).
    12. `class_8` / `lanceiro.png`: Lanceiro (cabelos carmesim espetados, faixa de combate e ombreira de crânio).
  * **Isolamento via BFS Flood-Fill & Anti-Halo Defringing:** Remoção de fundo branco exterior preservando 100% dos cabelos brancos (Espadachim, Curandeira, Necromante) e detalhes internos sem erosão.
  * **Maximização Concêntrica na Moldura:** Cada avatar foi enquadrado com foco na cabeça, olhos e expressão facial preenchendo 94% da área circular útil da moldura, assentado sobre um gradiente radial escuro e luxuoso (`#1f2c42` $\rightarrow$ `#070b14`).
* **Modificado & Integrado (`PlayHudController.js` & `PlayLobbyController.js` & `play_hud.css`):**
  * **HUD do Jogador:** `updatePlayer` agora carrega automaticamente a imagem oficial correspondente à classe (`/play/assets/hud/avatars/${classCode}.png`), substituindo os antigos ícones de spritesheet.
  * **Moldura de 96px com Avatar de 54px:** Diâmetro do avatar expandido para `54x54px` (`box-shadow: inset 0 2px 6px rgba(0,0,0,0.8)`), preenchendo o limite máximo da abertura sem nenhum vazamento nas asas da moldura.
  * **Lobby e Seleção de Classes:** Os cards dos personagens existentes e o grid de criação de novas classes agora exibem as ilustrações oficiais circulares com bordas douradas.
* **Auditoria de Linhas (Regra #7):**
  * `PlayHudController.js`: 852 linhas (estritamente < 1.000 linhas).
  * `PlayLobbyController.js`: 157 linhas (estritamente < 1.000 linhas).
  * `play.js`: 919 linhas.

---

## [v0.23.0] - 2026-11-13
### Moldura e Perfil do Jogador Ampliados, Botões Discretos de Recolhimento dos Docks e Joystick de Alto Contraste com Affordance de Movimento e Ação
* **Modificado & Ampliado (Perfil e Moldura do Jogador no Topo Esquerdo):**
  * **Moldura Dourada Alada Ampliada:** Redimensionada de 76x76px para `96x96px` (`.hud-avatar-wrapper`), elevando o destaque heroico do personagem na interface mobile.
  * **Foto de Perfil Real em 50x50px:** Ajustada concêntrica e precisamente na abertura óptica circular da moldura (`margin-top: -2px`), sem arestas vazadas.
  * **Conexão com as Barras de Status:** Placa integrada (`.hud-player-bars-col`) ajustada com `margin-left: -20px` para emergir debaixo da asa da moldura com tracks de HP/MP/XP em `130x14.5px` e badge de nível reposicionada na base da gema inferior.
* **Adicionado & Integrado (Botões Discretos de Recolhimento dos Menus e Atalhos):**
  * **Recolhimento dos Atalhos Esquerdos (`#hudCollapseShortcutsBtn`):** Mini aba vertical dourada (`17x42px`) anexada à direita da barra de atalhos. Ao tocar, aplica transição suave recolhendo a doca para a margem esquerda (`transform: translateX(-58px); opacity: 0; pointer-events: none;`) e alternando o glifo de `◀` para `▶`. Ao expandir, desliza de volta para a tela.
  * **Recolhimento do Menu Inferior (`#hudCollapseBottomMenuBtn`):** Mini aba horizontal dourada (`44x16px`) centralizada sobre o dock inferior. Ao tocar, recolhe os 6 botões para fora da tela (`transform: translateY(70px); opacity: 0; pointer-events: none;`) e alterna o glifo de `▼` para `▲`. Permite ao jogador desobstruir 100% da parte inferior da tela para combate e navegação.
* **Adicionado, Otimizado & Integrado (Joystick Virtual de Alto Contraste com Affordance de Ação):**
  * **Novos Assets Gráficos em Supersampling:**
    * `joystick_outer_ring.png` (256x256): Disco de fundo escuro, anel concêntrico dourado gravado e 8 chevrons direcionais luminescentes de alta visibilidade sobre grama, areia, masmorras ou água.
    * `joystick_center_interact.png` (180x180): Botão 3D dourado/âmbar com anel recartilhado de pegada, 4 setas internas e balão de fala/interação `💬` em alto relevo.
  * **Halo de Contraste e Badge Informativa:**
    * Adicionado `.hud-joystick-glow-halo` com gradiente radial escuro e halo dourado para contraste absoluto em qualquer terreno.
    * Adicionada badge flutuante `.hud-joystick-hint-badge` com o texto `● MOVER | AÇÃO 💬` informando com clareza imediata que o controle serve tanto para movimentação direcional quanto para interação.
    * Dial ampliado para `154x154px` e botão central para `74x74px` com animação sutil de pulso `joystickPulse`.
  * **Diferenciação Robusta Arraste vs. Clique:** Inserida trava de arraste (`this.joystickDragged`) para assegurar que movimentar o joystick nunca dispare ações acidentais de interação no momento em que o dedo é liberado.
* **Auditoria de Linhas (Regra #7):**
  * `PlayHudController.js`: 847 linhas (estritamente < 1.000 linhas).
  * `PlayMapModalController.js`: 402 linhas.
  * `play.js`: 919 linhas.

---

## [v0.22.0] - 2026-11-13
### Refinamento da HUD Mobile: Dock Inferior Unificado com Ícones Homogêneos, Atalhos Elegantes sem Mocks, Cabeçalho Integrado, Minimapa Ampliado e Modais de Mapa Local/Mundo
* **Adicionado & Integrado (`PlayMapModalController.js` - 402 linhas):**
  * **Mapa Local Expandido com NPCs:** Toque no mini mapa abre o modal `#hudExpandedMapModal` exibindo o mapa atual em alta resolução com o pino pulsante do jogador (`🟢 Você`), todos os NPCs do mapa plotados com pin de diálogo `💬` e coordenadas, portais com `🌀` e gaveta inferior de chips de NPCs com scroll suave até o alvo.
  * **Mapa Mundo Geral dos Continentes:** Botão `🗺️ Mapa Mundo` abre o modal `#hudWorldMapModal` consumindo o novo endpoint `/api/play/world-maps`. Renderiza abas dos continentes (ex: Continente 1 e Continente 2), imagem base limpa, logotipo Etheria Campus, linhas de rotas em SVG e nós de pontos com destaque em beacon dourado (`📍 VOCÊ ESTÁ AQUI`) para o setor onde o jogador está. Botão de retorno rápido ao mapa local.
* **Modificado & Otimizado (Menu Inferior & Atalhos):**
  * **Dock Inferior Unificado (`.hud-bottom-dock`):** Eliminado o espaçamento transparente desconexo entre os ícones. Os 6 botões de menu agora ficam abrigados em uma barra console com moldura dourada e fundo escuro refinado.
  * **Tamanho 100% Homogêneo:** Removida a disparidade de tamanho entre a mochila e os demais ícones; todos os 6 botões foram padronizados rigorosamente em `46x46px`.
  * **Dock de Atalhos Rápidos da Esquerda (`.hud-shortcuts-dock`):** Removidas as poções fictícias. Os 6 slots agora iniciam vazios e numerados (`1` a `6`), com gravação ornamental `❖` e molduras com relevo radial, sem gaps flutuantes transparentes.
* **Modificado & Posicionado (Cabeçalho & Minimapa):**
  * **Perfil e Barras Colados Harmoniosamente:** O avatar alado agora se conecta diretamente à placa das barras de HP/MP/XP (`margin-left: -14px`), com as barras emergindo suavemente por trás da asa dourada da moldura. Seção encolhida à esquerda (`left: 6px; top: 8px;`).
  * **Minimapa Ampliado:** Redimensionado de 106px para `126x126px` (canvas de `78x78px` com resolução interna de 160x160 para nitidez em telas retina), botão de engrenagem de 34px e coordenadas centralizadas.
* **Endpoint de Servidor (`PlayRouter.ts`):**
  * Adicionado `GET /api/play/world-maps` com autenticação de sessão do jogador para entrega dos dados de continentes, rotas e pontos cadastrados em `world_map_templates`.
* **Auditoria de Linhas (Regra #7):**
  * `PlayHudController.js`: 806 linhas.
  * `PlayMapModalController.js`: 402 linhas.
  * `play.js`: 919 linhas.
  * `PlayRouter.ts`: 410 linhas.

---

## [v0.21.0] - 2026-11-13
### Integração dos Assets Gráficos Oficiais da HUD do Jogador com Recorte de Precisão, Transparência RGBA e Aberturas Ópticas
* **Adicionado & Integrado (`scripts/crop_hud_assets.py` & `apps/server/public/play/assets/hud/`):**
  * **Recorte Computacional de Precisão Subpixel:** Processamento das 2 imagens oficiais enviadas pelo usuário (`media_1794587354286_e7e3e630.jpg` e `media_1794587355904_97ef9782.jpg`) utilizando Pillow e NumPy.
  * **Matte Alpha e Defringing:** Remoção de fundo branco exterior através de BFS flood-fill conectado (preservando brancos e reflexos internos nos metais, pergaminhos e listras da barraca), com unmultiplication para eliminação completa de halos brancos sobre qualquer superfície.
  * **Abertura Central (Aperture) nas Molduras:**
    * `minimap_frame.png`: Abertura circular no centro da bússola com antialiasing para exibição transparente e contínua do canvas do mini mapa/radar dinâmico.
    * `player_avatar_frame.png`: Abertura circular no centro do brasão alado para enquadramento perfeito da foto real do personagem/classe.
  * **9 Assets Oficiais Exportados e Integrados:**
    1. `menu_shop.png` (Banca de mercado com baú de moedas de ouro).
    2. `menu_pets.png` (Medalhão de ouro com pata e gemas coloridas).
    3. `menu_character.png` (Elmo de cavaleiro alado sobre brasão azul).
    4. `menu_inventory.png` (Mochila de aventureiro em couro com fivelas).
    5. `menu_quests.png` (Pergaminho de missões com selo de cera vermelho e fitas).
    6. `menu_events.png` (Caixa de presente festiva com laço dourado e partículas de confete).
    7. `settings_gear_icon.png` (Engrenagem dourada com gema azul central para configurações).
    8. `minimap_frame.png` (Moldura circular ornamental de bússola dourada com asas e gemas).
    9. `player_avatar_frame.png` (Moldura circular alada com topo rubi e gema inferior).
* **Modificado & Ajustado (`play_hud.css` & `PlayHudController.js`):**
  * `.hud-avatar-wrapper` e `.hud-avatar-img`: Redimensionamento concêntrico (78x78px / 40x40px) para que a foto do jogador fique perfeitamente selada dentro da janela da moldura alada, sem arestas vazadas.
  * `.hud-minimap-wrapper` e `#hudMinimapCanvas`: Redimensionamento proporcional (106x106px / 64x64px) com canvas centralizado sob a bússola dourada e botão da engrenagem alinhado no canto superior.
  * `.hud-bottom-menu-section`: Ícones com transparência pura, drop-shadow dinâmico e mochila destacada ao centro em layout mobile vertical.
  * `PlayHudController.js`: Fallback inicial do avatar atualizado de `player_avatar_frame.png` para `menu_character.png`.
* **Deploy & Validação Live no VPS Azure (`40.65.63.193`):**
  * Sincronizado via Git e deploy automatizado no VPS com serviço `etheria-campus.service` ativo (`HTTP 200`).
  * Inspeção e captura de viewport em mobile portrait (390x844px) realizadas com sucesso no Chrome DevTools MCP.

---

## [v0.20.1] - 2026-11-13
### Refinamento do Combate: Priorização de Ataque sobre Joystick, Perseguição Automática (Estilo LoL) & Retículo Visual de Alvo
* **Modificado & Otimizado (Prioridade de Ataque sobre Joystick):**
  * Corrigido o cancelamento prematuro de ataque durante a locomoção com o joystick virtual. O toque em ataque ou habilidade agora assume **prioridade total** sobre o movimento contínuo: o personagem planta os pés durante o Windup (~0.18s), executa o disparo no Cast Point e retoma automaticamente a locomoção na direção do joystick no Backswing (Kiting tátil e responsivo).
* **Adicionado (Modo de Perseguição Automática ao Alvo fora de Alcance - Estilo LoL):**
  * Ao solicitar um auto-ataque ou habilidade em um alvo que esteja além do alcance máximo, o jogo não exibe mais "FORA DE ALCANCE". Em vez disso, o motor ativa o modo `startApproach`, direcionando o personagem suavemente até o alvo e disparando o ataque no exato milissegundo em que entrar na distância válida.
* **Adicionado & Renderizado (Identificação Visual Completa do Alvo Travado):**
  * **Retículo Dinâmico no Solo:** Desenhado sob os pés do monstro focado com anel pulsante carmesim (`rgba(239, 68, 68, 0.90)`), sombra âmbar e 4 pips de mira em cruz giratória.
  * **Indicador Aéreo de Foco:** Chevron tridimensional `▼` com animação vertical flutuante sobre a cabeça do alvo.
  * **Barra de Vida Destacada:** Contorno dourado brilhante (`#f59e0b`), barra amarela de foco e prefixo `🎯 [Nome]` no topo da criatura.
  * **Anel de Alcance do Jogador:** Anel circular tracejado sutil (`rgba(56, 189, 248, 0.20)`) indicando com precisão o raio de ação ofensiva do personagem.
  * **Toque Direto em Monstros:** Área de toque ampliada na tela para seleção tátil de alvos na arena mobile.
* **Auditoria de Linhas (Regra #7):**
  * `ActionMotionEngine.js`: 534 linhas.
  * `ActionCombatArena.js`: 965 linhas.
  * `ActionSkillEngine.js`: 683 linhas.
  * `ActionVfxRenderer.js`: 371 linhas.
  * `play.js`: 920 linhas.
  * `ArenaPhysicsSolver.js`: 471 linhas.

---

## [v0.20.0] - 2026-11-13
### Motor de Combate Fluido (Action MOBA Engine): 5 Fases de Fluidez, Ciclo de Ataque Tríplice (Windup, Cast Point, Backswing Cancel / Kiting), Desacoplamento de Mira, Input Buffering, Cinemática com Deslize Vetorial e Auto-Attack Resets
* **Adicionado & Integrado (`ActionMotionEngine.js` - 478 linhas):**
  * **Fase 1: Ciclo de Ataque Tríplice:** Divisão do ataque em **Windup** (preparação pré-ataque proporcional a `attackSpeed`), **Cast Point** (momento exato onde o projétil/dano nasce) e **Backswing** (recuperação pós-disparo). Projéteis nunca mais nascem no frame zero.
  * **Fase 1: Orb-Walking & Kiting:** Cancelamento imediato do backswing por qualquer ordem de movimento ou habilidade assim que o Cast Point é atingido, permitindo que o jogador se mova livremente enquanto o projétil viaja pelo ar sem perder cadência de dano.
  * **Fase 2: Desacoplamento de Mira e Facing Lock:** O personagem trava a rotação e postura de frente para o alvo durante o Windup e Cast Point (`facingDir`), impedindo terminantemente que o loop de física sobrescreva a direção com o vetor de corrida (`vx, vy`). Adeus tiros de costas!
  * **Fase 3: Input Buffering (Janela de Tolerância de 160ms):** Cliques de auto-ataque, skills (1 a 4) e dash realizados em micro-intervalos de cooldown ou recuperação são enfileirados em buffer e executados no primeiro frame livre, eliminando cliques perdidos e engasgos de comando.
  * **Fase 4: Cinemática Suave e Deslize Vetorial Contínuo (`ArenaPhysicsSolver.moveWithContinuousSlide`):**
    * Adicionada aceleração progressiva (`ACCELERATION_RATE = 24.0`) e desaceleração suave (`DECELERATION_RATE = 28.0`) via lerp responsivo.
    * Substituído o bloqueio axial seco por **projeção tangencial de velocidade na normal da elipse da arena e em obstáculos** (`v_tangent = v - (v · normal) * normal`), permitindo deslize fluido ao longo de bordas sem prender o personagem.
  * **Fase 5: Auto-Attack Resets e Combos Mecânicos:** Dash e habilidades instantâneas agora reiniciam o temporizador de auto-ataque e cancelam o backswing, habilitando combos fluidos de alto teto de habilidade motora (`Auto-Ataque -> Cast Point -> Dash -> Auto-Ataque Imediato`).
* **Modularização & Arquitetura (Regra #7):**
  * `ActionMotionEngine.js`: 478 linhas.
  * `ActionCombatArena.js`: 961 linhas (refatorado e mantido estritamente abaixo de 1.000 linhas).
  * `ActionSkillEngine.js`: 683 linhas.
  * `ArenaPhysicsSolver.js`: 471 linhas.
* **Testes & Validação:**
  * Teste unitário completo em `tests/test_action_motion_engine.mjs` cobrindo as 5 fases com 100% de sucesso.

---

## [v0.19.0] - 2026-11-13
### Revisão da Tabela de Equipamentos e Armas: Atributos Exclusivos de Combate, Remoção de Preço em Ouro & Layout Adaptativo
* **Modificado & Refinado (Atributos Exclusivos de Combate na Arena Action):**
  * Equipamentos e armas configurados para conceder **exclusivamente bônus diretos de combate** (`combatStatBonusesJson`), sem bônus de atributos base (`baseStatBonusesJson: {}`).
  * Modal reformulado com 16 atributos de combate divididos em 4 famílias intuitivas:
    * ⚔️ **Poder Ofensivo & Alcance:** Ataque Físico (`PHYS_ATK`), Ataque Mágico (`MAG_ATK`), Poder de Cura (`HEAL_POWER`), Alcance do Ataque (`ATTACK_RANGE`).
    * 🛡️ **Sobrevivência & Sustentação:** Vida Máxima (`MAX_HP`), Mana Máxima (`MAX_MP`), Defesa Física (`PHYS_DEF`), Defesa Mágica (`MAG_DEF`).
    * ⚡ **Velocidade & Crítico:** Vel. Batalha (`BATTLE_MOVE_SPEED`), Vel. Ataque (`ATTACK_SPEED`), Taxa Crítica (`CRIT_RATE`), Dano Crítico (`CRIT_DMG`).
    * 🎯 **Precisão & Esquiva:** Precisão Física (`PHYS_ACCURACY`), Esquiva Física (`PHYS_EVASION`), Precisão Mágica (`MAG_ACCURACY`), Esquiva Mágica (`MAG_EVASION`).
* **Removido (Valor em Moedas de Ouro):**
  * Campo de preço em ouro (`priceGold`) removido do formulário de cadastro/edição, da tabela desktop e dos cards móveis (equipamentos não serão comercializados pelo jogo).
* **Adicionado & Aprimorado (Layout Adaptativo Mobile Vertical e Desktop):**
  * **Visão Desktop:** Tabela ampla e limpa sem colunas obsoletas de ouro ou atributos base, com coluna dedicada destacando todos os bônus de combate ativos em tags coloridas.
  * **Visão Mobile Vertical:** Grid adaptativo de cards touch-friendly (`.equipment-mobile-card`) otimizado para celulares em modo retrato (`@media (max-width: 860px)`), com botões com área de toque mínima de 42px, tags estilizadas de slot e bônus de combate em destaque.
  * Barra de busca rápida em tempo real por nome/código/lore e filtros instantâneos por **Slot de Equipamento**, **Categoria** (Personagem / Pet) e **Raridade**.
* **Arquitetura Modular (Regra #7):**
  * Modal desacoplado no submódulo [`AdminEquipmentModalDom.js`](file:///C:/Users/Dell/.gemini/antigravity/scratch/etheria-campus/apps/server/public/admin/js/AdminEquipmentModalDom.js) (238 linhas) e lógica central em [`AdminEquipmentsTab.js`](file:///C:/Users/Dell/.gemini/antigravity/scratch/etheria-campus/apps/server/public/admin/js/AdminEquipmentsTab.js) (637 linhas), mantendo ambos estritamente abaixo do limite de 1.000 linhas.

## [v0.18.0] - 2026-11-13
### Revisão Profunda da Tabela de Monstros: Atributos Base de Combate & Layout Adaptativo Mobile Vertical e Desktop
* **Adicionado & Integrado no Banco de Dados (Schema & Snapshot):**
  * Campo `baseCombatAttributesJson Json? @default("{}") @map("base_combat_attributes_json")` adicionado ao model `MonsterTemplate` em `packages/database/prisma/schema.prisma`.
  * Sincronização em `packages/database/src/SnapshotManager.ts` garantindo preservação de atributos de combate na exportação/importação de snapshots JSON para o Git.
* **Adicionado (Edição Completa de Atributos Base de Combate de Monstros):**
  * Novos campos de configuração no modal de Monstros (`AdminMonsterModalDom.js`):
    * 🏃 **Velocidade de Movimento em Batalha (`BATTLE_MOVE_SPEED`):** padrão 160 px/s (80 a 400 px/s).
    * ⚔️ **Velocidade de Ataque (`ATTACK_SPEED`):** padrão 1.0 atks/s (0.2 a 3.5 atks/s).
    * 💥 **Taxa de Crítico (`CRIT_RATE`):** padrão 5% (0 a 80%).
    * ⚡ **Dano Crítico (`CRIT_DMG`):** padrão 150% (100 a 300%).
    * 🎯 **Precisão Física (`PHYS_ACCURACY`):** padrão 95% (20 a 125%).
    * 💨 **Esquiva Física (`PHYS_EVASION`):** padrão 5% (0 a 75%).
    * 🔮 **Precisão Mágica (`MAG_ACCURACY`):** padrão 95% (20 a 125%).
    * ✨ **Esquiva Mágica (`MAG_EVASION`):** padrão 5% (0 a 75%).
  * Backend (`MonsterCombatBuilder.ts` e `AdminMonstersController.ts`) integrado para aplicar `BATTLE_MOVE_SPEED` como piso não-derivado antes do escalonamento de AGI e ler `ATTACK_SPEED`, precisões e esquivas diretamente nas batalhas in-game e simuladas.
* **Adicionado & Aprimorado (Layout Adaptativo Mobile Vertical e Desktop):**
  * **Visão Desktop:** Tabela ampla e elegante com coluna dedicada de **Atributos de Combate** exibindo Velocidade de Movimento, Velocidade de Ataque, Crítico, Precisão e Desvio ao lado dos Atributos Base e Drops.
  * **Visão Mobile Vertical:** Grid adaptativo de cards touch-friendly (`.monster-mobile-card`) otimizado para celulares em modo retrato (`@media (max-width: 860px)`), com botões de toque generosos (`min-height: 42px`), chips de raça, elemento, estilo e estatísticas em destaque.
  * Barra de busca rápida em tempo real por nome/código/lore e filtros instantâneos por **Rank de Raridade** (SS a F) e **Elemento**.
* **Arquitetura Modular (Regra #7):**
  * Modal desacoplado no submódulo [`AdminMonsterModalDom.js`](file:///C:/Users/Dell/.gemini/antigravity/scratch/etheria-campus/apps/server/public/admin/js/AdminMonsterModalDom.js) (307 linhas) e lógica central em [`AdminMonstersTab.js`](file:///C:/Users/Dell/.gemini/antigravity/scratch/etheria-campus/apps/server/public/admin/js/AdminMonstersTab.js) (842 linhas), mantendo ambos rigorosamente abaixo do limite mandatório de 1.000 linhas.

## [v0.17.0] - 2026-11-12
### Mapas Gerais: Criação Livre de Pontos e Linhas, Vínculo com Mapas & Layout Mobile Vertical
* **Modificado & Limpo (Pontos e Linhas Anteriores Excluídos):**
  * Pontos e rotas prévios excluídos em ambos os continentes no PostgreSQL e no snapshot oficial (`lowcode.snapshot.json`).
  * `AdminWorldMapsSeeds.ts` atualizado com arrays vazios (`pointsJson: []`, `routesJson: []`), deixando a tela limpa para o administrador desenhar seu próprio mundo.
* **Adicionado (Sistema Interativo Livre de Criação & Edição de Pontos e Ligações):**
  * **Modo Selecionar / Mover (`SELECT`):** Clicar em qualquer ponto para inspecionar, editar ou arrastar livremente pelo mapa em tempo real com atualização contínua de coordenadas e linhas conectadas.
  * **Modo Criar Ponto (`ADD_POINT`):** Clique direto em qualquer coordenada do mapa para criar instantaneamente um novo ponto com auto-incremento de ID, seleção imediata e foco no formulário de nome e vínculo de mapa.
  * **Modo Criar Ligação (`CONNECT`):** Clique no ponto de origem e em seguida no ponto de destino para traçar a rota vetorial entre eles com suporte a encadeamento sequencial e linha guia de orientação.
  * **Modo Excluir (`DELETE`):** Exclusão com um clique diretamente no ponto (removendo também todas as linhas associadas) ou exclusão de rotas individuais clicando nas linhas do mapa.
  * **Botão "Limpar Todos":** Permite resetar todos os pontos e rotas do continente selecionado com diálogo de confirmação.
* **Adicionado (Inspetor de Ponto & Vínculo com GameMap):**
  * Edição de nome/rótulo customizado no mapa.
  * Destacar ponto como Cidade/Vila Principal (`isCity = true`, com halo dourado e proporções maiores) ou Campo/Região de Passagem.
  * Vínculo a mapas existentes da Tabela de Mapas com busca e filtro em tempo real por nome/ID.
  * Lista de ligações ativas do ponto com botão de remoção rápida `✕` para cada rota conectada.
* **Adicionado & Aprimorado (Layout Mobile Vertical & Modularização):**
  * Layout responsivo em coluna única (`@media (max-width: 960px)`) com botões de toque generosos (`min-height: 38px`), mantendo o mapa no topo e painéis empilhados verticalmente no mobile.
  * Controles de Zoom in/out e Reset (`100%`) no mapa para edição cirúrgica em telas móveis verticais.
  * Divisão estrita em responsabilidade única com o submódulo [`AdminWorldMapsDom.js`](file:///C:/Users/Dell/.gemini/antigravity/scratch/etheria-campus/apps/server/public/admin/js/AdminWorldMapsDom.js) e [`AdminWorldMapsTab.js`](file:///C:/Users/Dell/.gemini/antigravity/scratch/etheria-campus/apps/server/public/admin/js/AdminWorldMapsTab.js), mantendo ambos rigorosamente abaixo do limite de 1.000 linhas da Regra #7.

## [v0.16.0] - 2026-11-12
### Interface Principal do Jogador Mobile Portrait (HUD Fiel à Referência & Modular)
* **Adicionado (Assets Gráficos em `apps/server/public/play/assets/hud/`):**
  * Moldura ornamental circular do avatar do personagem (`player_avatar_frame.png`).
  * Moldura ornamental de bússola para o minimapa (`minimap_frame.png`).
  * Ícone discreto de engrenagem para configurações (`settings_gear_icon.png`).
  * Moedas de Ouro (`gold_coin_icon.png`) e Cristais mágicos facetados (`crystal_gem_icon.png`).
  * Botão de interação central com balão de fala (`joystick_center_interact.png`) e anel de bússola (`joystick_outer_ring.png`).
  * Moldura de avatar dos pets (`pet_avatar_frame.png`) e slots de atalho (`shortcut_slot_bg.png`).
  * 6 Ícones dos botões de menu inferior sem texto (`menu_shop.png`, `menu_pets.png`, `menu_character.png`, `menu_inventory.png`, `menu_quests.png`, `menu_events.png`).
  * 6 Ícones de itens de atalho (`shortcut_potion_hp.png`, `shortcut_potion_mp.png`, `shortcut_food_bread.png`, `shortcut_scroll_teleport.png`, `shortcut_potion_antidote.png`, `shortcut_potion_buff.png`).
* **Adicionado & Integrado (`PlayHudController.js` & `play_hud.css`):**
  * **Controlador Modular:** Arquitetura orientada a objetos gerenciando posição, visibilidade, estado dos pets e binding de dados reativo.
  * **Topo-Esquerdo:** Avatar do jogador (recorte circular da thumb do personagem + moldura dourada), Nível, barras estilizadas de HP/MP/XP com gradiente e contadores de Ouro e Cristal.
  * **Topo-Direito:** Mini Mapa dinâmico em tempo real exibindo a fatia do mapa centrada no jogador com marcador ciano direcional, coordenadas dinâmicas e engrenagem de configurações.
  * **Lateral Esquerda:** Coluna vertical com 6 slots de atalho rápido para uso de poções e itens.
  * **Lateral Direita:** HUD de pets equipados com regra estrita: exibida SOMENTE quando houver pet equipado (0 oculto, 1, 2 ou 3).
  * **Canto Inferior Direito:** Joystick virtual analógico com dial bússola e botão de interação central para NPCs, portais e ações.
  * **Barra Inferior:** 6 botões de menu sem texto com ícones destacados e feedback tátil.
* **Integrado no Backend (`GamePlayController.ts` & `AssetMirrorService.ts`):**
  * Inclusão e serialização de `pets` no bootstrap do jogador e inclusão dos 21 assets da HUD no manifesto de download local (`/api/play/assets-manifest`).

---

## [v0.15.0] - 2026-11-12
### Arquitetura Sagrada de Assets: Isolamento Estrito Client-Servidor & Espelhamento Automático no Salvar
* **Arquitetura & Governança de Assets (`AGENTS.md` Cláusula 10, `docs/ARCHITECTURE.md`, `docs/HANDOFF.md`):**
  * **Papel Estrito do GitHub (`mcrework`):** O repositório remoto no GitHub funciona exclusivamente como catálogo/galeria de autoria para a rota `/admin` durante a navegação, seleção e edição de entidades.
  * **Instalação Imediata no Servidor ao Salvar:** No momento em que o admin salva qualquer registro nas tabelas do banco de dados, o servidor imediatamente baixa e instala os assets vinculados no disco local da VPS (`apps/server/cache/mcrework/`), caso ainda não estejam em cache.
  * **Isolamento Total do Client (`/play`):** O cliente do jogo comunica-se estrita e exclusivamente com o servidor do jogo (`/api/assets/*`, `/api/play/*`), com zero tráfego direto para o GitHub.
  * **Comunicação do Admin (`/admin`):** O `/admin` comunica-se com o servidor para persistência e dados, consultando o GitHub apenas para listar as miniaturas das galerias de escolha.
* **Implementado (Gatilhos Automáticos de Espelhamento em todos os Controladores Admin):**
  * **`AssetMirrorService.ts`:** Novos métodos de espelhamento dedicados: `mirrorMapImage`, `mirrorClassAssets`, `mirrorNpcAssets`, `mirrorMonsterAssets`, `mirrorPetAssets`, `mirrorMountAssets`, `mirrorItemIcon` e `mirrorSkillOrEffectAssets`.
  * **Gatilhos em Controladores:** `AdminMapsController` (mapas, classes, NPCs), `AdminMonstersController`, `AdminPetsController`, `AdminFlyingMountsController`, `AdminEquipmentsController`, `AdminItemsController` e `AdminSkillsController` disparam o espelhamento de disco local imediatamente ao criar ou atualizar entidades.
  * **Injeção de Dependências:** Instância singleton de `AssetMirrorService` injetada nos controladores em `apps/server/src/index.ts`.

---

## [v0.14.0] - 2026-11-12
### Limite Estrito de Bordas do Mapa e Câmera (Zero Área Preta), Imunidade Anti-Loop de Portais & Download Local de Assets
* **Corrigido & Aprimorado (Câmera & Bordas do Mapa em `/play`):**
  * **Trava de Câmera nas Bordas (`play.js`):** `camX` e `camY` passam a ser estritamente limitados à área da imagem (`[canvas.width - mapW * zoom, 0]` e `[canvas.height - mapH * zoom, 0]`), ou perfeitamente centralizados caso o mapa renderizado seja menor que a janela do navegador. Eliminação completa de faixas pretas ou visão do vazio ao redor dos mapas.
  * **Trava de Movimento nas Bordas (`play.js` & `ClientPolygonMesh.js`):** O personagem e o destino do clique agora são travados dentro dos limites reais da imagem (`[18, mapWidth - 18]` e `[20, mapHeight - 18]`), e `ClientPolygonMesh.isPointBlocked(x, y)` bloqueia ativamente qualquer coordenada externa, impedindo que o jogador caminhe no vazio fora da imagem.
* **Corrigido (Travessia de Portais & Eliminação de Bouncing/Loop):**
  * **Ponto Seguro de Aterrissagem (`GamePlayController.traversePortal`):** Ao atravessar um portal, o personagem não mais nasce exatamente em cima do portal de destino; o servidor projeta um ponto seguro afastado da área de ativação (na direção do spawn/centro do mapa) fora de colisões e retorna `arrivedAtPortalId`.
  * **Imunidade de Chegada & Exigência de Afastamento (`play.js`):** O portal de aterrissagem fica imune e desabilitado para o jogador recém-chegado até que ele dê passos e saia fisicamente de seu raio (`arrivedAtPortalId = null`), somado a um cooldown inicial de 5.000ms após o mapa carregar. Rejeição de updates desatualizados de `syncPosition` durante a transição.
* **Adicionado (Cache Persistente na VPS & Download no Client):**
  * **`AssetMirrorService.ts` (`apps/server/src/controllers/AssetMirrorService.ts`):** Servidor agora espelha e grava todos os assets curados em disco local permanente (`apps/server/cache/mcrework/`), servindo mapas (`/api/assets/map-image/:id`), sprites, VFX e ícones (`/api/assets/mcrework/assets/...`) com latência de 0ms e cabeçalhos `Cache-Control: public, max-age=31536000, immutable`.
  * **Download Manager no Client (`PlayAssetDownloader.js`):** Endpoint `/api/play/assets-manifest` e gerenciador com barra de progresso no Lobby do jogo (`#lobbyScreen`) utilizando a `CacheStorage` API do navegador (`caches.open('etheria-campus-assets-v1')`), permitindo baixar todos os arquivos para o dispositivo do jogador, eliminando dependência do GitHub, falhas de rede e mapas pretos.

---

## [v0.13.0] - 2026-11-12
### Mapas Gerais dos Continentes (Tabela Mundo `/admin`), Pontos Vinculáveis a Mapas & Logo Transparente Ajustável
* **Adicionado (Banco de Dados & Assets):**
  * **`WorldMapTemplate` (`schema.prisma`, `SnapshotManager.ts`):** Nova tabela `world_map_templates` com backup/restauração automática no `SnapshotManager`, armazenando imagem limpa do continente, camada separada de pontos/rotas (`pointsJson`, `routesJson`), visibilidade das camadas e geometria configurável do logo (`logoX`, `logoY`, `logoWidth`, `logoHeight`, `logoVisible`).
  * **Assets Limpos (`apps/server/public/assets/worldmap/`):** Instalados `world_map_1_base.png` (`1264x848`), `world_map_2_base.png` (`1264x848`) sem textos/logos/linhas originais e `etheria_campus_logo.png` (`640x438`) com fundo branco removido em transparência RGBA limpa.
* **Adicionado (API & Estúdio `/admin`):**
  * **`AdminWorldMapsController.ts`, `AdminWorldMapsSeeds.ts`, `AdminRouter.ts`:** Rotas `GET/POST /api/admin/world-maps` protegidas pela permissão `MAPS`, inicializando os 2 continentes com 44 + 8 pontos e 49 + 3 rotas calibradas e retornando os `GameMap` reais cadastrados para vínculo.
  * **`AdminWorldMapsTab.js`, `AdminAuth.js`, `admin/index.html`:** Nova aba **`🌍 Mapas Gerais`** no `/admin` com visualização interativa dos 2 continentes, camadas independentes (Base, Linhas SVG, Pontos e Logo), seleção de qualquer ponto para vincular/desvincular mapas existentes da Tabela de Mapas (com rótulo opcional e filtro rápido), e manipulação direta do logotipo `Etheria Campus` (arrastar, redimensionar pelo canto `↘`, slider e coordenadas exatas X/Y).

---

## [v0.12.0] - 2026-11-12
### Arsenal Completo No-Code de Habilidades Action (12 Classes / 48 Skills), Buffs/Debuffs & Arena 4 Slots
* **Adicionado & Expandido (Schema + Backend + Calculadora Compartilhada):**
  * **`CombatDamageCalculator` (`packages/shared/src/CombatDamageCalculator.ts`):** Adicionados `armorPenPct` (`PHYS_PEN` / `MAG_PEN`), `ignoreEvasion` (disparo inesquivável), `flatCritRateBonus` e `bonusDamageMultiplier`.
  * **`SkillTemplate` & `StatusEffectTemplate` (`schema.prisma`, `AdminSkillsController.ts`):** Novos campos `coneAngleDeg`, `lineWidthPx`, `groundZoneDurationSec`, `groundZoneTickSec`, `ignoreEvasion`, `statusCategory` (`BUFF`, `HARD_CC`, `ANOMALY`, `SLOW`) e `breakOnDamage`.
  * **`TemporaryCombatController.ts` & `MonsterCombatBuilder.ts`:** Unidades carregam `physAtk`, `magAtk`, `healPower`, `classSkills` (Slots `#1..#4`), `skillCatalog` e `statusCatalog` para o motor Action.
* **Adicionado (Estúdio `/admin` Low/No-Code):**
  * **`AdminSkillBlocksEditor.js` & `AdminSkillsModalDom.js` & `AdminSkillsAndBuffsTab.js`:** Suporte completo para movimentos Action (`DASH_LINEAR`, `LEAP_AOE`, `TELEPORT_BACKSTAB`), geometrias (`CONE_FRONTAL`, `LINE_PIERCE`, `AOE_SELF_AROUND`, `AOE_CIRCLE`, `GROUND_ZONE`, `ALLY_LOWEST_HP_PCT`), fórmulas compostas (2º escalador opcional com `PHYS_ATK`, `MAG_ATK`, `HEAL_POWER`, `PHYS_DEF`, `MAG_DEF`, `MAX_HP`, `MAX_MP`), editor completo de `SHIELD`, bloco `RESOURCE_COOLDOWN`, `armorPenPct`, `lifestealPct`, bônus por anomalia no alvo, execução por `% HP`, redução de CD no crítico, cura por inimigo atingido e `Cleanse` tipado (`HARD_CC_AND_DOT`, `SLOW`, `HARD_CC`, `ANOMALY_DOT`).
  * **`AdminStatusEffectsTab.js` & `AdminArenaPreview.js`:** Construtor dinâmico de 23 modificadores de atributos (`ATTACK_SPEED_PCT`, `BATTLE_MOVE_SPEED_PCT`, `PHYS/MAG_EVASION_PCT`, `PHYS/MAG_ACCURACY_PCT`, `CRIT_RATE/DMG_PCT`, `PHYS/MAG_PEN_PCT`, `ATTACK_RANGE_FLAT`, `CONTROL_RESIST_PCT`, `HEAL_RECEIVED_PCT`, `REFLECT_MELEE_PCT`, `EXTRA_MP_COST_PCT`, etc.), 9 Controles de Grupo (`STUN`, `PARALYSIS`, `SILENCE`, `FREEZE`, `CONFUSION`, `SLEEP`, `TAUNT`, `SLOW`, `BLIND`), DoT/HoT multi-escalador e contra-efeito reativo (`ON_HIT_TAKEN`).
* **Adicionado (Combate Action `/play`):**
  * **`ActionSkillEngine.js`, `ActionVfxRenderer.js`, `ActionCombatArena.js`, `ArenaUnitAiController.js` e `play/index.html`:** Barra/teclas de **4 Slots de Habilidade da Classe (`1–4`)**, execução em tempo real de todas as geometrias/movimentos Action, zonas persistentes no solo, escudos absorventes, VFX animados do `mcrework` recolorizados (`VfxColorProcessor`) e ícones de Buffs/Debuffs com stacks acima das unidades.

---

## [v0.11.0] - 2026-11-12
### Correção de Bugs na Tabela de Itens, Duplicação de Item, Itens Não Comercializáveis, Passivos & Stack Padrão 999
* **Corrigido (`AdminItemsTab.js` & `AdminItemsController.ts`):**
  * **Blindagem contra sobrescritas na edição de itens:** Removido comportamento em que clicar num ícone da galeria `mcrework` sobrescrevia `categoria`, `efeito`, `alvo`, `maxStack` e `priceGold` durante a edição/criação, bem como o fallback forçado de `effectType || 'HEAL_HP'` em itens passivos.
  * **Ordenação estável & proteção de `i18n`:** Listagem de itens ordenada de forma determinística por `id ASC` (evitando embaralhamento de linhas ao alterar `requiredLevel`), validação prévia de unicidade de `code` antes do `upsert` de traduções `i18n` (impedindo colisão cruzada entre itens), trava anti-duplo clique em `saveItemTemplate`, índice seguro na galeria (`selectMcreworkItemByIndex`) e remoção do teto artificial `max="100"` em `requiredLevel`.
* **Adicionado:**
  * **Duplicar Item (`openDuplicateItemModal`):** Botão `📋 Duplicar` por linha na tabela de itens abrindo o modal pré-preenchido como novo cadastro (`Nome (Cópia)`, código inédito auto-gerado) sem afetar o item original.
  * **Itens Não Comercializáveis (`ItemTemplate.isTradable` em `schema.prisma`):** Opção `Comercializável?` no modal de itens que desabilita e zera o preço em ouro quando marcado como `Não Comercializável`, exibindo `🚫 Não comercializável` na tabela.
  * **Modo Passivo / Recurso / Crafting:** Efeito `NONE` (`Sem Efeito Ativo`) e `MATERIAL`/`QUEST_ITEM` desabilitam automaticamente valor numérico, tempo de recarga e alvo (`0` / `NONE`).
  * **Stack Padrão `999`:** `maxStack` padronizado em `999` no `schema.prisma`, `AdminItemsController.ts` e `AdminItemsTab.js`.

---

## [v0.10.1] - 2026-11-11
### Spawn Proporcional de Monstros por Combatentes Aliados & Textos Flutuantes Discretos sem Emoji
* **Adicionado / Modificado (`TemporaryCombatController.ts`):**
  * **Nova Regra Matematica de Spawn em Batalha:**
    * **Jogador Solo sem Pet (1 aliado):** Gera de `1 a 7` monstros.
    * **Jogador + 1 Pet (2 aliados):** Gera de `3 a 10` monstros.
    * **Combatentes Adicionais (Party / Pets extras alem da base de 2):** Soma `+1 a 3` monstros por modelo extra (+1 no minimo, +2 no maximo). Exemplo pratico do usuario (3 pets + 2 jogadores = 5 aliados, 3 extras): `3 + 3*1 = 6` a `10 + 3*2 = 16` monstros sorteados.
    * **Remocao de Pets Ficticios:** Removido o fallback forcado que injetava `pet_comp_0`/`pet_comp_1` quando o jogador nao possuia pets, viabilizando combate 100% solo real.
    * **Teto Expandido:** Suporte ampliado para ate 25 monstros simultaneos em combate com distribuicao espacial eliptica e colisao fisica.
* **Refatorado / Visual (`ActionCombatArena.js`):**
  * **Textos Flutuantes Limpos sem Emojis:**
    * Desvio/Miss: `DESVIO` (azul celeste `#38bdf8`).
    * Fora de Alcance: `FORA DE ALCANCE` (amarelo `#fde047`).
    * Dano Critico: `CRÍTICO -{dano}` (amarelo/ouro `#fde047`).
    * Dano Normal: `-{dano}` (laranja `#fb923c` em vantagem elemental, vermelho `#f87171` em dano sofrido por aliados, branco `#ffffff` padrao).
    * Purificacao: `PURIFICADO (-{qtd})` (verde-agua `#2dd4bf`).
    * Banners e Notificacoes: `PREPARE-SE PARA A BATALHA`, `COMBATE INICIADO`, `VITÓRIA!`, `VOCÊ FOI DERROTADO!`, `Fuga da Batalha`.
    * Tipografia refinada `13px system-ui, -apple-system, sans-serif` com renderizacao discreta e alto contraste.

---

## [v0.10.0] - 2026-11-11
### Tabela de Drops em Monstros (`loot_table_json`) & Rolagem de Loot em Combate
* **Adicionado:**
  * **Construtor de Drops no Modal de Monstros (`/admin`, `AdminMonstersTab.js`):** Permite adicionar, editar e remover itens que o monstro dropa ao morrer, definindo `Item`, `Qtd Mín`, `Qtd Máx` e `Chance (%)` (`0.01%–100%`), com exibição resumida em pílulas na tabela CRUD de Monstros.
  * **Persistência & Enriquecimento (`AdminMonstersController.ts`):** Normaliza e salva `lootTableJson` no banco PostgreSQL (espelhado automaticamente no Snapshot JSON) e entrega `lootTableResolved` com os nomes dos itens em PT-BR.
  * **Rolagem de Drops na Vitória (`CharacterInventoryService.rollMonsterLootDrops` & `QuestProgressService.ts`):** Ao derrotar monstros em batalha real (`/play`) ou GM (`/gm`), cada monstro morto rola sua `lootTableJson`, credita os itens ganhos na mochila básica (`character_inventory_items`) e exibe os itens ganhos no banner de vitória.

---

## [v0.9.2] - 2026-11-11
### Combate Unificado (GM = Real), Remoção de Redutores, Balanceamento de Nível/Raridade & Dano Elemental Global
* **Adicionado:**
  * **Calculadora Global Compartilhada (`packages/shared/src/CombatDamageCalculator.ts`):** Exposta em `/shared/CombatDamageCalculator.js` para uso idêntico no Servidor e na Arena 2.5D (`/play`), aplicando tetos de acerto/desvio (`[10%..95%]`), mitigação defensiva proporcional por nível (`(100 + 10*Nível) / (Def + 100 + 10*Nível)`) e multiplicadores reais de `element_matchups` (`FIRE > EARTH > AIR > WATER > FIRE ±25%`, `NEUTRAL -25%` causado / `+25%` sofrido).
  * **Construtor Único de Monstros (`apps/server/src/controllers/MonsterCombatBuilder.ts`):** Centraliza o cálculo de monstros para **ambas** as rotas (`startBattle` do GM e `startEncounterByMap` dos encontros reais).
* **Alterado (`TemporaryCombatController.ts`, `ActionCombatArena.js`, `ArenaPhysicsSolver.js`, `GamePlayController.ts`):**
  * **100% Realidade entre GM e In-Game:** Batalhas invocadas pelo Painel `/gm` e encontros reais no mapa usam o mesmo construtor de monstros e a mesma fórmula global de dano.
  * **Zero Redutores em Monstros:** Removidos os redutores `0.80/0.70/0.82/0.78/0.72/0.90/0.70` sobre `attribute_conversions`; monstros agora usam `100% (1.0x)` das conversões do banco (incluindo `INT -> MAG_ATK` para monstros mágicos e `DEX/AGI/STR` em secundários).
  * **Escalonamento Balanceado por Nível de Mapa:** Crescimento proporcional contínuo por nível (`1 + (mobLvl - 1) * 0.12`) antes das conversões e trava proporcional da variação positiva em mapas iniciais (ex: Nv 1 limitado a `1..3`).
  * **Buff nas Raridades A, S e SS (com proteção também em MAG_DEF):** `A` (`1.50x HP / 1.35x ATK / 1.25x DEF`), `S` (`2.15x / 1.60x / 1.45x`), `SS` (`3.20x / 1.95x / 1.70x`); `B/C/D/F` mantidos.

---

## [v0.9.1] - 2026-11-11
### Governança: Regra Obrigatória de Git + Deploy Contínuo na VPS (`Regra #9`)
* **Adicionado (`AGENTS.md` & `docs/HANDOFF.md`):**
  * Formalizada a **Regra #9**: toda entrega validada deve executar obrigatoriamente `git commit` + `git push origin main` e manter a VPS Azure (`/home/azureuser/etheria-campus`) 100% atualizada com backup preventivo de snapshot/banco antes do deploy para rollback seguro.

---

## [v0.9.0] - 2026-11-11
### Quests Meta Procedurais (`META`), Contagem por Raça/Coleta & Base Inicial de Mochila/Ouro (Incompleta)
* **Adicionado:**
  * **Quests Meta Procedurais (`MetaQuestProceduralEngine.ts` & `AdminMetaQuestsPanel.js`):**
    * Nova categoria `🟠 META` na tabela de missões (`/admin`), com filtro exclusivo, card visual no Quadro Draw.io/Tabela e construtor procedural em estágios (1 único registro com `currentStage` `1..N`).
    * Suporte a alvos de **Matar Monstro específico** (`KILL_MONSTER`), **Matar Raça/Tipo** (`KILL_RACE`, ex: Selvagens, Demônios) e **Coletar & Entregar Item** (`COLLECT_ITEM`), com progressão multiplicativa configurável (padrão `x10`: `10 ➔ 100 ➔ 1.000 ➔ 10.000 ➔ 100.000...`).
    * Escalada de recompensas selecionável e independente do `x10` (EXP, Ouro, Pontos de Atributo e Item nos modos `MULTIPLIER`, `LINEAR_PCT` ou `ADDITIVE`) gerando **grade editável por estágio** no modal antes de salvar.
  * **Runtime Multi-Estágio & Combate (`QuestProgressService.ts`, `CombatUtilityHelper.ts` & `PlayRouter.ts`):**
    * Novo endpoint autoritativo `POST /api/play/combat/victory` que contabiliza todos os monstros e raças mistas derrotadas na Arena 2.5D de forma idempotente.
    * Progressão cumulativa entre estágios (`10` preservados para `100`, etc.) e entrega etapa a etapa diretamente na conversa com o NPC.
  * **⚠️ Base Inicial Incompleta de Carteira & Mochila (`CharacterInventoryService.ts`, `PlayBagController.js`, `schema.prisma`):**
    * Adicionados `PlayerCharacter.gold` (`BigInt`), tabela `CharacterInventoryItem`, rota `GET /api/play/characters/:id/inventory`, indicador `🪙` + botão `🎒 Mochila` no `/play` e drop provisório vinculado a missões `COLLECT_ITEM`. Documentado explicitamente em `ARCHITECTURE.md`, `DATABASE_SCHEMA.md` e `HANDOFF.md` como base parcial aguardando módulo futuro de Economia, Lojas e Tabela Global de Drops.
* **Corrigido & Modularizado:**
  * Corrigida incompatibilidade de rota em `PlayRouter.ts` que impedia `acceptQuest` (`/quests/:id/accept`) e `turnInQuest` (`/quests/:id/turn-in`) vindos de `PlayQuestsController.js`.
  * `AdminQuestsController.ts` decomposto com `QuestProgressService.ts` (reduzido de 832 para ~435 linhas, respeitando Regra #7).
  * **Aviso de Deploy VPS:** Requer `npx prisma db push --schema=packages/database/prisma/schema.prisma` ao atualizar produção.

---

## [v0.8.1] - 2026-11-11
### Blindagem Autoritativa de Spawn de Monstros por Mapa (`MapSpawnResolver` & Regras de Zona Segura)
* **Corrigido:**
  * **Cidades e Vilas não spawnam mais monstros:** Mapas seguros (`MapType.allowMonsterSpawn === false`, como `CITY` e `VILLAGE`) que possuíam `encounterRatePct > 0` legado (ex.: `map_4`, `map_5`, `map_7`, `map_8`) agora têm spawn bloqueado no servidor e no cliente com taxa efetiva `0%`.
  * **Removido Fallback Global de Monstros:** Removida a busca de todos os monstros ativos do banco em `TemporaryCombatController.startEncounterByMap` quando um mapa não possui raças nem monstros individuais configurados (o que fazia mapas seguros vazios e mapas sem monstros compatíveis spawnarem qualquer monstro).
  * **Padrão de Criação/Edição no `/admin` (`AdminMapsController.ts` & `admin.js`):** Corrigido o fallback que aplicava `encounterRatePct = 8.0` em Cidades nível > 1 e Vilas ao salvar sem taxa explícita; agora tipos de mapa seguros travam `#mapEncounterRatePct` em `0` na UI e no servidor.
* **Adicionado:**
  * **Resolvedor Compartilhado (`apps/server/src/controllers/MapSpawnResolver.ts`):** Centraliza `parseAllowedRaces`, `parseAllowedMonsterIds`, `resolveEffectiveEncounterRate`, `canMapSpawnMonsters` e `findEligibleMonstersForMap`, garantindo que apenas monstros ativos pertencentes às raças permitidas (`allowedMonsterRacesJson`) **ou** listados individualmente (`allowedMonsterTemplateIdsJson`, mesmo fora das raças selecionadas) possam nascer em mapas onde `allowMonsterSpawn === true`.
* **Alterado:**
  * `GamePlayController.ts` passa a expor `allowMonsterSpawn` no bootstrap, normalizar `encounterRatePct` para `0` em zonas seguras e enviar `canSpawnMonsters` em `getMapStateForPlay`.
  * `apps/server/public/play/play.js` valida `allowMonsterSpawn` e `canSpawnMonsters` antes de disparar encontros aleatórios ou interromper o movimento do jogador.

---

## [v0.8.0] - 2026-11-11
### Arena 1300px, Colisão Física Universal entre Modelos & Inteligência Artificial Tática de Equipe
* **Adicionado:**
  * **Motor Físico de Colisão & Formação (`apps/server/public/play/js/ArenaPhysicsSolver.js`):**
    * **Colisão entre Todos os Modelos:** Solver elíptico iterativo (`resolveAllUnitCollisions`, até 12 passes com saída antecipada) aplicado a cada frame sobre Jogador, Pets e Monstros, impedindo que as entidades se acumulem em uma única sombra.
    * **Formação Inicial Vanguarda / Retaguarda (`buildTeamFormationPositions`):** Separa unidades Melee à frente e Ranged atrás com espaçamento amplo (`72 px` lateral, `68 px` entre fileiras) e detecção de pontos livres.
    * **Flanqueamento e Slots ao Redor de Alvos (`computeSurroundAttackSlot`):** Distribui atacantes em anel sem empilhamento e direciona unidades frágeis para as bordas opostas ao centro de ameaça.
  * **Inteligência Artificial Tática (`apps/server/public/play/js/ArenaUnitAiController.js`):**
    * **Cálculo Geral por Time (`evaluateTeamTactics`):** Avalia proceduralmente atributos reais (`HP`, `DEF`, `MAG_DEF`, `ATK`, `ATTACK_SPEED`, `CRIT`) designando **Tank Protector** (intercepta ameaças contra aliados Ranged), **Top Dano** (prioriza maximizar dano) e **Mais Frágil** (ataca à distância ou pelas bordas sem se expor).
    * **Regras Melee:** Persegue o inimigo mais próximo (ou intercepta atacantes dos Rangeds quando Tank) com prevenção contra perseguição infinita (`avoidTargetUntil`).
    * **Regras Ranged + Anti-Kite Infinito:** Ataca o inimigo mais próximo dentro do alcance, move-se quando necessário para buscar alvos, recua posicionando-se atrás de um aliado Melee quando ameaçado e **aceita luta corpo a corpo** (`standAndFightTimer`) ao ser encurralado ou após kiting prolongado.
* **Alterado (`ActionCombatArena.js`, `TemporaryCombatController.ts`, `play/index.html`):**
  * **Arena Ampliada para 1300 px:** `arenaRadiusX` aumentado de `468` (`936 px`) para **`650` (`1300 px`)** e `arenaRadiusY` ampliado proporcionalmente de `338` para **`470` (`940 px`)**.
  * **Maior Afastamento Inicial entre Equipes:** Candidatos de separação em `findFairSpawnPositions` expandidos até **`840 px`** (antes máx `364 px`).
  * Monstros agora podem atacar e disparar projéteis teleguiados tanto no Jogador quanto nos Pets aliados (permitindo que Pets Tank realmente protejam aliados Ranged); `TemporaryCombatController.ts` passa a enviar também `magDef`, `critRate`, `critDmg`, `attackSpeed` e estatísticas de `petTemplate`.

---

## [v0.7.0] - 2026-11-11
### Personalização de Cor de Partículas VFX Transparentes (`vfxColorHex` & `vfxColorIntensity`)
* **Adicionado:**
  * **Processador Compartilhado de Partículas VFX (`apps/server/public/play/js/VfxColorProcessor.js`):**
    * Engine OO de recolorização para spritesheets `atlas.webp` e miniaturas `thumb.png` com fundo transparente (RGBA8888), pré-assado em Canvas Offscreen com cache em `WeakMap` (custo zero por frame em 60 FPS e remoção FIFO para evitar vazamento de memória).
    * Preserva 100% dos pixels transparentes (`alpha === 0`) e halos translúcidos, combinando luminância ponderada (`0.65 * peak + 0.35 * lum`) para tingir perfeitamente tanto partículas brancas/cinzas quanto efeitos coloridos, com fallback seguro para `source-atop` em cenários sem CORS.
  * **Persistência no Banco (`packages/database/prisma/schema.prisma` & `AdminSkillsController.ts`):**
    * Adicionados `vfxColorHex` (`String?`, `null` = cor original) e `vfxColorIntensity` (`Int` padrão `100`, intervalo `0..100`) em `SkillTemplate` (`skill_templates`) e `StatusEffectTemplate` (`status_effect_templates`) com sanitização estrita `#RRGGBB` no servidor e espelhamento no Snapshot JSON.
  * **Controles Visuais no Estúdio `/admin` (`AdminVfxColorPicker.js`):**
    * Novo seletor de cor nativo + campo Hex (`#RRGGBB`), slider de **Intensidade (`0%–100%`)**, paleta rápida de 10 cores elementais/mágicas e botão **🔄 Restaurar Original** compartilhado entre Habilidades e Buffs/Debuffs.
    * Preview ao vivo em tempo real na Arena 2.5D (`AdminArenaPreview.js`) e miniaturas coloridas diretamente nas tabelas CRUD (`AdminSkillsAndBuffsTab.js` & `AdminStatusEffectsTab.js`).
* **Alterado / Modularizado (Regra #7 — Limite de 1.000 Linhas):**
  * Extraído `AdminSkillsModalDom.js` de `AdminSkillsAndBuffsTab.js` (que caiu para 767 linhas) e extraído `admin.css` de `admin/index.html` (que caiu de 998 para 589 linhas).
  * Módulo `VfxColorProcessor.js` também acoplado em `play/index.html` pronto para o combate em tempo real.

---

## [v0.6.9] - 2026-11-11
### Auditoria Completa, Segurança Reforçada, Modularização & Otimizações de Desempenho (v0.6.9)
* **Bloco 1: Segurança & Integridade de Acesso:**
  * **Mitigação VULN-01 (Elevação Silenciosa para ADMIN em Tokens Inválidos):** Em `/api/play/*`, removido o fallback perigoso que atribuía a sessão ao primeiro ADMIN do banco quando o `sub` do token fosse inválido. Agora tokens corrompidos ou adulterados recebem imediatamente HTTP 401 Unauthorized.
  * **Mitigação VULN-02 (BOLA / IDOR em Missões e Combate):** Implementada validação rigorosa de posse de personagem (`verifyCharacterOwnership`) em `PlayRouter.ts`. Endpoints de quests (`/quests`, `/quests/accept`, `/quests/interact-npc`, `/quests/turn-in`) e de combate (`/combat/encounter`, `/temporary-combat/start`, `/temporary-combat/action`, `/temporary-combat/auto-resolve`) agora validam se o `characterId` pertence ao `userAccountId` autenticado antes de executar ou registrar progresso (jogadores `ADMIN` e `GM` mantêm permissão especial).
  * **Proteção em `updateClassGroundOffset`:** Restrita a alteração do offset vertical global de classes exclusivamente para `ADMIN` e `GM`. Jogadores comuns com `role === 'PLAYER'` recebem erro de autorização.
  * **Proteção contra Sobrescrita Destrutiva em `AdminQuestsInitialSeeds.ts`:** Removido o comando `await prisma.questTemplate.deleteMany({})` que destruía as missões customizadas do usuário caso houvesse 5 ou menos cadastradas. Agora as sementes iniciais só são criadas se a tabela estiver absolutamente vazia (`existing.length === 0`).
  * **Sanitização contra XSS Armazenado em `admin.js`:** Adicionada a função utilitária `escapeHtml(str)` e aplicada na renderização dinâmica de títulos e descrições personalizadas na UI administrativa.
* **Bloco 2: Arquitetura & Governança (Regra #7 - Limite Mandatório de 1.000 Linhas):**
  * **Decomposição Modular de `apps/server/src/index.ts`:** O arquivo monolithic de 1.028 linhas foi reduzido para 412 linhas, delegando suas responsabilidades para submódulos dedicados:
    * `apps/server/src/routes/AdminRouter.ts` (604 linhas): Gerencia todos os endpoints `/api/admin/*`, login admin, contexto e controle de permissões por tabela (RBAC).
    * `apps/server/src/routes/PlayRouter.ts` (351 linhas): Gerencia todos os endpoints `/api/play/*`, autenticação de jogadores, exploração, teleporte, missões e instâncias de combate autoritárias.
  * **Conformidade de Linhas:** Varredura global executada no monorepo confirmando **zero arquivos** acima do limite de 1.000 linhas (`Files > 1000 lines: []`).
* **Bloco 4: Desempenho, Cache & Gestão de Recursos (ARM64 VPS):**
  * **`I18nCache` com Invalidação Automatizada:** Criado módulo `@etheria/database/I18nCache` com cache em memória RAM e TTL de 5 minutos, eliminando dezenas de consultas repetitivas a `i18nTranslation.findMany` em todos os controladores (`GamePlayController`, `TemporaryCombatController`, `AdminMapsController`, `AdminQuestsController`). Invalidação acoplada automaticamente ao `SnapshotManager.exportToDisk()`.
  * **Método `importFromDisk()` no `SnapshotManager`:** Adicionado suporte nativo para importar o snapshot JSON de volta ao banco de dados PostgreSQL com `upsert`, permitindo restauração sem perda de dados.
  * **Eliminação de Vazamento de Memória (Memory Leak) no Combate:** Substituído o `setTimeout` de 1 hora individual por instância de batalha por um sweep periódico global de 5 minutos não bloqueante (`interval.unref()`) em `TemporaryCombatController.ts`, liberando memória de batalhas abandonadas.
  * **Controle de Memória para Cache de Mapas no Servidor:** O pré-aquecimento de imagens de mapas (`prewarmMapImages`) foi delimitado aos 5 primeiros mapas e o proxy reverso em memória RAM foi limitado a no máximo 12 imagens simultâneas com política de expulsão FIFO, evitando sobrecarga ou estouro de memória (OOM) na VPS Azure ARM64.
  * **Serialização Resiliente de BigInt em `sendJson`:** Implementado replacer seguro `JSON.stringify(data, (_, v) => typeof v === 'bigint' ? v.toString() : v)` evitando erros `TypeError: Do not know how to serialize a BigInt`.
* **Bloco 3 (Gameplay & Economia):** Preservado intacto sem alterações a pedido explícito do usuário.

---

## [v0.6.8] - 2026-11-11
### Combate Autoritário & Painel Admin — Revisão Profunda e Tetos Matemáticos de Acerto e Desvio (Ninguém Inalvejável & Zero Precisão Perfeita)
* **Revisão Matemática das Taxas de Acerto e Desvio:**
  * **Causa Raiz Identificada:** Na rota `/admin` e no motor de combate, os atributos `PHYS_ACCURACY`, `MAG_ACCURACY`, `PHYS_EVASION` e `MAG_EVASION` não possuíam tetos rígidos e sofriam inconsistências de representação entre decimais (`0.05` = 5%) e inteiros (`95` = 95%). Sem travas, valores podiam ultrapassar 100%, gerando situações em que unidades podiam se tornar inalvejáveis (evasão >= 100%) ou ter acerto garantido infalível (precisão de 100% que nunca erra).
  * **Novo Modelo Matemático Unificado & Tetos de Balanceamento:**
    * **Teto Máximo de Evasão / Desvio: 75% (`0.75`):** Nenhuma entidade (jogador, monstro ou pet), build ou equipamento pode acumular mais de 75% de esquiva. **Ninguém é inalvejável**.
    * **Teto Máximo de Precisão em Atributos: 125% (`1.25`):** Permite que classes focadas em Destreza (`DEX`) e precisão contrabalanceiem oponentes altamente esquivos.
    * **Teto Máximo de Acerto em Combate: 95% (`0.95`):** **Zero precisão perfeita**. Nenhum ataque básico ou habilidade de dano pode ter 100% de garantia; sempre há no mínimo 5% de margem natural de desvio, erro ou esquiva.
    * **Piso Mínimo de Acerto em Combate: 10% (`0.10`):** Mesmo contra um defensor no teto máximo de evasão (75%), o atacante retém sempre pelo menos 10% de chance de conectar o golpe.
    * **Fórmula Autoritária Linear:**
      ChanceAcerto = clamp(PrecisãoAtacante - DesvioDefensor, 10%, 95%)
      Garante escalabilidade idêntica e balanceada desde os estágios iniciais (Nível 1) até as progressões avançadas (Nível 100).
* **Painel Admin Studio Low-Code (`AdminAttributesController.ts`, `AdminAttributesTab.js`, `AdminClassModalTemplate.js`, `AdminClassesTab.js`, `AdminPetsTab.js`):**
  * **Backend Clamping:** Clamps estritos no `AdminAttributesController.ts` ao salvar atributos de combate (Evasão `[0, 0.75]`, Precisão `[0.20, 1.25]`, Taxa Crítica `[0.01, 0.80]`, Dano Crítico `[1.00, 3.00]`).
  * **Normalização Visual na Aba de Atributos:** Tabela com indicadores explícitos de decimais (`0.05 = 5% • Teto Máx: 0.75 = 75%`) e auto-clamp preventivo com feedback visual caso o usuário digite valores fora dos limites.
  * **Modais de Classes e Pets:** Inputs numéricos com limites estritos (`min`/`max`), badge de alerta `[Teto Máx: XX%]` ao alcançar o limite, conversão automática de inteiros para decimais na persistência e nota explicativa de balanceamento no card da família `acerto_desvio`.
* **Motor de Combate em Tempo Real & Turnos (`ActionCombatArena.js` & `TemporaryCombatController.ts`):**
  * **`ActionCombatArena.js`:** Método autoritário `calculateHitRate(attackerAcc, defenderEva)` implementado com os tetos de 75% de evasão, 125% de precisão, 95% de acerto máx e 10% mín. Aplicado nos ataques do jogador, projéteis teleguiados de pets e ataques de monstros na arena em tempo real.
  * **`TemporaryCombatController.ts`:** Método `calculateEffectiveHitRate` implementado e acoplado ao fluxo de turnos em `executeAction`. Ataques normais (`ATTACK`), habilidades com dano (`SKILL`) e retaliação de monstros realizam o teste de acerto vs evasão, gerando eventos `MISS` (`💨 DESVIO!`) no combat log e nos floating combat texts quando o golpe é esquivado.
* **Documentação Oficial Atualizada (`docs/combat_math_guide.html`):**
  * Seção 4.1 revisada detalhando a fórmula autoritária de acerto e evasão, explicitando as regras de governança contra entidades inalvejáveis e precisão absoluta. Incrementada versão do guia para `v0.6.8`.

---

## [v0.6.7] - 2026-11-11
### Admin Studio Low-Code — Correção de Layout e Sincronização do Alcance de Ataque (`attackRange`) no Modal de Personagens
* **Correção de Overflow e Visibilidade do Alcance de Personagens:**
  * **Causa Raiz Identificada:** No modal de cadastro e edição de personagens (`AdminClassModalTemplate.js`), o cabeçalho forçava 5 campos em uma única linha rígida (`grid-template-columns: 1.2fr 1fr 1fr 1fr 0.9fr;`). Como os `<select>` possuem largura mínima intrínseca ditada pelas opções textuais e o `.modal-box` possui `overflow: hidden`, o 5º elemento (`Alcance: [ 60 ]`) era empurrado para fora da tela ou espremido a zero pixels em resoluções inferiores a 1100px.
  * **Header Modular e 100% Responsivo:**
    * O cabeçalho foi reorganizado em dois blocos fluidos e bem espaçados com `repeat(auto-fit, minmax(180px, 1fr))`:
      * **Linha 1:** `🏷️ Nome da Classe / Personagem` e `🧬 Raça do Personagem`.
      * **Linha 2 (Mecânicas de Combate Básico):** `⚔️ Estilo de Combate` (Melee/Ranged), `✨ Tipo de Dano` (Físico/Mágico) e `🎯 Alcance do Ataque (px)`.
    * Cada campo possui rótulo próprio, cores de destaque e input numérico centralizado, sem transbordamentos ou cortes visuais em qualquer tamanho de janela.
  * **Espelhamento na Aba de Atributos & Combate (`classTabStats`):**
    * Inserido o campo `🎯 Alcance Ataque (px)` no Bloco 2.5 ("Atributos Base de Combate da Classe"), permitindo configurar o alcance diretamente ao calibrar velocidade de batalha, precisão e crítico.
    * Criada a função `AdminApp.syncClassAttackRange` que sincroniza em tempo real qualquer alteração feita tanto no cabeçalho quanto na aba de combate.
    * Sincronização automática preservada em `AdminApp.onCombatStyleChange` ao alternar entre Melee e Ranged.

---

## [v0.6.6] - 2026-11-10
### Combate & Criação Low-Code — Tipo de Dano Físico vs Mágico (`damageType`) para Classes, Monstros e Pets
* **Dano Físico vs Dano Mágico em Classes, Monstros e Pets:**
  * **Banco de Dados & Prisma (`packages/database/prisma/schema.prisma`):**
    * Adicionada a coluna `damageType String @default("PHYSICAL") @map("damage_type")` nas models `ClassTemplate`, `MonsterTemplate` e `PetTemplate`.
    * Garantida 100% de compatibilidade retroativa e integridade de registros existentes (`@default("PHYSICAL")`).
  * **Controllers Backend (`AdminMapsController.ts`, `AdminMonstersController.ts`, `AdminPetsController.ts`):**
    * Adicionado `damageType?: string;` nos DTOs `ClassTemplateDto`, `MonsterTemplateDto` e `PetTemplateDto`.
    * Mapeamento, validação e persistência de `damageType` (`PHYSICAL` ou `MAGICAL`) nos métodos de criação e atualização.
  * **Transmissão de Estado & Inicialização de Batalha (`GamePlayController.ts` & `TemporaryCombatController.ts`):**
    * `formatCharacterPayload` agora envia autoritativamente `damageType` do personagem/classe para o cliente.
    * Adicionado `damageType?: 'PHYSICAL' | 'MAGICAL'` ao tipo `CombatUnit`.
    * Inicialização de jogadores (`playerUnit`), pets aliados (`petUnits`) e monstros (`monsterUnits`) atribui corretamente o `damageType` configurado no banco de dados.
  * **Painel Admin Studio Low-Code (`AdminClassModalTemplate.js`, `AdminClassesTab.js`, `AdminMonstersTab.js`, `AdminPetsTab.js`):**
    * Adicionado campo seletor `<select>` para **Tipo de Dano** (`🗡️ Dano Físico` ou `🔮 Dano Mágico`) nos modais de criação e edição de Personagens/Classes, Monstros e Pets.
    * Carregamento do valor existente e salvamento do DTO integrados.
    * Inseridos badges visuais (`🔮 Mágico` e `🗡️ Físico`) nas listagens de cards e tabelas das três entidades.
  * **Arena de Combate em Tempo Real (`ActionCombatArena.js`):**
    * O ataque básico do jogador agora verifica o `damageType`:
      * `PHYSICAL`: mitigado por `target.def` (Defesa Física), projétil `⚔️` (Melee) ou `🏹` (Ranged), cor dourada `#fde047`.
      * `MAGICAL`: mitigado por `target.magDef` (Defesa Mágica), projétil `✨` (Melee Mágico) ou `🔮` (Ranged Mágico), cor púrpura arcana `#c084fc`.
    * Ataque de Monstros: calcula rolagem de acerto e evasão (`magAccuracy` vs `magEvasion` ou `physAccuracy` vs `physEvasion`), mitigação pela defesa correspondente do jogador (`magDef` vs `def`) e exibe indicador visual contextual (`🔮 -Dano` vs `💔 -Dano`).
    * Ataque de Pets: projétil e rolagem adaptados automaticamente para físico (`🐾` / `#38bdf8`) ou mágico (`✨` / `#c084fc`).

---

## [v0.6.5] - 2026-11-10
### Combate Action & Arena — Correção da Velocidade de Movimento em Batalha (`BATTLE_MOVE_SPEED`)
* **Correção Autoritária de Movimentação em Arena de Combate:**
  * **Causa Raiz Identificada:** Em `ActionCombatArena.js`, a velocidade em batalha estava tentando ler apenas a chave `baseCombatAttributesJson.BATTLE_MOVE_SPEED` da classe (que vinha vazia `{}` como padrão), ignorando a tabela global `combat_attributes.baseDefault` onde o admin altera o valor na aba *Atributos & Fórmulas*. Além disso, aplicava um teto rígido hardcoded (`Math.min(baseSpeed * 1.40)`) e fixava a velocidade de monstros (`110 + idx * 10`) e pets (`teto de 175`).
  * **Cálculo Autoritário no Backend (`TemporaryCombatController.ts`):**
    * Adicionado `battleMoveSpeed` ao DTO `CombatUnit`.
    * O backend consulta autoritativamente o valor de `BATTLE_MOVE_SPEED` da tabela `combat_attributes` (ou sobrescrita da classe em `class_templates`) e soma a taxa de conversão cadastrada em `attribute_conversions` para o atributo `AGI`.
    * Passa `battleMoveSpeed` calculado tanto para o jogador (`playerUnit`), quanto para pets e monstros sorteados.
  * **Aplicação no Cliente (`ActionCombatArena.js`):**
    * `this.player.speed` agora lê prioritariamente `pState.battleMoveSpeed` enviado pelo servidor, com fallback para o valor global de `combat_attributes` e conversão de `AGI`.
    * Removido o teto artificial de 1.40x.
    * Monstros e pets passam a adotar suas velocidades reais calculadas pelo banco (`m.battleMoveSpeed` e `p.battleMoveSpeed`), permitindo que qualquer alteração de velocidade de batalha surta efeito imediato.

---

## [v0.6.4] - 2026-11-10
### Governança & Arquitetura — Resposta Dinâmica Total a Atributos e Banco de Dados
* **Sincronização 100% Autoritária do Banco com o Jogo (Zero Hardcode):**
  * **Atributos de Personagens (`PlayerCharacter` & `ClassTemplate`):**
    * O cálculo de combate agora combina em tempo real os atributos base da classe (`ClassTemplate.baseAttributesJson`), a progressão de nível (`ClassTemplate.growthPerLevelJson * (level - 1)`) e os pontos distribuídos pelo jogador ou admin (`PlayerCharacter.distributedStatsJson`).
    * Qualquer alteração direta no PostgreSQL ou no painel Admin (buff/nerf em atributos base, nível ou pontos alocados) altera imediatamente a vida, dano, defesa e velocidade do personagem in-game.
  * **Matriz Procedural de Conversões (`attribute_conversions`):**
    * `TemporaryCombatController` agora lê dinamicamente as taxas de conversão de atributos do banco (`this.prisma.attributeConversion.findMany()`). Se o admin alterar a taxa de conversão (ex: de `STR -> PHYS_ATK` de 3.2 para outro valor), todo o dano do jogo responde imediatamente.
  * **Estilo de Combate Melee vs Ranged e Alcance no Cliente (`GamePlayController.ts` & `ActionCombatArena.js`):**
    * `GamePlayController.formatCharacterPayload` passa oficialmente `combatStyle` e `attackRange` para o cliente.
    * `ActionCombatArena.triggerAttack` valida a distância física do ataque com base no `attackRange` do personagem/classe, exibindo `📏 Fora de Alcance!` caso tente atacar além do alcance configurado no banco de dados.

---

## [v0.6.3] - 2026-11-10
### Combate em Tempo Real — Migração de Resquícios de Turno para Cooldowns e Segundos
* **Transição Completa para Mecânica de Ação em Tempo Real:**
  * Removidos e atualizados todos os resquícios conceituais e estruturais de batalha por turnos em habilidades, status, tabelas e visualizadores.
  * **Habilidades com Cooldown em Segundos (`cooldownSeconds`, `cooldownMs`):**
    * Tabela `skill_templates`: adicionadas as colunas `cooldown_seconds` (Float, padrão `0.0s`), `cast_range` (Int, alcance em pixels, padrão `160px`) e `aoe_radius` (Int, raio de área em pixels, padrão `0px`).
    * As colunas legadas `cooldown_turns` foram preservadas com fallback automático para assegurar 100% de compatibilidade retroativa (Cláusula 0.2).
    * Gatilhos atualizados para tempo real: `ACTIVE` (Uso Manual / Tempo Real), `INTERVAL_TICK` (Periódico a cada intervalo de segundos), `INTERVAL_TICK_CLEANSE` (Purificação periódica com debuff ativo).
  * **Buffs e Debuffs com Duração e Intervalo em Segundos (`durationSeconds`, `tickIntervalSeconds`):**
    * Tabela `status_effect_templates`: adicionadas as colunas `duration_seconds` (Float, padrão `5.0s`) e `tick_interval_seconds` (Float, padrão `1.0s` para pulsos de dano/cura DoT e HoT).
    * Gatilhos de status ajustados para execução contínua: `CONTINUOUS_TICK` (Ticks Periódicos em Segundos), `WHILE_ACTIVE` (Enquanto Ativo), `ON_APPLY` (No Momento do Impacto), `ON_HIT_TAKEN` (Ao Receber Dano), `ON_ATTACK` (Ao Desferir Golpe), `ON_EXPIRE` (Ao Expirar a Duração).
  * **Admin Studio Low-Code (`AdminSkillsAndBuffsTab.js`, `AdminStatusEffectsTab.js`, `AdminSkillsAutoLink.js`):**
    * Todos os badges, resumos e formulários de criação/edição agora operam em segundos (`⏱️ 6.0s (Tick: 1.0s)`, `⏳ CD: 3.0s`, `Duração (Segundos)` com `step="0.5"`).
    * Adicionados campos de Alcance (`skillCastRangeInput`) e Raio AoE (`skillAoeRadiusInput`) no modal de criação/edição de habilidades.
  * **Motor de Combate e Controladores (`AdminSkillsController.ts`, `TemporaryCombatController.ts`, `ActionCombatArena.js`):**
    * `ActiveStatusInstance` atualizado com contagem regressiva em segundos (`durationSeconds` e `remainingSeconds`) e ticks contínuos (`CONTINUOUS_TICK`).
    * Dicionário de sementes (`seedData.ts`): redefinido o atributo `AGI` e `SPEED` como "Velocidade de Ataque / Ação" (redução de intervalo entre ataques) em substituição a "iniciativa no turno".
  * **Documentação Oficial de Atributos & Matilhas de Combate:**
    * Atualizado `docs/combat_math_guide.html` e recompilado o PDF `apps/server/public/docs/Etheria_Campus_Atributos_e_Matematicas_de_Combate.pdf`.

---

## [v0.6.2] - 2026-11-10
### Habilidades & Combate — Gatilho e Bloco Visual de Limpeza de Debuffs (`CLEANSE_DISPEL`)
* **Gatilho de Limpeza de Debuffs para Habilidades (`AdminSkillsAndBuffsTab.js`, `AdminSkillsAutoLink.js`):**
  * Adicionados ao seletor de gatilhos (`#skillTriggerSelect`) os gatilhos dedicados:
    * `ON_DEBUFF_RECEIVED` (*"✨ Ao Receber Debuff (Limpar Debuffs)"*)
    * `ON_TURN_START_CLEANSE` (*"🧹 No Início do Turno com Debuff (Limpar Debuffs)"*)
  * Quando o usuário seleciona um gatilho de limpeza de debuffs, o modo da habilidade ajusta-se para Passiva/Reativa e adiciona automaticamente o bloco visual `CLEANSE_DISPEL` caso ainda não exista na lista.
  * Exibição de rótulos amigáveis em português (`getSkillTriggerLabel`) na tabela administrativa de habilidades.
* **Bloco Visual No-Code `CLEANSE_DISPEL` (Limpar Debuffs / Purificar):**
  * Adicionado botão **`➕ ✨ Limpar Debuffs`** no Construtor Visual de Blocos de Habilidade (`#skillVisualBlocksContainer`).
  * Configuração parametrizada sem hardcode:
    * **Alvo da Limpeza (`cleanseTarget`):** Próprio Conjurador (`SELF`), Alvo da Habilidade (`TARGET`) ou Todos os Aliados (`ALL_ALLIES`).
    * **Quantidade de Debuffs Removidos (`maxDebuffs`):** Todos os debuffs ativos (`0`) ou até `1`, `2` ou `3` debuffs.
    * **Chance de Limpar (`cleanseChancePct`):** `1%` a `100%`.
    * **Cura Bônus por Debuff Limpo (`healPerDebuffPct`):** Percentual opcional de `MAX_HP` restaurado por cada debuff removido.
* **Simulador de Arena 2.5D (`AdminArenaPreview.js`) & Motor de Combate (`TemporaryCombatController.ts`, `ActionCombatArena.js`):**
  * Na Arena 2.5D ao vivo do `/admin`, habilidades com gatilho/bloco de limpeza de debuffs exibem o ícone de debuff acima da cabeça da unidade antes do impacto e demonstram a remoção visual no momento do disparo com texto flutuante `✨ Purificado`.
  * Implementado `cleanseUnitDebuffs` em `TemporaryCombatController.ts` e `ActionCombatArena.js` para remover efeitos negativos (`isBuff === false`) e aplicar cura proporcional por debuff purificado.
  * **Conformidade Estrita com a Cláusula 0.2 e Regra #7:** Zero registros alterados nas tabelas do banco de dados ou no snapshot; todos os arquivos mantidos estritamente abaixo do limite de 1.000 linhas.

---

## [v0.6.1] - 2026-11-10
### Infraestrutura, Nuvem 24/7 & Governança de Equipe Multi-IA
* **Deploy em Produção na VPS Azure (Independente do PC Local):**
  * Servidor Etheria Campus totalmente configurado e rodando permanentemente na VM Azure (`40.65.63.193` - Standard B2pts_v2 ARM64, Ubuntu 24.04).
  * **Acesso Público com SSL Automático (HTTPS):** Configurado no Caddy Web Server com proxy reverso na porta 4000:
    * **HTTPS Oficial:** `https://40-65-63-193.sslip.io/admin` e `https://40-65-63-193.sslip.io/play`.
    * **HTTP Alternativo:** `http://40.65.63.193/admin` e `http://40.65.63.193/play`.
  * **Serviço Contínuo (`systemd`):** Criado e ativado `etheria-campus.service` com inicialização automática no boot do sistema operacional e reinicialização imediata em caso de falha.
  * **Banco PostgreSQL 16 em Produção:** Migrado com 100% dos dados originais (todos os 10 mapas, 20 portais, 34 NPCs, 14 monstros curados, classes, pets, montarias e 670 traduções).
* **Protocolo Rígido de Colaboração e Trabalho em Equipe entre IAs (Regra #8):**
  * Incluído no [`AGENTS.md`](AGENTS.md) e [`docs/HANDOFF.md`](docs/HANDOFF.md) o protocolo de não-regressão, aditividade de código, obrigatoriedade de `git pull origin main` no início de cada turno e atualização estrita de documentação antes de comitar.

---

## [v0.6.0] - 2026-11-10
### Combate, Criação & Customização (Personagens, Pets e Monstros)
* **Estilo de Combate Melee vs Ranged e Distância de Alcance Configurável:**
  * **Schema Prisma (`schema.prisma`):**
    * Adicionados os campos `combatStyle` (string default `"MELEE"`, mapeado para `combat_style`) e `attackRange` (int default `60`, mapeado para `attack_range`) nos modelos `ClassTemplate`, `PetTemplate` e `MonsterTemplate`.
    * Migração aplicada com sucesso no PostgreSQL via `prisma db push` e cliente regenerado.
  * **Controllers & APIs Autoritárias:**
    * Atualizados `AdminMapsController` (classes/personagens), `AdminPetsController` (pets) e `AdminMonstersController` (monstros) para receber, validar e persistir `combatStyle` (`MELEE` ou `RANGED`) e `attackRange`.
  * **Interface Admin (Studio Low-Code):**
    * Adicionado seletor de estilo de combate (`⚔️ Corpo a Corpo (Melee)` / `🏹 Longo Alcance (Ranged)`) e campo de distância de alcance (px) nas telas de criação e edição de:
      * **Classes / Personagens:** `AdminClassModalTemplate.js` e `AdminClassesTab.js`.
      * **Monstros:** `AdminMonstersTab.js`.
      * **Pets:** `AdminPetsTab.js`.
    * **Alternância Automática Inteligente (`AdminApp.onCombatStyleChange`):** Ao alternar entre Melee e Ranged no seletor, o campo de distância sugere automaticamente os padrões do sistema (`60px` para Melee, `220px` para Ranged), permitindo customização livre caso o admin queira definir valores diferentes.
    * **Badges Visuais:** Exibição clara nas tabelas administrativas com indicação de estilo e alcance (`⚔️ Melee (60px)` ou `🏹 Ranged (220px)`).
  * **Engine de Combate & Arena Action (`TemporaryCombatController.ts`, `ActionCombatArena.js`):**
    * Propagação das propriedades `combatStyle` e `attackRange` para jogadores, pets e monstros gerados nas batalhas.
    * Arena action respeita o raio de aproximação e renderiza projéteis de longo alcance teleguiados (`🏹`) para rangeds ou golpes diretos (`⚔️`) para melees.

---

## [v0.5.9] - 2026-11-10
### Segurança & Governança de IA
* **Nova Regra Mandatória para Agentes de IA — Cláusula 0.2 (`AGENTS.md`, `.gemini/rules/AGENTS.md`, `docs/HANDOFF.md`):**
  * **Proibição Absoluta de Alteração de Dados no Banco de Dados sem Autorização:** Fica terminantemente vedado a qualquer IA efetuar mutações, alterações de nome, edições ou exclusões em registros do banco de dados (ex: alterar nome de mapa, polígonos, NPCs, templates) sem autorização expressa e prévia do usuário.
  * **Proteção contra Testes com Mutações:** Scripts de teste, protótipos e verificações automatizadas nunca devem sobrescrever ou mutar registros reais das tabelas de configuração do usuário.
* **Restauração Completa do Mapa 4 ("Espaço Zen"):**
  * Revertidos com 100% de integridade todos os dados do Mapa 4 a partir do snapshot oficial do commit `de6bab8` (nome original "Espaço Zen", 23 polígonos de colisão, 34 polígonos de sobreposição, portais bidirecionais vinculados ao Mapa 2 e os 4 NPCs posicionados).
  * Atualização e exportação do snapshot JSON em `packages/database/snapshots/lowcode.snapshot.json`.

---

## [v0.5.8] - 2026-11-07
### Corrigido & Aprimorado
* **Restauração e Acesso Direto à Edição de Atributos e Habilidades na Tabela de Personagens (`AdminClassesTab.js`, `AdminClassModalTemplate.js`):**
  * **Botões de Ação Direta nas Colunas da Tabela:**
    * Na coluna **`Nome da Classe / Personagem`**: Adicionado o botão **`⚡ Editar Habilidades`** logo abaixo dos badges de skills do personagem, permitindo abrir o modal diretamente na checklist de habilidades vinculadas.
    * Na coluna **`Atributos Base Nv.1 (VIT/STR/INT/WIS/AGI/DEX)`**: Adicionado o botão **`📊 Editar Atributos & Combate`** e clique direto na célula, permitindo abrir o modal diretamente nos 6 atributos base, crescimento e projeções de combate.
    * Na coluna **`Ações`**: Substituído o botão genérico por ações granulares rápidas: **`🎨 Visual 2.5D`**, **`📊 Atributos`**, **`⚡ Habilidades`** e **`🗑️ Excluir`**.
  * **Destaque Visual das Abas no Modal de Personagens (`AdminClassModalTemplate.js`):**
    * As abas no topo do `#classModal` agora possuem bordas destacadas e títulos informativos claros: **`🎨 Visual & Posição 2.5D`**, **`📊 Atributos & Combate`** (em ciano), **`⚡ Habilidades`** (em amarelo), **`✨ Visual Reborn`** e **`📜 Lore / i18n`**, eliminando a sensação de que as funções haviam sumido da interface.
    * Abertura contextual direta: `AdminApp.openClassTemplateModal(classId, 'stats')` ou `('skills')` foca diretamente na aba solicitada sem forçar a tela de modelo visual.
  * **Melhorias de Produtividade na Aba de Habilidades do Personagem:**
    * Adicionados botões de atalho rápido no topo da checklist: **`☑️ Marcar Todas`**, **`⏹️ Desmarcar`** e **`⚡ Iniciais (1, 2, 4)`**.
    * Proteção contra perda acidental: ao salvar um personagem a partir de outras abas (visual ou atributos), o sistema preserva as habilidades pré-existentes caso o container de checkboxes ainda não tenha sido expandido.
  * **Modularização e Conformidade com a Regra #7:**
    * Transferência dos métodos de cálculo e preview derivado para `AdminClassModalTemplate.js` (417 linhas), mantendo `AdminClassesTab.js` em 899 linhas (estritamente abaixo de 1.000 linhas).

---

## [v0.5.7] - 2026-11-07
### Adicionado & Aprimorado
* **Hierarquia Master DEV acima de ADMIN (`AdminAuthService.ts`, `AdminUsersController.ts`, `schema.prisma`, `index.ts`):**
  * Criação do novo nível hierárquico `DEV` com poderes totais e irrestritos sobre todo o ecossistema `/admin` e o banco PostgreSQL.
  * Migração da conta do usuário `dev` (`id: 1`) para a role `DEV`.
  * Os usuários comuns permanecem como `ADMIN` (`gilbert`, `joao`, `bruno`).
  * Admins ficam estritamente abaixo do DEV: só podem visualizar e editar os dados da sua própria conta (nome de usuário, e-mail e senha), sem permissão para criar novas contas, deletar usuários ou alterar seus próprios cargos e permissões.
* **Matriz Granular de Permissões por Tabela (`tablePermissionsJson`, `AdminUsersTab.js`, `AdminAuth.js`, `AdminUsersController.ts`):**
  * Adição do campo `tablePermissionsJson` no modelo `UserAccount` e geração do Prisma Client.
  * O desenvolvedor (`DEV`) agora controla exatamente o que cada `ADMIN` pode fazer em cada tabela/módulo do estúdio:
    * `NONE` (Bloqueado): A aba desaparece do menu do admin e qualquer rota de API correspondente é bloqueada com HTTP 403.
    * `READ` (Apenas Leitura): O admin pode consultar dados e visualizar o conteúdo da tabela, mas qualquer tentativa de mutação (`POST`, `PUT`, `DELETE`) é barrada com HTTP 403 e aviso claro. Na interface, um banner de "Modo Somente Leitura" é exibido.
    * `READ_WRITE` (Acesso Total): Permissão irrestrita de consulta e edição para aquela tabela específica.
  * Cobertura completa das 9 tabelas gerenciadas: `MAPS`, `NPCS`, `CLASSES`, `MONSTERS`, `ATTRIBUTES`, `SKILLS`, `STATUS_EFFECTS`, `QUESTS` e `USERS`.
* **Painel Visual de Permissões no `/admin` (`AdminUsersTab.js`, `AdminAuth.js`, `index.html`):**
  * O DEV dispõe de um formulário interativo de permissões por tabela ao criar ou editar administradores, com botões de atalho rápido (**"Liberar Tudo (Read/Write)"**, **"Apenas Leitura (Read)"** e **"Bloquear Tudo (None)"**).
  * Admins visualizam a aba renomeada para **"🛡️ Minha Conta"**, onde podem alterar seus próprios dados de login e consultar um cartão visual com o status de cada permissão liberada pelo DEV.
  * Top bar com badge dinâmico diferenciando claramente `👑 DEV: dev` de `🛡️ ADMIN: username`.
* **Proteção e Conformidade Arquitetural:**
  * Trava de segurança no backend impedindo a exclusão acidental do último usuário `DEV`.
  * Validações centralizadas via `enforceTablePermission` em todas as rotas da API `/api/admin/*`.
  * Bateria de testes automatizados via Node Fetch validando autenticação, isolamento de contas de admin, bloqueio 403 em tentativas de criação de usuário por admins, travas de elevação de privilégio e controle de permissões `NONE` / `READ` / `READ_WRITE`.
  * Rigoroso respeito à Regra #7 (< 1.000 linhas por arquivo).

---

## [v0.5.6] - 2026-11-07
### Adicionado & Aprimorado
* **Atributos de Combate Derivados por Famílias — Acerto/Desvio, Hard CC e Anomalias/DoT (`seedData.ts`, `seed.ts`, `AdminAttributesController.ts`, `AdminAttributesTab.js`):**
  * Implementação da **Opção 1 (Por Famílias)** para o balanceamento de acerto e resistência a feitiços e efeitos de controle:
    * 🎯 **Acerto & Desvio Convencional:** `PHYS_ACCURACY` (Precisão Física) vs. `PHYS_EVASION` (Esquiva Física) e `MAG_ACCURACY` (Precisão Mágica) vs. `MAG_EVASION` (Desvio Mágico).
    * 💫 **Família de Controle (Hard CC):** `CONTROL_HIT` (Acerto de Controle) vs. `CONTROL_RESIST` (Resistência a Controle), cobrindo efeitos incapacitantes como Paralisia, Sono, Confusão, Silêncio e Congelamento.
    * 🧪 **Família de Anomalias & DoT:** `ANOMALY_HIT` (Acerto de Anomalias) vs. `ANOMALY_RESIST` (Resistência a Anomalias), cobrindo efeitos graduais e debuffs como Veneno, Queimadura, Sangramento e Cegueira.
    * 💚 **Recursos Vitais:** `MAX_HP`, `MAX_MP`, `HEAL_POWER`, `MP_REGEN`.
    * 🗡️ **Combate Físico & Mágico:** `PHYS_ATK`, `MAG_ATK`, `PHYS_DEF`, `MAG_DEF`, `PHYS_PEN`, `MAG_PEN`.
    * ⚡ **Iniciativa & Crítico:** `SPEED`, `CRIT_RATE`, `CRIT_DMG`.
* **Nova Aba `📊 Atributos & Conversões` no Estúdio Low-Code `/admin` (`AdminAttributesTab.js`, `AdminAttributesController.ts`):**
  * Nova tela dedicada no `/admin` para visualização e edição interativa dos **6 Atributos Base**, dos **21 Atributos de Combate** e da **Matriz Procedural de Conversões** (`attribute_conversions`).
  * Suporte a adição, remoção e edição de taxas de conversão (`ratioPerPoint`) com persistência no PostgreSQL e exportação automática de snapshot JSON para o Git.
* **Ficha de Combate Derivada em Tempo Real na Criação e Edição de Personagens (`AdminClassesTab.js`, `AdminClassModalTemplate.js`):**
  * Na aba **`📊 Atributos & Combate`** do modal `#classModal`, a ficha de combate derivada é calculada dinamicamente via `AdminApp.calculateCombatAttributes(baseAttrs)` à medida que o usuário edita `VIT`, `STR`, `INT`, `WIS`, `AGI` ou `DEX`.
  * Exibição detalhada de cada atributo com valor total e detalhamento da contribuição (`Base Padrão + Bônus`).
  * Ferramenta de **Simulação de Níveis (`Nv 1`, `Nv 10`, `Nv 50`, `Nv 100`)** que projeta o crescimento por nível (`+Atributo/Nv`) para facilitar o balanceamento das 12 classes jogáveis.
* **Visualização da Ficha de Combate na Tabela de Personagens (`AdminClassesTab.js`):**
  * A tabela de Personagens agora exibe diretamente na linha de cada classe um resumo visual com badges coloridos de seus atributos derivados de nível 1 (HP/MP, ATK/M.ATK, Precisão/Desvio, Hard CC Hit/Resist, DoT Hit/Resist).
* **Modularização Arquitetural e Conformidade com a Regra #7:**
  * Criação do módulo `AdminClassModalTemplate.js` (276 linhas), reduzindo `AdminClassesTab.js` para 968 linhas (mantendo-o estritamente abaixo do limite de 1.000 linhas).

---

## [v0.5.5] - 2026-11-07
### Corrigido & Aprimorado
* **Giro / Espelhamento Horizontal Real de NPCs Já Posicionados e Direto nas Tabelas sem Recriar (`McreworkSpriteSheet.js`, `AdminMapsController.ts`, `AdminNpcsTab.js`, `AdminCanvasEditor.js`, `AdminLayersDrawer.js`):**
  * **Espelhamento 2.5D Real no Sprite (`McreworkSpriteSheet.js`):** Como os sprites de NPCs no `mcrework` possuem 1 ângulo base desenhado no `atlas.json`, o motor `McreworkSpriteSheet.prototype.draw` agora aplica espelhamento horizontal exato no eixo dos pés (`flipX` quando `direction = 1`), fazendo o modelo 2.5D do NPC virar de lado visualmente a cada clique em **`🔄 Girar`**, tanto no `/admin` quanto no `/play`.
  * **Posicionar Primeiro e Girar Depois no Mapa (`AdminCanvasEditor.js`):** Removido o seletor prévio de 8 direções; agora você posiciona o NPC normalmente no mapa e gira ele **já posicionado** (tocando em cima do próprio NPC no mapa, clicando em **`🔄 Girar #X Nome`** na barra superior ou na Gaveta Lateral `🗂️ Camadas`).
  * **Edição/Giro Direto dos NPCs Já Registrados nas Tabelas sem Apagar (`AdminNpcsTab.js`, `AdminLayersDrawer.js`, `POST /api/admin/map-npcs/:id/rotate`):**
    * Na aba **`🧙 Tabela de NPCs`** (e dentro do modal **`✏️ Editar NPC`**), cada mapa onde o NPC já está registrado exibe um botão **`🔄 Girar`** ao lado da miniatura que gira e salva diretamente no PostgreSQL (`map_npcs`) com 1 clique, sem precisar apagar e criar novamente.
    * Na **Ficha Técnica do Mapa** (aba **`🗺️ Mapas`**), adicionada a faixa **🧙 NPCs Posicionados neste Mapa** com botão **`🔄 Girar`** direto para cada NPC já registrado no mapa.

---

## [v0.5.4] - 2026-11-07
### Adicionado & Aprimorado
* **Calibração Realista de Personagens no Mapa #1 + Alinhamento de Sombra (`AdminClassesTab.js`, `AdminMapsController.ts`, `GamePlayController.ts`, `McreworkSpriteSheet.js`, `play.js`):**
  * Substituído o preview genérico do modal de Personagens (`#classModal`) por um **Palco `<canvas>` 2.5D renderizando o Mapa #1 real (`/api/assets/map-image/1`)** (com suporte a arrastar o piso do Mapa #1, alternar ações `🧍 Parado`, `🏃 Andar`, `🗡️ Golpe` e girar as 8 direções) tanto para o visual **🎨 Padrão** quanto para o visual **✨ Reborn**.
  * Adicionados os campos `shadowOffsetX`, `shadowOffsetY`, `rebornShadowOffsetX` e `rebornShadowOffsetY` na tabela `class_templates` (`schema.prisma`), com controles finos de alinhamento horizontal (Eixo X) e vertical (Eixo Y) da sombra elíptica embaixo do personagem no `/admin` e refletidos em tempo real no `/play`.
* **Renderização do Modelo Original 2.5D do NPC + Rotação de Direção no Editor de Mapas (`AdminCanvasEditor.js`, `AdminLayersDrawer.js`, `admin/index.html`):**
  * Substituído o círculo placeholder verde dos NPCs no `<canvas>` do Editor Visual de Mapas pela renderização do **modelo 2.5D original do NPC (`McreworkSpriteSheet`)** na sua direção exata (`0..7`).
  * Adicionado seletor de **8 Direções Isométricas (`0: ⬇ Sul` a `7: ↘ Sudeste`)** e botão **`🔄 Girar`** tanto na barra flutuante `#npcQuickBar` quanto na lista de NPCs posicionados na gaveta lateral (`#npcsList`), além de permitir girar um NPC tocando diretamente nele com a ferramenta `🧙 +NPC` ativa.
* **Arena de Batalha 2.5D Realista com Modelos Cadastrados no Preview de Habilidades e Buffs/Debuffs (`AdminArenaPreview.js`, `AdminSkillsAndBuffsTab.js`, `AdminStatusEffectsTab.js`):**
  * Novo módulo dedicado `AdminArenaPreview.js` que substitui a silhueta estática por um **Palco de Arena de Batalha 2.5D (`480x210`)** posicionando os modelos 2.5D reais já cadastrados nas tabelas de **Personagens (`class_templates`)** e **Monstros (`monster_templates`)** alinhados em batalha (`1x1 Duelo` ou `1x3 Formação de Batalha`).
  * Simula em tempo real (e sob demanda via botão **`▶️ Simular Golpe / Testar Efeito Agora`**) a coreografia completa da habilidade: corrida até o alvo (`MELEE_ADVANCE`) ou conjuração no lugar (`STAND_IN_PLACE`), animação de ataque/magia do conjurador, disparo do **Efeito Especial (VFX)** no(s) alvo(s) conforme o alcance (`SELF`, `MELEE_FRONTLINE`, `ALL_ENEMIES`), animação de reação de dano (`Hit`), números flutuantes e **ícone de Buff/Debuff flutuando na cabeça do alvo**.

---

## [v0.5.3] - 2026-11-07
### Adicionado & Aprimorado
* **Progressão Linear por Capítulos e Episódios (`1-1` ➔ `1-2` ➔ `1-3` ===> `2-1` ➔ `2-2`) (`schema.prisma`, `AdminQuestsController.ts`, `AdminQuestsTab.js`):**
  * Adicionado o campo `episodeOrder` em `QuestTemplate` (`quest_templates`), compondo os códigos de Episódio (`1-1`, `1-2`, `1-3`, `2-1`, `2-2`...).
  * **Trava Linear Automática para Missões Principais (`MAIN`):**
    * O Episódio `E` de um capítulo (`1-2`, `1-3`...) só é desbloqueado quando o Episódio `E-1` (`1-1`, `1-2`...) do mesmo capítulo foi concluído (`TURNED_IN`).
    * O Capítulo `C` (`2-1`, `3-1`...) só é desbloqueado quando **todos os episódios do Capítulo `C-1`** foram concluídos.
* **Quadro Visual de Fluxo Estilo Draw.io Agrupado por Capítulos (`AdminQuestsTab.js`):**
  * Nova visão padrão **`🗺️ Quadro Draw.io (Capítulos)`** na aba `📜 Quests` do `/admin` (com alternância rápida para `📋 Visão em Tabela`).
  * Agrupa visualmente os cards de missões dentro de containers de **Capítulos (`📘 CAPÍTULO 1`, `📘 CAPÍTULO 2`...)** sobre um canvas estilo Draw.io:
    * Os Episódios Principais (`1-1`, `1-2`, `1-3`) ficam encadeados horizontalmente com setas conectoras **`🔒 Libera 1-2 ───▶`** e portões visuais entre capítulos (**`🔒 PORTÃO DE CAPÍTULO: Concluir todos os episódios do Capítulo 1 libera o Capítulo 2 ▼`**).
    * Botões rápidos dentro de cada container de capítulo para criar o próximo episódio (`➕ Novo Episódio Principal (1-4)`) ou criar um novo capítulo (`📘 ➕ Criar Novo Capítulo`).
* **Gatilho de Acionamento (`triggerType`) e Requisitos (`requirementsJson`) Obrigatórios em Todos os Tipos de Quests (`AdminQuestsController.ts`, `AdminQuestsTab.js`, `PlayQuestsController.js`):**
  * Adicionado suporte No-Code a **Gatilhos de Acionamento** em todas as categorias (`MAIN`, `SIDE`, `EPIC`, `PROFICIENCY`):
    * `💬 Interagir / Falar com o NPC de Início` (`NPC_INTERACT`)
    * `⚡ Automático ao Concluir Episódio Anterior` (`AUTO_ON_PREV_QUEST`, com opção de auto-aceitar imediatamente)
    * `🗺️ Ao Entrar em um Mapa Específico` (`ENTER_MAP`)
    * `⭐ Ao Atingir o Nível Mínimo` (`REACH_LEVEL`)
    * `🐉 Ao Derrotar um Monstro Específico` (`KILL_MONSTER_TRIGGER`)
  * Adicionado bloco completo de **Requisitos de Desbloqueio**: Nível Mínimo, Episódio/Quest Pré-Requisito, Exigência de Capítulo Completo, Classe, Elemento e Estado `Reborn`.

---

## [v0.5.2] - 2026-11-07
### Adicionado
* **Estúdio Visual No-Code de Quests (`📜 Quests` — `quest_templates`) (`AdminQuestsController.ts`, `AdminQuestsTab.js`, `schema.prisma`):**
  * Nova aba `📜 Quests` no Studio `/admin` com suporte às 4 categorias de missão:
    * `🟡 Principal (MAIN)`: Linear, acompanhando o progresso do jogador com Ordem do Capítulo (`chapterOrder`) e encadeamento automático de Quest Pré-requisito (`prerequisiteQuestId`).
    * `🔵 Secundária (SIDE)`: Missões paralelas e regionais.
    * `🟣 Épica (EPIC)`: Grandes marcos da jornada (incluindo gatilho opcional de Despertar `Reborn`).
    * `🟢 Proficiência (PROFICIENCY)`: Categoria única de Proficiência (estilo secundárias).
  * **Seletor Inteligente de NPC + Restrição de Mapa com Nível Recomendado (`giverMapId` / `turnInMapId`):**
    * Como um mesmo NPC pode estar posicionado em mais de um mapa (ex.: *Izumo* e *Dong Xuen*), o Admin pode escolher se o jogador pega ou entrega a missão **em qualquer mapa onde esse NPC estiver (`null`)** ou **somente em um mapa específico**.
    * Todos os seletores de mapas na criação/edição da Quest exibem o **Nível Recomendado do Mapa (`Nv. X`)** e destacam visualmente em quais mapas o NPC selecionado está posicionado (`📍 #1 Vila Izumo (Nv.1) — ⭐ [NPC posicionado neste mapa]`).
  * **Construtor Visual de Objetivos (`objectivesJson`) & Recompensas (`rewardsJson`):**
    * Blocos visuais para `👹 Derrotar Monstro Específico`, `⚔️ Vencer Batalhas (Qualquer Monstro)`, `💬 Conversar com NPC` e `🗺️ Visitar Mapa`, cada um com filtro opcional de mapa exibindo o nível do mapa.
    * Recompensas configuráveis de EXP, Ouro, Pontos de Atributo Livres e Despertar `Reborn`.
  * Semeadas 5 Quests iniciais cobrindo `MAIN` (Cap. 1 e Cap. 2 encadeados), `SIDE`, `PROFICIENCY` e `EPIC`.
* **Indicadores Visuais de Missão na Cabeça dos NPCs e Diário de Quests no `/play` (`PlayQuestsController.js`, `play.js`, `TemporaryCombatArena.js`):**
  * Renderização em tempo real no `<canvas>` 2.5D dos indicadores acima da cabeça dos NPCs conforme o estado do jogador no mapa atual:
    * **`!` colorido em Vermelho (`#ff2e4c`)**: Para missões disponíveis para o jogador aceitar naquele NPC.
    * **`?` colorido em Cinza (`#94a3b8`)**: Para missões em andamento.
    * **`?` colorido em Vermelho (`#ff2e4c`)**: Para missões concluídas aguardando o jogador concluir/entregar no NPC.
  * Modal interativo de Diálogo e Missões ao interagir/tocar no NPC (`openNpcQuestModal`), avançando automaticamente objetivos de conversa (`TALK_NPC`) e permitindo aceitar ou concluir missões com entrega imediata de EXP, Ouro, Level-Up e Reborn.
  * Integração automática com a Arena 2.5D (`recordBattleVictoryProgress`) para contabilizar abates de monstros nas missões ativas do personagem.

---

## [v0.5.1] - 2026-11-07
### Alterado & Simplificado
* **Simplificação da Tabela e Criação de NPCs (`AdminNpcsTab.js`, `admin/index.html`):**
  * Removida a coluna e o seletor estático de "Função / Gatilho / Tipo" (`npcFunctionSelect`) da criação/edição e da listagem da tabela de NPCs (`npc_templates`), mantendo o cadastro do NPC focado na sua identidade (`ID`, `Chave`, `Nome PT-BR`, `Visual do mcrework` e `Posicionamento nos Mapas`), já que o papel/interação do NPC passará a ser dirigido dinamicamente pelas tabelas vinculadas (como Quests, Diálogos e Lojas).

---

## [v0.5.0] - 2026-11-07
### Adicionado
* **Estúdio Visual No-Code de Habilidades (`⚡ Habilidades` — `skill_templates`) (`AdminSkillsController.ts`, `AdminSkillsAndBuffsTab.js`, `schema.prisma`):**
  * Nova aba `⚡ Habilidades` no Studio `/admin` com catálogo de Habilidades Ativas (`ACTIVE`) e Passivas (`PASSIVE`) estilo RPG Maker / Visual Blocks.
  * **Construtor Visual de Blocos de Efeito (`effectBlocksJson`):** Permite empilhar visualmente quantos blocos desejar em cada habilidade sem digitar código ou fórmulas:
    * `💥 Bloco de Dano`: Natureza (`PHYSICAL`, `MAGICAL`, `TRUE`), Elemento (`INHERIT`, `FIRE`, `WATER`, `EARTH`, `AIR`, `NEUTRAL`), Atributo Escalador (`ATK`, `MAX_HP`, `DEF`, `SPEED`), Multiplicador (`%`), Dano Fixo Base e Bônus Crítico (`%`).
    * `💚 Bloco de Cura`: Alvo ou Próprio Conjurador, Atributo Escalador (`MAX_HP` / `ATK`), Multiplicador (`%`) e Cura Fixa.
    * `🧪 Bloco de Aplicar Buff/Debuff`: Seleciona qualquer Buff ou Debuff cadastrado na tabela `status_effect_templates`, chance de aplicação (`1..100%`), duração em turnos e alvo (`Alvo da Skill` ou `Próprio Conjurador`).
    * `🛡️ Bloco de Escudo`: Escudo protetor escalado por atributo e duração.
  * **Integração com Catálogo do `mcrework`:** Seletor visual com **1.923 ícones de habilidades** (`assets/skills/icons/*.png`) e **128 efeitos especiais animados (VFX)** (`assets/effects/{id}/atlas.json` + `atlas.webp`), incluindo palco `<canvas>` 2.5D reproduzindo a animação do VFX ao vivo.
  * Semeadas 4 habilidades iniciais no banco (`Corte Fulminante`, `Chama Purgatorial`, `Espinhos Peçonhentos`, `Rugido do Guerreiro`).
* **Tabela e Estúdio Visual de Buffs & Debuffs (`🧪 Buffs & Debuffs` — `status_effect_templates`) (`AdminSkillsController.ts`, `AdminStatusEffectsTab.js`, `schema.prisma`):**
  * Nova aba `🧪 Buffs & Debuffs` no Studio `/admin` seguindo a mesma lógica visual No-Code das habilidades.
  * **Ativação Vinculada:** Buffs e Debuffs não se ativam sozinhos; são aplicados por Habilidades Ativas ou Passivas.
  * **Ícone na Cabeça do Alvo (`iconKey`) & Efeito Especial (`mcreworkVfxKey`):** Cada Buff/Debuff possui um ícone que serve tanto para informação na UI quanto para ficar **flutuando acima da cabeça do alvo durante a batalha**, além de um efeito especial animado (VFX) acionado quando o status entra em ação.
  * **Gatilhos Próprios (`triggerType`):** `ON_TURN_START` (Início do Turno do Alvo), `ON_TURN_END` (Fim do Turno do Alvo), `WHILE_ACTIVE` (Enquanto Ativo / Contínuo), `ON_APPLY` (No Momento da Aplicação), `ON_HIT_TAKEN` (Ao Receber um Golpe) e `ON_ATTACK` (Ao Atacar).
  * **Blocos Visuais de Status:** Modificador de Atributos (`ATK`, `DEF`, `SPEED`, `MAX_HP`), Dano ou Cura por Turno (DoT / HoT) e Controle de Grupo (`STUN` / `SILENCE`).
  * Semeados 5 Buffs/Debuffs iniciais (`Queimadura Solar`, `Toxina Paralisante`, `Fúria de Batalha`, `Bênção Regenerativa`, `Atordoamento Sísmico`).
* **Vínculo de Habilidades na Criação/Edição de Monstros e Personagens (`AdminMonstersTab.js`, `AdminClassesTab.js`, `AdminMonstersController.ts`, `AdminMapsController.ts`):**
  * A tabela de Habilidades atua como catálogo disponível, enquanto a definição de quais habilidades cada entidade possui (`skillIdsJson`) é feita diretamente:
    * No modal de **Monstros (`🐉 Monstros`)**: Bloco visível `⚡ Habilidades deste Monstro` com checklist de ícones e tipos, além de exibição das badges de habilidades na tabela de Monstros.
    * No modal de **Personagens (`🦸 Personagens`)**: Aba `⚡ Habilidades` com checklist visual de habilidades vinculadas ao personagem (`skillIdsJson`) e badges na tabela de Personagens.
* **Suporte Visual na Arena 2.5D para Ícones de Buffs/Debuffs na Cabeça e VFX (`TemporaryCombatController.ts`, `TemporaryCombatArena.js`):**
  * Renderização no `<canvas>` 2.5D dos **ícones ativos de Buffs (borda verde) e Debuffs (borda vermelha) flutuando na cabeça do Herói e dos Monstros**, com contador de turnos restantes (`3t`, `2t`).
  * Reprodução animada dos **Efeitos Especiais (VFX)** do `mcrework` (`assets/effects/{id}/atlas.json` + `atlas.webp`) sobre os alvos ao usar habilidades e quando os gatilhos de Buffs/Debuffs (`ON_TURN_START`) disparam.

---

## [v0.4.10] - 2026-11-07
### Alterado & Refatorado
* **Sistema de Raridade de Monstros Baseado em Ranks (`SS`, `S`, `A`, `B`, `C`, `D`, `F`) (`schema.prisma`, `AdminMonstersController.ts`, `AdminMonstersTab.js`, `TemporaryCombatController.ts`, `PlayGmController.js`):**
  * Substituída a chave `defaultRarityId` (Comum, Incomum, Elite, Raro, Mini-Chefe, Chefe — que atuará de forma procedural nos encontros futuros e não fica presa ao template do monstro) pelo campo `rarityTier` (`rarity_tier`) diretamente em `MonsterTemplate` (`monster_templates`).
  * Valores suportados e validados no servidor e no Studio `/admin`: **`SS`**, **`S`**, **`A`**, **`B`**, **`C`**, **`D`** e **`F`** (mantido como registro no banco para futura tabela lógica).
  * Adicionados badges visuais coloridos por Rank (`Rank SS` a `Rank F`) na tabela de Monstros do `/admin` e no seletor de Batalha GM do `/play`.

---

## [v0.4.9] - 2026-11-07
### Corrigido & Aprimorado
* **Revisão Completa do Modal e Tabela de Monstros no `/admin` (`AdminMonstersTab.js`, `AdminMonstersController.ts`, `AdminMapsController.ts`):**
  * **Causa Raiz Corrigida:** Removida a divisão em abas escondidas (`display: none`) dentro de `#monsterModal` (cuja barra de abas sofria colapso vertical `height: 0px` no Flexbox quando a galeria expandia), passando a exibir **TODOS os campos de edição diretamente visíveis na tela** em 5 blocos claros e roláveis:
    1. `1️⃣ Identidade, Raça, Elemento & Classificação`: Nome em PT-BR, **Raça** (11 raças do banco + fallback), **Elemento Fixo** (5 elementos + fallback), **Raridade Padrão** (6 raridades vindas de `monsterRarities` no bootstrap), **Domável como Pet** (Sim/Não) e **Status** (Ativo/Inativo).
    2. `2️⃣ Descrição / Lore em Português (PT-BR)`: Campo `<textarea>` sempre visível com exibição da chave i18n auto-gerada (`monster.monster_X.description`).
    3. `3️⃣ Atributos Base no Nível 1`: `VIT`, `STR`, `INT`, `WIS`, `AGI` e `DEX` lado a lado.
    4. `4️⃣ Biomas de Spawn Natural`: Checklist visível dos 40 biomas com busca rápida (`🔍 Filtrar bioma...`), contador de selecionados e botões `✅ Todos` / `⬜ Limpar`.
    5. `5️⃣ Modelo 2.5D Animado, Calibração de Solo & Catálogo do mcrework`: Palco `<canvas>` 2.5D renderizando o modelo real com `McreworkSpriteSheet`, botões para testar animações ao vivo (`🧍 Idle`, `🏃 Andar`, `🗡️ Ataque`, `💥 Dano`, `💀 Morte`, `🔥 Skill`, `↻ Girar`), calibragem de altura dos pés no solo e galeria dos 532 modelos com filtro (`Todos`, `🐾 Pets`, `👾 Mobs`).
* **Arena Temporária 2.5D em `<canvas>` com Animações Reais de Batalha (`TemporaryCombatArena.js`, `TemporaryCombatController.ts`, `McreworkSpriteSheet.js`):**
  * Substituídos os cards HTML de imagens estáticas por um **Motor de Batalha 2.5D em `<canvas>` a 60 FPS** instanciando `McreworkSpriteSheet` tanto para o Herói quanto para os 1..5 Monstros.
  * **Coreografia Completa de Turno com Animações do Atlas (`${dir}-${action}`):**
    * Estado de espera em respiração (`action = 0`), avanço até o oponente (`action = 1`), **Ataque Físico (`action = 3`)**, **Postura de Defesa (`action = 4`)** com escudo energético, **Reação de Dano/Hit (`action = 5`)**, **Morte/Nocaute no chão (`action = 6` com `clampLastFrame = true`)** e **Conjuração de Habilidade Especial (`action = 7`)**.
  * **Depth Sorting 2.5D & Seleção de Alvo Interativa:** Ordenação em Y por profundidade isométrica, plataformas táticas pulsantes sob os pés das unidades, seleção de alvo clicando/tocando diretamente no monstro no Canvas 2.5D (ou nas pílulas rápidas) e números flutuantes de dano/crítico/cura renderizados no Canvas.

---

## [v0.4.8] - 2026-11-07
### Adicionado
* **Tabela e Estúdio Completo de Monstros no `/admin` (`AdminMonstersTab.js` & `AdminMonstersController.ts`):**
  * Nova aba `🐉 Monstros` na barra de navegação do Studio `/admin`.
  * Tabela CRUD completa conectada ao PostgreSQL (`monster_templates`) com miniaturas de 532 criaturas do catálogo do repositório `mcrework`, nomes e descrições em PT-BR com chave i18n auto-incremental (`monster.monster_X.name`, `monster.monster_X.description`).
  * Modal modular com 4 abas estruturadas:
    1. `🎨 Visual & Solo`: Palco 2.5D com solo isométrico de grama, sombra elíptica real nos pés (`44x13px`) e steppers rápidos `[-5] [-1] [0px] [+1] [+5] ↩0` para calibração de altura (`groundOffsetY`).
    2. `📜 Lore / i18n`: Nome e descrição traduzidos em PT-BR.
    3. `🧬 Raça & Elemento`: Seleção entre 11 Raças, 5 Elementos, 6 Raridades, biomas de spawn natural e checkbox de domesticabilidade como Pet.
    4. `📊 Atributos`: Pesos de VIT, STR, INT, WIS, AGI e DEX no Nv. 1.
  * Injeção dinâmica do DOM do modal para manter `index.html` estritamente abaixo do limite de 1.000 linhas.
  * Semeamento automático de 5 monstros icônicos iniciais (`Sa Tặc da Areia`, `Peru Selvagem da Sorte`, `Cacto Venenoso`, `Guardião Arbóreo`, `Polvo Esmeralda`).
* **Ferramenta GM de Início Rápido de Batalha (`/play` & `PlayGmController.js`):**
  * Adicionada seção dedicada no Painel GM (`gmDrawer`) com dropdown dinâmico de monstros cadastrados, seletor de quantidade (1 a 5 monstros) com botões rápidos `[1] [2] [3] [5]`, seletor de nível dos monstros e botão em destaque `⚔️ Entrar em Batalha GM`.
* **Arena Temporária e Combate Simulado com Floating Numbers (`TemporaryCombatArena.js` & `TemporaryCombatController.ts`):**
  * Módulo 100% isolado e descartável/substituível para testes imediatos sem acoplamento à arquitetura final.
  * Campo de batalha 2.5D exibindo o Herói no lado esquerdo (com avatar, nível e barras dinâmicas de HP e MP) e até 5 monstros no lado direito em formação tática, com barras de HP individuais, mira de seleção de alvo (`🎯 ALVO`) e indicador de derrota (`💀 DERROTADO`).
  * Ações do jogador: `🗡️ Ataque Físico`, `🔥 Golpe Especial` (1.8x dano + crítico, gasta 15 MP), `🛡️ Defender` (+50% defesa + cura de HP/MP) e `⏩ Auto-Batalha` (simulação instantânea de turnos).
  * Números flutuantes de combate (*Floating Combat Text*) animados com tremor das unidades: dano físico normal (`-145`), dano crítico (`💥 CRÍTICO! -320`), cura (`💚 +X`) e registro de combate tático rolável em tempo real.
  * Banner de encerramento de batalha com resumo de turnos, EXP ganho simulado, Ouro e botão de retorno ao mapa.

### Refatorado
* **Cumprimento Estrito da Regra #7 (Limite de 1.000 Linhas de Código):**
  * Todos os arquivos continuam rigorosamente abaixo de 1.000 linhas (`AdminMonstersTab.js`: 412 linhas, `TemporaryCombatArena.js`: 355 linhas, `AdminMonstersController.ts`: 355 linhas, `TemporaryCombatController.ts`: 370 linhas, `admin/index.html`: 992 linhas, `play.js`: 906 linhas).

---

## [v0.4.7] - 2026-11-07
### Corrigido
* **Reversão Estrita das Animações de Movimentação (`apps/server/public/play/js/McreworkSpriteSheet.js`):**
  * Revertida a ordem das chaves de interpolação para a convenção validada pelo usuário: `${dir}-${action}` com fallbacks `${dir}-1`, `${dir}-0`, `0-${action}` e `0-0`.
  * Restabelecida a animação de caminhada e repouso dos personagens com perfeita fluidez e sincronização.
* **Previews de Modelos Descomprimidos no Celular (`apps/server/public/admin/index.html`):**
  * Resolvido o problema dos previews que ficavam espremidos/deprimidos verticalmente na tela do celular.
  * Otimizado o grid mobile com `@media (max-width: 600px)` definindo 2 colunas amplas (`repeat(2, 1fr)`) e imagens de 115px com altura visual adequada.
  * O modal de Personagens / Classes foi reestruturado em 4 abas limpas e com scroll nativo suave (`overflow-y: auto; -webkit-overflow-scrolling: touch;`), garantindo área útil generosa para navegar pelos 46 modelos tanto no modo Padrão quanto no modo Reborn.

### Adicionado
* **Palcos 2.5D de Calibração de Chão "Na Prática Durante as Edições" (`/admin`):**
  * Integrado palco de calibração 2.5D no preview do personagem com solo isométrico de grama, baseline dourada (0px) e a sombra elíptica real nos pés (`44x13px rgba(0,0,0,0.55)`).
  * Steppers rápidos `[-5] [-1] [0px] [+1] [+5] ↩0` com translação em tempo real do modelo em relação ao chão e badge dinâmico de status (*"🟢 Pés no solo (0px)"*, *"🔵 Afundado +Xpx no chão"*, *"🟡 Flutuando Xpx acima do solo"*).
  * Suporte independente para o visual Padrão e o visual Reencarnado (Reborn).
* **Calibração de Chão In-Game via Painel GM com Persistência Imediata (`/play`):**
  * Adicionado painel de ajuste fino in-game diretamente no `gmDrawer`, permitindo que o GM ou desenvolvedor ajuste a altura dos pés pisando no chão do mapa real com os botões `[-5] [-1] [0] [+1] [+5]`.
  * Criado o endpoint autoritário `POST /api/play/characters/:id/ground-offset` (`GamePlayController.ts`) e botão `💾 Salvar Altura na Classe`, persistindo o offset diretamente no PostgreSQL no banco de dados.

### Refatorado
* **Cumprimento Estrito da Regra #7 (Limite de 1.000 Linhas de Código):**
  * Todos os arquivos do projeto auditados e confirmados abaixo de 1.000 linhas (`index.html` com 967 linhas, `AdminClassesTab.js` com 515 linhas, `GamePlayController.ts` com 704 linhas).

---

## [v0.4.6] - 2026-11-06
### Corrigido
* **Correção da Ordem das Animações 8-Direções (`apps/server/public/play/js/McreworkSpriteSheet.js`):**
  * Identificada e corrigida a inversão crítica na interpolação de frames do atlas do `mcrework`. A convenção oficial dos arquivos `atlas.json` é `${action}-${direction}` (onde `0` é Stand/Idle, `1` é Walk, e o segundo número é a direção `0..7`).
  * O código anterior buscava erroneamente por `${dir}-${action}`, fazendo com que ao andar com o personagem (`action = 1`) o sistema procurasse por `${dir}-1`, que disparava sequências de ataque/combate (`3-1`, `2-1`) ao invés do ciclo de caminhada. Ao parar, disparava ataques correspondentes à direção ao invés da respiração/repouso.
  * Corrigida a chave primária e as ordens de fallback: `${action}-${dir}` &bull; `1-${dir}` &bull; `0-${dir}` &bull; `${action}-0` &bull; `0-0`.
* **Eliminação do Overlay/Highlight Azul ao Tocar na Tela Móvel (`/play`):**
  * Aplicados `-webkit-tap-highlight-color: transparent !important;`, `-webkit-touch-callout: none !important;` e `user-select: none !important;` em todos os elementos globais e no Canvas.
  * Adicionado `e.preventDefault()` nos ponteiros de toque móvel do Canvas, suprimindo o flash azul e a caixa de seleção nativa do Chrome Android ao movimentar o personagem.
* **Resolução Definitiva do Carregamento dos Mapas em RAM (`apps/server/src/index.ts` & `play.js`):**
  * Adicionado pré-aquecimento automático de todos os cenários ativos no boot do servidor (`prewarmMapImages`), mantendo as imagens binárias dos mapas persistidas em RAM.
  * O endpoint proxy `GET /api/assets/map-image/:id` responde em 0ms com cabeçalhos de cache completos diretamente no túnel Cloudflare.
  * Corrigida a validação de tipo de ID (`Number(this.currentMap.id) === Number(mapId)`) no carregador cliente de fundo.

### Adicionado
* **Descrição de Personagens com i18n Automático (`class_templates`):**
  * Criada a coluna `description_i18n_key` em `class_templates` no PostgreSQL.
  * No estúdio `/admin`, o formulário de classes gera automaticamente a chave auto-incremental `class.class_X.description` e salva o texto em português na tabela `i18n_translations`, disponibilizando o conteúdo nos bootstraps administrativos e in-game.
* **Visual Reencarnado (Reborn) para Personagens:**
  * Adicionada coluna `reborn_mcrework_char_key` em `class_templates` e `is_reborn` em `player_characters`.
  * Adicionada a aba `✨ Visual Reencarnado (Reborn)` no modal de classes com card dedicado, busca na galeria de modelos e botão para desvincular.
  * Criado endpoint autoritário `POST /api/play/characters/:id/toggle-reborn` e botão de alternância imediata no Painel GM in-game para testes rápidos.
* **Calibração Fina da Distância dos Pés ao Chão (`groundOffsetY` & `rebornGroundOffsetY`):**
  * Adicionada calibração milimétrica de offset Y tanto para o modelo padrão quanto para a forma reencarnada.
  * No `/admin`, adicionada uma linha dourada de referência do solo sob o Hero Preview com botões de incremento `[-1]` e `[+1]` e translação em tempo real (`transform: translateY(...)`).
  * No motor `McreworkSpriteSheet.draw()`, o offset Y é repassado e renderizado mantendo a sombra fixa no nível do solo e reajustando automaticamente a altura do nome do personagem.

### Refatorado
* **Cumprimento Estrito da Regra #7 (Zero God Objects / Limite de 1.000 Linhas por Arquivo):**
  * Extraído o submódulo `apps/server/public/admin/js/AdminLayersDrawer.js` (245 linhas) a partir de `AdminCanvasEditor.js`, reduzindo o editor de 1.008 para 793 linhas.
  * Otimizado `apps/server/public/admin/index.html` de 1.000 para 944 linhas.
  * Todos os arquivos do projeto permanecem estritamente abaixo do teto de 1.000 linhas.

---

## [v0.4.4] - 2026-11-06
### Adicionado
* **Proxy Reverso de Cenários no Servidor (`apps/server/src/index.ts`):**
  * Implementado endpoint de alta performance `GET /api/assets/map-image/:id` (com suporte a `HEAD`), permitindo que clientes web e mobile carreguem as imagens dos mapas diretamente via **same-origin** multiplexado sobre o túnel Cloudflare (`trycloudflare.com`), sem dependência de DNS externo ou conexões diretas a CDNs externas em redes celulares.
  * Adicionado cache de buffers em memória RAM (`mapImageCache`) com cabeçalhos HTTP estendidos (`Cache-Control: public, max-age=604800, stale-while-revalidate=86400`) e suporte instantâneo a sub-milissegundos.

### Corrigido
* **Resolução do Bloqueio de Carregamento do Mapa em Dispositivos Móveis (`play.js` & `admin.js`):**
  * Removido o atributo `img.crossOrigin = 'anonymous'` que estava disparando falhas de CORS (`Access-Control-Allow-Origin`) e bloqueios de cache no Chrome Android ao transitar por túneis e proxies móveis.
  * O Canvas 2D (`ctx.drawImage`) renderiza nativamente imagens externas sem necessidade de modo CORS.
  * Implementada cadeia resiliente de carregamento (`loadMapBackground`): tenta primariamente o proxy local da mesma origem e, em caso de erro, comuta transparentemente para o GitHub Pages direto (e vice-versa), garantindo que o mapa nunca fique travado em tela escura.
* **Feedback Visual Tátil de Carregamento (`apps/server/public/play/play.js`):**
  * Substituído o fundo escuro vazio por uma grade isométrica sutil (`step = 64px`) com indicador visual centralizado (`🗺️ Carregando imagem do mapa...`), fornecendo feedback de posicionamento espacial 2.5D imediato enquanto o cenário é decodificado.

---

## [v0.4.3] - 2026-11-06
### Alterado
* **Servidor Autoritário: Redução de 20% na Velocidade Base de Movimentação (`GamePlayController.ts` & `play.js`):**
  * Reduzida a velocidade base de movimento de 210 px/s para **168 px/s** (`baseMoveSpeed: 168`), proporcionando ritmo de exploração cadenciado e proporcional à nova escala corporal de 70%.
  * Implementada validação autoritária de velocidade máxima com tolerância anti-jitter no endpoint `/api/play/characters/:id/sync-position`, limitando fisicamente posições enviadas que ultrapassem a velocidade autorizada (`speedClamped: true`).
* **Recorte Anatômico de Sobreposição 2.5D (`apps/server/public/play/js/McreworkSpriteSheet.js` & `ClientPolygonMesh.js`):**
  * Implementado o algoritmo de recorte com máscara geométrica via Canvas 2D (`renderSpriteWithOverlapClipping`):
    1. **Região Fora da Cobertura:** Desenhada com `ctx.clip('evenodd')` subtraindo os polígonos de sobreposição da área do sprite com `globalAlpha = 1.0` (cabeça e membros expostos permanecem 100% nítidos e opacos).
    2. **Região Sob a Cobertura:** Desenhada com `ctx.clip()` restrito aos polígonos de telhado/árvore com `globalAlpha = overlapAlpha`, aplicando a transparência estritamente na parte do corpo oculta.
  * Adicionado método `getIntersectingOverlapPolygons` com pre-culling AABB para filtragem ultra-rápida no loop de 60 FPS.

---

## [v0.4.2] - 2026-11-06
### Alterado
* **Redução de 30% no Tamanho dos Modelos 2.5D (`scale = 0.70`) (`apps/server/public/play/js/McreworkSpriteSheet.js` & `play.js`):**
  * Calibrada a escala visual de renderização de todos os modelos de personagens e NPCs para `70%` do tamanho original (`scale = 0.70`), garantindo proporções anatômicas realistas e harmônicas com as construções, portas, caminhos e elementos dos mapas do jogo.
  * Sombra elíptica projetada aos pés dos modelos reescalada proporcionalmente (`13 x 6 px`).
  * Altura dos textos flutuantes de identificação sobre a cabeça das entidades rebaixada em sintonia com a nova escala (`-66px` para o jogador, `-62px` para NPCs).
* **Refatoração Completa Frontend — Princípio da Responsabilidade Única (SRP) e Zero God Objects:**
  * **Eliminação de God Objects no Cliente de Jogo (`/play`):**
    * Decomposto o antigo `play.js` (1.047 linhas) em 4 submódulos independentes e focados:
      1. `apps/server/public/play/js/ClientPolygonMesh.js` (85 linhas): Malha poligonal de colisão e sobreposição 2.5D com Pre-Culling AABB + Ray-Casting.
      2. `apps/server/public/play/js/McreworkSpriteSheet.js` (145 linhas): Motor de animação 8-direções e desenho com escala calibrada `scale = 0.70`.
      3. `apps/server/public/play/js/PlayGmController.js` (175 linhas): Painel GM integrado (teleporte, raio-x, no-clip, velocidade, hot-reload) e Ficha Procedural.
      4. `apps/server/public/play/play.js` (757 linhas): Orquestrador do loop 60 FPS, física, Y-sorting e sincronização autoritária com o servidor.
  * **Eliminação de God Objects no Studio Low-Code (`/admin`):**
    * Decomposto o antigo `admin.js` (1.843 linhas) em 6 submódulos especializados:
      1. `apps/server/public/admin/js/AdminAuth.js` (125 linhas): Autenticação Dual-Mode e gerenciamento de sessão segura.
      2. `apps/server/public/admin/js/AdminUsersTab.js` (85 linhas): CRUD completo de contas de usuários (`ADMIN`, `GM`, `PLAYER`).
      3. `apps/server/public/admin/js/AdminNpcsTab.js` (200 linhas): Catálogo dos 365 NPCs do mcrework com busca em tempo real e tabela de posicionamento.
      4. `apps/server/public/admin/js/AdminClassesTab.js` (280 linhas): Hero Preview 72px, galeria de classes com filtro de gênero e configuração de atributos procedurais.
      5. `apps/server/public/admin/js/AdminCanvasEditor.js` (905 linhas): Câmera, estúdio visual tela cheia, desenho de malhas, histórico real Undo/Redo e gaveta de camadas.
      6. `apps/server/public/admin/admin.js` (440 linhas): Ficha técnica de mapas, biomas, spawn e orquestrador principal da aplicação.
* **Servidor HTTP com Suporte a Arquivos Estáticos Modulares (`apps/server/src/index.ts`):**
  * Implementado `tryServeStatic` com sanitização contra path traversal e tabela completa de MIME Types (`.js`, `.html`, `.css`, `.json`, `.webp`, `.png`, etc.), servindo modularmente qualquer submódulo de `public/`.

### Adicionado
* **Nova Regra Mandatória de Engenharia #7: Sem God Objects e Limite Máximo de 1.000 Linhas por Arquivo (`AGENTS.md`, `docs/ARCHITECTURE.md`):**
  * Formalizada como regra mandatória de projeto a proibição de God Objects e a imposição estrita de que nenhum arquivo do repositório pode exceder **1.000 linhas de código**.
  * Verificado via scanner de código: **100% dos arquivos do repositório possuem <= 1.000 linhas de código**.

---

## [v0.4.1] - 2026-11-06
### Corrigido
* **Carregamento da Imagem de Fundo dos Mapas no `/play` (`apps/server/src/controllers/GamePlayController.ts` & `apps/server/public/play/play.js`):**
  * Corrigida a resolução da URL da imagem base do mapa (`bgImageUrl`), que estava concatenando a base do GitHub Pages em cima de URLs já completas gravadas no banco (`https://seytanir.github.io/mcrework/...`), gerando URLs duplicadas e erro HTTP 404.
  * O servidor e o cliente agora tratam de forma resiliente tanto caminhos relativos quanto URLs completas, garantindo que o mapa carregue imediatamente.
* **Correção das Animações 8-Direções de Personagens e NPCs (`apps/server/public/play/play.js`):**
  * Corrigida a chave de animação no `atlas.json` do `mcrework`: o padrão oficial é **`${dir}-${action}`** (e não `${action}-${dir}`). A inversão anterior fazia com que o personagem tocasse animações de golpe/cast/morte ao andar ou ficar parado em certas direções.
  * Implementada a fórmula matemática oficial de 8 direções do `mcrework` (`calculateDirection8(dx, dy) = Math.round((90 - angle) / 45) % 8`), alinhando com perfeição o ângulo de movimento à direção do sprite (0 = Sul, 1 = Sudeste, 2 = Leste, 3 = Nordeste, 4 = Norte, 5 = Noroeste, 6 = Oeste, 7 = Sudoeste).
  * Calibrada a cadência de animação para 80ms por frame (~12.5 FPS), respeitando o timing de repetição dos frames do spritesheet original.
* **Layout Responsivo do HUD no `/play` em Smartphones (`apps/server/public/play/index.html`):**
  * Reestruturado o topo do jogo com a barra responsiva `.world-top-nav` para que em telas verticais de celular os botões de ação (`Atributos`, `Destravar`, `Painel GM`, etc.) fiquem organizados em linha rolável sem se sobrepor sobre o card de status do jogador.

### Adicionado
* **Novo Editor Visual de Personagens com Hero Preview, Busca e Filtros (`apps/server/public/admin/index.html` & `admin.js`):**
  * Adicionado Hero Preview em destaque no topo do modal (`#classHeroCard`) exibindo o sprite ampliado (72x72px), chave do modelo, gênero, tier e campos de edição rápida.
  * Adicionadas abas internas no modal (`[🎨 Visual do Personagem]` e `[📊 Atributos Iniciais & Crescimento]`), liberando mais de 50% de espaço vertical útil no celular para a escolha do visual.
  * Campo de busca instantânea por nome (`Guerreiro`, `Mago`, `Sacerdote`...) e botões de filtro por gênero (`Todos`, `👨 Masc`, `👩 Fem`).
  * Grade da galeria (`#mcreworkCharsGrid`) com rolagem suave touch (`-webkit-overflow-scrolling: touch`), cards com imagem nítida (`object-fit: contain; background: #020617`), sem cortes e com seleção destacada em dourado.
  * Adicionado também campo de busca instantânea no `#npcModal` para localização imediata entre os 365 visuais de NPCs do `mcrework`.

---

## [v0.4.0] - 2026-11-06
### Adicionado
* **Aba `🦸 Personagens` (`class_templates`) na Rota `/admin` com Auto-Incremento `class_1`, `class_2`... (`apps/server/src/controllers/AdminMapsController.ts` & `apps/server/public/admin/`):**
  * Integração com o catálogo oficial de 46 modelos de personagens jogáveis do `mcrework` (`assets/characters/catalog.json` com sprites animados em 8 direções).
  * Criação e edição de Classes/Personagens com `id` e chave `code` (`class_1`, `class_2`...) auto-incrementados automaticamente em sincronia, escolha de Raça (padrão `HUMAN`) e configuração dos 6 Atributos Base iniciais (`VIT`, `STR`, `INT`, `WIS`, `AGI`, `DEX`) e Crescimento por Nível.
* **Rota dos Jogadores (`/play`) e Motor de Exploração 2.5D (`apps/server/src/controllers/GamePlayController.ts` & `apps/server/public/play/`):**
  * Tela de Login e Lobby de Seleção/Criação de Personagens (`player_characters`), reutilizando automaticamente a sessão ativa se o usuário vier do `/admin`.
  * **Sorteio Elemental Inicial Oficial (`rollInitialElement`):** Sorteia `10%` `NEUTRAL` vs `20%` peso relativo para cada elemento ativo (`FIRE`, `EARTH`, `AIR`, `WATER`) ao criar o personagem, posicionando-o no Ponto de Spawn oficial (`spawnX, spawnY`) do Mapa #1.
  * **Renderizador 2.5D com Atlas de Sprites 8-Direções (`McreworkSpriteSheet`):** Carrega e anima em tempo real os arquivos `atlas.json` + `atlas.webp` do `mcrework` tanto para o Personagem do Jogador (`Idle` e `Walk` em 8 direções) quanto para os NPCs posicionados no mapa, com *Y-Sorting* de profundidade.
  * **Física Poligonal e Portais Pareados em Tempo Real:** Colisão contra `collisionMeshJson` com deslizamento suave pelas paredes, redução de opacidade do personagem ao passar sob áreas de `overlapMeshJson` (`overlapOpacity`), travessia de portais pareados (`Entrada <-> Saída`), Ficha de Atributos Procedurais (`📊 Atributos`) e botão **`🆘 Destravar (Spawn)`**.
* **Painel `/gm` Integrado (`⚡ Painel GM` dentro de `/play` e rota `/gm`):**
  * Exclusivo para contas `ADMIN` e `GM`: Teleporte instantâneo em 1 clique para qualquer mapa cadastrado no banco, **Modo Raio-X (`👁️`)** para inspecionar malhas de colisão/sobreposição/portais/spawn enquanto caminha pelo mapa, **Modo No-Clip (`👻 Atravessar Paredes`)**, multiplicador de velocidade GM (`1x`, `2x`, `3.5x`, `6x`) e botão de **Hot-Reload (`🔄`)** do mapa atual direto do PostgreSQL.
* **Atualização de Documentação e Regras (`AGENTS.md`, `.gemini/rules/AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`):**
  * Consolidada a Regra #6 de Auto-Incremento Padronizado (`map_N`, `npc_N`, `class_N`) e a arquitetura das rotas `/play` e `/gm`.

---

## [v0.3.7] - 2026-11-05
### Adicionado
* **Aba Dedicada `🧙 Tabela de NPCs` e Auto-Incremento `npc_1`, `npc_2`... (`apps/server/src/controllers/AdminMapsController.ts` & `apps/server/public/admin/`):**
  * Adicionada a aba **`🧙 Tabela de NPCs`** na barra principal da Rota `/admin`, exibindo todos os NPCs salvos no banco (`npc_templates`), sua miniatura visual do `mcrework`, função/gatilho (`Enfeite`, `Quest`, `Loja`, `Luta Boss/Treinador`, `Evento`, `Diálogo`) e **em quais mapas e coordenadas `(X, Y)` cada NPC está posicionado** (`map_npcs`).
  * Implementado auto-incremento automático de `id` e chave `code` (`npc_1`, `npc_2`, `npc_3`...) para NPCs, integrado diretamente com a ferramenta **`🧙 +NPC`** do Editor Visual de Mapas.

---

## [v0.3.6] - 2026-11-05
### Adicionado
* **Auto-Incremento Automático de ID e Chave do Mapa (`map_1`, `map_2`, `map_3`...):**
  * Em [`AdminMapsController.saveMap`](file:///C:/Users/Dani/.gemini/antigravity/scratch/etheria-campus/apps/server/src/controllers/AdminMapsController.ts#L230-L295) e na interface da Rota `/admin`, tanto o `id` quanto a chave `code` (`map_1`, `map_2`, `map_3`...) agora são gerados e auto-incrementados automaticamente em sincronia, exigindo que o usuário digite apenas o **Nome do Mapa**.
  * Padronizado o Mapa #2 (`Pantanal das Nuvens`) para `id = 2` e `code = 'map_2'`.
* **Pré-Compilação de Bounding Box (AABB) em `MapPolygonMesh` (`packages/shared/src/MapPolygonMesh.ts`):**
  * Os limites `minX, maxX, minY, maxY` de cada polígono agora são pré-calculados no construtor em memória, descartando malhas distantes em $O(1)$ com apenas 4 comparações de float.

---

## [v0.3.5] - 2026-11-05
### Corrigido
* **Correção Crítica do Botão `➕ Novo do mcrework` (`apps/server/public/admin/admin.js` & `index.html`):**
  * Separado explicitamente o modo `NEW_MAP` (botão `➕ Novo do mcrework`, que zera `currentMapId = null` e inicia um novo registro em branco sem jamais sobrescrever o mapa anterior) do modo `CHANGE_IMAGE` (botão `🖼️ Trocar Imagem`).
  * Adicionado indicador visual claro no cabeçalho da ficha (`🆕 CRIANDO NOVO MAPA` vs `✏️ Editando Mapa #ID: Nome`).
* **Recuperação Forense Completa via MVCC do PostgreSQL (`packages/database/snapshots/lowcode.snapshot.json`):**
  * Recuperado 100% do Mapa 1 (**`Vila Izumo`** — `map_1`, com suas 4 malhas de colisão, 13 malhas de sobreposição, Spawn `(167, 1231)` e 2 portais) diretamente das páginas de heap/TOAST do PostgreSQL, mantendo também 100% do Mapa 2 (**`Pantanal das Nuvens`** — `map_3`, com suas 7 malhas de colisão, 7 de sobreposição, Spawn `(1360, 1135)` e 2 portais).
* **Utilitário CLI `cliSnapshot.ts` (`packages/database/src/cliSnapshot.ts`):**
  * Adicionado script CLI para exportação direta do snapshot JSON (`npm run db:snapshot:export`).

---

## [v0.3.4] - 2026-11-05
### Adicionado
* **Modo Dedicado de Edição Visual de Mapas em Tela Inteira (`apps/server/public/admin/index.html` & `apps/server/public/admin/admin.js`):**
  * Removido o canvas espremido em miniatura da ficha; agora a Ficha Técnica do Mapa possui o botão **`🎯 ENTRAR NA EDIÇÃO VISUAL DO MAPA (TELA INTEIRA)`**.
  * Ao entrar na edição visual, toda a interface administrativa muda para o **Estúdio Visual em Tela Cheia (`100vw x 100dvh`)**, focado 100% no mapa e nas ferramentas visuais (`🖐️ Mover`, `⭐ Spawn`, `🛑 +Colisão`, `🟦 +Sobrep.`, `🌀 +Portal`, `🧙 +NPC`, `✏️ Editar Vértices`).
  * Adicionada **Gaveta Lateral Recolhível (`🗂️ Camadas`)** que só abre quando solicitada, mantendo 100% da área útil livre para o mapa tanto no Celular quanto no PC.
  * Adicionado suporte explícito para **Salvar Mapas Incompletos (`📝 Em Edição / Rascunho`) e Retomar Depois**, incluindo botão **`💾 Salvar Progresso`** direto na barra superior do Editor Visual sem perder a posição da câmera ou o zoom.

---

## [v0.3.3] - 2026-11-05
### Adicionado
* **Ponto de Spawn Padrão do Mapa (`spawn_x`, `spawn_y` em `maps`):**
  * Adicionados campos `spawnX` e `spawnY` no schema PostgreSQL (`packages/database/prisma/schema.prisma`), `AdminMapsController` e interface visual da Rota `/admin` (ferramenta **`⭐ Ponto Spawn`**).
  * Serve como coordenada oficial para nascimento de novatos no Mapa 1, uso de itens de teleporte direto sem passar por portais, renascimento após morte na Cidade/Vila mais próxima e função "Destravar Personagem".
* **Portais Sempre em Duplas Interligadas (`Entrada <-> Saída` em `map_portals`):**
  * Adicionados `label` e `linked_portal_id` em `map_portals`, permitindo cadastrar portais de saída já no Mapa 1 e vinculá-los em dupla bidirecional com o portal par do Mapa de Destino.
  * Ao vincular dois portais no `/admin`, o servidor sincroniza automaticamente `targetMapId`, `targetX` e `targetY` nos dois lados para que entrar em um portal obrigue o jogador a sair na posição exata do portal par do outro lado.
* **Trava de Malhas (`🔒`) e Modo Dedicado de Edição (`✏️ Editar/Arrastar Vértices`):**
  * Polígonos de colisão/sobreposição, Portais, NPCs e Spawn ficam **100% travados contra esbarrões** enquanto o usuário está nas ferramentas de criação (`+Colisão`, `+Sobreposição`, `+Portal`, `+NPC`, `⭐ Spawn`).
  * Criado o modo dedicado **`✏️ Editar/Arrastar Vértices`** (na barra superior e em cada polígono da lista lateral) para destravar e mover vértices existentes apenas quando desejado.
* **Histórico Completo de Estado (`↩️ Desfazer` e `↪️ Refazer`):**
  * Substituído o desfazer simples por uma pilha de snapshots completos (`undoStack` e `redoStack` de até 60 passos) que desfaz tanto criações quanto edições/arrastes acidentais de vértices.

---

## [v0.3.2] - 2026-11-05
### Adicionado
* **Suporte Completo a Mobile Touch, Pinça e Mira de Precisão no Editor de Mapas (`apps/server/public/admin/index.html` & `apps/server/public/admin/admin.js`):**
  * Eventos nativos `touchstart`, `touchmove` e `touchend` no Canvas de mapas.
  * **Pinça com 2 dedos (Pinch-to-Zoom + Pan Simultâneo):** Permite dar zoom e arrastar o mapa com dois dedos a qualquer momento, mesmo quando uma ferramenta de Polígono, Portal ou NPC está selecionada.
  * **Arraste com 1 dedo:** Move o mapa suavemente na ferramenta `🖐️ Mover/Zoom` ou arrasta vértices existentes de colisão/sobreposição, portais e NPCs com raio de captura ampliado para telas touch.
  * **Alvo Central de Precisão (`+`) e Botão `📍 Marcar no Alvo Central (+)`:** Mira fixa no centro da tela com coordenadas `X,Y` em tempo real que permite posicionar o mapa com zoom e cravar vértices, portais ou NPCs com precisão cirúrgica de 1 pixel (sem o dedo tampar a visão).
  * **Controles Flutuantes & Modo Tela Cheia:** Botões `🔍 ➕`, `🔍 ➖`, `🎯 Centro`, `↩️ Desfazer Ponto` e `⛶ Tela Cheia` para edição confortável no celular.

---

## [v0.3.1] - 2026-11-05
### Adicionado
* **Suporte a Acesso Remoto via Cloudflare Tunnel (`package.json` & `apps/server/src/index.ts`):**
  * Configurado túnel HTTPS externo apontando para a Rota `/admin` (bloqueando automaticamente o login `.env` fora do `localhost` e autenticando via CRUD do PostgreSQL).
  * Adicionado keep-alive automático da VM WSL2 no [`EtheriaServerApp.start`](file:///C:/Users/Dani/.gemini/antigravity/scratch/etheria-campus/apps/server/src/index.ts#L246-L255) para garantir que o banco PostgreSQL nunca entre em hibernação enquanto o servidor estiver rodando.

---

## [v0.3.0] - 2026-11-05
### Adicionado
* **Proteção Dual-Mode da Rota `/admin` (`apps/server/src/security/AdminAuthService.ts`):**
  * Autenticação via variáveis do `.env` (`ADMIN_LOCAL_USERNAME` e `ADMIN_LOCAL_PASSWORD`) permitida **exclusivamente** quando a requisição parte diretamente do `localhost` (loopback `127.0.0.1` / `::1`, sem cabeçalhos de proxy/túnel e `Host` local).
  * Bloqueio automático da senha do `.env` em acessos externos (LAN, Celular, Túnel, VPS), exigindo conta cadastrada no CRUD do PostgreSQL com cargo `ADMIN` e verificação criptográfica `scrypt` + `timingSafeEqual`.
* **CRUD de Contas de Usuários e Permissões (`apps/server/src/controllers/AdminUsersController.ts`):**
  * Criação, edição de cargo (`ADMIN`, `GM`, `PLAYER`), troca de senha e exclusão de contas no banco PostgreSQL através da aba **"🔐 Contas & Acesso Admin"** na rota `/admin`.
* **Editor Visual de Mapas na Rota `/admin` (`apps/server/src/controllers/AdminMapsController.ts` & `apps/server/public/admin/`):**
  * Importação exclusiva da imagem limpa dos 76 mapas do `mcrework` (ignorando malhas/colisões antigas).
  * Ferramenta de desenho de **Polígonos Estilo Google Earth** (fechamento automático da área conforme pontilha os vértices, arraste de vértices e remoção com clique direito) para **Áreas de Colisão (`collision_mesh_json`)** e **Áreas de Sobreposição/Opacidade (`overlap_mesh_json`)**.
  * Posicionamento visual de **Pontos de Teleporte (`map_portals`)** e **NPCs (`map_npcs`)** com seletor dos 365 visuais de NPCs do `mcrework`.
  * Seleção dos 40 Biomas (primário e secundário), 5 Tipos de Mapa e Nível de Acesso, com gravação direta no PostgreSQL e exportação automática de Snapshot JSON.
* **Classe Geométrica Compartilhada `MapPolygonMesh` (`packages/shared/src/MapPolygonMesh.ts`):**
  * Algoritmo *Ray-Casting Point-in-Polygon* com pré-filtro *Bounding Box* para validação de colisão e sobreposição.

---

## [v0.2.1] - 2026-11-05
### Alterado
* **Especificação do Editor de Colisão e Sobreposição (`docs/ARCHITECTURE.md` e `docs/DATABASE_SCHEMA.md`):** Definido o padrão de desenho por **Polígonos Estilo Google Earth** (fechamento automático da área conforme o usuário pontilha os vértices) para `collision_mesh_json` e `overlap_mesh_json`.

---

## [v0.2.0] - 2026-11-05
### Adicionado
* **Pacote `@etheria/database` & Schema Oficial PostgreSQL (`packages/database/prisma/schema.prisma`):**
  * Criação completa das 22 tabelas relacionais do jogo em PostgreSQL.
  * Inclusão dos campos de edição manual de mapas (`collision_mesh_json`, `overlap_mesh_json`, `overlap_opacity`), descartando os arquivos `collision.bin` originais do `mcrework` e importando apenas a imagem base do mapa.
  * Inclusão do 16º slot de equipamento do Personagem (`BELT` - Cinto) na tabela `equipment_slots` (totalizando 16 slots de Personagem + 6 slots de Pet).
  * Criação das sementes oficiais (`packages/database/src/seedData.ts` e `packages/database/src/seed.ts`) com os 40 Biomas, 5 Tipos de Mapa, 5 Elementos + Matriz 5x5, 11 Raças + Matriz 11x11, 6 Atributos Base, 16 Atributos de Combate + Conversões, 22 Slots de Equipamento e 6 Raridades.
  * Criação da classe Orientada a Objetos `SnapshotManager` (`packages/database/src/SnapshotManager.ts`) para espelhamento automático das tabelas Low-Code em JSON versionado no Git.
* **Infraestrutura Docker PostgreSQL & Redis (`docker-compose.yml` & `.env.example`):**
  * Configurado PostgreSQL 16 + Redis 7 com paridade total entre Ubuntu WSL local e VPS Ubuntu de produção.

---

## [v0.1.2] - 2026-11-05
### Adicionado
* **Catálogo Oficial dos 40 Biomas (`docs/DATABASE_SCHEMA.md`):** Nomes e descrições detalhadas dos 40 biomas dedicados exclusivamente ao vínculo procedural de spawn `Mapa <-> Bioma <-> Monstro`.
* **Sistema de 5 Elementos na Entidade (`docs/ARCHITECTURE.md` e `docs/DATABASE_SCHEMA.md`):**
  * Ciclo `FIRE > EARTH > AIR > WATER > FIRE` (`±25%`) e `NEUTRAL` penalizado (`-25%` dano causado / `+25%` dano recebido).
  * Regra de sorteio inicial para Personagens e Pets (`10%` Neutro, `20%` para cada elemento ativo) e elemento fixo para Monstros.
* **Sistema das 11 Raças (`+10%` de Vantagem):**
  * `HUMAN` com `+10%` sobre todas as raças e ciclo fechado de 10 raças (`PLANT > DRAGON > REPTILIAN > AQUATIC > ROBOTIC > CELESTIAL > DEMON > FAIRY > SPIRIT > BEAST > PLANT`).
* **Regras de Dominação Territorial e PvP nos 5 Tipos de Mapa:**
  * `CITY` e `VILLAGE` (Alianças, sem monstros, duelo aceito), `SUBURB` (Facções, monstros, duelo aceito), `HOSTILE_ZONE` (Facções, monstros, PK forçado gera status Criminoso) e `CONFLICT_ZONE` (Facções, monstros, PvP aberto).
* **Arquitetura de 6 Atributos Base, Fórmula Universal de Mitigação e 7 Blocos de Efeito para Skills/Passivas/Buffs.**

### Removido
* Descartadas ideias antigas de elementos Luz/Escuridão, vínculo de biomas no cálculo de dano e arenas de 6 slots em toda a documentação.

---

## [v0.1.1] - 2026-11-05
### Adicionado
* **Cláusula 0.1 em `AGENTS.md` e `.gemini/rules/AGENTS.md` (Proibição de Código Não Solicitado / Escopo Estrito):**
  * Proibição estrita de criar simuladores, páginas de demonstração, testes improvisados ou código não solicitado pelo usuário.
  * Obrigatoriedade de perguntar ao usuário antes de codificar sempre que um pedido for vago ou faltar definições, evitando retrabalho e sujeira no repositório.

### Removido
* Removido o simulador não solicitado de `web/index.html`, mantendo apenas o ponto de entrada mínimo limpo.

---

## [v0.1.0] - 2026-11-05
### Adicionado
* **Constituição Rígida de IA (`AGENTS.md` e `.gemini/rules/AGENTS.md`):**
  * **Cláusula 0 (Regra Anti-Vibe-Coder):** Dever obrigatório de veto/questionamento técnico em casos de risco à Segurança (Servidor Autoritário), Performance, Orientação a Objetos, Motor Procedural ou Coerência Lógica.
  * **Regra da Curadoria (Whitelist no Banco):** Definição do repositório `mcrework` exclusivamente como galeria bruta de assets; somente registros salvos no banco de dados entram no jogo.
  * **Padrão de Comentários para Contexto de IA:** Exigência de cabeçalhos estruturados e TSDoc em todos os arquivos de código.
  * **Protocolo de Revezamento Multi-Conta (`docs/HANDOFF.md`):** Sistema de passagem de bastão entre turnos de IAs.
* **Arquitetura Oficial & Regras de Combate (`docs/ARCHITECTURE.md`):**
  * Definição dos 6 módulos Orientados a Objetos (`@etheria/asset-bridge`, `@etheria/shared`, `@etheria/database`, `@etheria/server`, `@etheria/client`, Rotas `/admin` e `/gm`).
  * Especificação da **Arena Tática 10x10 Slots** (5 Vanguarda + 5 Retaguarda de cada lado) para caçadas em massa e PvP 5v5.
  * Especificação da **Regra Escalonada de Pets:** Solo/Dupla permite `1 Personagem + até 3 Pets` por jogador; Grupos de 3 a 5 jogadores permitem `1 Personagem + 1 Pet` por jogador (sem vantagem de classe), com formação definida pelo Capitão/Solo.
  * Especificação do **Combate Modo 5B:** Pontos de Turno (AP) + Posições Pré-Definidas com Alcance + Planejamento Simultâneo ("We-Go").
  * Estratégia de testes Mobile anti-CGNAT (GitHub Pages + Rede Local Wi-Fi + Cloudflare Tunnel).
* **Modelagem do Banco de Dados Procedural & Low-Code (`docs/DATABASE_SCHEMA.md`):**
  * Especificação das tabelas de Mapas (progressão de nível de 10 em 10, Duplo Bioma, 6 Tipos de Mapa), Monstros (Raridades, Biomas, Escalonamento), Atributos Base $\rightarrow$ Matriz de Conversão $\rightarrow$ Atributos de Combate, Skills, Equipamentos e Traduções `i18n`.
* **Infraestrutura GitHub Pages (`.github/workflows/pages.yml` & `web/index.html`):**
  * Deploy contínuo configurado para testes mobile em `https://seytanir.github.io/etheria-campus/` com painel de diagnóstico de conexão ao servidor.
