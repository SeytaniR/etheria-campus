/**
 * @file apps/server/public/admin/js/AdminMiniBossTab.js
 * @module @etheria/server/admin
 * @description Aba administrativa "👹 Mini Boss" (/admin):
 *   - Configura a tabela global única de recompensas (Ouro min/max/chance%, XP min/max/chance%, intervalo pós-morte)
 *     e a lista de Itens Dropáveis (Item, Qtd Min, Qtd Max, Chance %, Ativo).
 *   - Monitora em tempo real os Mini Bosses ativos nos mapas elegíveis e permite acionar verificação manual de spawn.
 */

class AdminMiniBossTab {
  static attach(app) {
    app.miniBossConfig = null;
    app.miniBossItemsCatalog = [];
    app.miniBossMapStatuses = [];

    this.injectTabDom();

    app.loadMiniBossTab = async function () {
      try {
        const data = await this.api('/api/admin/mini-boss');
        this.miniBossConfig = data?.config || {};
        this.miniBossItemsCatalog = Array.isArray(data?.itemsCatalog) ? data.itemsCatalog : [];
        this.miniBossMapStatuses = Array.isArray(data?.activeMapStatuses) ? data.activeMapStatuses : [];
        this.renderMiniBossTab();
      } catch (err) {
        console.error('Erro ao carregar aba Mini Boss:', err);
      }
    };

    app.saveMiniBossConfig = async function () {
      const cfg = this.miniBossConfig || {};
      const payload = {
        goldMin: Math.max(0, Math.round(Number(document.getElementById('mbGoldMin')?.value || 0))),
        goldMax: Math.max(0, Math.round(Number(document.getElementById('mbGoldMax')?.value || 0))),
        goldChancePct: Math.max(0, Math.min(100, Number(document.getElementById('mbGoldChance')?.value || 0))),
        xpMin: Math.max(0, Math.round(Number(document.getElementById('mbXpMin')?.value || 0))),
        xpMax: Math.max(0, Math.round(Number(document.getElementById('mbXpMax')?.value || 0))),
        xpChancePct: Math.max(0, Math.min(100, Number(document.getElementById('mbXpChance')?.value || 0))),
        respawnIntervalMin: Math.max(1, Math.min(1440, Math.round(Number(document.getElementById('mbRespawnMin')?.value || 60)))),
        isActive: document.getElementById('mbRewardActive')?.checked !== false,
        itemDropsJson: Array.isArray(cfg.itemDropsJson) ? cfg.itemDropsJson : [],
      };
      try {
        const res = await this.api('/api/admin/mini-boss', {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        this.miniBossConfig = res?.config || payload;
        this.renderMiniBossTab();
        alert('✅ Configuração global do Mini Boss salva com sucesso!');
      } catch (err) {
        alert(`Erro ao salvar Mini Boss: ${err.message}`);
      }
    };

    app.addMiniBossDropRow = function () {
      if (!this.miniBossConfig) this.miniBossConfig = { itemDropsJson: [] };
      if (!Array.isArray(this.miniBossConfig.itemDropsJson)) this.miniBossConfig.itemDropsJson = [];
      const firstItem = (this.miniBossItemsCatalog || [])[0];
      if (!firstItem) {
        alert('Cadastre ao menos 1 item ativo na Tabela de Itens antes de adicionar drops.');
        return;
      }
      this.miniBossConfig.itemDropsJson.push({
        itemTemplateId: firstItem.id,
        minQty: 1,
        maxQty: 1,
        chancePct: 50,
        isActive: true,
      });
      this.renderMiniBossTab();
    };

    app.updateMiniBossDropRow = function (idx, field, val) {
      const list = this.miniBossConfig?.itemDropsJson;
      if (!Array.isArray(list) || !list[idx]) return;
      if (field === 'isActive') list[idx].isActive = Boolean(val);
      else list[idx][field] = Number(val);
    };

    app.removeMiniBossDropRow = function (idx) {
      const list = this.miniBossConfig?.itemDropsJson;
      if (!Array.isArray(list)) return;
      list.splice(idx, 1);
      this.renderMiniBossTab();
    };

    app.checkSpawnMiniBossesNow = async function () {
      try {
        const res = await this.api('/api/admin/mini-boss/check-spawn', { method: 'POST', body: '{}' });
        this.miniBossMapStatuses = Array.isArray(res?.activeMapStatuses) ? res.activeMapStatuses : [];
        this.renderMiniBossTab();
        alert(`🔄 Verificação concluída! ${res?.spawned || 0} novo(s) Mini Boss(es) spawnado(s).`);
      } catch (err) {
        alert(`Erro ao verificar spawn: ${err.message}`);
      }
    };

    app.renderMiniBossTab = function () {
      const cfg = this.miniBossConfig || {};
      const drops = Array.isArray(cfg.itemDropsJson) ? cfg.itemDropsJson : [];
      const catalog = this.miniBossItemsCatalog || [];
      const statuses = this.miniBossMapStatuses || [];

      const escapeHtml = (s) =>
        String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

      const dropsRowsHtml = drops
        .map((d, idx) => {
          const opts = catalog
            .map((it) => `<option value="${it.id}" ${Number(it.id) === Number(d.itemTemplateId) ? 'selected' : ''}>#${it.id} ${escapeHtml(it.namePtBr)} [${it.rarityTier}]</option>`)
            .join('');
          return `
            <tr>
              <td><select onchange="AdminApp.updateMiniBossDropRow(${idx}, 'itemTemplateId', this.value)" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:4px;">${opts}</select></td>
              <td><input type="number" min="1" value="${d.minQty ?? 1}" onchange="AdminApp.updateMiniBossDropRow(${idx}, 'minQty', this.value)" style="width:72px; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:4px;" /></td>
              <td><input type="number" min="1" value="${d.maxQty ?? 1}" onchange="AdminApp.updateMiniBossDropRow(${idx}, 'maxQty', this.value)" style="width:72px; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:4px;" /></td>
              <td><input type="number" min="0" max="100" step="0.01" value="${d.chancePct ?? 0}" onchange="AdminApp.updateMiniBossDropRow(${idx}, 'chancePct', this.value)" style="width:84px; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:4px;" /></td>
              <td style="text-align:center;"><input type="checkbox" ${d.isActive !== false ? 'checked' : ''} onchange="AdminApp.updateMiniBossDropRow(${idx}, 'isActive', this.checked)" /></td>
              <td style="text-align:center;"><button type="button" class="btn-danger" style="padding:3px 8px; font-size:0.74rem;" onclick="AdminApp.removeMiniBossDropRow(${idx})">🗑️</button></td>
            </tr>
          `;
        })
        .join('');

      const statusRowsHtml = statuses
        .map((st) => {
          const a = st.active;
          const badge = a
            ? a.isEngaged
              ? `<span style="color:#fbbf24; font-weight:800;">⚔️ Em Combate (${escapeHtml(a.engagedByCharacterName || '?')})</span>`
              : `<span style="color:#4ade80; font-weight:800;">👹 Vivo / Livre</span>`
            : `<span style="color:#94a3b8;">⏳ Respawn em ${st.nextRespawnInSec}s</span>`;
          return `
            <tr>
              <td>#${st.mapId} ${escapeHtml(st.mapNamePtBr)}</td>
              <td><code>${escapeHtml(st.mapTypeCode)}</code></td>
              <td>${a ? `${escapeHtml(a.namePtBr)} (Nv.${a.level})` : '—'}</td>
              <td>${a ? `(${a.posX}, ${a.posY})` : '—'}</td>
              <td>${badge}</td>
            </tr>
          `;
        })
        .join('');

      const container = document.getElementById('miniBossTabRoot');
      if (!container) return;
      container.innerHTML = `
        <div class="panel" style="padding:16px; display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h2 style="margin:0; color:#fda4af;">👹 Recompensas Globais de Mini Boss</h2>
              <p style="margin:4px 0 0; font-size:0.8rem; color:#94a3b8;">
                Tabela global única aplicada exclusivamente na vitória contra qualquer Mini Boss (regras Tudo-ou-Nada por linha, 1h pós-morte).
              </p>
            </div>
            <div style="display:flex; gap:8px; align-items:center;">
              <label style="display:flex; align-items:center; gap:6px; font-size:0.82rem; color:#e2e8f0;">
                <input type="checkbox" id="mbRewardActive" ${cfg.isActive !== false ? 'checked' : ''} /> Recompensas Ativas
              </label>
              <button type="button" class="btn-success" onclick="AdminApp.saveMiniBossConfig()">💾 Salvar Tabela Global</button>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
            <div style="background:#020617; border:1px solid #334155; border-radius:10px; padding:12px;">
              <strong style="color:#fde047;">🪙 Ouro</strong>
              <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-top:8px;">
                <div><label style="font-size:0.7rem; color:#94a3b8;">Mín</label><input id="mbGoldMin" type="number" min="0" value="${cfg.goldMin ?? 500}" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:5px;" /></div>
                <div><label style="font-size:0.7rem; color:#94a3b8;">Máx</label><input id="mbGoldMax" type="number" min="0" value="${cfg.goldMax ?? 2500}" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:5px;" /></div>
                <div><label style="font-size:0.7rem; color:#94a3b8;">Chance %</label><input id="mbGoldChance" type="number" min="0" max="100" step="0.01" value="${cfg.goldChancePct ?? 100}" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:5px;" /></div>
              </div>
            </div>

            <div style="background:#020617; border:1px solid #334155; border-radius:10px; padding:12px;">
              <strong style="color:#7dd3fc;">✨ Experiência (XP)</strong>
              <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-top:8px;">
                <div><label style="font-size:0.7rem; color:#94a3b8;">Mín</label><input id="mbXpMin" type="number" min="0" value="${cfg.xpMin ?? 1000}" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:5px;" /></div>
                <div><label style="font-size:0.7rem; color:#94a3b8;">Máx</label><input id="mbXpMax" type="number" min="0" value="${cfg.xpMax ?? 5000}" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:5px;" /></div>
                <div><label style="font-size:0.7rem; color:#94a3b8;">Chance %</label><input id="mbXpChance" type="number" min="0" max="100" step="0.01" value="${cfg.xpChancePct ?? 100}" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:5px;" /></div>
              </div>
            </div>

            <div style="background:#020617; border:1px solid #334155; border-radius:10px; padding:12px;">
              <strong style="color:#c084fc;">⏱️ Respawn pós-morte</strong>
              <div style="margin-top:8px;">
                <label style="font-size:0.7rem; color:#94a3b8;">Intervalo (minutos)</label>
                <input id="mbRespawnMin" type="number" min="1" max="1440" value="${cfg.respawnIntervalMin ?? 60}" style="width:100%; background:#0f172a; color:#f8fafc; border:1px solid #334155; border-radius:6px; padding:5px;" />
              </div>
            </div>
          </div>

          <div style="background:#020617; border:1px solid #334155; border-radius:10px; padding:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <strong style="color:#f8fafc;">🎁 Itens Dropáveis do Mini Boss (Tudo-ou-Nada por linha)</strong>
              <button type="button" class="btn-primary" style="padding:5px 10px; font-size:0.78rem;" onclick="AdminApp.addMiniBossDropRow()">+ Adicionar Item</button>
            </div>
            <table style="width:100%; border-collapse:collapse; font-size:0.8rem;">
              <thead>
                <tr style="color:#94a3b8; border-bottom:1px solid #1e293b; text-align:left;">
                  <th style="padding:6px;">Item</th>
                  <th style="padding:6px;">Qtd Mín</th>
                  <th style="padding:6px;">Qtd Máx</th>
                  <th style="padding:6px;">Chance (%)</th>
                  <th style="padding:6px; text-align:center;">Ativo</th>
                  <th style="padding:6px; text-align:center;">Ação</th>
                </tr>
              </thead>
              <tbody>${dropsRowsHtml || '<tr><td colspan="6" style="padding:10px; text-align:center; color:#64748b;">Nenhum item configurado ainda.</td></tr>'}</tbody>
            </table>
          </div>
        </div>

        <div class="panel" style="padding:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 style="margin:0; color:#e2e8f0;">🗺️ Status Ao Vivo dos Mini Bosses nos Mapas Elegíveis</h3>
            <button type="button" class="btn-primary" style="padding:6px 12px; font-size:0.78rem;" onclick="AdminApp.checkSpawnMiniBossesNow()">🔄 Verificar / Spawnar Elegíveis</button>
          </div>
          <table style="width:100%; border-collapse:collapse; font-size:0.8rem;">
            <thead>
              <tr style="color:#94a3b8; border-bottom:1px solid #1e293b; text-align:left;">
                <th style="padding:6px;">Mapa</th>
                <th style="padding:6px;">Tipo</th>
                <th style="padding:6px;">Mini Boss Sorteado</th>
                <th style="padding:6px;">Coordenadas</th>
                <th style="padding:6px;">Estado</th>
              </tr>
            </thead>
            <tbody>${statusRowsHtml || '<tr><td colspan="5" style="padding:10px; text-align:center; color:#64748b;">Nenhum mapa elegível encontrado.</td></tr>'}</tbody>
          </table>
        </div>
      `;
    };
  }

  static injectTabDom() {
    if (document.getElementById('tabMiniBoss')) return;
    const adminApp = document.getElementById('adminApp');
    if (!adminApp) return;
    const sec = document.createElement('div');
    sec.id = 'tabMiniBoss';
    sec.style.cssText = 'display:none; flex-direction:column; gap:14px; padding:14px; width:100%; box-sizing:border-box;';
    sec.innerHTML = `<div id="miniBossTabRoot" style="display:flex; flex-direction:column; gap:14px; width:100%;"></div>`;
    adminApp.appendChild(sec);
  }
}

window.AdminMiniBossTab = AdminMiniBossTab;
