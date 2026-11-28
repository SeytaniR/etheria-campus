/**
 * @file apps/server/src/controllers/MiniBossService.ts
 * @module @etheria/server
 * @description Motor Autoritário de Spawn, Controle Anti-KS e Combate de Mini Bosses por Mapa:
 *   - Spawna no máximo 1 Mini Boss por mapa elegível (`SUBURB`, `HOSTILE_ZONE`, `CONFLICT_ZONE`) 1h após cada morte.
 *   - Sorteia o Mini Boss Principal entre todos os monstros elegíveis do mapa (HP x10, escala 1.9, parâmetros normais)
 *     e 4 Capangas de um segundo monstro aleatório distinto (HP x2, parâmetros normais).
 *   - Impõe bloqueio contra Equipe (Party), lock anti-KS com restauração 100% ao falhar/fugir,
 *     desmonte/fim automático de pesca ao desafiar e anúncio global no chat somente após derrota.
 * @rules Segue estritamente AGENTS.md (Cláusula 0 servidor autoritativo, Regra #1 JSDoc completo, Regra #7 < 1.000 linhas).
 * @dependencies node:crypto, @prisma/client, @etheria/database (I18nCache), @etheria/shared (MapPolygonMesh), ./AssetMirrorService.js, ./CharacterActivityStateService.js, ./FishingService.js, ./GameChatService.js, ./MapPresenceService.js, ./MapRuntimeCacheService.js, ./MapSpawnResolver.js, ./MiniBossRewardService.js, ./MonsterCombatBuilder.js, ./PartyService.js, ./TemporaryCombatController.js
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { I18nCache } from '@etheria/database';
import { MapPolygonMesh, type MapPolygon } from '@etheria/shared';
import { AssetMirrorService } from './AssetMirrorService.js';
import { CharacterActivityStateService } from './CharacterActivityStateService.js';
import { FishingService } from './FishingService.js';
import { GameChatService } from './GameChatService.js';
import { MapPresenceService } from './MapPresenceService.js';
import { MapRuntimeCacheService } from './MapRuntimeCacheService.js';
import { MapSpawnResolver } from './MapSpawnResolver.js';
import { MiniBossRewardService } from './MiniBossRewardService.js';
import { MonsterCombatBuilder } from './MonsterCombatBuilder.js';
import { PartyService } from './PartyService.js';
import type { CombatUnit, TemporaryBattleState, TemporaryCombatController } from './TemporaryCombatController.js';

export const MINI_BOSS_ELIGIBLE_MAP_TYPES = new Set(['SUBURB', 'HOSTILE_ZONE', 'CONFLICT_ZONE']);
export const MINI_BOSS_HP_MULT = 10;
export const MINI_BOSS_MINION_HP_MULT = 2;
export const MINI_BOSS_MINION_COUNT = 4;
export const MINI_BOSS_MODEL_SCALE = 1.9;
export const MINI_BOSS_ENGAGE_PROXIMITY_PX = 220;
export const MINI_BOSS_ENGAGE_LOCK_TTL_MS = 20 * 60 * 1000;

export interface ActiveMapMiniBoss {
  instanceId: string;
  mapId: number;
  mapCode: string;
  mapNamePtBr: string;
  mainTemplateId: number;
  minionTemplateId: number;
  namePtBr: string;
  level: number;
  mcreworkMonsterKey: string;
  atlasJsonUrl: string;
  atlasWebpUrl: string;
  thumbUrl: string;
  groundOffsetY: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  modelScale: number;
  posX: number;
  posY: number;
  dir: number;
  spawnedAt: number;
  engagedByCharacterId: number | null;
  engagedByCharacterName: string | null;
  engagedBattleId: string | null;
  engagedAt: number | null;
}

export interface PublicMapMiniBossDto {
  instanceId: string;
  mapId: number;
  namePtBr: string;
  level: number;
  mcreworkMonsterKey: string;
  atlasJsonUrl: string;
  atlasWebpUrl: string;
  thumbUrl: string;
  groundOffsetY: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  modelScale: number;
  posX: number;
  posY: number;
  dir: number;
  isEngaged: boolean;
  engagedByCharacterId: number | null;
  engagedByCharacterName: string | null;
}

export function isMapEligibleForMiniBoss(map: any): boolean {
  if (!map || !map.mapType) return false;
  if (map.mapType.allowMonsterSpawn !== true) return false;
  const typeCode = String(map.mapType.code || '').trim().toUpperCase();
  if (!MINI_BOSS_ELIGIBLE_MAP_TYPES.has(typeCode)) return false;
  return MapSpawnResolver.canMapSpawnMonsters(map);
}

export function pickMiniBossAndMinionTemplates<T extends { id: number }>(
  eligibleMonsters: T[],
  rng: () => number = Math.random
): { main: T; minion: T } | null {
  if (!Array.isArray(eligibleMonsters) || eligibleMonsters.length < 2) {
    return null;
  }
  const mainIdx = Math.min(eligibleMonsters.length - 1, Math.floor(rng() * eligibleMonsters.length));
  const main = eligibleMonsters[mainIdx];
  const others = eligibleMonsters.filter((m) => Number(m.id) !== Number(main.id));
  if (others.length === 0) return null;
  const minionIdx = Math.min(others.length - 1, Math.floor(rng() * others.length));
  return { main, minion: others[minionIdx] };
}

export function pickWalkableMiniBossPoint(
  map: any,
  dims: { width: number; height: number } | null,
  rng: () => number = Math.random
): { x: number; y: number } {
  const width = Math.max(400, Number(dims?.width) || 2000);
  const height = Math.max(300, Number(dims?.height) || 1500);
  const marginX = Math.min(90, Math.floor(width * 0.15));
  const marginY = Math.min(90, Math.floor(height * 0.15));

  const collisionPolys: MapPolygon[] = [
    ...(Array.isArray(map?.collisionMeshJson) ? (map.collisionMeshJson as MapPolygon[]) : []),
    ...(Array.isArray(map?.fishingMeshJson) ? (map.fishingMeshJson as MapPolygon[]) : []),
    ...(Array.isArray(map?.buildingMeshJson)
      ? (map.buildingMeshJson as any[]).filter((p) => p?.hasBuilding !== false)
      : []),
  ];
  const mesh = new MapPolygonMesh(collisionPolys);
  const portals: Array<{ sourceX: number; sourceY: number; triggerRadius?: number }> = Array.isArray(
    map?.outgoingPortals
  )
    ? map.outgoingPortals
    : [];
  const spawnX = Number(map?.spawnX ?? width / 2);
  const spawnY = Number(map?.spawnY ?? height / 2);

  for (let attempt = 0; attempt < 80; attempt++) {
    const x = Math.round(marginX + rng() * Math.max(40, width - marginX * 2));
    const y = Math.round(marginY + rng() * Math.max(40, height - marginY * 2));
    if (mesh.containsPoint(x, y)) continue;
    if (mesh.containsPoint(x - 24, y) || mesh.containsPoint(x + 24, y)) continue;
    if (mesh.containsPoint(x, y - 24) || mesh.containsPoint(x, y + 24)) continue;
    if (Math.hypot(x - spawnX, y - spawnY) < 120 && attempt < 60) continue;
    const tooClosePortal = portals.some(
      (p) => Math.hypot(x - Number(p.sourceX || 0), y - Number(p.sourceY || 0)) < (Number(p.triggerRadius) || 48) + 70
    );
    if (tooClosePortal && attempt < 60) continue;
    return { x, y };
  }

  // Fallback seguro próximo ao spawn caso o mapa seja densamente preenchido por colisão
  const fallbackX = Math.max(marginX, Math.min(width - marginX, Math.round(spawnX)));
  const fallbackY = Math.max(marginY, Math.min(height - marginY, Math.round(spawnY)));
  return { x: fallbackX, y: fallbackY };
}

export class MiniBossService {
  private static readonly activeByMapId = new Map<number, ActiveMapMiniBoss>();
  private static readonly nextRespawnByMapId = new Map<number, number>();
  private static readonly battleToMapId = new Map<string, number>();
  private static schedulerTimer: ReturnType<typeof setInterval> | null = null;
  private static ticking = false;

  public static resetForTests(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.activeByMapId.clear();
    this.nextRespawnByMapId.clear();
    this.battleToMapId.clear();
    this.ticking = false;
  }

  public static startScheduler(prisma: PrismaClient, assetMirrorService: AssetMirrorService): void {
    if (this.schedulerTimer) return;
    void this.tickRespawns(prisma, assetMirrorService);
    this.schedulerTimer = setInterval(() => {
      void this.tickRespawns(prisma, assetMirrorService);
    }, 30_000);
    if (typeof this.schedulerTimer.unref === 'function') {
      this.schedulerTimer.unref();
    }
  }

  private static refreshStaleEngageLock(boss: ActiveMapMiniBoss): void {
    if (boss.engagedAt && Date.now() - boss.engagedAt > MINI_BOSS_ENGAGE_LOCK_TTL_MS) {
      if (boss.engagedBattleId) this.battleToMapId.delete(boss.engagedBattleId);
      boss.engagedByCharacterId = null;
      boss.engagedByCharacterName = null;
      boss.engagedBattleId = null;
      boss.engagedAt = null;
    }
  }

  private static toPublicDto(boss: ActiveMapMiniBoss): PublicMapMiniBossDto {
    this.refreshStaleEngageLock(boss);
    return {
      instanceId: boss.instanceId,
      mapId: boss.mapId,
      namePtBr: boss.namePtBr,
      level: boss.level,
      mcreworkMonsterKey: boss.mcreworkMonsterKey,
      atlasJsonUrl: boss.atlasJsonUrl,
      atlasWebpUrl: boss.atlasWebpUrl,
      thumbUrl: boss.thumbUrl,
      groundOffsetY: boss.groundOffsetY,
      shadowOffsetX: boss.shadowOffsetX,
      shadowOffsetY: boss.shadowOffsetY,
      modelScale: boss.modelScale,
      posX: boss.posX,
      posY: boss.posY,
      dir: boss.dir,
      isEngaged: boss.engagedByCharacterId !== null,
      engagedByCharacterId: boss.engagedByCharacterId,
      engagedByCharacterName: boss.engagedByCharacterName,
    };
  }

  public static getActiveMiniBossForMap(mapId: number): PublicMapMiniBossDto | null {
    const boss = this.activeByMapId.get(Number(mapId));
    return boss ? this.toPublicDto(boss) : null;
  }

  public static seedTestMiniBoss(boss: ActiveMapMiniBoss): void {
    this.activeByMapId.set(boss.mapId, boss);
  }

  public static async tickRespawns(
    prisma: PrismaClient,
    assetMirrorService: AssetMirrorService,
    nowMs: number = Date.now()
  ): Promise<number> {
    if (this.ticking) return 0;
    this.ticking = true;
    let spawnedCount = 0;

    try {
      const [maps, i18nMap] = await Promise.all([
        prisma.gameMap.findMany({
          include: { mapType: true, outgoingPortals: true },
          orderBy: { id: 'asc' },
        }),
        I18nCache.getTranslations(prisma),
      ]);

      for (const map of maps) {
        if (!isMapEligibleForMiniBoss(map)) {
          this.activeByMapId.delete(map.id);
          continue;
        }
        // Regra 3: máximo 1 Mini Boss vivo por mapa; se já existe vivo, permanece lá
        const existing = this.activeByMapId.get(map.id);
        if (existing) {
          this.refreshStaleEngageLock(existing);
          continue;
        }

        const nextAt = this.nextRespawnByMapId.get(map.id) || 0;
        if (nowMs < nextAt) continue;

        const eligible = await MapSpawnResolver.findEligibleMonstersForMap<any>(prisma, map);
        const picked = pickMiniBossAndMinionTemplates(eligible);
        if (!picked) continue;

        const asset = await assetMirrorService.getOrFetchAsset(map.mcreworkMapImage).catch(() => null);
        const dims = asset ? AssetMirrorService.getImageDimensions(asset.buffer) : null;
        const pt = pickWalkableMiniBossPoint(map, dims);

        const mobKey = picked.main.mcreworkMonsterKey;
        const mainName = i18nMap.get(picked.main.nameI18nKey) || picked.main.code;
        const mapName = i18nMap.get(map.nameI18nKey) || map.code;
        const level = Math.max(1, Number(map.requiredLevel) || 1);

        const boss: ActiveMapMiniBoss = {
          instanceId: randomUUID(),
          mapId: map.id,
          mapCode: map.code,
          mapNamePtBr: mapName,
          mainTemplateId: picked.main.id,
          minionTemplateId: picked.minion.id,
          namePtBr: mainName,
          level,
          mcreworkMonsterKey: mobKey,
          atlasJsonUrl: `/api/assets/mcrework/assets/monsters/${mobKey}/atlas.json`,
          atlasWebpUrl: `/api/assets/mcrework/assets/monsters/${mobKey}/atlas.webp`,
          thumbUrl: `/api/assets/mcrework/assets/monsters/${mobKey}/thumb.webp`,
          groundOffsetY: picked.main.groundOffsetY || 0,
          shadowOffsetX: picked.main.shadowOffsetX || 0,
          shadowOffsetY: picked.main.shadowOffsetY || 0,
          modelScale: MINI_BOSS_MODEL_SCALE,
          posX: pt.x,
          posY: pt.y,
          dir: 0,
          spawnedAt: nowMs,
          engagedByCharacterId: null,
          engagedByCharacterName: null,
          engagedBattleId: null,
          engagedAt: null,
        };

        this.activeByMapId.set(map.id, boss);
        spawnedCount++;
      }

      return spawnedCount;
    } finally {
      this.ticking = false;
    }
  }

  public static async engageMiniBoss(
    prisma: PrismaClient,
    combatController: TemporaryCombatController,
    characterId: number,
    mapId: number,
    dtoPos?: { posX?: number; posY?: number }
  ): Promise<TemporaryBattleState> {
    const safeCharId = Number(characterId);
    const safeMapId = Number(mapId);

    // Regra 1: não pode batalhar em equipe
    if (PartyService.getPartyByCharacterId(safeCharId)) {
      throw new Error('Você está em uma equipe! Saia da equipe para desafiar o Mini Boss sozinho.');
    }

    const boss = this.activeByMapId.get(safeMapId);
    if (!boss) {
      throw new Error('Não há nenhum Mini Boss ativo neste mapa no momento.');
    }
    this.refreshStaleEngageLock(boss);

    // Regra 2: anti-KS — apenas 1 desafiante por vez
    if (boss.engagedByCharacterId !== null && boss.engagedByCharacterId !== safeCharId) {
      throw new Error(
        `Este Mini Boss já está em combate com ${boss.engagedByCharacterName || 'outro jogador'}! Aguarde o desfecho da batalha.`
      );
    }

    if (CharacterActivityStateService.isInCombat(safeCharId) || MapPresenceService.isCharacterInCombat(safeCharId)) {
      throw new Error('Você já está em combate no momento.');
    }

    const [pc, map, templates, i18nMap, scalingCtx] = await Promise.all([
      prisma.playerCharacter.findUnique({ where: { id: safeCharId } }),
      prisma.gameMap.findUnique({ where: { id: safeMapId }, include: { mapType: true } }),
      prisma.monsterTemplate.findMany({
        where: { id: { in: [boss.mainTemplateId, boss.minionTemplateId] }, isActive: true },
      }),
      I18nCache.getTranslations(prisma),
      MonsterCombatBuilder.loadScalingContext(prisma),
    ]);

    if (!pc || !map) throw new Error('Personagem ou mapa não encontrado.');
    const live = MapRuntimeCacheService.getCachedCharacterState(safeCharId);
    const activeMapId = live ? live.currentMapId : pc.currentMapId;
    if (Number(activeMapId) !== safeMapId) {
      throw new Error('Você não está neste mapa no momento.');
    }

    const authX = live ? live.posX : Number(pc.posX);
    const authY = live ? live.posY : Number(pc.posY);
    let checkX = authX;
    let checkY = authY;
    if (Number.isFinite(Number(dtoPos?.posX)) && Number.isFinite(Number(dtoPos?.posY))) {
      const drift = Math.hypot(Number(dtoPos!.posX) - authX, Number(dtoPos!.posY) - authY);
      if (drift <= 280) {
        checkX = Number(dtoPos!.posX);
        checkY = Number(dtoPos!.posY);
      }
    }

    if (Math.hypot(checkX - boss.posX, checkY - boss.posY) > MINI_BOSS_ENGAGE_PROXIMITY_PX) {
      throw new Error('Aproxime-se mais do Mini Boss no mapa para iniciar o desafio.');
    }

    // Se estiver pescando ou voando, retorna para exploração natural no chão antes de lutar
    if (FishingService.hasActiveSession(safeCharId) || CharacterActivityStateService.isFishing(safeCharId)) {
      FishingService.stopSession(safeCharId);
    }
    const wasFlying = live ? live.isFlying : Boolean((pc as any).isFlying);
    if (wasFlying) {
      await prisma.playerCharacter.update({ where: { id: safeCharId }, data: { isFlying: false } });
      MapRuntimeCacheService.invalidateCharacter(safeCharId);
    }

    const tplById = new Map<number, any>(templates.map((t) => [Number(t.id), t]));
    const mainTpl = tplById.get(boss.mainTemplateId);
    const minionTpl = tplById.get(boss.minionTemplateId);
    if (!mainTpl || !minionTpl) {
      throw new Error('Monstros do Mini Boss indisponíveis no momento.');
    }

    const mobLvl = MonsterCombatBuilder.resolveBalancedMapMonsterLevel(
      map.requiredLevel || 1,
      map.levelVarianceMin,
      map.levelVarianceMax
    );
    const mainName = i18nMap.get(mainTpl.nameI18nKey) || mainTpl.code;
    const minionName = i18nMap.get(minionTpl.nameI18nKey) || minionTpl.code;

    const mainUnit = MonsterCombatBuilder.buildMonsterUnit(
      mainTpl,
      mobLvl,
      0,
      `👹 [MINI BOSS] ${mainName}`,
      scalingCtx,
      '/api/assets/mcrework',
      'NORMAL'
    ) as CombatUnit;

    mainUnit.maxHp = Math.max(100, Math.round(mainUnit.maxHp * MINI_BOSS_HP_MULT));
    mainUnit.hp = mainUnit.maxHp;
    mainUnit.variantTier = 'BOSS';
    mainUnit.modelScale = MINI_BOSS_MODEL_SCALE;
    mainUnit.nameColorHex = '#fb7185';
    mainUnit.isMiniBoss = true;
    mainUnit.expReward = 0;
    mainUnit.goldReward = 0;

    const monsterUnits: CombatUnit[] = [mainUnit];
    for (let i = 1; i <= MINI_BOSS_MINION_COUNT; i++) {
      const mUnit = MonsterCombatBuilder.buildMonsterUnit(
        minionTpl,
        mobLvl,
        i,
        `${minionName} (Capanga #${i})`,
        scalingCtx,
        '/api/assets/mcrework',
        'NORMAL'
      ) as CombatUnit;
      mUnit.maxHp = Math.max(50, Math.round(mUnit.maxHp * MINI_BOSS_MINION_HP_MULT));
      mUnit.hp = mUnit.maxHp;
      mUnit.expReward = 0;
      mUnit.goldReward = 0;
      monsterUnits.push(mUnit);
    }

    // Bloqueia concorrência antes da construção de batalha e libera no catch caso falhe
    boss.engagedByCharacterId = safeCharId;
    boss.engagedByCharacterName = pc.name;
    boss.engagedAt = Date.now();

    try {
      const battle = await combatController.createMiniBossBattleInstance({
        characterId: safeCharId,
        mapId: safeMapId,
        mapNamePtBr: boss.mapNamePtBr,
        instanceId: boss.instanceId,
        mainBossNamePtBr: mainName,
        monsterUnits,
        scalingCtx,
      });

      boss.engagedBattleId = battle.battleId;
      this.battleToMapId.set(battle.battleId, safeMapId);
      return battle;
    } catch (err) {
      boss.engagedByCharacterId = null;
      boss.engagedByCharacterName = null;
      boss.engagedBattleId = null;
      boss.engagedAt = null;
      throw err;
    }
  }

  public static releaseEngageLockByBattle(battleId: string): void {
    const mapId = this.battleToMapId.get(battleId);
    if (mapId === undefined) return;
    this.battleToMapId.delete(battleId);
    const boss = this.activeByMapId.get(mapId);
    if (boss && boss.engagedBattleId === battleId) {
      boss.engagedByCharacterId = null;
      boss.engagedByCharacterName = null;
      boss.engagedBattleId = null;
      boss.engagedAt = null;
    }
  }

  public static releaseEngageLockByCharacter(characterId: number): void {
    const safeCharId = Number(characterId);
    for (const boss of this.activeByMapId.values()) {
      if (boss.engagedByCharacterId === safeCharId) {
        if (boss.engagedBattleId) this.battleToMapId.delete(boss.engagedBattleId);
        boss.engagedByCharacterId = null;
        boss.engagedByCharacterName = null;
        boss.engagedBattleId = null;
        boss.engagedAt = null;
      }
    }
  }

  public static async handleMiniBossVictory(
    prisma: PrismaClient,
    battle: TemporaryBattleState,
    characterId: number
  ) {
    const safeCharId = Number(characterId);
    const mapId = this.battleToMapId.get(battle.battleId) ?? Number(battle.mapId || 0);
    const boss = this.activeByMapId.get(mapId);

    this.battleToMapId.delete(battle.battleId);
    if (boss && boss.instanceId === battle.miniBossInstanceId) {
      this.activeByMapId.delete(mapId);
    }

    const cfg = await MiniBossRewardService.getOrCreateConfig(prisma);
    const respawnMs = Math.max(1, cfg.respawnIntervalMin) * 60 * 1000;
    if (mapId > 0) {
      this.nextRespawnByMapId.set(mapId, Date.now() + respawnMs);
    }

    const [pc, map] = await Promise.all([
      prisma.playerCharacter.findUnique({ where: { id: safeCharId }, select: { id: true, name: true } }),
      mapId > 0 ? prisma.gameMap.findUnique({ where: { id: mapId }, select: { id: true, code: true, nameI18nKey: true } }) : null,
    ]);
    const i18nMap = await I18nCache.getTranslations(prisma);

    const bossName = battle.miniBossNamePtBr || boss?.namePtBr || 'Mini Boss';
    const playerName = pc?.name || 'Jogador';
    const mapName =
      battle.miniBossMapNamePtBr ||
      boss?.mapNamePtBr ||
      (map ? i18nMap.get(map.nameI18nKey) || map.code : `Mapa #${mapId}`);

    const rolled = cfg.isActive
      ? await MiniBossRewardService.rollGlobalRewards(prisma, cfg)
      : { gold: 0, exp: 0, items: [] };
    const grantResult = await MiniBossRewardService.grantRolledRewardsWithOverflow(prisma, safeCharId, rolled);

    GameChatService.sendSystemMessage(
      `💀 Mini boss ${bossName} foi derrotado pelo jogador ${playerName} no mapa ${mapName}!`
    );

    return grantResult;
  }

  public static async listAdminStatus(prisma: PrismaClient) {
    const [maps, i18nMap] = await Promise.all([
      prisma.gameMap.findMany({ include: { mapType: true }, orderBy: { id: 'asc' } }),
      I18nCache.getTranslations(prisma),
    ]);
    const now = Date.now();
    return maps
      .filter((m) => isMapEligibleForMiniBoss(m))
      .map((m) => {
        const active = this.activeByMapId.get(m.id);
        if (active) this.refreshStaleEngageLock(active);
        const nextRespawnAt = this.nextRespawnByMapId.get(m.id) || 0;
        return {
          mapId: m.id,
          mapCode: m.code,
          mapNamePtBr: i18nMap.get(m.nameI18nKey) || m.code,
          mapTypeCode: m.mapType?.code || '',
          active: active ? this.toPublicDto(active) : null,
          nextRespawnInSec: active ? 0 : Math.max(0, Math.ceil((nextRespawnAt - now) / 1000)),
        };
      });
  }
}
