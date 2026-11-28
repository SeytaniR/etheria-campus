/**
 * @file apps/server/src/controllers/AdminMiniBossController.ts
 * @module @etheria/server
 * @description Controlador administrativo do Sistema Global de Mini Boss (`/api/admin/mini-boss*`):
 *   - Leitura/edição da tabela global única de recompensas (Ouro, XP, Itens e intervalo pós-morte);
 *   - Exportação automática de snapshot low-code ao salvar alterações;
 *   - Monitor ao vivo dos Mini Bosses espalhados pelos mapas elegíveis e disparo manual de verificação de respawn.
 * @rules Segue estritamente AGENTS.md (Regra #1 JSDoc completo, Regra #7 < 1.000 linhas).
 * @dependencies node:http, @prisma/client, @etheria/database (I18nCache, SnapshotManager), ./AssetMirrorService.js, ./MiniBossRewardService.js, ./MiniBossService.js
 */

import type * as http from 'node:http';
import type { PrismaClient } from '@prisma/client';
import { I18nCache, SnapshotManager } from '@etheria/database';
import { AssetMirrorService } from './AssetMirrorService.js';
import { MiniBossRewardService } from './MiniBossRewardService.js';
import { MiniBossService } from './MiniBossService.js';

export class AdminMiniBossController {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly snapshotManager: SnapshotManager,
    private readonly assetMirrorService: AssetMirrorService
  ) {}

  public async getOverview() {
    const [config, items, i18nMap, activeMapStatuses] = await Promise.all([
      MiniBossRewardService.getOrCreateConfig(this.prisma),
      this.prisma.itemTemplate.findMany({ where: { isActive: true }, orderBy: { id: 'asc' } }),
      I18nCache.getTranslations(this.prisma),
      MiniBossService.listAdminStatus(this.prisma),
    ]);

    const itemsCatalog = items.map((it) => ({
      id: it.id,
      code: it.code,
      namePtBr: i18nMap.get(it.nameI18nKey) || it.code,
      rarityTier: it.rarityTier || 'COMMON',
      itemCategory: it.itemCategory,
      iconUrl: AssetMirrorService.toSameOriginUrl(it.mcreworkIconKey || 'assets/items/icons/item_normal_060009.png'),
    }));

    return { ok: true, config, itemsCatalog, activeMapStatuses };
  }

  public async handleAdminRoutes(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    pathname: string,
    method: string,
    sendJson: (res: http.ServerResponse, statusCode: number, data: unknown) => void,
    readJsonBody: <T = any>(req: http.IncomingMessage, maxBytes?: number) => Promise<T>,
    enforcePerm: (mode: 'READ' | 'READ_WRITE') => boolean
  ): Promise<boolean> {
    if (pathname === '/api/admin/mini-boss' && method === 'GET') {
      if (!enforcePerm('READ')) return true;
      sendJson(res, 200, await this.getOverview());
      return true;
    }

    if (pathname === '/api/admin/mini-boss' && method === 'PUT') {
      if (!enforcePerm('READ_WRITE')) return true;
      const body = await readJsonBody<any>(req);
      const saved = await MiniBossRewardService.saveConfig(this.prisma, body);
      await this.snapshotManager.exportToDisk().catch((err: any) => {
        console.warn('[AdminMiniBossController] Aviso ao exportar snapshot:', err?.message || err);
      });
      sendJson(res, 200, { ok: true, config: saved });
      return true;
    }

    if (pathname === '/api/admin/mini-boss/check-spawn' && method === 'POST') {
      if (!enforcePerm('READ_WRITE')) return true;
      const spawned = await MiniBossService.tickRespawns(this.prisma, this.assetMirrorService);
      const activeMapStatuses = await MiniBossService.listAdminStatus(this.prisma);
      sendJson(res, 200, { ok: true, spawned, activeMapStatuses });
      return true;
    }

    return false;
  }
}
