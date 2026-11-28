/**
 * @file apps/server/public/play/js/PlayUiLayoutApplier.js
 * @description Motor de aplicação dinâmica de Layouts e Estilos Visuais de UI do Cliente (/play)
 *   para os 3 formatos: Mobile Vertical (MOBILE_PORTRAIT), Mobile Horizontal (MOBILE_LANDSCAPE)
 *   e Desktop (DESKTOP), sincronizado com a tabela `client_ui_layout_templates` do /admin.
 *   Suporta:
 *   - Posição (anchorX, anchorY, offsetX, offsetY)
 *   - Tamanho e Escala (scale, widthPx, heightPx, maxWidthVw, maxHeightVh)
 *   - Visibilidade e Opacidade (visible, opacity)
 *   - Cores e Bordas (bgColor, borderColor, textColor, accentColor, borderRadiusPx, bgImageUrl)
 *   - Troca de Ícones de Botões e Sub-Botões (iconUrl, subIcons, customLabel)
 */

class PlayUiLayoutApplier {
  constructor() {
    this.templates = [];
    this.clientOverrides = this.loadClientOverrides();
    this.currentMode = this.detectViewportMode();
    this.rafPending = false;
    this.observer = null;
    this.initialized = false;
  }

  static get STORAGE_KEY() {
    return 'etheria_client_hud_overrides_v1';
  }

  loadClientOverrides() {
    try {
      const raw = localStorage.getItem(PlayUiLayoutApplier.STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  saveClientOverrides(overridesMap) {
    this.clientOverrides = overridesMap && typeof overridesMap === 'object' ? overridesMap : {};
    try {
      localStorage.setItem(PlayUiLayoutApplier.STORAGE_KEY, JSON.stringify(this.clientOverrides));
    } catch (err) {
      console.error('Erro ao salvar customização local de HUD:', err);
    }
    this.applyAll();
  }

  clearClientOverrides() {
    this.clientOverrides = {};
    try {
      localStorage.removeItem(PlayUiLayoutApplier.STORAGE_KEY);
    } catch {
      // ignore
    }
    this.applyAll();
  }

  detectViewportMode() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const isPortrait = h >= w;
    if (w <= 768 && isPortrait) {
      return 'MOBILE_PORTRAIT';
    }
    if (w <= 960 && !isPortrait) {
      return 'MOBILE_LANDSCAPE';
    }
    return 'DESKTOP';
  }

  parseViewportConfig(raw) {
    if (!raw) return null;
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return typeof raw === 'object' ? raw : null;
  }

  init(uiLayoutTemplates) {
    this.templates = (Array.isArray(uiLayoutTemplates) ? uiLayoutTemplates : []).map((t) => ({
      ...t,
      mobilePortrait: this.parseViewportConfig(t.mobilePortrait || t.mobilePortraitJson) || {},
      mobileLandscape: this.parseViewportConfig(t.mobileLandscape || t.mobileLandscapeJson) || {},
      desktop: this.parseViewportConfig(t.desktop || t.desktopJson) || {},
    }));

    this.applyAll();

    if (!this.initialized) {
      this.initialized = true;
      window.addEventListener('resize', () => this.scheduleApply());
      window.addEventListener('orientationchange', () => this.scheduleApply());

      if (typeof MutationObserver !== 'undefined' && document.body) {
        this.observer = new MutationObserver(() => this.scheduleApply());
        this.observer.observe(document.body, {
          childList: true,
          subtree: true,
        });
      }
    }
  }

  scheduleApply() {
    if (this.rafPending) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      this.applyAll();
    });
  }

  getActiveConfigForTemplate(tpl, mode, includeClientOverrides = true) {
    const base =
      mode === 'MOBILE_PORTRAIT'
        ? tpl.mobilePortrait || {}
        : mode === 'MOBILE_LANDSCAPE'
        ? tpl.mobileLandscape || {}
        : tpl.desktop || {};

    if (!includeClientOverrides || !tpl.code) {
      return base;
    }

    const userEntry = this.clientOverrides?.[tpl.code]?.[mode];
    if (!userEntry || typeof userEntry !== 'object') {
      return base;
    }

    // Mescla posição, escala, tamanho e cores (NUNCA permite ocultar HUD ou trocar ícones no client)
    const clampedOpacity =
      userEntry.opacity !== undefined
        ? Math.min(1, Math.max(0.35, Number(userEntry.opacity) || 1))
        : base.opacity;
    const clampedScale =
      userEntry.scale !== undefined
        ? Math.min(2.0, Math.max(0.5, Number(userEntry.scale) || 1))
        : base.scale;

    return {
      ...base,
      anchorX: userEntry.anchorX !== undefined ? userEntry.anchorX : base.anchorX,
      anchorY: userEntry.anchorY !== undefined ? userEntry.anchorY : base.anchorY,
      offsetX: userEntry.offsetX !== undefined ? userEntry.offsetX : base.offsetX,
      offsetY: userEntry.offsetY !== undefined ? userEntry.offsetY : base.offsetY,
      scale: clampedScale,
      widthPx: userEntry.widthPx !== undefined ? userEntry.widthPx : base.widthPx,
      heightPx: userEntry.heightPx !== undefined ? userEntry.heightPx : base.heightPx,
      maxWidthVw: userEntry.maxWidthVw !== undefined ? userEntry.maxWidthVw : base.maxWidthVw,
      maxHeightVh: userEntry.maxHeightVh !== undefined ? userEntry.maxHeightVh : base.maxHeightVh,
      opacity: clampedOpacity,
      visible: base.visible !== false,
      bgColor: userEntry.bgColor !== undefined ? userEntry.bgColor : base.bgColor,
      borderColor: userEntry.borderColor !== undefined ? userEntry.borderColor : base.borderColor,
      textColor: userEntry.textColor !== undefined ? userEntry.textColor : base.textColor,
      accentColor: userEntry.accentColor !== undefined ? userEntry.accentColor : base.accentColor,
      borderRadiusPx:
        userEntry.borderRadiusPx !== undefined ? userEntry.borderRadiusPx : base.borderRadiusPx,
      orientation:
        userEntry.orientation !== undefined ? userEntry.orientation : base.orientation,
    };
  }

  applyAll(rootContainer = document, forcedMode = null, includeClientOverrides = null) {
    const mode = forcedMode || this.detectViewportMode();
    if (!forcedMode) this.currentMode = mode;
    if (!Array.isArray(this.templates) || this.templates.length === 0) return;

    const useClient =
      includeClientOverrides !== null ? Boolean(includeClientOverrides) : rootContainer === document;

    for (const tpl of this.templates) {
      if (tpl.isActive === false || !tpl.domSelector) continue;
      let elements;
      try {
        elements = rootContainer.querySelectorAll(tpl.domSelector);
      } catch {
        continue;
      }
      if (!elements || elements.length === 0) continue;

      const cfg = this.getActiveConfigForTemplate(tpl, mode, useClient);
      const isHudContainer = tpl.category === 'EXPLORE_HUD' || tpl.category === 'COMBAT_HUD' || tpl.category === 'INTERFACE';
      const stageRoot = rootContainer === document ? null : rootContainer;
      elements.forEach((el) => this.applyConfigToElement(el, cfg, Boolean(forcedMode), isHudContainer ? stageRoot : false, isHudContainer));
    }
  }

  resolveStyleTarget(el) {
    return (
      el.querySelector(
        '.hud-player-header-card, .hud-bottom-dock, .hud-shortcuts-dock, .hud-minimap-wrapper, .hud-modal-dialog, .hud-map-modal-dialog, .fishing-setup-dialog'
      ) || el
    );
  }

  computePerimeterDelta(el, containerEl = null, margin = 4) {
    if (!el || !el.getBoundingClientRect) return { corrX: 0, corrY: 0, width: 0, height: 0, maxW: 0, maxH: 0 };
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { corrX: 0, corrY: 0, width: 0, height: 0, maxW: 0, maxH: 0 };

    let left = rect.left;
    let right = rect.right;
    let top = rect.top;
    let bottom = rect.bottom;
    let maxW = window.innerWidth || 1280;
    let maxH = window.innerHeight || 720;

    if (containerEl && containerEl.getBoundingClientRect) {
      const cRect = containerEl.getBoundingClientRect();
      maxW = containerEl.offsetWidth || cRect.width || 390;
      maxH = containerEl.offsetHeight || cRect.height || 844;
      const zoom = cRect.width > 0 && maxW > 0 ? cRect.width / maxW : 1;
      left = (rect.left - cRect.left) / zoom;
      right = (rect.right - cRect.left) / zoom;
      top = (rect.top - cRect.top) / zoom;
      bottom = (rect.bottom - cRect.top) / zoom;
    }

    const elW = right - left;
    const elH = bottom - top;
    let corrX = 0;
    let corrY = 0;

    if (elW <= maxW - margin * 2) {
      if (left < margin) corrX = margin - left;
      else if (right > maxW - margin) corrX = maxW - margin - right;
    } else {
      if (left > maxW - 40) corrX = maxW - 40 - left;
      else if (right < 40) corrX = 40 - right;
    }

    if (elH <= maxH - margin * 2) {
      if (top < margin) corrY = margin - top;
      else if (bottom > maxH - margin) corrY = maxH - margin - bottom;
    } else {
      if (top < margin) corrY = margin - top;
      else if (top > maxH - 40) corrY = maxH - 40 - top;
    }

    return {
      corrX: Math.round(corrX),
      corrY: Math.round(corrY),
      width: elW,
      height: elH,
      maxW,
      maxH,
    };
  }

  clampConfigOffsetsToContainer(el, cfg, containerEl = null, margin = 4) {
    if (!el || !cfg) return false;
    this.applyConfigToElement(el, cfg, Boolean(containerEl), false, false);
    const { corrX, corrY } = this.computePerimeterDelta(el, containerEl, margin);
    if (corrX !== 0 || corrY !== 0) {
      cfg.offsetX = Math.round((Number(cfg.offsetX) || 0) + corrX);
      cfg.offsetY = Math.round((Number(cfg.offsetY) || 0) + corrY);
      return true;
    }
    return false;
  }

  applyConfigToElement(el, cfg, isStagePreview = false, clampContainer = false, shouldClampRuntime = false) {
    if (!el || !el.style) return;

    // 0. Botão de Voo só pode aparecer quando houver Montaria Voadora equipada no cliente real
    if (el.id === 'hudFlightToggleBtn' && !isStagePreview) {
      if (el.dataset.mountEquipped !== 'true') {
        el.dataset.uiLayoutContextHidden = 'true';
        el.style.setProperty('display', 'none', 'important');
        return;
      }
      if (el.dataset.uiLayoutContextHidden === 'true' || el.style.getPropertyPriority?.('display') === 'important') {
        el.style.removeProperty('display');
        delete el.dataset.uiLayoutContextHidden;
        el.style.setProperty('display', 'inline-flex', '');
      }
    }

    // 0.1 Controles contextuais de Pesca (ocultos em combate; fora de combate, só visíveis perto da água / pescando / no Editor Pessoal)
    if (el.id === 'hudFishingActionBtn' || el.id === 'hudFishingStatusBar') {
      const inCombat = typeof document !== 'undefined' && document.body?.classList?.contains?.('is-in-combat');
      const shouldHideFishing =
        inCombat ||
        (!isStagePreview && el.dataset.fishingEditorPreview !== 'true' && el.dataset.fishingVisible !== 'true');
      if (shouldHideFishing) {
        el.dataset.uiLayoutContextHidden = 'true';
        el.style.setProperty('display', 'none', 'important');
        return;
      }
      if (el.dataset.uiLayoutContextHidden === 'true' || el.style.getPropertyPriority?.('display') === 'important') {
        el.style.removeProperty('display');
        delete el.dataset.uiLayoutContextHidden;
      }
      if (!isStagePreview && (el.dataset.fishingVisible === 'true' || el.dataset.fishingEditorPreview === 'true')) {
        el.style.setProperty('display', 'flex', '');
      }
    }

    // 1. Visibilidade explícita
    if (cfg.visible === false) {
      if (isStagePreview) {
        el.style.opacity = '0.22';
        el.dataset.uiLayoutHiddenPreview = 'true';
      } else {
        if (el.dataset.uiLayoutHidden !== 'true') {
          el.dataset.uiLayoutPrevDisplay = el.style.display || '';
          el.dataset.uiLayoutHidden = 'true';
        }
        el.style.setProperty('display', 'none', 'important');
        return;
      }
    } else {
      if (el.dataset.uiLayoutHidden === 'true') {
        el.style.display = el.dataset.uiLayoutPrevDisplay || '';
        delete el.dataset.uiLayoutHidden;
      }
      if (el.dataset.uiLayoutHiddenPreview === 'true') {
        el.style.opacity = '';
        delete el.dataset.uiLayoutHiddenPreview;
      }
    }

    // 2. Opacidade
    if (cfg.visible !== false) {
      const opacity = Number(cfg.opacity ?? 1);
      if (Number.isFinite(opacity) && opacity > 0 && opacity < 1) {
        el.style.opacity = String(opacity);
        el.dataset.uiLayoutCustomOpacity = 'true';
      } else if (el.dataset.uiLayoutCustomOpacity === 'true') {
        el.style.opacity = '';
        delete el.dataset.uiLayoutCustomOpacity;
      }
    }

    // 3. Dimensões (widthPx, heightPx, maxWidthVw, maxHeightVh)
    if (cfg.widthPx && Number(cfg.widthPx) > 0) {
      el.style.setProperty('width', `${Number(cfg.widthPx)}px`, 'important');
      el.dataset.uiLayoutCustomW = 'true';
    } else if (el.dataset.uiLayoutCustomW === 'true') {
      el.style.removeProperty('width');
      delete el.dataset.uiLayoutCustomW;
    }

    if (cfg.heightPx && Number(cfg.heightPx) > 0) {
      el.style.setProperty('height', `${Number(cfg.heightPx)}px`, 'important');
      el.dataset.uiLayoutCustomH = 'true';
    } else if (el.dataset.uiLayoutCustomH === 'true') {
      el.style.removeProperty('height');
      delete el.dataset.uiLayoutCustomH;
    }

    if (!isStagePreview) {
      if (cfg.maxWidthVw && Number(cfg.maxWidthVw) > 0) {
        el.style.setProperty('max-width', `${Number(cfg.maxWidthVw)}vw`, 'important');
        el.dataset.uiLayoutCustomMW = 'true';
      } else if (el.dataset.uiLayoutCustomMW === 'true') {
        el.style.removeProperty('max-width');
        delete el.dataset.uiLayoutCustomMW;
      }

      if (cfg.maxHeightVh && Number(cfg.maxHeightVh) > 0) {
        el.style.setProperty('max-height', `${Number(cfg.maxHeightVh)}vh`, 'important');
        el.dataset.uiLayoutCustomMH = 'true';
      } else if (el.dataset.uiLayoutCustomMH === 'true') {
        el.style.removeProperty('max-height');
        delete el.dataset.uiLayoutCustomMH;
      }
    }

    // 4. Cores, Bordas e Imagem de Fundo (aplicados no card visual principal da HUD)
    const styleTarget = this.resolveStyleTarget(el);
    if (cfg.bgColor) {
      styleTarget.style.setProperty('background', cfg.bgColor, 'important');
      styleTarget.dataset.uiCustomBg = 'true';
    } else if (styleTarget.dataset.uiCustomBg === 'true') {
      styleTarget.style.removeProperty('background');
      delete styleTarget.dataset.uiCustomBg;
    }

    if (cfg.borderColor) {
      styleTarget.style.setProperty('border-color', cfg.borderColor, 'important');
      styleTarget.dataset.uiCustomBorder = 'true';
    } else if (styleTarget.dataset.uiCustomBorder === 'true') {
      styleTarget.style.removeProperty('border-color');
      delete styleTarget.dataset.uiCustomBorder;
    }

    if (cfg.borderRadiusPx !== null && cfg.borderRadiusPx !== undefined && cfg.borderRadiusPx !== '') {
      styleTarget.style.setProperty('border-radius', `${Number(cfg.borderRadiusPx)}px`, 'important');
      styleTarget.dataset.uiCustomRadius = 'true';
    } else if (styleTarget.dataset.uiCustomRadius === 'true') {
      styleTarget.style.removeProperty('border-radius');
      delete styleTarget.dataset.uiCustomRadius;
    }

    if (cfg.textColor) {
      el.style.setProperty('color', cfg.textColor, 'important');
      el.dataset.uiCustomText = 'true';
    } else if (el.dataset.uiCustomText === 'true') {
      el.style.removeProperty('color');
      delete el.dataset.uiCustomText;
    }

    if (cfg.accentColor) {
      styleTarget.style.setProperty('box-shadow', `0 0 18px ${cfg.accentColor}`, 'important');
      styleTarget.dataset.uiCustomAccent = 'true';
    } else if (styleTarget.dataset.uiCustomAccent === 'true') {
      styleTarget.style.removeProperty('box-shadow');
      delete styleTarget.dataset.uiCustomAccent;
    }

    if (cfg.bgImageUrl) {
      styleTarget.style.setProperty('background-image', `url("${cfg.bgImageUrl}")`, 'important');
      styleTarget.style.setProperty('background-size', 'cover', 'important');
      styleTarget.style.setProperty('background-position', 'center', 'important');
      styleTarget.dataset.uiCustomBgImg = 'true';
    } else if (styleTarget.dataset.uiCustomBgImg === 'true') {
      styleTarget.style.removeProperty('background-image');
      styleTarget.style.removeProperty('background-size');
      styleTarget.style.removeProperty('background-position');
      delete styleTarget.dataset.uiCustomBgImg;
    }

    // 5. Ícone Principal (iconUrl) e Sub-Ícones de Botões (subIcons)
    if (cfg.iconUrl) {
      const mainImg = el.querySelector('img');
      if (mainImg) {
        if (!mainImg.dataset.origSrc) mainImg.dataset.origSrc = mainImg.getAttribute('src') || '';
        if (mainImg.getAttribute('src') !== cfg.iconUrl) {
          mainImg.setAttribute('src', cfg.iconUrl);
        }
      }
    } else {
      const mainImg = el.querySelector('img[data-orig-src]');
      if (mainImg && mainImg.dataset.origSrc) {
        mainImg.setAttribute('src', mainImg.dataset.origSrc);
        delete mainImg.dataset.origSrc;
      }
    }

    if (cfg.subIcons && typeof cfg.subIcons === 'object') {
      for (const [subSel, customSrc] of Object.entries(cfg.subIcons)) {
        if (!subSel || !customSrc) continue;
        try {
          const subImg = el.querySelector(subSel);
          if (subImg && subImg.tagName === 'IMG') {
            if (!subImg.dataset.origSubSrc) subImg.dataset.origSubSrc = subImg.getAttribute('src') || '';
            if (subImg.getAttribute('src') !== customSrc) {
              subImg.setAttribute('src', customSrc);
            }
          }
        } catch {
          // ignore invalid subSelector
        }
      }
    }

    // 5.5. Orientação / Giro de Barras de Ícones, Atalhos e Pets (HORIZONTAL / VERTICAL)
    const orientation = String(cfg.orientation || 'DEFAULT').toUpperCase();
    const bottomDock = el.querySelector('.hud-bottom-dock');
    const shortcutsDock = el.querySelector('.hud-shortcuts-dock');
    const isPetsSection = el.id === 'hudPetsSection' || el.classList?.contains('hud-pets-section');

    if (bottomDock) {
      const collapseBtn = el.querySelector('.hud-collapse-bottom-btn');
      if (orientation === 'VERTICAL') {
        bottomDock.style.setProperty('flex-direction', 'column', 'important');
        bottomDock.style.setProperty('padding', '6px 3px', 'important');
        el.style.setProperty('flex-direction', 'row', 'important');
        el.style.setProperty('width', 'fit-content', 'important');
        if (collapseBtn) {
          collapseBtn.style.setProperty('width', '16px', 'important');
          collapseBtn.style.setProperty('height', '44px', 'important');
          collapseBtn.style.setProperty('border-radius', '8px 0 0 8px', 'important');
        }
      } else {
        bottomDock.style.setProperty('flex-direction', 'row', 'important');
        bottomDock.style.setProperty('padding', '3px 6px', 'important');
        el.style.setProperty('flex-direction', 'column', 'important');
        el.style.setProperty('width', 'fit-content', 'important');
        if (collapseBtn) {
          collapseBtn.style.setProperty('width', '44px', 'important');
          collapseBtn.style.setProperty('height', '16px', 'important');
          collapseBtn.style.setProperty('border-radius', '8px 8px 0 0', 'important');
        }
      }
    } else if (shortcutsDock) {
      const collapseBtn = el.querySelector('.hud-collapse-shortcuts-btn');
      if (orientation === 'HORIZONTAL') {
        shortcutsDock.style.setProperty('flex-direction', 'row', 'important');
        shortcutsDock.style.setProperty('padding', '3px 4px', 'important');
        el.style.setProperty('flex-direction', 'column', 'important');
        if (collapseBtn) {
          collapseBtn.style.setProperty('width', '42px', 'important');
          collapseBtn.style.setProperty('height', '17px', 'important');
          collapseBtn.style.setProperty('border-radius', '0 0 8px 8px', 'important');
        }
      } else {
        shortcutsDock.style.setProperty('flex-direction', 'column', 'important');
        shortcutsDock.style.setProperty('padding', '4px 3px', 'important');
        el.style.setProperty('flex-direction', 'row', 'important');
        if (collapseBtn) {
          collapseBtn.style.setProperty('width', '17px', 'important');
          collapseBtn.style.setProperty('height', '42px', 'important');
          collapseBtn.style.setProperty('border-radius', '0 8px 8px 0', 'important');
        }
      }
    } else if (isPetsSection) {
      if (orientation === 'HORIZONTAL') {
        el.style.setProperty('flex-direction', 'row', 'important');
      } else {
        el.style.setProperty('flex-direction', 'column', 'important');
      }
    }

    // 6. Âncora customizada (LEFT/CENTER/RIGHT e TOP/CENTER/BOTTOM) + Offset X/Y + Escala
    const anchorX = cfg.anchorX || 'DEFAULT';
    const anchorY = cfg.anchorY || 'DEFAULT';
    const offsetX = Number(cfg.offsetX || 0);
    const offsetY = Number(cfg.offsetY || 0);
    const scale = Number(cfg.scale || 1);

    const hasCustomAnchor = anchorX !== 'DEFAULT' || anchorY !== 'DEFAULT';
    const hasCustomTransform = offsetX !== 0 || offsetY !== 0 || (Number.isFinite(scale) && Math.abs(scale - 1) > 0.01);
    let baseTx = `${offsetX}px`;
    let baseTy = `${offsetY}px`;

    if (hasCustomAnchor) {
      el.style.setProperty('position', isStagePreview ? 'absolute' : 'fixed', 'important');
      el.dataset.uiLayoutCustomPos = 'true';

      baseTx = `${offsetX}px`;
      baseTy = `${offsetY}px`;

      if (anchorX === 'LEFT') {
        el.style.setProperty('left', `${12 + offsetX}px`, 'important');
        el.style.setProperty('right', 'auto', 'important');
        baseTx = '0px';
      } else if (anchorX === 'RIGHT') {
        el.style.setProperty('right', `${12 - offsetX}px`, 'important');
        el.style.setProperty('left', 'auto', 'important');
        baseTx = '0px';
      } else if (anchorX === 'CENTER') {
        el.style.setProperty('left', '50%', 'important');
        el.style.setProperty('right', 'auto', 'important');
        baseTx = `calc(-50% + ${offsetX}px)`;
      }

      if (anchorY === 'TOP') {
        el.style.setProperty('top', `${12 + offsetY}px`, 'important');
        el.style.setProperty('bottom', 'auto', 'important');
        baseTy = '0px';
      } else if (anchorY === 'BOTTOM') {
        el.style.setProperty('bottom', `${12 - offsetY}px`, 'important');
        el.style.setProperty('top', 'auto', 'important');
        baseTy = '0px';
      } else if (anchorY === 'CENTER') {
        el.style.setProperty('top', '50%', 'important');
        el.style.setProperty('bottom', 'auto', 'important');
        baseTy = `calc(-50% + ${offsetY}px)`;
      }

      el.style.setProperty('transform', `translate(${baseTx}, ${baseTy}) scale(${scale})`, 'important');
      el.dataset.uiLayoutCustomTransform = 'true';
    } else {
      if (el.dataset.uiLayoutCustomPos === 'true') {
        el.style.removeProperty('position');
        el.style.removeProperty('left');
        el.style.removeProperty('right');
        el.style.removeProperty('top');
        el.style.removeProperty('bottom');
        delete el.dataset.uiLayoutCustomPos;
      }

      if (hasCustomTransform) {
        el.style.setProperty('transform', `translate(${baseTx}, ${baseTy}) scale(${scale})`, 'important');
        el.dataset.uiLayoutCustomTransform = 'true';
      } else {
        baseTx = '0px';
        baseTy = '0px';
        if (el.dataset.uiLayoutCustomTransform === 'true') {
          el.style.removeProperty('transform');
          delete el.dataset.uiLayoutCustomTransform;
        }
      }
    }

    // 7. Trava de Perímetro em Tempo de Execução: impede qualquer botão/HUD visível de sair da tela
    if (shouldClampRuntime && el.id !== 'interactionPrompt' && !el.querySelector('.is-collapsed')) {
      const containerForClamp = clampContainer || null;
      const { corrX, corrY } = this.computePerimeterDelta(el, containerForClamp, 4);
      if (corrX !== 0 || corrY !== 0) {
        el.style.setProperty(
          'transform',
          `translate(calc(${baseTx} + ${corrX}px), calc(${baseTy} + ${corrY}px)) scale(${scale})`,
          'important'
        );
        el.dataset.uiLayoutCustomTransform = 'true';
      }
    }
  }
}

window.PlayUiLayoutApplier = new PlayUiLayoutApplier();
