import mapaJson from '../data/mapa_sertao.json';
import eventosJson from '../data/historia_eventos.json';
import personagensJson from '../data/bando_personagens.json';
import {
  BandMemberDef,
  BattleConfig,
  BattleResult,
  CampaignState,
  MapNodeDef,
  StoryEventDef,
  TimeOfDay
} from '../types';
import { getPortraitUrl } from '../characters/portraits';

const MAP_NODES: MapNodeDef[] = mapaJson.nodes as MapNodeDef[];
const STORY_EVENTS: StoryEventDef[] = eventosJson.events as StoryEventDef[];
const BAND_DEFS: BandMemberDef[] = personagensJson.bandMembers as BandMemberDef[];

const TIME_LABELS = ['Manhã', 'Tarde', 'Noite'];
const TIME_MAP: TimeOfDay[] = ['manha', 'entardecer', 'noite'];

export class CampaignController {
  public state: CampaignState;
  private onLaunchBattle: (config: BattleConfig) => void;
  private onBackToTitle: () => void;

  constructor(onLaunchBattle: (config: BattleConfig) => void, onBackToTitle: () => void) {
    this.onLaunchBattle = onLaunchBattle;
    this.onBackToTitle = onBackToTitle;
    this.state = this.createFreshState();
    this.bindStaticButtons();
  }

  public createFreshState(): CampaignState {
    return {
      turn: 1,
      dayNumber: 11,
      timeIndex: 0,
      currentNodeId: mapaJson.startNodeId,
      selectedNodeId: mapaJson.startNodeId,
      visitedNodes: [mapaJson.startNodeId],
      volanteNodeIds: ['estrada_apodi', 'entradas_mossoro'],
      water: 82,
      ammo: 68,
      morale: 85,
      alert: 25,
      flags: {},
      ambushPrepared: false,
      band: BAND_DEFS.map((m) => ({ ...m, hp: m.maxHp, alive: true })),
      logs: [
        '11 de Junho de 1927 — O bando de Lampião acampa na fronteira CE/RN pronto para marchar sobre Mossoró.'
      ]
    };
  }

  public startNewCampaign(): void {
    this.state = this.createFreshState();
    this.render();
    this.triggerEventById('intro_marcha');
  }

  private bindStaticButtons(): void {
    const backBtn = document.getElementById('btn-back-title');
    if (backBtn) {
      backBtn.addEventListener('click', () => this.onBackToTitle());
    }
  }

  private getNode(id: string): MapNodeDef {
    return MAP_NODES.find((n) => n.id === id) ?? MAP_NODES[0];
  }

  private addLog(msg: string): void {
    this.state.logs.unshift(`T${this.state.turn}: ${msg}`);
    if (this.state.logs.length > 24) this.state.logs.pop();
  }

  private getCurrentObjectiveText(): string {
    if (this.state.flags.campanha_finalizada) {
      return 'Capítulo I concluído! Explore livremente ou reinicie para testar outras rotas.';
    }
    if (this.state.flags.mossoro_concluido) {
      return 'Retirada: Alcance a Passagem da Serra (norte) para escapar do cerco!';
    }
    if (this.state.flags.carta_enviada) {
      return 'Ultimato recusado! Avance até Mossoró (Igreja de São Vicente) para o combate de 13 de Junho.';
    }
    return 'Objetivo: Chegue à Fazenda São Sebastião para enviar a carta dos 400 contos a Mossoró.';
  }

  private advanceTurn(waterCost: number): void {
    this.state.turn += 1;
    this.state.timeIndex = (this.state.timeIndex + 1) % 3;
    if (this.state.timeIndex === 0) {
      this.state.dayNumber += 1;
    }
    this.state.water = Math.max(0, Math.min(100, this.state.water - waterCost));
    if (this.state.water <= 10) {
      this.state.morale = Math.max(15, this.state.morale - 8);
      this.addLog('A seca aperta! Falta água nos cantis — fôlego reduzido em combate.');
    }
    this.moveVolantePatrols();
  }

  private moveVolantePatrols(): void {
    // Volantes patrol along connected roads, occasionally tracking high alert
    const updated: string[] = [];
    for (const vid of this.state.volanteNodeIds) {
      const node = this.getNode(vid);
      const candidates = node.neighbors.filter((nid) => nid !== 'coito_limoeiro' && nid !== 'mossoro_sao_vicente');
      if (candidates.length === 0) {
        updated.push(vid);
        continue;
      }
      // If alert is high, bias toward moving closer to player's current node
      const curNode = this.getNode(this.state.currentNodeId);
      candidates.sort((a, b) => {
        const na = this.getNode(a);
        const nb = this.getNode(b);
        const da = Math.hypot(na.x - curNode.x, na.y - curNode.y);
        const db = Math.hypot(nb.x - curNode.x, nb.y - curNode.y);
        return this.state.alert >= 45 ? da - db : Math.random() - 0.5;
      });
      updated.push(candidates[0]);
    }
    this.state.volanteNodeIds = Array.from(new Set(updated));
  }

  private marchToNode(targetId: string): void {
    const current = this.getNode(this.state.currentNodeId);
    if (!current.neighbors.includes(targetId)) return;

    const target = this.getNode(targetId);
    this.state.currentNodeId = targetId;
    this.state.selectedNodeId = targetId;
    if (!this.state.visitedNodes.includes(targetId)) {
      this.state.visitedNodes.push(targetId);
    }

    const isNight = this.state.timeIndex === 2;
    this.advanceTurn(isNight ? 12 : 9);
    this.state.alert = Math.max(0, Math.min(100, this.state.alert + (isNight ? -4 : 6)));
    this.addLog(`O bando marchou para ${target.name}.`);

    this.render();

    // 1. Check milestone narrative events first
    if (targetId === 'fazenda_sao_sebastiao' && !this.state.flags.carta_enviada) {
      this.triggerEventById('carta_400_contos');
      return;
    }
    if (targetId === 'acude_barra' && !this.state.flags.coiteiro_visitado) {
      this.triggerEventById('encontro_coiteiro');
      return;
    }
    if (targetId === 'mossoro_sao_vicente' && !this.state.flags.mossoro_concluido) {
      this.triggerEventById('batalha_mossoro_intro');
      return;
    }
    if (targetId === 'retirada_serra' && this.state.flags.mossoro_concluido && !this.state.flags.campanha_finalizada) {
      this.triggerEventById('epilogo_capitulo1');
      return;
    }

    // 2. Check Volante patrol encounter -> Launch Caatinga FPS!
    if (this.state.volanteNodeIds.includes(targetId)) {
      this.addLog(`Encontro com patrulha em ${target.name}! Preparar armas!`);
      this.startBattleForNode(target, false);
    }
  }

  private startBattleForNode(node: MapNodeDef, isMossoroClimax: boolean): void {
    const tod: TimeOfDay = isMossoroClimax ? 'tempestade' : TIME_MAP[this.state.timeIndex];
    const enemyCount = isMossoroClimax
      ? this.state.flags.reconhecimento_mossoro
        ? 8
        : 10
      : Math.min(6, 3 + node.danger);

    const config: BattleConfig = {
      arena: isMossoroClimax ? 'mossoro' : node.arena,
      timeOfDay: tod,
      title: isMossoroClimax
        ? '13 de Junho de 1927 — A Resistência em Mossoró'
        : `Confronto em ${node.name}`,
      objective: isMossoroClimax
        ? 'Enfrente as trincheiras e o atirador da torre de São Vicente (ou pressione [G] para retirada tática).'
        : 'Derrote a patrulha na Caatinga ou rompa o cerco com [G].',
      waterLevel: this.state.water,
      ammoPool: this.state.ammo,
      ambushAdvantage: this.state.ambushPrepared,
      enemyCount,
      isMossoroClimax,
      allies: this.state.band.map((b) => ({ ...b }))
    };

    this.state.ambushPrepared = false;
    this.onLaunchBattle(config);
  }

  public applyBattleResult(result: BattleResult): void {
    // Sync ammo & band HP back to strategy layer
    this.state.ammo = Math.max(8, this.state.ammo - result.ammoUsed + result.ammoLooted);

    for (const member of this.state.band) {
      if (member.isPlayer) {
        member.hp = result.playerHpRemaining;
      } else if (result.allyHpMap[member.id]) {
        member.hp = result.allyHpMap[member.id].hp;
        member.alive = result.allyHpMap[member.id].alive;
      }
    }

    if (result.outcome === 'victory') {
      this.state.morale = Math.min(100, this.state.morale + 10);
      this.state.alert = Math.min(100, this.state.alert + 12);
      // Clear volante from current node
      this.state.volanteNodeIds = this.state.volanteNodeIds.filter((id) => id !== this.state.currentNodeId);
      this.addLog(
        `Vitória no tiroteio! ${result.enemiesDefeated} adversários abatidos, +${result.ammoLooted} cartuchos saqueados.`
      );
    } else if (result.outcome === 'retreat') {
      this.state.morale = Math.max(15, this.state.morale - 6);
      this.addLog('O bando executou retirada tática para poupar munição e homens.');
    } else {
      this.state.morale = Math.max(10, this.state.morale - 16);
      this.addLog('Lampião foi ferido no tiroteio e recuou com ajuda do bando.');
    }

    this.advanceTurn(6);
    this.render();

    if (result.isMossoroClimax && !this.state.flags.mossoro_concluido) {
      this.triggerEventById('pos_mossoro_retirada');
    }
  }

  private triggerEventById(eventId: string): void {
    const ev = STORY_EVENTS.find((e) => e.id === eventId);
    if (!ev) return;

    const modal = document.getElementById('modal-event');
    const dateEl = document.getElementById('event-date');
    const titleEl = document.getElementById('event-title');
    const portraitEl = document.getElementById('event-portrait') as HTMLImageElement | null;
    const speakerEl = document.getElementById('event-speaker');
    const bodyEl = document.getElementById('event-body');
    const quoteEl = document.getElementById('event-quote');
    const choicesEl = document.getElementById('event-choices');

    if (!modal || !choicesEl) return;

    if (dateEl) dateEl.textContent = ev.date;
    if (titleEl) titleEl.textContent = ev.title;
    if (portraitEl) portraitEl.src = getPortraitUrl(ev.portrait);
    if (speakerEl) speakerEl.textContent = ev.speaker;
    if (bodyEl) bodyEl.textContent = ev.body;
    if (quoteEl) {
      if (ev.quote) {
        quoteEl.textContent = ev.quote;
        quoteEl.classList.remove('hidden');
      } else {
        quoteEl.classList.add('hidden');
      }
    }

    choicesEl.innerHTML = '';
    for (const ch of ev.choices) {
      const btn = document.createElement('button');
      btn.className = 'btn-cordel primary';
      btn.textContent = ch.label;
      btn.addEventListener('click', () => {
        modal.classList.add('hidden');
        this.applyEventEffects(ch.effects, ch.log);
      });
      choicesEl.appendChild(btn);
    }

    modal.classList.remove('hidden');
  }

  private applyEventEffects(effects: StoryEventDef['choices'][0]['effects'], logText: string): void {
    if (effects.water) this.state.water = Math.max(0, Math.min(100, this.state.water + effects.water));
    if (effects.ammo) this.state.ammo = Math.max(0, this.state.ammo + effects.ammo);
    if (effects.morale) this.state.morale = Math.max(0, Math.min(100, this.state.morale + effects.morale));
    if (effects.alert) this.state.alert = Math.max(0, Math.min(100, this.state.alert + effects.alert));
    if (effects.flag) this.state.flags[effects.flag] = true;
    if (effects.flag2) this.state.flags[effects.flag2] = true;

    this.addLog(logText);
    this.render();

    if (effects.startBattle === 'mossoro') {
      const mossoroNode = this.getNode('mossoro_sao_vicente');
      this.startBattleForNode(mossoroNode, true);
    }
  }

  // --- UI & SVG Sertão Map Rendering ---
  public render(): void {
    const turnInfo = document.getElementById('hud-turn-info');
    const waterEl = document.getElementById('res-water');
    const ammoEl = document.getElementById('res-ammo');
    const moraleEl = document.getElementById('res-morale');
    const alertEl = document.getElementById('res-alert');
    const objEl = document.getElementById('map-objective-text');

    if (turnInfo) {
      turnInfo.textContent = `Turno ${this.state.turn} • ${TIME_LABELS[this.state.timeIndex]} • ${this.state.dayNumber} de Junho`;
    }
    if (waterEl) waterEl.textContent = `${Math.round(this.state.water)}%`;
    if (ammoEl) ammoEl.textContent = `${this.state.ammo}`;
    if (moraleEl) moraleEl.textContent = `${Math.round(this.state.morale)}%`;
    if (alertEl) alertEl.textContent = `${Math.round(this.state.alert)}%`;
    if (objEl) objEl.textContent = this.getCurrentObjectiveText();

    this.renderSvgMap();
    this.renderSelectedNodePanel();
    this.renderRoster();
    this.renderLogs();
  }

  private renderSvgMap(): void {
    const svg = document.getElementById('sertao-map-svg');
    if (!svg) return;

    const current = this.getNode(this.state.currentNodeId);
    const parts: string[] = [];

    // Decorative woodcut border & Sertão geography (Rio Mossoró + Serra + Compass)
    parts.push(`
      <defs>
        <pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="12" stroke="#5e462d" stroke-width="0.7" opacity="0.14"/>
        </pattern>
      </defs>
      <rect x="0" y="0" width="920" height="500" fill="url(#hatch)"/>
      <!-- Rio Apodi-Mossoró curving path -->
      <path d="M 760 20 Q 740 130 795 215 T 730 470" fill="none" stroke="#6f8780" stroke-width="11" opacity="0.35"/>
      <path d="M 760 20 Q 740 130 795 215 T 730 470" fill="none" stroke="#3a4f49" stroke-width="2" stroke-dasharray="10 6" opacity="0.45"/>
      <!-- Regional Labels -->
      <text x="54" y="455" font-family="Cinzel, serif" font-size="14" fill="#5e462d" opacity="0.7">FRONTEIRA CEARÁ</text>
      <text x="690" y="455" font-family="Cinzel, serif" font-size="14" fill="#5e462d" opacity="0.7">RIO GRANDE DO NORTE</text>
      <text x="720" y="48" font-family="Crimson Pro, serif" font-style="italic" font-size="13" fill="#3a4f49" opacity="0.8">Rio Apodi-Mossoró</text>
      <!-- Compass Rose -->
      <g transform="translate(855, 72)" opacity="0.65">
        <circle cx="0" cy="0" r="24" fill="none" stroke="#1e150e" stroke-width="1.5"/>
        <polygon points="0,-22 5,-4 0,-8 -5,-4" fill="#9c381f"/>
        <polygon points="0,22 5,4 0,8 -5,4" fill="#1e150e"/>
        <polygon points="22,0 4,5 8,0 4,-5" fill="#1e150e"/>
        <polygon points="-22,0 -4,5 -8,0 -4,-5" fill="#1e150e"/>
        <text x="-4" y="-27" font-family="Cinzel, serif" font-size="11" font-weight="700" fill="#1e150e">N</text>
      </g>
    `);

    // Draw dirt trails between connected nodes
    const drawnEdges = new Set<string>();
    for (const node of MAP_NODES) {
      for (const nid of node.neighbors) {
        const key = [node.id, nid].sort().join('--');
        if (drawnEdges.has(key)) continue;
        drawnEdges.add(key);
        const other = this.getNode(nid);
        const isAdjacent =
          (node.id === current.id && current.neighbors.includes(nid)) ||
          (nid === current.id && current.neighbors.includes(node.id));
        parts.push(`
          <line x1="${node.x}" y1="${node.y}" x2="${other.x}" y2="${other.y}"
            stroke="${isAdjacent ? '#9c381f' : '#3d2a1a'}"
            stroke-width="${isAdjacent ? 3.5 : 2.2}"
            stroke-dasharray="${isAdjacent ? '8 5' : '5 6'}"
            opacity="${isAdjacent ? 0.92 : 0.45}"/>
        `);
      }
    }

    // Draw location nodes
    for (const node of MAP_NODES) {
      const isCurrent = node.id === this.state.currentNodeId;
      const isSelected = node.id === this.state.selectedNodeId;
      const isReachable = current.neighbors.includes(node.id);
      const isVisited = this.state.visitedNodes.includes(node.id);
      const hasVolante = this.state.volanteNodeIds.includes(node.id);
      const isTarget =
        (!this.state.flags.carta_enviada && node.id === 'fazenda_sao_sebastiao') ||
        (this.state.flags.carta_enviada && !this.state.flags.mossoro_concluido && node.id === 'mossoro_sao_vicente') ||
        (this.state.flags.mossoro_concluido && !this.state.flags.campanha_finalizada && node.id === 'retirada_serra');

      const fill = isCurrent
        ? '#9c381f'
        : isTarget
          ? '#c99438'
          : isVisited
            ? '#8f7b5b'
            : '#e6d3aa';
      const r = node.type === 'climax' ? 20 : 15;

      parts.push(`
        <g class="map-node" data-node-id="${node.id}" style="cursor:pointer;">
          ${
            isSelected || isReachable
              ? `<circle cx="${node.x}" cy="${node.y}" r="${r + 7}" fill="none" stroke="${
                  isSelected ? '#1e150e' : '#9c381f'
                }" stroke-width="${isSelected ? 2.5 : 2}" stroke-dasharray="4 3" opacity="0.85"/>`
              : ''
          }
          <circle cx="${node.x}" cy="${node.y}" r="${r}" fill="${fill}" stroke="#1e150e" stroke-width="3"/>
          ${
            isCurrent
              ? `<text x="${node.x}" y="${node.y + 5}" text-anchor="middle" font-size="14" fill="#f0e2c2" font-weight="bold">★</text>`
              : node.type === 'climax'
                ? `<text x="${node.x}" y="${node.y + 5}" text-anchor="middle" font-size="14" fill="#1e150e" font-weight="bold">✝</text>`
                : ''
          }
          ${
            hasVolante
              ? `<circle cx="${node.x + r}" cy="${node.y - r + 2}" r="8" fill="#3b5333" stroke="#1e150e" stroke-width="2"/>
                 <text x="${node.x + r}" y="${node.y - r + 6}" text-anchor="middle" font-size="10" fill="#f0e2c2">⚑</text>`
              : ''
          }
          <rect x="${node.x - Math.max(92, node.name.length * 3.8 + 14)}" y="${node.y + r + 6}" width="${Math.max(184, node.name.length * 7.6 + 28)}" height="21" rx="2" fill="#f0e2c2" stroke="#1e150e" stroke-width="1.2" opacity="0.94"/>
          <text x="${node.x}" y="${node.y + r + 20}" text-anchor="middle" font-family="Cinzel, serif" font-size="10.2" font-weight="700" fill="#1e150e">${node.name}</text>
        </g>
      `);
    }

    svg.innerHTML = parts.join('');
    svg.querySelectorAll('.map-node').forEach((el) => {
      el.addEventListener('click', () => {
        const nid = el.getAttribute('data-node-id');
        if (nid) {
          this.state.selectedNodeId = nid;
          this.render();
        }
      });
    });
  }

  private renderSelectedNodePanel(): void {
    const node = this.getNode(this.state.selectedNodeId);
    const current = this.getNode(this.state.currentNodeId);
    const isHere = node.id === current.id;
    const isNeighbor = current.neighbors.includes(node.id);
    const hasVolante = this.state.volanteNodeIds.includes(node.id);

    const titleEl = document.getElementById('selected-node-title');
    const descEl = document.getElementById('selected-node-desc');
    const tagsEl = document.getElementById('selected-node-tags');
    const actionsEl = document.getElementById('node-actions');

    if (titleEl) titleEl.textContent = node.name;
    if (descEl) descEl.textContent = node.description;

    if (tagsEl) {
      const tags: string[] = [];
      tags.push(`<span class="node-tag">Cenário: ${node.arena === 'mossoro' ? 'Mossoró (Urbano)' : 'Caatinga'}</span>`);
      if (node.waterAvailable) tags.push('<span class="node-tag">💧 Água Disponível</span>');
      if (node.coiteiro) tags.push('<span class="node-tag">🤝 Coiteiro</span>');
      if (hasVolante) tags.push('<span class="node-tag danger">⚑ Patrulha Presente</span>');
      if (this.state.ambushPrepared && isHere) tags.push('<span class="node-tag">★ Emboscada Pronta</span>');
      tagsEl.innerHTML = tags.join('');
    }

    if (!actionsEl) return;
    actionsEl.innerHTML = '';

    const addBtn = (label: string, cls: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.className = `btn-cordel ${cls}`;
      b.textContent = label;
      b.addEventListener('click', onClick);
      actionsEl.appendChild(b);
    };

    if (isNeighbor) {
      addBtn(
        `Marchar para ${node.name} (1 Turno)`,
        'primary',
        () => this.marchToNode(node.id)
      );
    }

    if (isHere) {
      if (node.waterAvailable) {
        addBtn('Encher Cantis e Descansar (+28 Água, +15 Saúde)', '', () => {
          this.state.water = Math.min(100, this.state.water + 28);
          for (const m of this.state.band) {
            if (m.alive) m.hp = Math.min(m.maxHp, m.hp + 15);
          }
          this.state.alert = Math.max(0, this.state.alert - 8);
          this.advanceTurn(0);
          this.addLog(`O bando descansou e reabasteceu os cantis em ${node.name}.`);
          this.render();
        });
      }

      if (!this.state.ambushPrepared && node.arena === 'caatinga') {
        addBtn('Preparar Emboscada nos Lajedos (Vantagem FPS)', '', () => {
          this.state.ambushPrepared = true;
          this.advanceTurn(5);
          this.addLog('Bando posicionado nos lajedos altos! Próximo combate na Caatinga terá vantagem de emboscada.');
          this.render();
        });
      }

      addBtn(
        node.id === 'mossoro_sao_vicente'
          ? 'Atacar Trincheiras de Mossoró (FPS)'
          : 'Patrulhar / Enfrentar Volante neste Local (FPS)',
        'accent',
        () => this.startBattleForNode(node, node.id === 'mossoro_sao_vicente')
      );
    } else if (!isNeighbor) {
      const hint = document.createElement('p');
      hint.className = 'node-desc';
      hint.textContent = 'Selecione um local ligado por trilha vermelha ao bando para marchar.';
      actionsEl.appendChild(hint);
    }
  }

  private renderRoster(): void {
    const list = document.getElementById('band-roster-list');
    if (!list) return;
    list.innerHTML = this.state.band
      .map(
        (m) => `
        <div class="roster-row ${m.alive ? '' : 'down'}">
          <span><strong>${m.name.split(' (')[0]}</strong> <small>• ${m.role.split(' • ')[0]}</small></span>
          <span class="roster-hp">${m.alive ? `${m.hp}/${m.maxHp}` : 'BAIXA'}</span>
        </div>
      `
      )
      .join('');
  }

  private renderLogs(): void {
    const el = document.getElementById('campaign-log');
    if (!el) return;
    el.innerHTML = this.state.logs
      .map((entry) => `<div class="log-entry">${entry}</div>`)
      .join('');
  }
}
