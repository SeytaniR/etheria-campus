/**
 * @file apps/server/src/controllers/MiniBossRewardService.ts
 * @module @etheria/server
 * @description Serviço Autoritário de Recompensas Globais do Mini Boss e Substituição por Overflow de Mochila:
 *   - Gerencia a tabela global única (`mini_boss_global_reward_configs`, `code = "GLOBAL"`) no `/admin`.
 *   - Executa sorteio "tudo ou nada" exclusivo para Ouro (min/max/chance%), XP (min/max/chance%) e Itens (minQty/maxQty/chance%).
 *   - Entrega recompensas ao jogador após vitória e, se a mochila não comportar todos os itens, emite `claimToken`
 *     temporário permitindo escolher quais itens receber (parcial ou total) substituindo slots selecionados da mochila.
 * @rules Segue estritamente AGENTS.md (Cláusula 0 servidor autoritativo, Regra #1 JSDoc completo, Regra #7 < 1.000 linhas).
 * @dependencies node:crypto, @prisma/client, @etheria/database (I18nCache), ./AssetMirrorService.js, ./CharacterInventoryService.js, ./CharacterProgressionService.js
 */

import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { I18nCache } from '@etheria/database';
import { AssetMirrorService } from './AssetMirrorService.js';
import { CharacterInventoryService, INVENTORY_CONFIG } from './CharacterInventoryService.js';
import { CharacterProgressionService } from './CharacterProgressionService.js';

export interface MiniBossItemDropRuleDto {
  itemTemplateId: number;
  minQty: number;
  maxQty: number;
  chancePct: number;
  isActive: boolean;
}

export interface MiniBossGlobalRewardConfigDto {
  code: string;
  goldMin: number;
  goldMax: number;
  goldChancePct: number;
  xpMin: number;
  xpMax: number;
  xpChancePct: number;
  itemDropsJson: MiniBossItemDropRuleDto[];
  respawnIntervalMin: number;
  isActive: boolean;
}

export interface RolledMiniBossItemDto {
  itemTemplateId: number;
  namePtBr: string;
  iconUrl: string;
  rarityTier: string;
  isNonStackable: boolean;
  quantity: number;
}

export interface RolledMiniBossRewards {
  gold: number;
  exp: number;
  items: RolledMiniBossItemDto[];
}

export interface PendingOverflowEntry {
  pendingIndex: number;
  itemTemplateId: number;
  namePtBr: string;
  iconUrl: string;
  rarityTier: string;
  isNonStackable: boolean;
  quantity: number;
}

export interface MiniBossOverflowClaimDto {
  claimToken: string;
  items: PendingOverflowEntry[];
  occupiedSlots: Array<{
    slotIndex: number;
    itemTemplateId: number;
    namePtBr: string;
    iconUrl: string;
    rarityTier: string;
    quantity: number;
  }>;
}

interface StoredOverflowClaim {
  claimToken: string;
  characterId: number;
  items: PendingOverflowEntry[];
  createdAt: number;
}

const OVERFLOW_CLAIM_TTL_MS = 15 * 60 * 1000;

function rollInclusiveInt(minVal: number, maxVal: number, rng: () => number): number {
  const lo = Math.min(minVal, maxVal);
  const hi = Math.max(minVal, maxVal);
  if (hi <= lo) return lo;
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function normalizeMiniBossRewardConfig(raw: unknown): MiniBossGlobalRewardConfigDto {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const goldMin = Math.max(0, Math.round(Number(src.goldMin ?? 500) || 0));
  const goldMax = Math.max(goldMin, Math.round(Number(src.goldMax ?? 2500) || goldMin));
  const goldChanceRaw = Number(src.goldChancePct ?? 100);
  const goldChancePct = Number.isFinite(goldChanceRaw)
    ? Math.max(0, Math.min(100, Math.round(goldChanceRaw * 100) / 100))
    : 100;

  const xpMin = Math.max(0, Math.round(Number(src.xpMin ?? 1000) || 0));
  const xpMax = Math.max(xpMin, Math.round(Number(src.xpMax ?? 5000) || xpMin));
  const xpChanceRaw = Number(src.xpChancePct ?? 100);
  const xpChancePct = Number.isFinite(xpChanceRaw)
    ? Math.max(0, Math.min(100, Math.round(xpChanceRaw * 100) / 100))
    : 100;

  const respawnRaw = Math.round(Number(src.respawnIntervalMin ?? 60) || 60);
  const respawnIntervalMin = Math.max(1, Math.min(1440, respawnRaw));

  const drops: MiniBossItemDropRuleDto[] = [];
  if (Array.isArray(src.itemDropsJson)) {
    for (const row of src.itemDropsJson) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const itemTemplateId = Math.round(Number(r.itemTemplateId) || 0);
      if (itemTemplateId <= 0) continue;
      const minQty = Math.max(1, Math.round(Number(r.minQty) || 1));
      const maxQty = Math.max(minQty, Math.round(Number(r.maxQty) || minQty));
      const chanceRaw = Number(r.chancePct ?? 0);
      const chancePct = Number.isFinite(chanceRaw)
        ? Math.max(0, Math.min(100, Math.round(chanceRaw * 100) / 100))
        : 0;
      drops.push({
        itemTemplateId,
        minQty,
        maxQty,
        chancePct,
        isActive: r.isActive !== false,
      });
    }
  }

  return {
    code: 'GLOBAL',
    goldMin,
    goldMax,
    goldChancePct,
    xpMin,
    xpMax,
    xpChancePct,
    itemDropsJson: drops,
    respawnIntervalMin,
    isActive: src.isActive !== false,
  };
}

export class MiniBossRewardService {
  private static readonly pendingClaims = new Map<string, StoredOverflowClaim>();

  public static clearAllForTests(): void {
    this.pendingClaims.clear();
  }

  private static pruneExpiredClaims(): void {
    const now = Date.now();
    for (const [token, claim] of this.pendingClaims.entries()) {
      if (now - claim.createdAt > OVERFLOW_CLAIM_TTL_MS) {
        this.pendingClaims.delete(token);
      }
    }
  }

  public static async getOrCreateConfig(prisma: PrismaClient): Promise<MiniBossGlobalRewardConfigDto> {
    const model = (prisma as any).miniBossGlobalRewardConfig;
    let row = await model.findUnique({ where: { code: 'GLOBAL' } });
    if (!row) {
      row = await model.upsert({
        where: { code: 'GLOBAL' },
        update: {},
        create: {
          code: 'GLOBAL',
          goldMin: 500,
          goldMax: 2500,
          goldChancePct: 100,
          xpMin: 1000,
          xpMax: 5000,
          xpChancePct: 100,
          itemDropsJson: [],
          respawnIntervalMin: 60,
          isActive: true,
        },
      });
    }
    return normalizeMiniBossRewardConfig(row);
  }

  public static async saveConfig(
    prisma: PrismaClient,
    dto: unknown
  ): Promise<MiniBossGlobalRewardConfigDto> {
    const normalized = normalizeMiniBossRewardConfig(dto);
    const model = (prisma as any).miniBossGlobalRewardConfig;
    const saved = await model.upsert({
      where: { code: 'GLOBAL' },
      create: {
        code: 'GLOBAL',
        goldMin: normalized.goldMin,
        goldMax: normalized.goldMax,
        goldChancePct: normalized.goldChancePct,
        xpMin: normalized.xpMin,
        xpMax: normalized.xpMax,
        xpChancePct: normalized.xpChancePct,
        itemDropsJson: normalized.itemDropsJson as any,
        respawnIntervalMin: normalized.respawnIntervalMin,
        isActive: normalized.isActive,
      },
      update: {
        goldMin: normalized.goldMin,
        goldMax: normalized.goldMax,
        goldChancePct: normalized.goldChancePct,
        xpMin: normalized.xpMin,
        xpMax: normalized.xpMax,
        xpChancePct: normalized.xpChancePct,
        itemDropsJson: normalized.itemDropsJson as any,
        respawnIntervalMin: normalized.respawnIntervalMin,
        isActive: normalized.isActive,
      },
    });
    return normalizeMiniBossRewardConfig(saved);
  }

  /**
   * Sorteia Ouro, XP e Itens seguindo estritamente a regra Tudo-ou-Nada por linha.
   */
  public static async rollGlobalRewards(
    prisma: PrismaClient,
    config: MiniBossGlobalRewardConfigDto,
    rng: () => number = Math.random
  ): Promise<RolledMiniBossRewards> {
    const gold =
      config.goldChancePct > 0 && rng() * 100 < config.goldChancePct
        ? rollInclusiveInt(config.goldMin, config.goldMax, rng)
        : 0;

    const exp =
      config.xpChancePct > 0 && rng() * 100 < config.xpChancePct
        ? rollInclusiveInt(config.xpMin, config.xpMax, rng)
        : 0;

    const activeRules = (config.itemDropsJson || []).filter((d) => d.isActive && d.chancePct > 0);
    if (activeRules.length === 0) {
      return { gold, exp, items: [] };
    }

    const rolledRules: Array<{ itemTemplateId: number; qty: number }> = [];
    for (const rule of activeRules) {
      if (rng() * 100 < rule.chancePct) {
        rolledRules.push({
          itemTemplateId: rule.itemTemplateId,
          qty: rollInclusiveInt(rule.minQty, rule.maxQty, rng),
        });
      }
    }

    if (rolledRules.length === 0) {
      return { gold, exp, items: [] };
    }

    const ids = Array.from(new Set(rolledRules.map((r) => r.itemTemplateId)));
    const [tpls, i18nMap] = await Promise.all([
      prisma.itemTemplate.findMany({ where: { id: { in: ids }, isActive: true } }),
      I18nCache.getTranslations(prisma),
    ]);
    const tplById = new Map<number, any>(tpls.map((t) => [Number(t.id), t]));

    const items: RolledMiniBossItemDto[] = [];
    for (const r of rolledRules) {
      const tpl = tplById.get(r.itemTemplateId);
      if (!tpl) continue;
      items.push({
        itemTemplateId: Number(tpl.id),
        namePtBr: i18nMap.get(tpl.nameI18nKey) || tpl.code,
        iconUrl: AssetMirrorService.toSameOriginUrl(tpl.mcreworkIconKey || 'assets/items/icons/item_normal_060009.png'),
        rarityTier: tpl.rarityTier || 'COMMON',
        isNonStackable: CharacterInventoryService.isNonStackable(tpl),
        quantity: r.qty,
      });
    }

    return { gold, exp, items };
  }

  /**
   * Entrega Ouro, XP e o máximo possível dos itens sorteados; excedentes geram claim interativo de substituição de slots.
   */
  public static async grantRolledRewardsWithOverflow(
    prisma: PrismaClient,
    characterId: number,
    rolled: RolledMiniBossRewards
  ) {
    this.pruneExpiredClaims();
    const safeCharId = Number(characterId);

    const newGoldBalance =
      rolled.gold > 0 ? await CharacterInventoryService.addGold(prisma, safeCharId, rolled.gold) : undefined;
    const progression =
      rolled.exp > 0 ? await CharacterProgressionService.awardProgression(prisma, safeCharId, rolled.exp) : null;

    const grantedItems: Array<{ itemTemplateId: number; namePtBr: string; iconUrl: string; quantity: number }> = [];
    const pendingEntries: PendingOverflowEntry[] = [];

    if (rolled.items.length > 0) {
      await prisma.$transaction(async (tx) => {
        for (const it of rolled.items) {
          const addRes = await CharacterInventoryService.addItem(tx, safeCharId, it.itemTemplateId, it.quantity);
          if (addRes.added > 0) {
            grantedItems.push({
              itemTemplateId: it.itemTemplateId,
              namePtBr: it.namePtBr,
              iconUrl: it.iconUrl,
              quantity: addRes.added,
            });
          }
          if (addRes.remaining > 0) {
            if (it.isNonStackable) {
              for (let k = 0; k < addRes.remaining; k++) {
                pendingEntries.push({
                  pendingIndex: pendingEntries.length,
                  itemTemplateId: it.itemTemplateId,
                  namePtBr: it.namePtBr,
                  iconUrl: it.iconUrl,
                  rarityTier: it.rarityTier,
                  isNonStackable: true,
                  quantity: 1,
                });
              }
            } else {
              let rem = addRes.remaining;
              while (rem > 0) {
                const chunk = Math.min(rem, INVENTORY_CONFIG.MAX_STACK_DEFAULT);
                pendingEntries.push({
                  pendingIndex: pendingEntries.length,
                  itemTemplateId: it.itemTemplateId,
                  namePtBr: it.namePtBr,
                  iconUrl: it.iconUrl,
                  rarityTier: it.rarityTier,
                  isNonStackable: false,
                  quantity: chunk,
                });
                rem -= chunk;
              }
            }
          }
        }
      });
    }

    let overflowClaim: MiniBossOverflowClaimDto | null = null;
    if (pendingEntries.length > 0) {
      const bag = await CharacterInventoryService.getWalletAndBag(prisma, safeCharId);
      const occupiedSlots = (bag.slots || [])
        .filter((s: any) => !s.isLocked && s.item)
        .map((s: any) => ({
          slotIndex: Number(s.slotIndex),
          itemTemplateId: Number(s.item.itemTemplateId),
          namePtBr: String(s.item.namePtBr || ''),
          iconUrl: String(s.item.iconUrl || ''),
          rarityTier: String(s.item.rarityTier || 'COMMON'),
          quantity: Number(s.item.quantity || 1),
        }));

      const claimToken = randomUUID();
      this.pendingClaims.set(claimToken, {
        claimToken,
        characterId: safeCharId,
        items: pendingEntries,
        createdAt: Date.now(),
      });
      overflowClaim = { claimToken, items: pendingEntries, occupiedSlots };
    }

    return {
      expGained: rolled.exp,
      goldGained: rolled.gold,
      characterGold: newGoldBalance,
      playerProgression: progression?.player ?? null,
      petsProgression: progression?.pets ?? [],
      droppedItems: grantedItems,
      miniBossOverflow: overflowClaim,
    };
  }

  /**
   * Substitui exatamente os slots escolhidos pelo jogador pelos itens pendentes selecionados (parcial ou total).
   */
  public static async claimOverflowWithReplacement(
    prisma: PrismaClient,
    characterId: number,
    claimToken: string,
    selectedPendingIndices: number[],
    replaceSlotIndices: number[]
  ) {
    this.pruneExpiredClaims();
    const safeCharId = Number(characterId);
    const claim = this.pendingClaims.get(String(claimToken || ''));
    if (!claim || claim.characterId !== safeCharId) {
      throw new Error('Solicitação de itens pendentes expirada ou inválida.');
    }

    const uniquePending = Array.from(
      new Set((selectedPendingIndices || []).map((n) => Math.round(Number(n))))
    ).filter((n) => Number.isInteger(n) && n >= 0 && n < claim.items.length);

    if (uniquePending.length === 0) {
      this.pendingClaims.delete(claim.claimToken);
      return { ok: true, discarded: true, grantedItems: [] };
    }

    const uniqueSlots = Array.from(
      new Set((replaceSlotIndices || []).map((n) => Math.round(Number(n))))
    ).filter((n) => Number.isInteger(n) && n >= 0);

    if (uniqueSlots.length !== uniquePending.length) {
      throw new Error(
        `Selecione exatamente ${uniquePending.length} slot(s) da mochila para substituir pelos itens escolhidos.`
      );
    }

    const unlocked = CharacterInventoryService.getUnlockedSlotsCount(safeCharId);
    for (const s of uniqueSlots) {
      if (s >= unlocked) {
        throw new Error(`O slot #${s + 1} ainda está bloqueado.`);
      }
    }

    const grantedItems: Array<{ itemTemplateId: number; namePtBr: string; quantity: number; slotIndex: number }> = [];

    await prisma.$transaction(async (tx) => {
      const existingRows = await tx.characterInventoryItem.findMany({
        where: { characterId: safeCharId, slotIndex: { in: uniqueSlots } },
      });
      if (existingRows.length !== uniqueSlots.length) {
        throw new Error('Um ou mais slots selecionados da mochila não possuem item para substituição.');
      }

      await tx.characterInventoryItem.deleteMany({
        where: { characterId: safeCharId, slotIndex: { in: uniqueSlots } },
      });

      for (let i = 0; i < uniquePending.length; i++) {
        const entry = claim.items[uniquePending[i]];
        const targetSlot = uniqueSlots[i];
        await tx.characterInventoryItem.create({
          data: {
            characterId: safeCharId,
            itemTemplateId: entry.itemTemplateId,
            slotIndex: targetSlot,
            quantity: entry.quantity,
          },
        });
        grantedItems.push({
          itemTemplateId: entry.itemTemplateId,
          namePtBr: entry.namePtBr,
          quantity: entry.quantity,
          slotIndex: targetSlot,
        });
      }
    });

    this.pendingClaims.delete(claim.claimToken);
    const bag = await CharacterInventoryService.getWalletAndBag(prisma, safeCharId);
    return { ok: true, discarded: false, grantedItems, bag };
  }

  public static discardOverflowClaim(characterId: number, claimToken: string): { ok: true } {
    const claim = this.pendingClaims.get(String(claimToken || ''));
    if (claim && claim.characterId === Number(characterId)) {
      this.pendingClaims.delete(claim.claimToken);
    }
    return { ok: true };
  }
}
