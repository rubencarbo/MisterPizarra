/**
 * Datos de una pizarra que se pueden leer del propio dibujo: cuántos
 * jugadores hay de cada equipo, qué espacio se usa y qué material. Sirven
 * para rellenar solos los campos de la ficha de un ejercicio o una jugada:
 * el entrenador no tiene que escribir lo que ya ha dibujado.
 */
import type { BoardDoc, EquipmentKind, PlayerObj, TeamSide, ZoneObj } from './model';
import { VIEW_LABELS } from './geometry';
import { msg, t, tn } from '../i18n';

export interface BoardFacts {
  /** Jugadores de cada equipo (porteros incluidos). */
  teams: Record<TeamSide, number>;
  /** Porteros de cada equipo. */
  keepers: Record<TeamSide, number>;
  /** Total de jugadores dibujados. */
  total: number;
  /** «4 vs 2», «4 vs 2 + 1 comodín», «8 jugadores»… (vacío si no hay nadie). */
  players: string;
  /** «20 × 15 m» si hay una zona marcada; si no, la parte del campo que se ve. */
  space: string;
  /** «1 balón, 4 conos»… (vacío si no hay material). */
  material: string;
}

const EQUIPMENT: Record<EquipmentKind, [string, string]> = {
  cone: [msg('{n} cono'), msg('{n} conos')],
  pole: [msg('{n} pica'), msg('{n} picas')],
  hoop: [msg('{n} aro'), msg('{n} aros')],
  goal: [msg('{n} portería'), msg('{n} porterías')],
  minigoal: [msg('{n} miniportería'), msg('{n} miniporterías')],
  flag: [msg('{n} banderín'), msg('{n} banderines')],
  ladder: [msg('{n} escalera'), msg('{n} escaleras')],
  mannequin: [msg('{n} maniquí'), msg('{n} maniquíes')],
  hurdle: [msg('{n} valla'), msg('{n} vallas')],
};

const round = (x: number) => Math.round(x);

export function boardFacts(doc: BoardDoc): BoardFacts {
  const teams: Record<TeamSide, number> = { A: 0, B: 0, C: 0 };
  const keepers: Record<TeamSide, number> = { A: 0, B: 0, C: 0 };
  const eq = new Map<EquipmentKind, number>();
  let balls = 0;
  let zone: ZoneObj | null = null;
  for (const o of doc.objects) {
    if (o.hidden) continue;
    if (o.type === 'player') {
      const p = o as PlayerObj;
      teams[p.team]++;
      if (p.goalkeeper) keepers[p.team]++;
    } else if (o.type === 'ball') balls++;
    else if (o.type === 'equipment') eq.set(o.kind, (eq.get(o.kind) ?? 0) + 1);
    else if (o.type === 'zone' && (!zone || o.w * o.h > zone.w * zone.h)) zone = o;
  }
  const total = teams.A + teams.B + teams.C;

  let players = '';
  const withKeeper = (side: TeamSide) => (keepers[side] ? t('{n} (con portero)', { n: teams[side] }) : String(teams[side]));
  if (teams.A && teams.B) players = t('{a} vs {b}', { a: withKeeper('A'), b: withKeeper('B') });
  else if (teams.A || teams.B) players = tn(teams.A || teams.B, '{n} jugador', '{n} jugadores');
  if (teams.C) players = (players ? players + ' + ' : '') + tn(teams.C, '{n} comodín', '{n} comodines');

  const space = zone ? t('{w} × {h} m', { w: round(zone.w), h: round(zone.h) }) : t(VIEW_LABELS[doc.pitch.view]);

  const parts: string[] = [];
  if (balls) parts.push(tn(balls, '{n} balón', '{n} balones'));
  for (const [kind, n] of eq) parts.push(tn(n, ...EQUIPMENT[kind]));
  return { teams, keepers, total, players, space, material: parts.join(', ') };
}
