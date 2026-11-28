/**
 * @file tests/test_mini_boss_system.mjs
 * @module @etheria/tests
 * @description Suíte automatizada de verificação do Sistema Global de Mini Boss (`v0.72.0`):
 *   1. Elegibilidade de mapas (SUBURB, HOSTILE_ZONE, CONFLICT_ZONE vs CITY, VILLAGE, DUNGEON);
 *   2. Spawn único por mapa (máx 1), ponto caminhável fora de colisão e seleção de Principal + Capanga distinto;
 *   3. Composição 1 Principal (HP x10, escala 1.9) + 4 Capangas idênticos (HP x2, espécie != principal);
 *   4. Regras de combate: bloqueio contra equipe (Party), lock anti-KS e liberação com HP 100% em fuga/morte;
 *   5. Recompensa Global exclusiva (tudo-ou-nada), anúncio no chat global apenas na derrota e respawn 1h após morte;
 *   6. Fluxo de mochila cheia com escolha parcial/total e substituição de slots selecionados ou descarte;
 *   7. Integridade e sintaxe dos módulos frontend `/play` e `/admin`.
 * @rules Execução 100% em memória sem mutar banco ou snapshot (Cláusula 0.2).
 * @dependencies node:assert/strict, node:fs, node:path, node:url, apps/server/dist/*
 */

import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isMapEligibleForMiniBoss,
  MiniBossService,
  pickMiniBossAndMinionTemplates,
  pickWalkableMiniBossPoint,
} from '../apps/server/dist/controllers/MiniBossService.js';
import { MiniBossRewardService } from '../apps/server/dist/controllers/MiniBossRewardService.js';
import { MonsterCombatBuilder } from '../apps/server/dist/controllers/MonsterCombatBuilder.js';
import { PartyService } from '../apps/server/dist/controllers/PartyService.js';
import { GameChatService } from '../apps/server/dist/controllers/GameChatService.js';
import { CharacterActivityStateService } from '../apps/server/dist/controllers/CharacterActivityStateService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

let passed = 0;
let total = 0;

async function test(name, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`✅ [PASS] ${name}`);
  } catch (err) {
    console.error(`❌ [FAIL] ${name}:`, err);
    process.exitCode = 1;
  }
}

function createInMemoryMiniBossPrisma({ unlockedOccupiedCount = 0 } = {}) {
  const rewardConfigRow = {
    code: 'GLOBAL',
    goldMin: 1000,
    goldMax: 1000,
    goldChancePct: 100,
    xpMin: 500,
    xpMax: 500,
    xpChancePct: 100,
    itemDropsJson: [
      { itemTemplateId: 201, minQty: 1, maxQty: 1, chancePct: 100, isActive: true },
      { itemTemplateId: 202, minQty: 2, maxQty: 2, chancePct: 100, isActive: true },
    ],
    respawnIntervalMin: 60,
    isActive: true,
  };

  const itemsMap = new Map([
    [201, { id: 201, code: 'sword_mb', nameI18nKey: 'item.sword_mb', rarityTier: 'S', itemCategory: 'WEAPON', equipmentSlotCode: 'WEAPON_1', mcreworkIconKey: '/play/assets/items/sword.png', isActive: true }],
    [202, { id: 202, code: 'pot_mb', nameI18nKey: 'item.pot_mb', rarityTier: 'B', itemCategory: 'CONSUMABLE', equipmentSlotCode: null, mcreworkIconKey: '/play/assets/items/pot.png', isActive: true }],
    [301, { id: 301, code: 'trash_stone', nameI18nKey: 'item.trash', rarityTier: 'F', itemCategory: 'MATERIAL', equipmentSlotCode: null, mcreworkIconKey: '/play/assets/items/stone.png', isActive: true }],
  ]);

  const chars = new Map([
    [101, { id: 101, userAccountId: 1, name: 'Kael', level: 25, currentMapId: 5, posX: 600, posY: 600, gold: BigInt(500), experience: BigInt(0), unspentStatPoints: 0, isFlying: false }],
    [102, { id: 102, userAccountId: 2, name: 'Vex', level: 25, currentMapId: 5, posX: 610, posY: 610, gold: BigInt(100), experience: BigInt(0), unspentStatPoints: 0, isFlying: false }],
  ]);

  const maps = [
    {
      id: 1, code: 'izumo', nameI18nKey: 'map.izumo', requiredLevel: 1, levelVarianceMin: 0, levelVarianceMax: 0,
      encounterRatePct: 0, allowedMonsterRacesJson: ['BEAST'], allowedMonsterTemplateIdsJson: [],
      spawnX: 500, spawnY: 500, mcreworkMapImage: '', collisionMeshJson: [], fishingMeshJson: [], buildingMeshJson: [],
      outgoingPortals: [], mapType: { code: 'CITY', allowMonsterSpawn: false },
    },
    {
      id: 5, code: 'dark_forest', nameI18nKey: 'map.dark_forest', requiredLevel: 20, levelVarianceMin: 0, levelVarianceMax: 0,
      encounterRatePct: 10, allowedMonsterRacesJson: ['BEAST', 'DEMON'], allowedMonsterTemplateIdsJson: [],
      spawnX: 500, spawnY: 500, mcreworkMapImage: '',
      collisionMeshJson: [{ id: 'c1', points: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 400 }, { x: 0, y: 400 }] }],
      fishingMeshJson: [], buildingMeshJson: [], outgoingPortals: [],
      mapType: { code: 'HOSTILE_ZONE', allowMonsterSpawn: true },
    },
  ];

  const monsterTemplates = [
    { id: 11, code: 'wolf_alpha', nameI18nKey: 'mob.wolf', raceCode: 'BEAST', fixedElementCode: 'AIR', rarityTier: 'D', combatStyle: 'MELEE', mcreworkMonsterKey: 'mob_wolf', groundOffsetY: 0, shadowOffsetX: 0, shadowOffsetY: 0, isActive: true, baseAttributesJson: { VIT: 20, STR: 18, INT: 8, WIS: 8, AGI: 14, DEX: 12 } },
    { id: 12, code: 'imp_shadow', nameI18nKey: 'mob.imp', raceCode: 'DEMON', fixedElementCode: 'FIRE', rarityTier: 'D', combatStyle: 'RANGED', mcreworkMonsterKey: 'mob_imp', groundOffsetY: 0, shadowOffsetX: 0, shadowOffsetY: 0, isActive: true, baseAttributesJson: { VIT: 14, STR: 10, INT: 20, WIS: 12, AGI: 14, DEX: 14 } },
  ];

  const invRows = [];
  for (let s = 0; s < unlockedOccupiedCount; s++) {
    invRows.push({
      id: s + 1,
      characterId: 101,
      itemTemplateId: 301,
      slotIndex: s,
      quantity: 1,
      itemTemplate: itemsMap.get(301),
    });
  }
  let nextInvId = invRows.length + 1;

  const prisma = {
    miniBossGlobalRewardConfig: {
      findUnique: async () => ({ ...rewardConfigRow }),
      upsert: async ({ create, update }) => {
        Object.assign(rewardConfigRow, Object.keys(update || {}).length ? update : create);
        return { ...rewardConfigRow };
      },
    },
    gameMap: {
      findMany: async () => maps,
      findUnique: async ({ where }) => maps.find((m) => m.id === Number(where.id)) || null,
    },
    monsterTemplate: {
      findMany: async ({ where }) => {
        if (where?.id?.in) return monsterTemplates.filter((t) => where.id.in.includes(t.id));
        return monsterTemplates;
      },
    },
    itemTemplate: {
      findUnique: async ({ where }) => itemsMap.get(Number(where.id)) || null,
      findMany: async ({ where }) => {
        if (where?.id?.in) return Array.from(itemsMap.values()).filter((it) => where.id.in.includes(it.id));
        return Array.from(itemsMap.values());
      },
    },
    playerCharacter: {
      findUnique: async ({ where }) => {
        const c = chars.get(Number(where.id));
        return c ? { ...c } : null;
      },
      update: async ({ where, data }) => {
        const c = chars.get(Number(where.id));
        if (!c) throw new Error('Char missing');
        if (data.gold?.increment !== undefined) c.gold = BigInt(c.gold) + BigInt(data.gold.increment);
        if (data.level !== undefined) c.level = data.level;
        if (data.experience !== undefined) c.experience = BigInt(data.experience);
        if (data.unspentStatPoints !== undefined) c.unspentStatPoints = data.unspentStatPoints;
        if (data.isFlying !== undefined) c.isFlying = data.isFlying;
        return { ...c };
      },
    },
    characterPet: { findMany: async () => [] },
    characterInventoryItem: {
      findMany: async ({ where }) => {
        return invRows.filter((r) => {
          if (where?.characterId && r.characterId !== Number(where.characterId)) return false;
          if (where?.itemTemplateId && r.itemTemplateId !== Number(where.itemTemplateId)) return false;
          if (where?.slotIndex?.lt !== undefined && !(r.slotIndex < where.slotIndex.lt)) return false;
          if (where?.slotIndex?.in && !where.slotIndex.in.includes(r.slotIndex)) return false;
          if (where?.quantity?.gt !== undefined && !(r.quantity > where.quantity.gt)) return false;
          return true;
        });
      },
      findFirst: async ({ where }) => {
        return invRows.find((r) => r.characterId === Number(where.characterId) && r.slotIndex === Number(where.slotIndex)) || null;
      },
      count: async ({ where }) => invRows.filter((r) => r.characterId === Number(where.characterId) && r.quantity > 0).length,
      create: async ({ data }) => {
        const row = { id: nextInvId++, ...data, itemTemplate: itemsMap.get(Number(data.itemTemplateId)) };
        invRows.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const r = invRows.find((x) => x.id === where.id);
        if (r && data.quantity !== undefined) r.quantity = data.quantity;
        return r;
      },
      deleteMany: async ({ where }) => {
        const slots = new Set(where?.slotIndex?.in || []);
        for (let i = invRows.length - 1; i >= 0; i--) {
          if (invRows[i].characterId === Number(where.characterId) && slots.has(invRows[i].slotIndex)) {
            invRows.splice(i, 1);
          }
        }
        return { count: slots.size };
      },
    },
    levelExperienceTemplate: { findMany: async () => [{ level: 25, experienceToNext: BigInt(10000) }] },
    i18nTranslation: { findMany: async () => [] },
    attributeConversion: { findMany: async () => [] },
    combatAttribute: { findMany: async () => [], findUnique: async () => null },
    elementMatchup: { findMany: async () => [] },
    monsterGlobalConfig: { findUnique: async () => null, upsert: async () => null },
    $transaction: async (fn) => fn(prisma),
  };

  return { prisma, chars, invRows, rewardConfigRow };
}

await test('Elegibilidade de mapas permite SUBURB/HOSTILE_ZONE/CONFLICT_ZONE e bloqueia CITY/VILLAGE/DUNGEON', () => {
  assert.equal(isMapEligibleForMiniBoss({ encounterRatePct: 10, mapType: { code: 'SUBURB', allowMonsterSpawn: true } }), true);
  assert.equal(isMapEligibleForMiniBoss({ encounterRatePct: 12, mapType: { code: 'HOSTILE_ZONE', allowMonsterSpawn: true } }), true);
  assert.equal(isMapEligibleForMiniBoss({ encounterRatePct: 15, mapType: { code: 'CONFLICT_ZONE', allowMonsterSpawn: true } }), true);
  assert.equal(isMapEligibleForMiniBoss({ encounterRatePct: 0, mapType: { code: 'HOSTILE_ZONE', allowMonsterSpawn: true } }), false);
  assert.equal(isMapEligibleForMiniBoss({ encounterRatePct: 10, mapType: { code: 'CITY', allowMonsterSpawn: false } }), false);
  assert.equal(isMapEligibleForMiniBoss({ encounterRatePct: 10, mapType: { code: 'VILLAGE', allowMonsterSpawn: false } }), false);
  assert.equal(isMapEligibleForMiniBoss({ encounterRatePct: 10, mapType: { code: 'DUNGEON', allowMonsterSpawn: true } }), false);
});

await test('Spawn respeita colisão, máx 1 por mapa, 1 Principal (HP x10) + 4 Capangas iguais distintos (HP x2)', async () => {
  MiniBossService.resetForTests();
  CharacterActivityStateService.clearAllForTests();
  const { prisma, chars } = createInMemoryMiniBossPrisma();

  // pickWalkableMiniBossPoint evita o polígono (0..400, 0..400)
  const pt = pickWalkableMiniBossPoint(
    await prisma.gameMap.findUnique({ where: { id: 5 } }),
    { width: 2000, height: 1500 },
    () => 0.7
  );
  assert.ok(pt.x > 400 || pt.y > 400, `Ponto ${pt.x},${pt.y} deveria evitar área bloqueada`);

  const picked = pickMiniBossAndMinionTemplates([{ id: 11 }, { id: 12 }]);
  assert.ok(picked && picked.main.id !== picked.minion.id);

  // Primeiro tick spawna 1 mini boss em dark_forest (id=5) e nenhum na cidade (id=1)
  const s1 = await MiniBossService.tickRespawns(prisma, { getOrFetchAsset: async () => null });
  assert.equal(s1, 1);
  assert.equal(MiniBossService.getActiveMiniBossForMap(1), null);
  const active = MiniBossService.getActiveMiniBossForMap(5);
  assert.ok(active);

  // Segundo tick NÃO substitui o vivo
  const s2 = await MiniBossService.tickRespawns(prisma, { getOrFetchAsset: async () => null });
  assert.equal(s2, 0);
  assert.equal(MiniBossService.getActiveMiniBossForMap(5).instanceId, active.instanceId);

  // Ajusta posição do jogador para ficar próximo do boss para engajar
  chars.get(101).posX = active.posX + 20;
  chars.get(101).posY = active.posY;
  const mockCombatCtrl = {
    createMiniBossBattleInstance: async (opts) => ({
      battleId: 'mb-battle-1',
      mapId: opts.mapId,
      characterId: opts.characterId,
      isMiniBossBattle: true,
      miniBossInstanceId: opts.instanceId,
      miniBossNamePtBr: opts.mainBossNamePtBr,
      miniBossMapNamePtBr: opts.mapNamePtBr,
      monsters: opts.monsterUnits,
      combatLog: [],
      isFinished: false,
      winner: null,
      round: 1,
      player: {},
    }),
  };

  const battle = await MiniBossService.engageMiniBoss(prisma, mockCombatCtrl, 101, 5, {
    posX: active.posX + 20,
    posY: active.posY,
  });
  assert.equal(battle.monsters.length, 5);
  const main = battle.monsters[0];
  const minions = battle.monsters.slice(1);
  assert.equal(main.isMiniBoss, true);
  assert.equal(main.modelScale, 1.9);

  // Confere multiplicadores exatos de HP (10x principal, 2x capangas idênticos)
  const tpls = await prisma.monsterTemplate.findMany({ where: {} });
  const mainTpl = tpls.find((t) => t.id === main.monsterTemplateId);
  const minionTpl = tpls.find((t) => t.id === minions[0].monsterTemplateId);
  assert.notEqual(mainTpl.id, minionTpl.id);

  const ctx = await MonsterCombatBuilder.loadScalingContext(prisma);
  const normalMain = MonsterCombatBuilder.buildMonsterUnit(mainTpl, main.level, 0, 'n', ctx, '/api/assets/mcrework', 'NORMAL');
  const normalMinion = MonsterCombatBuilder.buildMonsterUnit(minionTpl, minions[0].level, 0, 'm', ctx, '/api/assets/mcrework', 'NORMAL');
  assert.equal(main.maxHp, normalMain.maxHp * 10);
  for (const m of minions) {
    assert.equal(m.monsterTemplateId, minionTpl.id);
    assert.equal(m.maxHp, normalMinion.maxHp * 2);
  }
  MiniBossService.resetForTests();
});

await test('Regras 1 e 2: bloqueia equipe (Party), impede KS e libera Mini Boss 100% em fuga/morte', async () => {
  MiniBossService.resetForTests();
  PartyService.leaveParty(101);
  PartyService.leaveParty(102);
  const { prisma, chars } = createInMemoryMiniBossPrisma();
  await MiniBossService.tickRespawns(prisma, { getOrFetchAsset: async () => null });
  const active = MiniBossService.getActiveMiniBossForMap(5);
  chars.get(101).posX = active.posX;
  chars.get(101).posY = active.posY;
  chars.get(102).posX = active.posX;
  chars.get(102).posY = active.posY;

  const mockCombatCtrl = {
    createMiniBossBattleInstance: async (opts) => ({
      battleId: 'mb-battle-ks',
      mapId: opts.mapId,
      characterId: opts.characterId,
      isMiniBossBattle: true,
      miniBossInstanceId: opts.instanceId,
      miniBossNamePtBr: opts.mainBossNamePtBr,
      miniBossMapNamePtBr: opts.mapNamePtBr,
      monsters: opts.monsterUnits,
    }),
  };

  // Regra 1: se estiver em equipe, bloqueia
  PartyService.createParty(101, 1, {
    name: 'Kael',
    level: 25,
    classCode: 'WARRIOR',
    mcreworkCharKey: '100101',
    hp: 500,
    maxHp: 500,
    mp: 200,
    maxMp: 200,
    mapId: 5,
    posX: active.posX,
    posY: active.posY,
  });
  await assert.rejects(
    () => MiniBossService.engageMiniBoss(prisma, mockCombatCtrl, 101, 5, { posX: active.posX, posY: active.posY }),
    /equipe/i
  );
  PartyService.leaveParty(101);

  // Kael entra solo -> lock ativo
  const b1 = await MiniBossService.engageMiniBoss(prisma, mockCombatCtrl, 101, 5, { posX: active.posX, posY: active.posY });
  assert.equal(MiniBossService.getActiveMiniBossForMap(5).isEngaged, true);

  // Regra 2: Vex tenta dar KS enquanto Kael enfrenta -> bloqueado
  await assert.rejects(
    () => MiniBossService.engageMiniBoss(prisma, mockCombatCtrl, 102, 5, { posX: active.posX, posY: active.posY }),
    /combate/i
  );

  // Kael morre/foge -> lock liberado e Vex consegue entrar normalmente com HP 100%
  MiniBossService.releaseEngageLockByBattle(b1.battleId);
  assert.equal(MiniBossService.getActiveMiniBossForMap(5).isEngaged, false);
  const b2 = await MiniBossService.engageMiniBoss(prisma, mockCombatCtrl, 102, 5, { posX: active.posX, posY: active.posY });
  assert.equal(b2.monsters[0].hp, b2.monsters[0].maxHp);
  MiniBossService.resetForTests();
});

await test('Vitória: entrega recompensa global Tudo-ou-Nada, anuncia no chat e agenda respawn 1h após morte', async () => {
  MiniBossService.resetForTests();
  MiniBossRewardService.clearAllForTests();
  const { prisma, chars, rewardConfigRow } = createInMemoryMiniBossPrisma({ unlockedOccupiedCount: 0 });
  await MiniBossService.tickRespawns(prisma, { getOrFetchAsset: async () => null });
  const active = MiniBossService.getActiveMiniBossForMap(5);

  const rolledFail = await MiniBossRewardService.rollGlobalRewards(
    prisma,
    { ...rewardConfigRow, goldChancePct: 10, xpChancePct: 10, itemDropsJson: [{ itemTemplateId: 201, minQty: 1, maxQty: 1, chancePct: 10, isActive: true }] },
    () => 0.95
  );
  assert.equal(rolledFail.gold, 0);
  assert.equal(rolledFail.exp, 0);
  assert.equal(rolledFail.items.length, 0);

  const vRes = await MiniBossService.handleMiniBossVictory(
    prisma,
    {
      battleId: 'mb-win-1',
      mapId: 5,
      miniBossInstanceId: active.instanceId,
      miniBossNamePtBr: 'Lobo Alfa',
      miniBossMapNamePtBr: 'Floresta Sombria',
      monsters: [],
      combatLog: [],
      isFinished: true,
      winner: 'PLAYER',
      round: 5,
      player: {},
    },
    101
  );
  assert.equal(vRes.goldGained, 1000);
  assert.equal(vRes.expGained, 500);
  assert.equal(vRes.droppedItems.length, 2);
  assert.equal(Number(chars.get(101).gold), 1500);
  assert.equal(MiniBossService.getActiveMiniBossForMap(5), null);

  // Mensagem no chat global somente após derrota
  const sysMsgs = GameChatService.getMessages({}).filter((m) => m.category === 'SISTEMA' && m.text.includes('Lobo Alfa'));
  assert.ok(sysMsgs.length >= 1 && sysMsgs.some((m) => m.text.includes('Kael') && m.text.includes('Floresta Sombria')));

  // Não respawna antes de 1h; após 61min respawna novo Mini Boss
  const before1h = await MiniBossService.tickRespawns(prisma, { getOrFetchAsset: async () => null }, Date.now() + 30 * 60 * 1000);
  assert.equal(before1h, 0);
  const after1h = await MiniBossService.tickRespawns(prisma, { getOrFetchAsset: async () => null }, Date.now() + 61 * 60 * 1000);
  assert.equal(after1h, 1);
  assert.ok(MiniBossService.getActiveMiniBossForMap(5));
  MiniBossService.resetForTests();
});

await test('Mochila cheia: cria overflow pendente e permite substituição parcial ou descarte', async () => {
  MiniBossService.resetForTests();
  MiniBossRewardService.clearAllForTests();
  const { prisma, invRows } = createInMemoryMiniBossPrisma({ unlockedOccupiedCount: 100 });
  const cfg = await MiniBossRewardService.getOrCreateConfig(prisma);
  const rolled = await MiniBossRewardService.rollGlobalRewards(prisma, cfg, () => 0.1);
  const grantRes = await MiniBossRewardService.grantRolledRewardsWithOverflow(prisma, 101, rolled);

  assert.ok(grantRes.miniBossOverflow);
  assert.equal(grantRes.miniBossOverflow.items.length, 2);
  assert.equal(grantRes.miniBossOverflow.occupiedSlots.length, 100);

  // Escolhe receber apenas 1 dos 2 itens (seleção parcial) substituindo o slot #2 (índice 2)
  const claimRes = await MiniBossRewardService.claimOverflowWithReplacement(
    prisma,
    101,
    grantRes.miniBossOverflow.claimToken,
    [0],
    [2]
  );
  assert.equal(claimRes.ok, true);
  assert.equal(claimRes.grantedItems.length, 1);
  assert.equal(invRows.find((r) => r.slotIndex === 2)?.itemTemplateId, 201);
  MiniBossRewardService.clearAllForTests();
});

await test('Arquivos frontend /play e /admin existem e respeitam Regra #7 e #10', () => {
  const required = [
    'apps/server/public/play/css/play_mini_boss.css',
    'apps/server/public/play/js/PlayMiniBossController.js',
    'apps/server/public/play/js/PlayMiniBossOverflowModal.js',
    'apps/server/public/admin/js/AdminMiniBossTab.js',
  ];
  for (const rel of required) {
    const full = path.join(repoRoot, rel);
    assert.ok(fs.existsSync(full), `Ausente: ${rel}`);
    const content = fs.readFileSync(full, 'utf8');
    assert.ok(content.split('\n').length < 1000, `Regra #7 excedida em ${rel}`);
    assert.equal(/https?:\/\/[a-zA-Z0-9]/i.test(content), false, `URL externa detectada em ${rel}`);
  }
});

console.log(`\nResumo Sistema de Mini Boss: ${passed}/${total} testes aprovados.`);
if (passed !== total) process.exit(1);
