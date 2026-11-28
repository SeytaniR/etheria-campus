/**
 * @file apps/server/public/play/js/PlayMiniBossController.js
 * @module @etheria/client/mini-boss
 * @description Controlador Frontend de Mini Bosses no mapa aberto (`/play`):
 *   - Renderiza o Mini Boss ativo na animação `idle` (`action = 0`) com Y-Sorting, escala aumentada (1.9x),
 *     aura de chefe e badge (sem exibição no minimapa, incentivando a exploração).
 *   - Trata clique no mapa: bloqueia equipe e KS, encerra pesca/pouso automático de montaria se necessário,
 *     caminha até o Mini Boss e inicia o combate exclusivo ao chegar perto.
 */

class PlayMiniBossController {
  static activeMiniBoss = null;
  static pendingEngage = null;
  static engagingInFlight = false;

  static setActiveMiniBoss(bossData) {
    this.activeMiniBoss = bossData || null;
    if (this.pendingEngage && (!this.activeMiniBoss || this.pendingEngage.instanceId !== this.activeMiniBoss.instanceId)) {
      this.pendingEngage = null;
    }
  }

  static cancelPendingEngage() {
    this.pendingEngage = null;
  }

  static populateRenderQueue(client, renderQueue) {
    if (!client || !renderQueue || client.actionCombatArena?.isActive) return;
    const boss = this.activeMiniBoss;
    if (!boss || Number(boss.mapId) !== Number(client.currentMap?.id)) return;
    if (renderQueue.pushItem) renderQueue.pushItem('MINI_BOSS', boss.posY, boss);
    else renderQueue.push({ type: 'MINI_BOSS', y: boss.posY, data: boss });
  }

  static drawMiniBoss(client, ctx, boss, now) {
    if (!boss || !client) return;
    const scale = Number(boss.modelScale) || 1.9;
    const drawScale = 0.70 * scale;

    ctx.save();
    const auraR = Math.round(28 * scale * (0.93 + 0.07 * Math.sin(now / 190)));
    ctx.beginPath();
    ctx.ellipse(boss.posX, boss.posY, auraR, Math.round(auraR * 0.5), 0, 0, Math.PI * 2);
    ctx.fillStyle = boss.isEngaged ? 'rgba(245, 158, 11, 0.28)' : 'rgba(225, 29, 72, 0.30)';
    ctx.fill();
    ctx.strokeStyle = boss.isEngaged ? '#fbbf24' : '#fb7185';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const sprite = client.getOrCreateSprite?.(
      `mob_${boss.mcreworkMonsterKey}`,
      boss.atlasJsonUrl,
      boss.atlasWebpUrl,
      boss.thumbUrl
    );
    if (sprite) {
      if (!sprite.loaded && !sprite.loading && typeof sprite.load === 'function') {
        sprite.load();
      }
      sprite.draw(
        ctx,
        boss.posX,
        boss.posY,
        0,
        boss.dir || 0,
        now,
        client.mesh,
        boss.groundOffsetY || 0,
        drawScale,
        false,
        boss.shadowOffsetX || 0,
        boss.shadowOffsetY || 0
      );
    }

    const headY = boss.posY - Math.round(68 * scale) + Math.round((boss.groundOffsetY || 0) * drawScale);
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = boss.isEngaged ? '#fde047' : '#fda4af';
    ctx.fillText(
      boss.isEngaged
        ? `⚔️ EM COMBATE (${boss.engagedByCharacterName || 'Outro jogador'})`
        : '👹 MINI BOSS',
      boss.posX,
      headY - 15
    );
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#fb7185';
    ctx.fillText(`${boss.namePtBr} (Nv.${boss.level})`, boss.posX, headY);
    ctx.restore();
  }

  static pathToMiniBoss(client, boss) {
    if (!client || !boss) return;
    client.targetDestX = boss.posX;
    client.targetDestY = boss.posY;
    client.lastRepathTime = 0;
    if (client.mesh && !client.gmNoClip && !client.isFlying) {
      const path = client.mesh.findPath(client.playerX, client.playerY, boss.posX, boss.posY);
      if (path && path.length > 0) {
        client.currentPath = path;
        client.moveTargetX = path[0].x;
        client.moveTargetY = path[0].y;
        return;
      }
    }
    client.currentPath = null;
    client.moveTargetX = boss.posX;
    client.moveTargetY = boss.posY;
  }

  static handleCanvasClick(client, worldPt) {
    const boss = this.activeMiniBoss;
    if (!boss || !client || client.actionCombatArena?.isActive) return false;
    if (Number(boss.mapId) !== Number(client.currentMap?.id)) return false;

    const hitDist = Math.hypot(worldPt.x - boss.posX, worldPt.y - (boss.posY - 56));
    if (hitDist > 74) return false;

    // Regra 1: não pode batalhar em equipe
    if (window.PlayPartyController?.hasParty?.()) {
      client.showNotification?.('Você está em uma equipe! Saia da equipe para desafiar o Mini Boss sozinho.', 'warning');
      return true;
    }

    // Regra 2: anti-KS
    if (boss.isEngaged && Number(boss.engagedByCharacterId) !== Number(client.activeChar?.id)) {
      client.showNotification?.(
        `Este Mini Boss já está em combate com ${boss.engagedByCharacterName || 'outro jogador'}! Aguarde o desfecho.`,
        'warning'
      );
      return true;
    }

    // Caso esteja pescando ou voando, leva o jogador ao estado natural de exploração no chão
    if (window.PlayFishingController?.isFishing) {
      void window.PlayFishingController.stopFishing();
    }
    if (client.isFlying && !client.isLandingFlight) {
      window.PlayFlightAndWingsController?.toggleFlight?.(client);
    }

    this.pendingEngage = {
      mapId: client.currentMap.id,
      instanceId: boss.instanceId,
      wasAirborne: Boolean(client.isFlying || client.isLandingFlight || (client.flightAltitudeCurrent || 0) > 1.5),
    };
    this.pathToMiniBoss(client, boss);
    return true;
  }

  static async triggerServerEngage(client, boss) {
    if (this.engagingInFlight || !client?.activeChar) return;
    this.engagingInFlight = true;
    this.pendingEngage = null;
    try {
      const res = await client.api('/api/play/mini-boss/engage', {
        method: 'POST',
        body: JSON.stringify({
          characterId: client.activeChar.id,
          mapId: client.currentMap.id,
          posX: Math.round(client.playerX),
          posY: Math.round(client.playerY),
        }),
      });
      if (res?.battleState) {
        if (!client.actionCombatArena && window.ActionCombatArena) {
          client.actionCombatArena = new ActionCombatArena(client);
          client.actionArena = client.actionCombatArena;
        }
        client.actionCombatArena?.openArena(res.battleState);
      }
    } catch (err) {
      client.showNotification?.(err.message || 'Não foi possível desafiar o Mini Boss.', 'warning');
    } finally {
      this.engagingInFlight = false;
    }
  }

  static update(client) {
    if (!this.pendingEngage || this.engagingInFlight || !client || client.actionCombatArena?.isActive) return;
    const boss = this.activeMiniBoss;
    if (!boss || Number(boss.mapId) !== Number(client.currentMap?.id) || boss.instanceId !== this.pendingEngage.instanceId) {
      this.pendingEngage = null;
      return;
    }
    if (window.PlayFishingController?.isFishing) return;

    const stillAirborne = Boolean(client.isFlying || client.isLandingFlight || (client.flightAltitudeCurrent || 0) > 1.5);
    if (stillAirborne) return;

    if (this.pendingEngage.wasAirborne) {
      this.pendingEngage.wasAirborne = false;
      this.pathToMiniBoss(client, boss);
    }

    const dist = Math.hypot(client.playerX - boss.posX, client.playerY - boss.posY);
    if (dist <= 125) {
      client.currentPath = null;
      client.moveTargetX = null;
      client.moveTargetY = null;
      client.targetDestX = null;
      client.targetDestY = null;
      void this.triggerServerEngage(client, boss);
    }
  }
}

window.PlayMiniBossController = PlayMiniBossController;
