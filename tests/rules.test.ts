/// <reference types="node" />
/**
 * Pruebas de las reglas de seguridad de Firestore contra el emulador.
 * Se ejecutan con `npm run test:rules` (arranca el emulador y las lanza);
 * con `npm test` se omiten si no hay emulador.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import { permissionsFor } from '../src/domain/defaults';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const DAY = 86_400_000;

const OWNER = 'owner';
const ASSIST = 'assist'; // ayudante con permisos limitados
const OUTSIDER = 'outsider';
const NEWBIE = 'newbie';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

const team = (id = 't1') => ({
  id,
  name: 'Infantil A',
  category: 'Infantil',
  colors: { primary: '#000', secondary: '#fff' },
  ownerUid: OWNER,
  memberUids: [OWNER],
  members: { [OWNER]: { name: 'Ana', role: 'Entrenador principal', permissions: permissionsFor('Entrenador principal'), joinedAt: 1 } },
  createdAt: 1,
  updatedAt: 1,
});

const limited = {
  ...permissionsFor('Segundo entrenador'),
  viewPlayers: false,
  editPlayers: false,
  manageSettings: false,
  editExercises: true,
  editTactics: false,
};

describe.skipIf(!emulator)('reglas de Firestore', () => {
  let env: RulesTestEnvironment;
  const db = (uid?: string) => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore());

  beforeAll(async () => {
    const [host, port] = emulator!.split(':');
    env = await initializeTestEnvironment({
      projectId: 'demo-misterpizarra',
      firestore: { rules: readFileSync('firestore.rules', 'utf8'), host, port: Number(port) },
    });
  });

  afterAll(async () => {
    await env?.cleanup();
  });

  /** Equipo t1 con propietario y un ayudante con permisos limitados. */
  beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
      const f = ctx.firestore();
      const t = team();
      t.memberUids.push(ASSIST);
      (t.members as Record<string, unknown>)[ASSIST] = { name: 'Bea', role: 'Segundo entrenador', permissions: limited, joinedAt: 2 };
      await f.doc('teams/t1').set(t);
      await f.doc('teams/t1/players/p1').set({ id: 'p1', teamId: 't1', firstName: 'Leo' });
      await f.doc('teams/t1/exercises/e1').set({ id: 'e1', teamId: 't1', name: 'Rondo' });
      await f.doc('teams/t1/events/ev1').set({ id: 'ev1', teamId: 't1', date: '2026-12-16' });
      await f.doc('invites/ABCDEFGH23').set({
        code: 'ABCDEFGH23',
        teamId: 't1',
        teamName: 'Infantil A',
        role: 'Preparador físico',
        permissions: limited,
        createdBy: OWNER,
        createdAt: Date.now(),
        expiresAt: Date.now() + 7 * DAY,
      });
      await f.doc('invites/OLDOLDOLD2').set({
        code: 'OLDOLDOLD2',
        teamId: 't1',
        teamName: 'Infantil A',
        role: 'Delegado',
        permissions: limited,
        createdBy: OWNER,
        createdAt: 0,
        expiresAt: Date.now() - DAY,
      });
    });
  });

  it('crear un equipo propio junto con sus datos en un mismo lote', async () => {
    const f = db(NEWBIE);
    const t = { ...team('t2'), ownerUid: NEWBIE, memberUids: [NEWBIE], members: { [NEWBIE]: team().members[OWNER] } };
    const b = f.batch();
    b.set(f.doc('teams/t2'), t);
    b.set(f.doc('teams/t2/seasons/s1'), { id: 's1', teamId: 't2' });
    b.set(f.doc('teams/t2/events/a'), { id: 'a', teamId: 't2' });
    await assertSucceeds(b.commit());
  });

  it('no se puede crear un equipo a nombre de otro ni con otros miembros', async () => {
    const f = db(NEWBIE);
    await assertFails(f.doc('teams/t3').set({ ...team('t3') }));
    await assertFails(
      f.doc('teams/t4').set({ ...team('t4'), ownerUid: NEWBIE, memberUids: [NEWBIE, OUTSIDER], members: {} }),
    );
  });

  it('sin sesión o sin pertenecer al equipo no se lee nada', async () => {
    await assertFails(db().doc('teams/t1').get());
    await assertFails(db(OUTSIDER).doc('teams/t1').get());
    await assertFails(db(OUTSIDER).collection('teams/t1/exercises').get());
    await assertFails(db(OUTSIDER).doc('teams/t1/players/p1').get());
  });

  it('la lista de equipos solo devuelve los propios', async () => {
    await assertSucceeds(db(ASSIST).collection('teams').where('memberUids', 'array-contains', ASSIST).get());
    await assertFails(db(ASSIST).collection('teams').get());
  });

  it('los datos de jugadores solo los ve quien tiene permiso', async () => {
    await assertSucceeds(db(OWNER).collection('teams/t1/players').get());
    await assertFails(db(ASSIST).collection('teams/t1/players').get());
    await assertFails(db(ASSIST).doc('teams/t1/players/p1').get());
    await assertSucceeds(db(ASSIST).collection('teams/t1/exercises').get());
    await assertSucceeds(db(ASSIST).doc('teams/t1/events/ev1').get());
  });

  it('las escrituras respetan los permisos por función', async () => {
    const f = db(ASSIST);
    await assertSucceeds(f.doc('teams/t1/exercises/e2').set({ id: 'e2', teamId: 't1', name: 'Nuevo' }));
    await assertSucceeds(f.doc('teams/t1/boards/b1').set({ id: 'b1', teamId: 't1', kind: 'exercise' }));
    await assertFails(f.doc('teams/t1/boards/b2').set({ id: 'b2', teamId: 't1', kind: 'tactic' }));
    await assertFails(f.doc('teams/t1/players/p2').set({ id: 'p2', teamId: 't1' }));
    await assertFails(f.doc('teams/t1/settings/main').set({ teamId: 't1' }));
    await assertFails(f.doc('teams/t1').update({ name: 'Otro' }));
    await assertFails(f.doc('teams/t1/unknown/x').set({ id: 'x', teamId: 't1' }));
  });

  it('un documento no puede declarar otro equipo', async () => {
    await assertFails(db(OWNER).doc('teams/t1/exercises/e3').set({ id: 'e3', teamId: 'otro' }));
  });

  it('el propietario cambia permisos, pero nadie puede quitarle', async () => {
    const f = db(OWNER);
    await assertSucceeds(
      f.doc('teams/t1').update(new firebase.firestore.FieldPath('members', ASSIST, 'permissions', 'viewPlayers'), true),
    );
    await assertSucceeds(db(ASSIST).doc('teams/t1/players/p1').get());
    await assertFails(
      f.doc('teams/t1').update({
        memberUids: firebase.firestore.FieldValue.arrayRemove(OWNER),
        [`members.${OWNER}`]: firebase.firestore.FieldValue.delete(),
      }),
    );
  });

  it('unirse con una invitación vigente y con sus permisos exactos', async () => {
    const f = db(NEWBIE);
    const ref = f.doc('teams/t1');
    const member = { name: 'Carla', role: 'Preparador físico', permissions: limited, joinedAt: Date.now() };
    const join = (code: string, m: object) =>
      ref.update(
        new firebase.firestore.FieldPath('members', NEWBIE),
        m,
        'memberUids',
        firebase.firestore.FieldValue.arrayUnion(NEWBIE),
        'joinInvite',
        code,
      );
    await assertFails(join('NOEXISTE00', member));
    await assertFails(join('OLDOLDOLD2', { ...member, role: 'Delegado' }));
    await assertFails(join('ABCDEFGH23', { ...member, permissions: { ...limited, manageSettings: true } }));
    await assertFails(join('ABCDEFGH23', { ...member, role: 'Entrenador principal' }));
    await assertSucceeds(join('ABCDEFGH23', member));
    await assertSucceeds(f.collection('teams/t1/exercises').get());
    await assertFails(f.collection('teams/t1/players').get());
  });

  it('al unirse no se puede tocar nada más del equipo', async () => {
    const f = db(NEWBIE);
    await assertFails(
      f.doc('teams/t1').update(
        new firebase.firestore.FieldPath('members', NEWBIE),
        { name: 'X', role: 'Preparador físico', permissions: limited, joinedAt: 1 },
        'memberUids',
        firebase.firestore.FieldValue.arrayUnion(NEWBIE),
        'joinInvite',
        'ABCDEFGH23',
        'name',
        'Equipo robado',
      ),
    );
  });

  it('un miembro puede salir; el propietario no', async () => {
    const leave = (uid: string) =>
      db(uid)
        .doc('teams/t1')
        .update(
          new firebase.firestore.FieldPath('members', uid),
          firebase.firestore.FieldValue.delete(),
          'memberUids',
          firebase.firestore.FieldValue.arrayRemove(uid),
        );
    await assertFails(leave(OWNER));
    await assertSucceeds(leave(ASSIST));
    await assertFails(db(ASSIST).collection('teams/t1/exercises').get());
  });

  it('invitaciones: las crea y gestiona solo quien configura el equipo', async () => {
    const inv = (code: string, createdBy: string) => ({
      code,
      teamId: 't1',
      teamName: 'Infantil A',
      role: 'Delegado',
      permissions: limited,
      createdBy,
      createdAt: Date.now(),
      expiresAt: Date.now() + 7 * DAY,
    });
    await assertSucceeds(db(OWNER).doc('invites/NEWCODE234').set(inv('NEWCODE234', OWNER)));
    await assertFails(db(ASSIST).doc('invites/NEWCODE567').set(inv('NEWCODE567', ASSIST)));
    await assertFails(db(OWNER).doc('invites/LONGEXP234').set({ ...inv('LONGEXP234', OWNER), expiresAt: Date.now() + 60 * DAY }));
    await assertSucceeds(db(OUTSIDER).doc('invites/ABCDEFGH23').get());
    await assertFails(db(OUTSIDER).collection('invites').where('teamId', '==', 't1').get());
    await assertSucceeds(db(OWNER).collection('invites').where('teamId', '==', 't1').get());
    await assertFails(db(ASSIST).doc('invites/ABCDEFGH23').delete());
    await assertSucceeds(db(OWNER).doc('invites/ABCDEFGH23').delete());
  });

  it('solo el propietario borra el equipo', async () => {
    await assertFails(db(ASSIST).doc('teams/t1').delete());
    await assertSucceeds(db(OWNER).doc('teams/t1').delete());
  });

  it('escudos del equipo: los ve el cuerpo técnico y nadie de fuera', async () => {
    const row = { id: 'c1', teamId: 't1', name: 'UE Rocamar', image: PNG, createdAt: 1, updatedAt: 1 };
    await assertSucceeds(db(OWNER).doc('teams/t1/crests/c1').set(row));
    await assertSucceeds(db(ASSIST).doc('teams/t1/crests/c1').get());
    await assertFails(db(OUTSIDER).doc('teams/t1/crests/c1').get());
    await assertFails(db(OUTSIDER).doc('teams/t1/crests/c2').set({ ...row, id: 'c2' }));
  });

  it('biblioteca de escudos: cualquier cuenta la lee y añade; solo quien sube un escudo lo cambia o lo borra', async () => {
    const crest = (by: string, extra: object = {}) => ({ id: 'h1', name: 'UE Rocamar', keywords: ['ue', 'ro', 'roc', 'rocamar'], thumb: JPG, createdBy: by, createdAt: 1, ...extra });
    const add = (uid: string, data: object = crest(uid), image = PNG) => {
      const f = db(uid);
      const b = f.batch();
      b.set(f.doc('crestLibrary/h1'), data);
      b.set(f.doc('crestLibrary/h1/files/full'), { image });
      return b.commit();
    };
    await assertFails(db().collection('crestLibrary').get());
    await assertFails(add(OUTSIDER, crest(OWNER)));
    await assertFails(add(OUTSIDER, crest(OUTSIDER, { extra: 1 })));
    await assertFails(add(OUTSIDER, crest(OUTSIDER, { id: 'otro' })));
    await assertFails(add(OUTSIDER, crest(OUTSIDER, { name: '' })));
    await assertFails(add(OUTSIDER, crest(OUTSIDER), 'javascript:alert(1)'));
    await assertFails(add(OUTSIDER, crest(OUTSIDER, { thumb: 'data:image/jpeg;base64,' + 'A'.repeat(70000) })));
    await assertSucceeds(add(OUTSIDER));
    // Un entrenador de otro equipo lo encuentra y lo descarga.
    await assertSucceeds(db(OWNER).collection('crestLibrary').where('keywords', 'array-contains', 'roc').get());
    await assertSucceeds(db(OWNER).doc('crestLibrary/h1/files/full').get());
    // Pero no puede pisarlo, cambiarle el nombre ni borrarlo.
    await assertFails(add(OWNER));
    await assertFails(db(OWNER).doc('crestLibrary/h1').update({ name: 'Otro' }));
    await assertFails(db(OWNER).doc('crestLibrary/h1').delete());
    await assertFails(db(OWNER).doc('crestLibrary/h1/files/full').delete());
    // Quien lo subió cambia el nombre (no la imagen) o lo borra.
    await assertSucceeds(db(OUTSIDER).doc('crestLibrary/h1').update({ name: 'UE Rocamar B', keywords: ['ue'] }));
    await assertFails(db(OUTSIDER).doc('crestLibrary/h1').update({ thumb: JPG + 'A' }));
    await assertFails(db(OUTSIDER).doc('crestLibrary/h1/files/full').set({ image: PNG }));
    await assertSucceeds(db(OUTSIDER).doc('crestLibrary/h1/files/full').delete());
    await assertSucceeds(db(OUTSIDER).doc('crestLibrary/h1').delete());
  });
});
