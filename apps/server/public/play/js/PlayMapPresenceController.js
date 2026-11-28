/**
 * @file apps/server/public/play/js/PlayMapPresenceController.js
 * @description Controlador de Presença Multiplayer em Tempo Real e Visualização no Mapa do Etheria Campus.
 * 
 * RECURSOS:
 * - Sincronização periódica otimizada de presença e batimento cardíaco (Heartbeat) a cada 1.4s.
 * - Renderização de outros jogadores no mapa com Y-Sorting de profundidade 2.5D.
 * - Ícone clássico nostálgico de espadas se batendo (estilo Magic Campus) quando o personagem está em combate.
 * - Interpolação suave e descarte automático de jogadores que mudam de mapa ou desconectam.
 */

class PlayMapPresenceController {
  constructor() {
    this.client = null;
    this.otherPlayers = [];
    this.lastSyncTime = 0;
    this.syncIntervalMs = 1400; // 1.4s entre sincronizações
    this.isSyncing = false;
    this.pendingForceSync = false;
    this.isLocalInCombat = false;
  }

  /**
   * Inicializa o controlador de presença vinculado ao cliente PlayApp.
   */
  init(clientApp) {
    this.client = clientApp || window.PlayApp;
  }

  /**
   * Define o status de combate do jogador local e dispara sincronização imediata.
   */
  setLocalCombatStatus(inCombat) {
    this.isLocalInCombat = Boolean(inCombat);
    this.triggerImmediateSync();
  }

  /**
   * Força uma sincronização imediata com o servidor (ex: ao entrar/sair de combate ou alternar voo).
   */
  triggerImmediateSync() {
    this.lastSyncTime = 0;
    if (this.isSyncing) {
      this.pendingForceSync = true;
      return;
    }
    this.syncHeartbeat(performance.now());
  }

  /**
   * Ciclo de batimento cardíaco periódico (chamado a cada frame do gameLoop).
   */
  async syncHeartbeat(now) {
    const client = this.client || window.PlayApp;
    if (!client || !client.activeChar || !client.currentMap) return;
    if (this.isSyncing) return;
    if (now - this.lastSyncTime < this.syncIntervalMs) return;

    this.lastSyncTime = now;
    this.isSyncing = true;

    try {
      const charId = client.activeChar.id;
      const inArena = Boolean(client.actionCombatArena?.isActive);
      const savedPos = inArena ? client.actionCombatArena?.preCombatWorldPos : null;
      const syncX = savedPos && typeof savedPos.x === 'number' ? savedPos.x : client.playerX;
      const syncY = savedPos && typeof savedPos.y === 'number' ? savedPos.y : client.playerY;
      const res = await client.api(`/api/play/characters/${charId}/sync-position`, {
        method: 'POST',
        body: JSON.stringify({
          mapId: client.currentMap.id,
          posX: Math.round(syncX),
          posY: Math.round(syncY),
          dir: client.playerDir || 0,
          isMoving: Boolean(client.isMoving && !inArena),
          isInCombat: Boolean(this.isLocalInCombat || inArena),
          noClip: Boolean(client.gmNoClip),
          isFlying: Boolean(client.isFlying && !inArena),
          flightAltitude: inArena ? 0 : Math.round(client.flightAltitudeCurrent || 0),
        }),
      });

      if (res && res.ok) {
        if (Array.isArray(res.otherPlayers)) {
          this.updateOtherPlayersList(res.otherPlayers);
        }
        if (window.PlayPartyController) {
          window.PlayPartyController.handleSyncUpdate(res.party, res.pendingInvites, res.otherPlayers);
        }
        window.PlayMiniBossController?.setActiveMiniBoss?.(res.miniBoss ?? null);
      }
    } catch (_) {
      // Falha silenciosa para conexões intermitentes
    } finally {
      this.isSyncing = false;
      if (this.pendingForceSync) {
        this.pendingForceSync = false;
        this.lastSyncTime = 0;
        void this.syncHeartbeat(performance.now());
      }
    }
  }

  /**
   * Atualiza e mescla a lista de outros jogadores no mapa atual.
   */
  updateOtherPlayersList(incoming) {
    const activeMapId = this.client?.currentMap?.id;
    // Filtra apenas jogadores válidos
    this.otherPlayers = incoming.filter((p) => p && p.characterId !== this.client?.activeChar?.id);
  }

  /**
   * Insere os outros jogadores na fila de renderização (Y-Sorting) do mapa.
   */
  populateRenderQueue(renderQueue, now) {
    if (!renderQueue || !this.otherPlayers || this.otherPlayers.length === 0) return;
    const push = renderQueue.pushItem ? (t, y, d) => renderQueue.pushItem(t, y, d) : (t, y, d) => renderQueue.push({ type: t, y, data: d });
    for (const player of this.otherPlayers) {
      const sortY = (player.isFlying || (Number(player.flightAltitude) || 0) > 0.5) ? (player.posY + 100000) : player.posY;
      push('OTHER_PLAYER', sortY, player);
    }
  }

  /**
   * Renderiza um outro jogador no mapa canvas com sprite 2.5D, nameplate e status de combate.
   */
  drawOtherPlayer(ctx, other, now, mesh, zoom) {
    const client = this.client || window.PlayApp;
    if (!client) return;

    const spriteKey = `char_${other.mcreworkCharKey || '100101'}`;
    const sprite = client.getOrCreateSprite(
      spriteKey,
      other.atlasJsonUrl || `/api/assets/mcrework/assets/characters/${other.mcreworkCharKey || '100101'}/atlas.json`,
      other.atlasWebpUrl || `/api/assets/mcrework/assets/characters/${other.mcreworkCharKey || '100101'}/atlas.webp`,
      other.thumbUrl || `/api/assets/mcrework/assets/characters/${other.mcreworkCharKey || '100101'}/thumb.webp`
    );

    const groundOffsetY = other.groundOffsetY || 0;
    // Se o personagem estiver em combate ou pescando, ele fica parado em pose idle (action = 0)
    const action = (other.isInCombat || other.isFishing) ? 0 : (other.isMoving ? 1 : 0);
    const dir = other.dir !== undefined ? other.dir : 0;

    // 1. Desenha o modelo 2.5D do jogador (com Asas e Montaria Voadora se equipadas)
    let nameY = other.posY - 64 + Math.round(groundOffsetY * 0.70);
    if (window.PlayFlightAndWingsController) {
      nameY = window.PlayFlightAndWingsController.drawPlayerWithCosmetics(ctx, {
        client,
        charSprite: sprite,
        worldX: other.posX,
        worldY: other.posY,
        action,
        dir,
        now,
        mesh,
        groundOffsetY,
        shadowOffsetX: other.shadowOffsetX || 0,
        shadowOffsetY: other.shadowOffsetY || 0,
        wingsObj: other.equippedWings || null,
        mountObj: other.equippedMount || null,
        weaponObj: other.equippedWeapon || null,
        charKey: other.mcreworkCharKey || null,
        followerPet: other.primaryFollowerPet || null,
        isFlying: Boolean(other.isFlying),
        flightAltitude: Number(other.flightAltitude) || 0,
        customScale: 0.70,
      });
    } else if (sprite) {
      sprite.draw(
        ctx, other.posX, other.posY, action, dir, now, mesh, groundOffsetY, 0.70, false,
        other.shadowOffsetX || 0, other.shadowOffsetY || 0
      );
    }
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';

    const localParty = window.PlayPartyController?.party;
    const isAllyParty = Boolean(localParty && other.partyId && other.partyId === localParty.id);

    // Indicador de Equipe e Coroa do Líder
    if (isAllyParty) {
      if (other.isPartyLeader) {
        ctx.font = '14px sans-serif';
        ctx.fillText('👑', other.posX, nameY - 14);
      }
      ctx.font = 'bold 9px sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('[Equipe]', other.posX, nameY - 3);
    }

    ctx.font = 'bold 12px sans-serif';
    // Sombra do texto para máxima legibilidade
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillText(`${other.name} (Nv.${other.level})`, other.posX + 1, nameY + 1);

    // Cor do nome: Dourado para líder aliado, Ciano brilhante para outros aventureiros
    ctx.fillStyle = isAllyParty ? (other.isPartyLeader ? '#fde047' : '#38bdf8') : '#67e8f9';
    ctx.fillText(`${other.name} (Nv.${other.level})`, other.posX, nameY);

    // 3. Se o jogador estiver em combate: desenha as duas espadas se batendo sobre a cabeça
    if (other.isInCombat) {
      this.drawCombatSwords(ctx, other.posX, nameY - 26, now);
    } else if (other.isFishing) {
      ctx.save();
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8, 51, 68, 0.92)';
      ctx.fillRect(other.posX - 36, nameY - 26, 72, 13);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1;
      ctx.strokeRect(other.posX - 36, nameY - 26, 72, 13);
      ctx.fillStyle = '#ecfeff';
      ctx.fillText('🎣 PESCANDO', other.posX, nameY - 16);
      ctx.restore();
    }
  }

  /**
   * Desenha o clássico efeito nostálgico de espadas se batendo (estilo Magic Campus).
   */
  drawCombatSwords(ctx, x, y, now) {
    ctx.save();
    ctx.translate(x, y);

    // Oscilação periódica do choque das lâminas (efeito rítmico de golpe)
    const cycle = (now / 130) % (Math.PI * 2);
    const clash = Math.sin(cycle);
    // Espadas se aproximam e colidem quando clash atinge o pico
    const swingAngle = 0.45 + clash * 0.28;

    // 1. Espada Esquerda (inclinação positiva atacando)
    ctx.save();
    ctx.rotate(swingAngle);
    this.renderSingleSword(ctx);
    ctx.restore();

    // 2. Espada Direita (inclinação negativa atacando)
    ctx.save();
    ctx.scale(-1, 1);
    ctx.rotate(swingAngle);
    this.renderSingleSword(ctx);
    ctx.restore();

    // 3. Efeito de Faíscas Douradas no momento exato do impacto (pico do clash)
    if (clash > 0.70) {
      const sparkAlpha = (clash - 0.70) / 0.30;
      ctx.fillStyle = `rgba(254, 240, 138, ${sparkAlpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      // Cruz de brilho
      ctx.strokeStyle = `rgba(253, 224, 71, ${sparkAlpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0); ctx.lineTo(10, 0);
      ctx.moveTo(0, -10); ctx.lineTo(0, 10);
      ctx.stroke();
    }

    // 4. Pill / Badge sutil "[EM COMBATE]" acima das espadas
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(239, 68, 68, 0.90)';
    ctx.fillRect(-34, -20, 68, 13);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 1;
    ctx.strokeRect(-34, -20, 68, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('EM COMBATE', 0, -10);

    ctx.restore();
  }

  /**
   * Renderiza a lâmina e cabo de uma espada estilizada.
   */
  renderSingleSword(ctx) {
    // Guarda/cabo
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-2, 6, 4, 3);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-1.5, 9, 3, 5);

    // Lâmina prateada
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(-2, 6);
    ctx.lineTo(0, -14);
    ctx.lineTo(2, 6);
    ctx.closePath();
    ctx.fill();

    // Fio de corte com brilho azulado
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

// Instância global do controlador de presença
window.PlayMapPresenceController = new PlayMapPresenceController();
