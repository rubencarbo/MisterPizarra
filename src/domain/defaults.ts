import type {
  AttendanceStatus,
  AvailabilityStatus,
  EventType,
  MatchStatus,
  PositionDef,
  StaffPermissions,
  TeamSettings,
  TrainingStatus,
  ShortcutKey,
  Foot,
} from './types';
import { t } from '../i18n';
import { CA } from '../i18n/ca';

export const CATEGORIES = [t('Prebenjamín'), t('Benjamín'), t('Alevín'), t('Infantil'), t('Cadete'), t('Juvenil'), t('Amateur')];

export const DEFAULT_EXERCISE_CATEGORIES = [
  t('Calentamiento'),
  t('Activación'),
  t('Técnica individual'),
  t('Pases y combinaciones'),
  t('Posesión'),
  t('Conservación'),
  t('Regate y duelos'),
  t('Finalización'),
  t('Defensa'),
  t('Transiciones'),
  t('Estrategia'),
  t('Táctica'),
  t('Partidos reducidos'),
  t('Porteros'),
  t('Preparación física'),
  t('Varios'),
];

export const DEFAULT_ABSENCE_REASONS = [
  t('Lesión'),
  t('Enfermedad'),
  t('Trabajo'),
  t('Estudios'),
  t('Motivos personales'),
  t('Desconocido'),
  t('Otro'),
];

export const DEFAULT_POSITIONS: PositionDef[] = [
  { id: 'gk', label: t('Portero'), short: t('POR'), line: 'gk', roles: [t('Portero clásico'), t('Portero líbero'), t('Buen juego de pies')] },
  { id: 'rb', label: t('Lateral derecho'), short: t('LD'), line: 'def', roles: [t('Defensivo'), t('Ofensivo'), t('Carrilero'), t('Lateral por dentro')] },
  { id: 'cb', label: t('Defensa central'), short: t('DFC'), line: 'def', roles: [t('Marcador'), t('Constructor'), t('Corrector')] },
  { id: 'lb', label: t('Lateral izquierdo'), short: t('LI'), line: 'def', roles: [t('Defensivo'), t('Ofensivo'), t('Carrilero'), t('Lateral por dentro')] },
  { id: 'dm', label: t('Mediocentro defensivo'), short: t('MCD'), line: 'mid', roles: [t('Pivote'), t('Recuperador'), t('Organizador')] },
  { id: 'cm', label: t('Mediocentro'), short: t('MC'), line: 'mid', roles: [t('Organizador'), t('Recuperador'), t('Llegador'), t('Box to box')] },
  { id: 'am', label: t('Mediapunta'), short: t('MP'), line: 'mid', roles: [t('Enganche'), t('Segundo delantero'), t('Llegador')] },
  { id: 'rm', label: t('Interior / volante derecho'), short: t('MD'), line: 'mid', roles: [t('Interior'), t('Volante'), t('Extremo por dentro')] },
  { id: 'lm', label: t('Interior / volante izquierdo'), short: t('MI'), line: 'mid', roles: [t('Interior'), t('Volante'), t('Extremo por dentro')] },
  { id: 'rw', label: t('Extremo derecho'), short: t('ED'), line: 'att', roles: [t('Extremo abierto'), t('Extremo a pierna cambiada'), t('Desequilibrante')] },
  { id: 'lw', label: t('Extremo izquierdo'), short: t('EI'), line: 'att', roles: [t('Extremo abierto'), t('Extremo a pierna cambiada'), t('Desequilibrante')] },
  { id: 'st', label: t('Delantero centro'), short: t('DC'), line: 'att', roles: [t('Referencia'), t('Delantero móvil'), t('Falso nueve'), t('Rematador')] },
];

export const LINE_LABELS: Record<PositionDef['line'], string> = {
  gk: t('Porteros'),
  def: t('Defensas'),
  mid: t('Centrocampistas'),
  att: t('Delanteros'),
};

export const FOOT_LABELS: Record<Foot, string> = {
  right: t('Diestro'),
  left: t('Zurdo'),
  both: t('Ambidiestro'),
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  training: t('Entrenamiento'),
  match: t('Partido'),
  tournament: t('Torneo'),
  meeting: t('Reunión'),
  special: t('Actividad especial'),
  custom: t('Otro'),
};

export const EVENT_TYPE_ICON: Record<EventType, string> = {
  training: 'cone',
  match: 'ball',
  tournament: 'trophy',
  meeting: 'users',
  special: 'star',
  custom: 'dot',
};

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  scheduled: t('Programado'),
  confirmed: t('Confirmado'),
  modified: t('Modificado'),
  cancelled: t('Cancelado / suspendido'),
  finished: t('Finalizado'),
};

export const TRAINING_STATUS_LABELS: Record<TrainingStatus, string> = {
  planned: t('Planificada'),
  done: t('Realizada'),
  partial: t('Realizada parcialmente'),
  cancelled: t('Cancelada'),
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  available: t('Disponible'),
  unavailable: t('No disponible'),
  pending: t('Pendiente'),
  doubt: t('Duda'),
};

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: t('Asiste'),
  absent: t('Falta'),
  late: t('Retraso'),
  injured: t('Lesión / indispuesto'),
  justified: t('Justificada'),
  pending: t('Pendiente'),
};

/** Letra corta para mostrar estados sin depender solo del color. */
export const ATTENDANCE_SHORT: Record<AttendanceStatus, string> = {
  present: '✓',
  absent: '✗',
  late: 'R',
  injured: 'L',
  justified: 'J',
  pending: '?',
};

export const AVAILABILITY_SHORT: Record<AvailabilityStatus, string> = {
  available: '✓',
  unavailable: '✗',
  pending: '?',
  doubt: '~',
};

export const SHORTCUT_LABELS: Record<ShortcutKey, string> = {
  newSession: t('Nueva sesión'),
  library: t('Biblioteca de ejercicios'),
  board: t('Pizarra táctica'),
  attendance: t('Asistencia'),
  calendar: t('Calendario'),
  roster: t('Plantilla'),
  weeklyPlan: t('Plan semanal (PDF)'),
  stats: t('Estadísticas'),
};

export const STAFF_ROLES = [
  t('Entrenador principal'),
  t('Segundo entrenador'),
  t('Preparador físico'),
  t('Entrenador de porteros'),
  t('Delegado'),
  t('Colaborador / observador'),
];

export const PERMISSION_LABELS: Record<keyof StaffPermissions, string> = {
  viewCalendar: t('Consultar calendario'),
  editEvents: t('Crear o modificar eventos'),
  viewPlayers: t('Consultar jugadores'),
  editPlayers: t('Modificar fichas'),
  manageAttendance: t('Gestionar asistencia'),
  manageCallups: t('Gestionar convocatorias'),
  editSessions: t('Crear o modificar sesiones'),
  editExercises: t('Crear o modificar ejercicios'),
  editTactics: t('Consultar y editar tácticas'),
  viewStats: t('Consultar estadísticas e informes'),
  manageSettings: t('Gestionar configuración y usuarios'),
};

/** Los roles se guardan en el idioma de quien los creó: se comparan en castellano y en catalán. */
const isRole = (role: string, es: string) => role === es || role === CA[es];

export function permissionsFor(role: string): StaffPermissions {
  const all: StaffPermissions = {
    viewCalendar: true,
    editEvents: true,
    viewPlayers: true,
    editPlayers: true,
    manageAttendance: true,
    manageCallups: true,
    editSessions: true,
    editExercises: true,
    editTactics: true,
    viewStats: true,
    manageSettings: true,
  };
  if (isRole(role, 'Entrenador principal')) return all;
  if (isRole(role, 'Colaborador / observador')) {
    return {
      ...all,
      editEvents: false,
      editPlayers: false,
      manageAttendance: false,
      manageCallups: false,
      editSessions: false,
      editExercises: false,
      editTactics: false,
      manageSettings: false,
    };
  }
  return { ...all, manageSettings: false, editPlayers: isRole(role, 'Segundo entrenador') };
}

export function defaultSettings(teamId: string): TeamSettings {
  return {
    teamId,
    modules: {
      attendance: true,
      availability: true,
      callups: true,
      stats: true,
      reports: true,
      observations: true,
      boardAdvanced: true,
    },
    exerciseComplexity: 'basic',
    boardComplexity: 'intermediate',
    shortcuts: ['newSession', 'library', 'board', 'weeklyPlan'],
    exerciseCategories: [...DEFAULT_EXERCISE_CATEGORIES],
    absenceReasons: [...DEFAULT_ABSENCE_REASONS],
    positions: DEFAULT_POSITIONS.map((p) => ({ ...p, roles: [...p.roles] })),
    exerciseExtraFields: [],
    hiddenPlayerFields: [],
  };
}

/** Campos de la ficha de ejercicio agrupados por nivel de complejidad (spec 7.4). */
export const EXERCISE_FIELDS: { key: string; label: string; level: 'basic' | 'intermediate' | 'advanced'; multiline?: boolean }[] = [
  { key: 'description', label: t('Descripción breve'), level: 'basic', multiline: true },
  { key: 'objectives', label: t('Objetivos'), level: 'intermediate', multiline: true },
  { key: 'players', label: t('Participantes'), level: 'intermediate' },
  { key: 'space', label: t('Espacio y dimensiones'), level: 'intermediate' },
  { key: 'material', label: t('Material'), level: 'intermediate' },
  { key: 'organization', label: t('Organización inicial'), level: 'intermediate', multiline: true },
  { key: 'development', label: t('Desarrollo'), level: 'intermediate', multiline: true },
  { key: 'rules', label: t('Reglas y condicionantes'), level: 'advanced', multiline: true },
  { key: 'coachingPoints', label: t('Puntos de intervención del entrenador'), level: 'advanced', multiline: true },
  { key: 'easier', label: t('Variantes de menor dificultad'), level: 'advanced', multiline: true },
  { key: 'harder', label: t('Variantes de mayor dificultad'), level: 'advanced', multiline: true },
  { key: 'notes', label: t('Observaciones'), level: 'advanced', multiline: true },
  { key: 'videoUrl', label: t('Vídeo de referencia propio (enlace)'), level: 'advanced' },
];

export const COMPLEXITY_LABELS = {
  basic: t('Básica'),
  intermediate: t('Intermedia'),
  advanced: t('Avanzada'),
} as const;

export const COMPLEXITY_RANK = { basic: 0, intermediate: 1, advanced: 2 } as const;
