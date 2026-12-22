/**
 * Modelo de datos de la aplicación.
 *
 * Las fechas de calendario se guardan como texto ISO local `YYYY-MM-DD` y las
 * horas como `HH:mm`, para no depender de zonas horarias al mostrar "hoy".
 * Las marcas de tiempo técnicas (creación, modificación) son milisegundos.
 */

export type ID = string;
export type ISODate = string; // YYYY-MM-DD
export type Time = string; // HH:mm

// ---------------------------------------------------------------------------
// Equipo y temporada
// ---------------------------------------------------------------------------

export interface Team {
  id: ID;
  /** Preparado para multi-equipo: varios equipos podrán compartir club. */
  clubName?: string;
  name: string;
  category: string;
  colors: { primary: string; secondary: string };
  crest?: string; // dataURL de la imagen del escudo
  coachName?: string;
  coachContact?: string;
  /**
   * Control de acceso (backend Firebase). Quien crea el equipo es su
   * propietario; el resto del cuerpo técnico entra con una invitación.
   */
  ownerUid?: string;
  memberUids?: string[];
  members?: Record<string, TeamMember>;
  createdAt: number;
  updatedAt: number;
}

/** Cuenta con acceso al equipo y permisos según su función. */
export interface TeamMember {
  name: string;
  role: string;
  email?: string;
  permissions: StaffPermissions;
  /** Ficha del cuerpo técnico vinculada a esta cuenta. */
  staffId?: ID;
  joinedAt: number;
}

/** Invitación para que otro miembro del cuerpo técnico se una al equipo. */
export interface Invite {
  code: string;
  teamId: ID;
  teamName: string;
  role: string;
  permissions: StaffPermissions;
  staffId?: ID;
  createdBy: string;
  createdAt: number;
  expiresAt: number;
}

/** Pauta recurrente de entrenamiento (un día de la semana con horario). */
export interface TrainingSlot {
  id: ID;
  /** 1 = lunes … 7 = domingo (ISO). */
  weekday: number;
  start: Time;
  end: Time;
  venue: string;
  /** Vigencia de la pauta, para cambios "desde esta fecha en adelante". */
  validFrom?: ISODate;
  validUntil?: ISODate;
}

export interface Season {
  id: ID;
  teamId: ID;
  name: string;
  category: string;
  startDate: ISODate;
  endDate: ISODate;
  competitions: string[];
  venues: string[];
  trainingSlots: TrainingSlot[];
  archived?: boolean;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Calendario
// ---------------------------------------------------------------------------

export type EventType = 'training' | 'match' | 'tournament' | 'meeting' | 'special' | 'custom';

export type MatchStatus = 'scheduled' | 'confirmed' | 'modified' | 'cancelled' | 'finished';

export interface MatchInfo {
  opponent: string;
  competition?: string;
  home: boolean;
  status: MatchStatus;
  goalsFor?: number;
  goalsAgainst?: number;
  /** Observaciones posteriores al partido. */
  report?: string;
  /** Alineación o planteamiento previsto (texto libre o sistema). */
  lineupNotes?: string;
  formation?: string;
  /** Recursos tácticos (pizarras) vinculados. */
  boardIds?: ID[];
  /** Datos tal y como llegaron de una importación, para detectar conflictos. */
  importedSnapshot?: Partial<CalendarEvent>;
}

export type TrainingStatus = 'planned' | 'done' | 'partial' | 'cancelled';

export interface EventChange {
  at: number;
  summary: string;
}

export interface CalendarEvent {
  id: ID;
  teamId: ID;
  seasonId: ID;
  type: EventType;
  title: string;
  date: ISODate;
  start?: Time;
  end?: Time;
  venue?: string;
  address?: string;
  notes?: string;
  cancelled?: boolean;
  /** Pauta recurrente de la que procede (entrenamientos generados). */
  seriesId?: ID;
  /** Fecha original dentro de la serie: evita duplicados al regenerar. */
  seriesDate?: ISODate;
  /** Modificado individualmente: la pauta ya no lo actualiza. */
  detached?: boolean;
  /** Eliminado de una serie: se conserva para no volver a generarlo. */
  removed?: boolean;
  match?: MatchInfo;
  trainingStatus?: TrainingStatus;
  coachIds?: ID[];
  history?: EventChange[];
  createdAt: number;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Plantilla y cuerpo técnico
// ---------------------------------------------------------------------------

export type Foot = 'right' | 'left' | 'both';

export interface PlayerPosition {
  positionId: string;
  roles: string[];
}

export interface Player {
  id: ID;
  /** Equipo habitual. La ficha es única: no se duplica al participar en otro equipo. */
  teamId: ID;
  firstName: string;
  lastName: string;
  photo?: string;
  birthDate?: ISODate;
  number?: number;
  foot?: Foot;
  initialCategory?: string;
  currentCategory?: string;
  positions: PlayerPosition[];
  notes?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface StaffPermissions {
  viewCalendar: boolean;
  editEvents: boolean;
  viewPlayers: boolean;
  editPlayers: boolean;
  manageAttendance: boolean;
  manageCallups: boolean;
  editSessions: boolean;
  editExercises: boolean;
  editTactics: boolean;
  viewStats: boolean;
  manageSettings: boolean;
}

export interface StaffMember {
  id: ID;
  teamId: ID;
  name: string;
  role: string;
  email?: string;
  phone?: string;
  isHeadCoach?: boolean;
  permissions: StaffPermissions;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Disponibilidad, convocatorias y asistencia
// ---------------------------------------------------------------------------

export type AvailabilityStatus = 'available' | 'unavailable' | 'pending' | 'doubt';

export interface Availability {
  eventId: ID;
  playerId: ID;
  teamId: ID;
  status: AvailabilityStatus;
  note?: string;
  updatedAt: number;
}

export interface CallupChange {
  at: number;
  called: boolean;
}

export interface Callup {
  eventId: ID;
  playerId: ID;
  /** Equipo que convoca (puede no ser el habitual del jugador). */
  teamId: ID;
  called: boolean;
  note?: string;
  /** Si finalmente participó (registro posterior). */
  played?: boolean;
  history: CallupChange[];
  updatedAt: number;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'injured' | 'justified' | 'pending';

export interface Attendance {
  eventId: ID;
  playerId: ID;
  teamId: ID;
  date: ISODate;
  status: AttendanceStatus;
  reason?: string;
  note?: string;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Ejercicios y sesiones
// ---------------------------------------------------------------------------

export interface Exercise {
  id: ID;
  teamId: ID;
  name: string;
  description?: string;
  categories: string[];
  objectives?: string;
  players?: string;
  minPlayers?: number;
  maxPlayers?: number;
  space?: string;
  duration?: number; // minutos
  material?: string;
  organization?: string;
  development?: string;
  rules?: string;
  coachingPoints?: string;
  easier?: string;
  harder?: string;
  notes?: string;
  videoUrl?: string;
  boardId?: ID;
  favorite?: boolean;
  /** Procede de la biblioteca inicial (editable igualmente). */
  predefinedKey?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SessionBlock {
  id: ID;
  exerciseId?: ID;
  title: string;
  duration: number; // minutos
  notes?: string;
  responsibleIds?: ID[];
  done?: boolean;
}

export interface Session {
  id: ID;
  teamId: ID;
  eventId?: ID;
  title: string;
  date?: ISODate;
  blocks: SessionBlock[];
  notes?: string;
  objectives?: string;
  status: TrainingStatus;
  /** Copia de lo planificado al marcar la sesión como realizada. */
  plannedSnapshot?: SessionBlock[];
  postNotes?: string;
  isTemplate?: boolean;
  linkedMatchId?: ID;
  responsibleIds?: ID[];
  createdAt: number;
  updatedAt: number;
}

// ---------------------------------------------------------------------------
// Configuración por equipo
// ---------------------------------------------------------------------------

export type Complexity = 'basic' | 'intermediate' | 'advanced';

export interface ModuleToggles {
  attendance: boolean;
  availability: boolean;
  callups: boolean;
  stats: boolean;
  reports: boolean;
  observations: boolean;
  boardAdvanced: boolean;
}

export type ShortcutKey =
  | 'newSession'
  | 'library'
  | 'board'
  | 'attendance'
  | 'calendar'
  | 'roster'
  | 'weeklyPlan'
  | 'stats';

export interface PositionDef {
  id: string;
  label: string;
  short: string;
  line: 'gk' | 'def' | 'mid' | 'att';
  roles: string[];
  custom?: boolean;
}

export interface TeamSettings {
  teamId: ID;
  modules: ModuleToggles;
  exerciseComplexity: Complexity;
  boardComplexity: Complexity;
  shortcuts: ShortcutKey[];
  exerciseCategories: string[];
  absenceReasons: string[];
  positions: PositionDef[];
  /** Campos de ficha de ejercicio activados individualmente. */
  exerciseExtraFields: string[];
  hiddenPlayerFields: string[];
}

// ---------------------------------------------------------------------------
// Planning semanal (cartel para jugadores y familias)
// ---------------------------------------------------------------------------

export type PlanDayKind = 'rest' | 'training' | 'match';

/**
 * Un día del planning. Los campos que no tocan al tipo elegido se conservan:
 * si el entrenador cambia un día de entreno a partido y vuelve, no pierde nada.
 */
export interface PlanDay {
  kind: PlanDayKind;
  /** Hora de inicio del entreno o del partido. */
  start?: Time;
  /** Fin del entreno. */
  end?: Time;
  /** Hora de convocatoria. */
  meet?: Time;
  venue?: string;
  note?: string;
  /** Entreno: número de sesión («43») o un texto corto. */
  session?: string;
  /** Partido. */
  rival?: string;
  /** dataURL del escudo del rival. */
  rivalCrest?: string;
  home?: boolean;
  competition?: string;
  /** Jornada («12») o un texto corto. */
  round?: string;
  /** Desplazamiento: «Viaje en coches», «Autocar a las 15:00»… */
  travel?: string;
}

export type PlanLayout = 'horizontal' | 'list';

export interface WeeklyPlan {
  /** Una por semana: el id es el lunes de la semana. */
  id: ID;
  teamId: ID;
  weekStart: ISODate;
  teamName: string;
  /** Texto bajo el nombre, p. ej. «Temporada 2026/27». */
  subtitle?: string;
  /** Escudo propio del planning; vacío = el escudo del equipo (Ajustes). */
  crest?: string;
  /** Siete días, de lunes a domingo. */
  days: PlanDay[];
  notes?: string;
  layout: PlanLayout;
  /** Color principal (tonos apagados) y fondo del partido (tonos suaves). */
  accent: string;
  soft: string;
  /** Idioma del cartel, que puede no ser el de la app. */
  lang: 'es' | 'ca';
  createdAt: number;
  updatedAt: number;
}

/**
 * Escudo guardado por un equipo (normalmente, los de los equipos de su liga).
 * Se elige en el planning como escudo del rival.
 */
export interface TeamCrest {
  id: ID;
  teamId: ID;
  name: string;
  /** dataURL (PNG o JPEG) de 240 px como máximo. */
  image: string;
  /** Id en la biblioteca compartida (con Firebase). */
  libraryId?: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Escudo de la biblioteca compartida por todos los entrenadores (Firebase:
 * `crestLibrary/{id}`; la imagen grande va aparte, en `files/full`).
 */
export interface LibraryCrest {
  /** Huella de la imagen: el mismo escudo subido dos veces es el mismo documento. */
  id: string;
  name: string;
  /** Prefijos de las palabras del nombre, para buscar. */
  keywords: string[];
  /** Miniatura JPEG de 128 px sobre blanco. */
  thumb: string;
  createdBy: string;
  createdAt: number;
}
