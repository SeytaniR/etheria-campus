/**
 * @file apps/server/public/play/js/PlayMiniBossOverflowModal.js
 * @module @etheria/client/mini-boss
 * @description Modal responsivo exibido após derrotar um Mini Boss com a mochila cheia:
 *   - Lista os itens ganhos que não couberam na mochila;
 *   - Permite selecionar parcial ou totalmente os itens desejados e escolher os slots ocupados a substituir;
 *   - Permite também optar por não receber os itens pendentes.
 */

class PlayMiniBossOverflowModal {
  static activeClaim = null;
  static activeClient = null;
  static selectedPending = new Set();
  static selectedSlots = new Set();
  static busy = false;

  static ensureDom() {
    if (document.getElementById('miniBossOverflowModal')) return;
    const modal = document.createElement('div');
    modal.id = 'miniBossOverflowModal';
    modal.innerHTML = `
      <div class="mb-overflow-dialog" onclick="event.stopPropagation()">
        <div class="mb-overflow-header">
          <div>
            <strong style="color:#fda4af; font-size:0.98rem;">🎒 Mochila Cheia — Recompensas do Mini Boss</strong>
            <div style="font-size:0.72rem; color:#cbd5e1;">Escolha quais itens deseja receber e selecione os slots da mochila que serão substituídos.</div>
          </div>
          <button type="button" class="btn-danger" style="padding:4px 10px;" onclick="window.PlayMiniBossOverflowModal.discardAll()">✕</button>
        </div>
        <div id="miniBossOverflowBody" class="mb-overflow-scroll"></div>
        <div id="miniBossOverflowFooter" class="mb-overflow-footer"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  static open(overflowClaim, client) {
    if (!overflowClaim || !overflowClaim.claimToken || !Array.isArray(overflowClaim.items) || overflowClaim.items.length === 0) {
      return;
    }
    this.ensureDom();
    this.activeClaim = overflowClaim;
    this.activeClient = client || window.PlayApp;
    this.busy = false;
    this.selectedPending = new Set(overflowClaim.items.map((it) => Number(it.pendingIndex)));
    this.selectedSlots = new Set();
    this.render();
    const modal = document.getElementById('miniBossOverflowModal');
    if (modal) modal.style.display = 'flex';
  }

  static close() {
    const modal = document.getElementById('miniBossOverflowModal');
    if (modal) modal.style.display = 'none';
    this.activeClaim = null;
    this.selectedPending.clear();
    this.selectedSlots.clear();
    this.busy = false;
  }

  static togglePendingItem(pendingIdx) {
    const idx = Number(pendingIdx);
    if (this.selectedPending.has(idx)) {
      this.selectedPending.delete(idx);
      while (this.selectedSlots.size > this.selectedPending.size) {
        const last = Array.from(this.selectedSlots).pop();
        if (last !== undefined) this.selectedSlots.delete(last);
      }
    } else {
      this.selectedPending.add(idx);
    }
    this.render();
  }

  static toggleReplaceSlot(slotIndex) {
    const idx = Number(slotIndex);
    if (this.selectedSlots.has(idx)) {
      this.selectedSlots.delete(idx);
    } else {
      if (this.selectedSlots.size >= this.selectedPending.size) {
        const first = this.selectedSlots.values().next().value;
        if (first !== undefined) this.selectedSlots.delete(first);
      }
      if (this.selectedPending.size > 0) {
        this.selectedSlots.add(idx);
      }
    }
    this.render();
  }

  static escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  static render() {
    const claim = this.activeClaim;
    const body = document.getElementById('miniBossOverflowBody');
    const footer = document.getElementById('miniBossOverflowFooter');
    if (!claim || !body || !footer) return;

    const needed = this.selectedPending.size;
    const picked = this.selectedSlots.size;

    const pendingHtml = claim.items
      .map((it) => {
        const checked = this.selectedPending.has(it.pendingIndex);
        return `
          <div class="mb-pending-card ${checked ? 'is-selected' : ''}" onclick="window.PlayMiniBossOverflowModal.togglePendingItem(${it.pendingIndex})">
            <input type="checkbox" ${checked ? 'checked' : ''} style="pointer-events:none;" />
            <img src="${it.iconUrl}" alt="" />
            <div style="min-width:0; flex:1;">
              <div style="font-size:0.78rem; font-weight:800; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${this.escapeHtml(it.namePtBr)}</div>
              <div style="font-size:0.68rem; color:#7dd3fc;">Qtd: x${it.quantity} &bull; ${this.escapeHtml(it.rarityTier)}</div>
            </div>
          </div>
        `;
      })
      .join('');

    const slotsHtml = (claim.occupiedSlots || [])
      .map((s) => {
        const isSel = this.selectedSlots.has(s.slotIndex);
        return `
          <button type="button" class="mb-bag-slot-btn ${isSel ? 'is-replace' : ''}" title="#${s.slotIndex + 1} ${this.escapeHtml(s.namePtBr)} (x${s.quantity})" onclick="window.PlayMiniBossOverflowModal.toggleReplaceSlot(${s.slotIndex})">
            <span class="mb-bag-slot-idx">#${s.slotIndex + 1}</span>
            <img src="${s.iconUrl}" alt="" />
            ${s.quantity > 1 ? `<span class="mb-bag-slot-qty">${s.quantity}</span>` : ''}
          </button>
        `;
      })
      .join('');

    body.innerHTML = `
      <div>
        <div class="mb-overflow-section-title">1. Itens ganhos pendentes (${needed} selecionado(s)):</div>
        <div class="mb-pending-list">${pendingHtml}</div>
      </div>
      <div>
        <div class="mb-overflow-section-title" style="color:${picked === needed ? '#4ade80' : '#fde047'};">
          2. Selecione ${needed} slot(s) da mochila para eliminar e substituir (${picked}/${needed}):
        </div>
        <div class="mb-bag-grid">${slotsHtml || '<div style="color:#94a3b8; font-size:0.78rem;">Nenhum slot ocupado encontrado.</div>'}</div>
      </div>
    `;

    const canConfirm = !this.busy && needed > 0 && picked === needed;
    footer.innerHTML = `
      <button type="button" class="btn-danger" style="padding:8px 12px; font-size:0.8rem;" ${this.busy ? 'disabled' : ''} onclick="window.PlayMiniBossOverflowModal.discardAll()">
        🗑️ Não Receber Itens
      </button>
      <button type="button" class="btn-primary" style="padding:8px 14px; font-size:0.82rem; font-weight:800; ${canConfirm ? '' : 'opacity:0.45; cursor:not-allowed;'}" ${canConfirm ? '' : 'disabled'} onclick="window.PlayMiniBossOverflowModal.confirmReplacement()">
        ✅ Confirmar Substituição (${picked}/${needed})
      </button>
    `;
  }

  static async confirmReplacement() {
    if (this.busy || !this.activeClaim || !this.activeClient?.activeChar) return;
    const selectedPendingIndices = Array.from(this.selectedPending);
    const replaceSlotIndices = Array.from(this.selectedSlots);
    if (selectedPendingIndices.length === 0 || selectedPendingIndices.length !== replaceSlotIndices.length) return;

    this.busy = true;
    this.render();
    try {
      const res = await this.activeClient.api('/api/play/mini-boss/claim-overflow', {
        method: 'POST',
        body: JSON.stringify({
          characterId: this.activeClient.activeChar.id,
          claimToken: this.activeClaim.claimToken,
          selectedPendingIndices,
          replaceSlotIndices,
        }),
      });
      this.activeClient.showNotification?.(`🎒 ${res.grantedItems?.length || 0} item(ns) recebido(s) na mochila!`, 'success');
      if (document.getElementById('bagModal')?.style.display === 'flex' && window.PlayBagController?.loadBag) {
        void window.PlayBagController.loadBag();
      }
      this.close();
    } catch (err) {
      this.busy = false;
      this.render();
      this.activeClient.showNotification?.(`Erro ao substituir itens: ${err.message}`, 'danger');
    }
  }

  static async discardAll() {
    const client = this.activeClient || window.PlayApp;
    const claim = this.activeClaim;
    this.close();
    if (claim?.claimToken && client?.activeChar) {
      await client.api('/api/play/mini-boss/discard-overflow', {
        method: 'POST',
        body: JSON.stringify({ characterId: client.activeChar.id, claimToken: claim.claimToken }),
      }).catch(() => {});
    }
    client?.showNotification?.('Você optou por não recolher os itens excedentes.', 'info');
  }
}

window.PlayMiniBossOverflowModal = PlayMiniBossOverflowModal;
