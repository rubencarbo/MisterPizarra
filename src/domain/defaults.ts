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

export const CATEGORIES = ['Prebenjamín', 'Benjamín', 'Alevín', 'Infantil', 'Cadete', 'Juvenil', 'Amateur'];

export const DEFAULT_EXERCISE_CATEGORIES = [
  'Calentamiento',
  'Activación',
  'Técnica individual',
  'Pases y combinaciones',
  'Posesión',
  'Conservación',
  'Regate y duelos',
  'Finalización',
  'Defensa',
  'Transiciones',
  'Estrategia',
  'Táctica',
  'Partidos reducidos',
  'Porteros',
  'Preparación física',
  'Varios',
];

export const DEFAULT_ABSENCE_REASONS = [
  'Lesión',
  'Enfermedad',
  'Trabajo',
  'Estudios',
  'Motivos personales',
  'Desconocido',
  'Otro',
];

export const DEFAULT_POSITIONS: PositionDef[] = [
  { id: 'gk', label: 'Portero', short: 'POR', line: 'gk', roles: ['Portero clásico', 'Portero líbero', 'Buen juego de pies'] },
  { id: 'rb', label: 'Lateral derecho', short: 'LD', line: 'def', roles: ['Defensivo', 'Ofensivo', 'Carrilero', 'Lateral por dentro'] },
  { id: 'cb', label: 'Defensa central', short: 'DFC', line: 'def', roles: ['Marcador', 'Constructor', 'Corrector'] },
  { id: 'lb', label: 'Lateral izquierdo', short: 'LI', line: 'def', roles: ['Defensivo', 'Ofensivo', 'Carrilero', 'Lateral por dentro'] },
  { id: 'dm', label: 'Mediocentro defensivo', short: 'MCD', line: 'mid', roles: ['Pivote', 'Recuperador', 'Organizador'] },
  { id: 'cm', label: 'Mediocentro', short: 'MC', line: 'mid', roles: ['Organizador', 'Recuperador', 'Llegador', 'Box to box'] },
  { id: 'am', label: 'Mediapunta', short: 'MP', line: 'mid', roles: ['Enganche', 'Segundo delantero', 'Llegador'] },
  { id: 'rm', label: 'Interior / volante derecho', short: 'MD', line: 'mid', roles: ['Interior', 'Volante', 'Extremo por dentro'] },
  { id: 'lm', label: 'Interior / volante izquierdo', short: 'MI', line: 'mid', roles: ['Interior', 'Volante', 'Extremo por dentro'] },
  { id: 'rw', label: 'Extremo derecho', short: 'ED', line: 'att', roles: ['Extremo abierto', 'Extremo a pierna cambiada', 'Desequilibrante'] },
  { id: 'lw', label: 'Extremo izquierdo', short: 'EI', line: 'att', roles: ['Extremo abierto', 'Extremo a pierna cambiada', 'Desequilibrante'] },
  { id: 'st', label: 'Delantero centro', short: 'DC', line: 'att', roles: ['Referencia', 'Delantero móvil', 'Falso nueve', 'Rematador'] },
];

export const LINE_LABELS: Record<PositionDef['line'], string> = {
  gk: 'Porteros',
  def: 'Defensas',
  mid: 'Centrocampistas',
  att: 'Delanteros',
};

export const FOOT_LABELS: Record<Foot, string> = {
  right: 'Diestro',
  left: 'Zurdo',
  both: 'Ambidiestro',
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  training: 'Entrenamiento',
  match: 'Partido',
  tournament: 'Torneo',
  meeting: 'Reunión',
  special: 'Actividad especial',
  custom: 'Otro',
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
  scheduled: 'Programado',
  confirmed: 'Confirmado',
  modified: 'Modificado',
  cancelled: 'Cancelado / suspendido',
  finished: 'Finalizado',
};

export const TRAINING_STATUS_LABELS: Record<TrainingStatus, string> = {
  planned: 'Planificada',
  done: 'Realizada',
  partial: 'Realizada parcialmente',
  cancelled: 'Cancelada',
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  available: 'Disponible',
  unavailable: 'No disponible',
  pending: 'Pendiente',
  doubt: 'Duda',
};

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: 'Asiste',
  absent: 'Falta',
  late: 'Retraso',
  injured: 'Lesión / indispuesto',
  justified: 'Justificada',
  pending: 'Pendiente',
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
  newSession: 'Nueva sesión',
  library: 'Biblioteca de ejercicios',
  board: 'Pizarra táctica',
  attendance: 'Asistencia',
  calendar: 'Calendario',
  roster: 'Plantilla',
  weeklyPlan: 'Plan semanal (PDF)',
  stats: 'Estadísticas',
};

export const STAFF_ROLES = [
  'Entrenador principal',
  'Segundo entrenador',
  'Preparador físico',
  'Entrenador de porteros',
  'Delegado',
  'Colaborador / observador',
];

export const PERMISSION_LABELS: Record<keyof StaffPermissions, string> = {
  viewCalendar: 'Consultar calendario',
  editEvents: 'Crear o modificar eventos',
  viewPlayers: 'Consultar jugadores',
  editPlayers: 'Modificar fichas',
  manageAttendance: 'Gestionar asistencia',
  manageCallups: 'Gestionar convocatorias',
  editSessions: 'Crear o modificar sesiones',
  editExercises: 'Crear o modificar ejercicios',
  editTactics: 'Consultar y editar tácticas',
  viewStats: 'Consultar estadísticas e informes',
  manageSettings: 'Gestionar configuración y usuarios',
};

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
  if (role === 'Entrenador principal') return all;
  if (role === 'Colaborador / observador') {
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
  return { ...all, manageSettings: false, editPlayers: role === 'Segundo entrenador' };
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
  { key: 'description', label: 'Descripción breve', level: 'basic', multiline: true },
  { key: 'objectives', label: 'Objetivos', level: 'intermediate', multiline: true },
  { key: 'players', label: 'Participantes', level: 'intermediate' },
  { key: 'space', label: 'Espacio y dimensiones', level: 'intermediate' },
  { key: 'material', label: 'Material', level: 'intermediate' },
  { key: 'organization', label: 'Organización inicial', level: 'intermediate', multiline: true },
  { key: 'development', label: 'Desarrollo', level: 'intermediate', multiline: true },
  { key: 'rules', label: 'Reglas y condicionantes', level: 'advanced', multiline: true },
  { key: 'coachingPoints', label: 'Puntos de intervención del entrenador', level: 'advanced', multiline: true },
  { key: 'easier', label: 'Variantes de menor dificultad', level: 'advanced', multiline: true },
  { key: 'harder', label: 'Variantes de mayor dificultad', level: 'advanced', multiline: true },
  { key: 'notes', label: 'Observaciones', level: 'advanced', multiline: true },
  { key: 'videoUrl', label: 'Vídeo de referencia propio (enlace)', level: 'advanced' },
];

export const COMPLEXITY_LABELS = {
  basic: 'Básica',
  intermediate: 'Intermedia',
  advanced: 'Avanzada',
} as const;

export const COMPLEXITY_RANK = { basic: 0, intermediate: 1, advanced: 2 } as const;
