// Migraciones para el modo local: el mismo SQL que se despliega en Supabase.
import esquema from '../../../supabase/migrations/20261005000001_esquema.sql?raw'
import funcionesBase from '../../../supabase/migrations/20261005000002_funciones_base.sql?raw'
import funcionesOperacion from '../../../supabase/migrations/20261005000003_funciones_operacion.sql?raw'
import demo from '../../../supabase/migrations/20261005000004_demo.sql?raw'
import endurecimiento from '../../../supabase/migrations/20261005000006_endurecimiento.sql?raw'
// Sprint 2 · CAP-76 (campos del evento) y CAP-77 (validaciones). Antes solo estaban en la base de pruebas.
import camposEvento from '../../../supabase/migrations/20261109000001_campos_evento.sql?raw'
import validacionesEvento from '../../../supabase/migrations/20261116000001_validaciones_evento.sql?raw'
// CAP-94 (Carlos): foto del usuario
import fotoUsuario from '../../../supabase/migrations/20261116000002_foto_usuario.sql?raw'
// CAP-78 (José): campos públicos del evento y formulario de contacto
import camposPublicos from '../../../supabase/migrations/20261117000001_campos_publicos_evento.sql?raw'
// CAP-80 (Carlos): búsqueda del catálogo por tipo, fechas y ubicación
import busquedaCatalogo from '../../../supabase/migrations/20261118000001_busqueda_catalogo.sql?raw'
// CAP-99 (Carlos): celular del usuario con consentimiento
import celularUsuario from '../../../supabase/migrations/20261119000001_celular_usuario.sql?raw'
// CAP-104 (Carlos): latitud y longitud del evento
import coordenadasEvento from '../../../supabase/migrations/20261120000001_coordenadas_evento.sql?raw'
// CAP-109 (Carlos): flyer e imagen del lugar del evento
import imagenesEvento from '../../../supabase/migrations/20261121000001_imagenes_evento.sql?raw'
// CAP-89 (Carlos): pagos manuales con verificación de la administración
import pagosManuales from '../../../supabase/migrations/20261122000001_pagos_manuales.sql?raw'
// CAP-92 (George): quién puede ver un comprobante (el bucket privado solo existe en Supabase)
import bucketComprobantes from '../../../supabase/migrations/20261122000002_bucket_comprobantes.sql?raw'
// CAP-102 (George): celulares de ejemplo en la demo (HU-18)
import demoCelulares from '../../../supabase/migrations/20261123000001_demo_celulares.sql?raw'
// CAP-114 (George): un ejemplo de cada función del Sprint 2 para mostrar el sistema
import ejemplosSprint2 from '../../../supabase/migrations/20261124000001_ejemplos_sprint2.sql?raw'
// CAP-132 (Carlos): evaluaciones de conocimiento con calificaciones (HU-21)
import evaluaciones from '../../../supabase/migrations/20261219000001_evaluaciones.sql?raw'
// CAP-113 (Carlos): la búsqueda del catálogo no distingue tildes (HU-15)
import busquedaSinTildes from '../../../supabase/migrations/20261223000001_busqueda_sin_tildes.sql?raw'

interface Ejecutor {
  exec(sql: string): Promise<unknown>
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>
}

// Solo modo local: el worker de PGlite transmite únicamente el mensaje de un error,
// así que las llamadas pasan por este envoltorio que devuelve también el código
// (hint) y el detalle como datos. La transacción de la función se revierte igual.
const RPC_LOCAL = `
create function capa.rpc_local(fn text, p jsonb) returns jsonb
language plpgsql as $$
declare
  r jsonb;
  v_msg text;
  v_hint text;
  v_det text;
begin
  if fn !~ '^[a-z_]+$' then
    raise exception 'Función no válida';
  end if;
  execute format('select public.%I($1)', fn) into r using p;
  return jsonb_build_object('r', r);
exception when others then
  get stacked diagnostics v_msg = message_text, v_hint = pg_exception_hint, v_det = pg_exception_detail;
  return jsonb_build_object('__error', jsonb_build_object('message', v_msg, 'hint', v_hint, 'detail', v_det));
end $$;
`

const SQL = [esquema, funcionesBase, funcionesOperacion, demo, endurecimiento, camposEvento, validacionesEvento, fotoUsuario, camposPublicos, busquedaCatalogo, celularUsuario, coordenadasEvento, imagenesEvento, pagosManuales, bucketComprobantes, demoCelulares, ejemplosSprint2, evaluaciones, busquedaSinTildes, RPC_LOCAL]

/** Huella del SQL: si cambia una migración, la base local se recrea. */
export const VERSION_SQL = (() => {
  let h = 0x811c9dc5
  for (const parte of SQL) {
    for (let i = 0; i < parte.length; i++) {
      h ^= parte.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
  }
  return (h >>> 0).toString(16)
})()

async function versionActual(db: Ejecutor) {
  try {
    const r = await db.query<{ v: string }>(`select valor as v from capa.meta where clave = 'version_sql'`)
    return r.rows[0]?.v ?? null
  } catch {
    return null
  }
}

/** Borra todo y vuelve a crear la base con los datos de demostración. */
export async function recrear(db: Ejecutor) {
  await db.exec(`
    drop schema if exists capa cascade;
    drop schema if exists public cascade;
    drop schema if exists extensions cascade;
    create schema public;
    create schema extensions;
  `)
  for (const parte of SQL) await db.exec(parte)
  await db.exec(`
    create table capa.meta (clave text primary key, valor text not null);
    insert into capa.meta values ('version_sql', '${VERSION_SQL}');
  `)
  await db.query('select capa.sembrar_demo()')
  // CAP-114: ejemplos del Sprint 2 (fuera de sembrar_demo para que las pruebas de cada tarea vean la demo base).
  await db.query('select capa.sembrar_ejemplos()')
}

export async function migrar(db: Ejecutor) {
  if ((await versionActual(db)) !== VERSION_SQL) await recrear(db)
}
