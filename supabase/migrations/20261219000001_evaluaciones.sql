-- CAPACITRON · Evaluaciones de conocimiento con calificaciones (CAP-132, HU-21). Rol: Backend (Carlos).
-- Portable (Supabase y PGlite). Requiere las migraciones del Sprint 1 y del Sprint 2.
-- En Supabase se ejecuta en el SQL Editor después de 20261124000001_ejemplos_sprint2.sql.
--
-- Qué agrega:
-- · capa.evaluaciones: una evaluación por evento (título, nota mínima de 0 a 20, fecha límite y fecha de publicación).
-- · capa.preguntas: preguntas de opción múltiple (2 a 5 opciones, una correcta) de cada evaluación.
-- · capa.intentos: lo que respondió cada participante y su nota. Un intento por persona (CA-02).
-- · Funciones públicas (todas reciben p jsonb, como el resto del sistema):
--     guardar_evaluacion ....... el organizador la crea, la edita y la publica (CA-01).
--     evaluacion_gestion ....... el organizador la ve completa, con las respuestas correctas, para editarla.
--     evaluacion_para_rendir ... el participante la ve SIN las respuestas correctas (CA-05).
--     rendir_evaluacion ........ guarda las respuestas y calcula la nota en el servidor (CA-02 y CA-03).
--     mis_evaluaciones ......... las evaluaciones de los eventos del participante, con su propia nota (CA-05).
--     calificaciones_evento .... lista de notas del evento, solo para su organizador (CA-04).
--
-- Reglas de negocio:
-- · La nota es aciertos / total × 20, con dos decimales; aprueba quien llega a la nota mínima.
-- · Solo rinde quien tiene la inscripción CONFIRMADA (pagada o gratuita), una sola vez y antes de la fecha límite.
-- · Publicada la evaluación, se puede seguir editando mientras nadie la haya rendido; con un intento ya no,
--   porque cambiaría la nota de quien ya la dio.
-- · Las respuestas correctas solo salen en evaluacion_gestion (organizador). Ni evaluacion_para_rendir ni
--   rendir_evaluacion las devuelven: así nadie puede pasarlas a otro participante desde el navegador.
--
-- Teoría de Diseño de Software aplicada:
-- · Encapsulación (diap. 20–24): las tablas no se tocan desde el navegador; solo cambian por estas funciones,
--   que validan el rol, la inscripción y el plazo. La nota no se puede enviar desde el cliente: se calcula aquí.
-- · SRP (diap. 39–49): una función por operación (guardar, ver para editar, ver para rendir, rendir, listar).
-- · OCP (diap. 50–63): la evaluación se agrega con tablas y funciones nuevas; mis_inscripciones y los reportes
--   del Sprint 1 no se modifican (las pantallas piden mis_evaluaciones y calificaciones_evento aparte).
-- · Code smells / duplicación (diap. 33): se reutilizan capa.usuario_sesion, capa.exigir_rol,
--   capa.evento_del_organizador, capa.err, capa.auditar y capa.ahora, igual que en encuestas y pagos.

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table capa.evaluaciones (
  id             uuid primary key default gen_random_uuid(),
  -- Una sola evaluación por evento: el organizador la edita en la pestaña «Evaluación».
  evento_id      uuid not null unique references capa.eventos (id) on delete cascade,
  titulo         text not null check (length(btrim(titulo)) between 3 and 120),
  -- Escala vigesimal peruana: de 0 a 20.
  nota_minima    numeric(4, 2) not null default 11 check (nota_minima between 0 and 20),
  fecha_limite   timestamptz not null,
  publicada_en   timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table capa.preguntas (
  id             uuid primary key default gen_random_uuid(),
  evaluacion_id  uuid not null references capa.evaluaciones (id) on delete cascade,
  orden          int not null check (orden >= 1),
  enunciado      text not null check (length(btrim(enunciado)) between 1 and 300),
  -- Lista de textos: ["opción A", "opción B", ...].
  opciones       jsonb not null check (jsonb_typeof(opciones) = 'array' and jsonb_array_length(opciones) between 2 and 5),
  -- Posición (desde 0) de la opción correcta dentro de «opciones».
  correcta       int not null check (correcta >= 0),
  unique (evaluacion_id, orden)
);

create table capa.intentos (
  id              uuid primary key default gen_random_uuid(),
  evaluacion_id   uuid not null references capa.evaluaciones (id) on delete cascade,
  usuario_id      uuid not null references capa.usuarios (id),
  inscripcion_id  uuid not null references capa.inscripciones (id),
  -- Lista con la opción elegida en cada pregunta, en el orden de las preguntas.
  respuestas      jsonb not null check (jsonb_typeof(respuestas) = 'array'),
  aciertos        int not null check (aciertos >= 0),
  total           int not null check (total >= 1),
  nota            numeric(4, 2) not null check (nota between 0 and 20),
  aprobado        boolean not null,
  rendido_en      timestamptz not null,
  -- CA-02: una sola vez por persona.
  unique (evaluacion_id, usuario_id)
);

create index intentos_evaluacion on capa.intentos (evaluacion_id);

-- ---------------------------------------------------------------------------
-- Auxiliares
-- ---------------------------------------------------------------------------

-- Estado de la evaluación para quien la ve: borrador, abierta o cerrada (por fecha límite).
create function capa.estado_evaluacion(ev capa.evaluaciones) returns text
language sql stable as $$
  select case when ev.publicada_en is null then 'borrador'
              when ev.fecha_limite <= capa.ahora() then 'cerrada'
              else 'abierta' end
$$;

-- Datos de la evaluación que puede ver cualquiera con acceso (sin preguntas).
create function capa.evaluacion_json(ev capa.evaluaciones) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', ev.id, 'evento_id', ev.evento_id, 'titulo', ev.titulo, 'nota_minima', ev.nota_minima,
    'fecha_limite', ev.fecha_limite, 'publicada_en', ev.publicada_en, 'estado', capa.estado_evaluacion(ev),
    'total_preguntas', (select count(*) from capa.preguntas q where q.evaluacion_id = ev.id))
$$;

-- Resultado de un intento. No incluye las respuestas correctas (CA-05).
create function capa.intento_json(i capa.intentos) returns jsonb
language sql stable as $$
  select case when i.id is null then null else jsonb_build_object(
    'nota', i.nota, 'aprobado', i.aprobado, 'aciertos', i.aciertos, 'total', i.total, 'rendido_en', i.rendido_en) end
$$;

-- Inscripción confirmada del usuario en el evento, o null (CA-02).
create function capa.inscripcion_confirmada(u capa.usuarios, ev uuid) returns capa.inscripciones
language sql stable as $$
  select * from capa.inscripciones i
  where i.evento_id = ev and i.usuario_id = u.id and i.estado = 'confirmada'
  limit 1
$$;

-- ---------------------------------------------------------------------------
-- CA-01 · El organizador crea, edita y publica la evaluación
-- ---------------------------------------------------------------------------

-- p: { evento_id, titulo, nota_minima, fecha_limite, preguntas: [{ enunciado, opciones: [texto], correcta }],
--      accion: 'guardar' | 'publicar' }
create function public.guardar_evaluacion(p jsonb) returns jsonb
language plpgsql security definer set search_path = capa, extensions, public as $$
declare
  u capa.usuarios := capa.usuario_sesion(p);
  e capa.eventos;
  ev capa.evaluaciones;
  v_titulo text := btrim(coalesce(capa.txt(p, 'titulo'), ''));
  v_nota numeric;
  v_limite timestamptz;
  v_preg jsonb := coalesce(p -> 'preguntas', '[]'::jsonb);
  v_accion text := coalesce(capa.txt(p, 'accion'), 'guardar');
  q jsonb;
  v_ops jsonb;
  v_corr int;
  n int := 0;
  k int;
begin
  perform capa.exigir_rol(u, 'organizador');
  -- Bloquea la fila del evento: dos pestañas guardando a la vez no mezclan preguntas.
  e := capa.evento_del_organizador(u, capa.txt(p, 'evento_id')::uuid, true);
  if e.estado = 'cancelado' then
    perform capa.err('El evento está cancelado.', 'VALIDACION');
  end if;
  if v_accion not in ('guardar', 'publicar') then
    perform capa.err('Acción no válida.', 'VALIDACION');
  end if;

  -- Validaciones de los campos (el frontend marca en rojo los que vengan en «campos»).
  if length(v_titulo) < 3 or length(v_titulo) > 120 then
    perform capa.err('El título debe tener entre 3 y 120 caracteres.', 'CAMPOS', '{"campos":["titulo"]}');
  end if;
  begin
    v_nota := (p ->> 'nota_minima')::numeric;
  exception when others then
    v_nota := null;
  end;
  if v_nota is null or v_nota < 0 or v_nota > 20 then
    perform capa.err('La nota mínima debe estar entre 0 y 20.', 'CAMPOS', '{"campos":["nota_minima"]}');
  end if;
  begin
    v_limite := (p ->> 'fecha_limite')::timestamptz;
  exception when others then
    v_limite := null;
  end;
  if v_limite is null then
    perform capa.err('Indica la fecha límite.', 'CAMPOS', '{"campos":["fecha_limite"]}');
  end if;
  if v_limite <= capa.ahora() then
    perform capa.err('La fecha límite debe ser futura.', 'CAMPOS', '{"campos":["fecha_limite"]}');
  end if;
  if jsonb_typeof(v_preg) <> 'array' or jsonb_array_length(v_preg) = 0 then
    perform capa.err('Agrega al menos una pregunta.', 'CAMPOS', '{"campos":["preguntas"]}');
  end if;
  if jsonb_array_length(v_preg) > 30 then
    perform capa.err('La evaluación admite como máximo 30 preguntas.', 'CAMPOS', '{"campos":["preguntas"]}');
  end if;
  for q in select * from jsonb_array_elements(v_preg) loop
    n := n + 1;
    if length(btrim(coalesce(q ->> 'enunciado', ''))) = 0 or length(btrim(q ->> 'enunciado')) > 300 then
      perform capa.err(format('La pregunta %s necesita un enunciado de hasta 300 caracteres.', n), 'CAMPOS',
        jsonb_build_object('campos', jsonb_build_array('preguntas'), 'pregunta', n));
    end if;
    v_ops := q -> 'opciones';
    if v_ops is null or jsonb_typeof(v_ops) <> 'array' or jsonb_array_length(v_ops) not between 2 and 5 then
      perform capa.err(format('La pregunta %s debe tener entre 2 y 5 opciones.', n), 'CAMPOS',
        jsonb_build_object('campos', jsonb_build_array('preguntas'), 'pregunta', n));
    end if;
    if exists (select 1 from jsonb_array_elements(v_ops) o
               where jsonb_typeof(o) <> 'string' or length(btrim(o #>> '{}')) = 0 or length(o #>> '{}') > 150) then
      perform capa.err(format('Las opciones de la pregunta %s no pueden estar vacías ni pasar de 150 caracteres.', n), 'CAMPOS',
        jsonb_build_object('campos', jsonb_build_array('preguntas'), 'pregunta', n));
    end if;
    select count(*) - count(distinct lower(btrim(o #>> '{}'))) into k from jsonb_array_elements(v_ops) o;
    if k > 0 then
      perform capa.err(format('La pregunta %s tiene opciones repetidas.', n), 'CAMPOS',
        jsonb_build_object('campos', jsonb_build_array('preguntas'), 'pregunta', n));
    end if;
    begin
      v_corr := (q ->> 'correcta')::int;
    exception when others then
      v_corr := null;
    end;
    if v_corr is null or v_corr < 0 or v_corr >= jsonb_array_length(v_ops) then
      perform capa.err(format('Marca la opción correcta de la pregunta %s.', n), 'CAMPOS',
        jsonb_build_object('campos', jsonb_build_array('preguntas'), 'pregunta', n));
    end if;
  end loop;

  select * into ev from capa.evaluaciones where evento_id = e.id for update;
  if found and exists (select 1 from capa.intentos i where i.evaluacion_id = ev.id) then
    perform capa.err('Ya hay participantes que rindieron la evaluación: no se puede modificar.', 'VALIDACION');
  end if;

  if not found then
    insert into capa.evaluaciones (evento_id, titulo, nota_minima, fecha_limite)
    values (e.id, v_titulo, v_nota, v_limite) returning * into ev;
  else
    update capa.evaluaciones set titulo = v_titulo, nota_minima = v_nota, fecha_limite = v_limite, actualizado_en = capa.ahora()
    where id = ev.id returning * into ev;
    delete from capa.preguntas where evaluacion_id = ev.id;
  end if;

  insert into capa.preguntas (evaluacion_id, orden, enunciado, opciones, correcta)
  select ev.id, x.ord::int, btrim(x.q ->> 'enunciado'),
         (select jsonb_agg(to_jsonb(btrim(o)) order by o_ord) from jsonb_array_elements_text(x.q -> 'opciones') with ordinality as t(o, o_ord)),
         (x.q ->> 'correcta')::int
  from jsonb_array_elements(v_preg) with ordinality as x(q, ord);

  if v_accion = 'publicar' and ev.publicada_en is null then
    update capa.evaluaciones set publicada_en = capa.ahora() where id = ev.id returning * into ev;
    perform capa.auditar(u, 'Publicó una evaluación', 'evento', e.id::text, ev.titulo);
  end if;

  return public.evaluacion_gestion(jsonb_build_object('token', p ->> 'token', 'evento_id', e.id));
end $$;

-- Vista del organizador para editar: incluye la opción correcta de cada pregunta.
create function public.evaluacion_gestion(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = capa, extensions, public as $$
declare
  u capa.usuarios := capa.usuario_sesion(p);
  e capa.eventos;
  ev capa.evaluaciones;
begin
  perform capa.exigir_rol(u, 'organizador');
  e := capa.evento_del_organizador(u, capa.txt(p, 'evento_id')::uuid);
  select * into ev from capa.evaluaciones where evento_id = e.id;
  if not found then
    return jsonb_build_object('configurada', false, 'evaluacion', null, 'preguntas', '[]'::jsonb, 'rendidas', 0);
  end if;
  return jsonb_build_object(
    'configurada', true,
    'evaluacion', capa.evaluacion_json(ev),
    'preguntas', (select coalesce(jsonb_agg(jsonb_build_object('enunciado', q.enunciado, 'opciones', q.opciones,
                                                               'correcta', q.correcta) order by q.orden), '[]'::jsonb)
                  from capa.preguntas q where q.evaluacion_id = ev.id),
    'rendidas', (select count(*) from capa.intentos i where i.evaluacion_id = ev.id));
end $$;

-- ---------------------------------------------------------------------------
-- CA-02, CA-03 y CA-05 · El participante rinde la evaluación
-- ---------------------------------------------------------------------------

-- p: { evento_id }. Devuelve las preguntas SIN la opción correcta, o el resultado si ya la rindió.
create function public.evaluacion_para_rendir(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = capa, extensions, public as $$
declare
  u capa.usuarios := capa.usuario_sesion(p);
  e capa.eventos;
  ev capa.evaluaciones;
  it capa.intentos;
begin
  select * into e from capa.eventos where id = capa.txt(p, 'evento_id')::uuid;
  if not found then
    perform capa.err('No encontramos el evento.', 'NO_ENCONTRADO');
  end if;
  if e.organizador_id = u.id then
    return jsonb_build_object('es_organizador', true, 'evento', capa.evento_json(e));
  end if;
  if (capa.inscripcion_confirmada(u, e.id)).id is null then
    perform capa.err('La evaluación es solo para participantes con la inscripción confirmada.', 'PROHIBIDO');
  end if;
  select * into ev from capa.evaluaciones where evento_id = e.id;
  if not found or ev.publicada_en is null then
    return jsonb_build_object('disponible', false, 'evento', capa.evento_json(e),
      'mensaje', 'El organizador todavía no publicó la evaluación de este evento.');
  end if;
  select * into it from capa.intentos where evaluacion_id = ev.id and usuario_id = u.id;
  return jsonb_build_object(
    'disponible', true,
    'evento', capa.evento_json(e),
    'evaluacion', capa.evaluacion_json(ev),
    'resultado', capa.intento_json(it),
    -- Las preguntas solo se mandan si todavía puede rendirla, y nunca con «correcta» (CA-05).
    'preguntas', case when it.id is null and capa.estado_evaluacion(ev) = 'abierta' then
      (select coalesce(jsonb_agg(jsonb_build_object('enunciado', q.enunciado, 'opciones', q.opciones) order by q.orden), '[]'::jsonb)
       from capa.preguntas q where q.evaluacion_id = ev.id)
      else '[]'::jsonb end);
end $$;

-- p: { evento_id, respuestas: [índice de la opción elegida en cada pregunta] }
create function public.rendir_evaluacion(p jsonb) returns jsonb
language plpgsql security definer set search_path = capa, extensions, public as $$
declare
  u capa.usuarios := capa.usuario_sesion(p);
  ins capa.inscripciones;
  ev capa.evaluaciones;
  it capa.intentos;
  v_resp jsonb := coalesce(p -> 'respuestas', '[]'::jsonb);
  v_total int;
  v_aciertos int;
  v_nota numeric(4, 2);
begin
  select * into ev from capa.evaluaciones where evento_id = capa.txt(p, 'evento_id')::uuid for update;
  if not found or ev.publicada_en is null then
    perform capa.err('Esta evaluación todavía no está disponible.', 'NO_DISPONIBLE');
  end if;
  ins := capa.inscripcion_confirmada(u, ev.evento_id);
  if ins.id is null then
    perform capa.err('La evaluación es solo para participantes con la inscripción confirmada.', 'PROHIBIDO');
  end if;
  if exists (select 1 from capa.intentos i where i.evaluacion_id = ev.id and i.usuario_id = u.id) then
    perform capa.err('Ya rendiste esta evaluación: solo se permite un intento.', 'YA_RENDIDA');
  end if;
  if ev.fecha_limite <= capa.ahora() then
    perform capa.err('La evaluación cerró el ' || capa.fmt_fecha(ev.fecha_limite) || '.', 'CERRADA');
  end if;

  select count(*) into v_total from capa.preguntas where evaluacion_id = ev.id;
  if jsonb_typeof(v_resp) <> 'array' or jsonb_array_length(v_resp) <> v_total then
    perform capa.err('Responde todas las preguntas antes de enviar.', 'CAMPOS', '{"campos":["respuestas"]}');
  end if;
  if exists (select 1 from jsonb_array_elements(v_resp) r where jsonb_typeof(r) <> 'number') then
    perform capa.err('Responde todas las preguntas antes de enviar.', 'CAMPOS', '{"campos":["respuestas"]}');
  end if;

  -- CA-03: la nota se calcula aquí con las respuestas correctas guardadas; el navegador nunca la envía.
  select count(*) filter (where (r.valor #>> '{}')::numeric = q.correcta) into v_aciertos
  from capa.preguntas q
  join jsonb_array_elements(v_resp) with ordinality as r(valor, ord) on r.ord = q.orden
  where q.evaluacion_id = ev.id;
  v_nota := round(v_aciertos::numeric * 20 / v_total, 2);

  insert into capa.intentos (evaluacion_id, usuario_id, inscripcion_id, respuestas, aciertos, total, nota, aprobado, rendido_en)
  values (ev.id, u.id, ins.id, v_resp, v_aciertos, v_total, v_nota, v_nota >= ev.nota_minima, capa.ahora())
  returning * into it;

  return jsonb_build_object('resultado', capa.intento_json(it), 'nota_minima', ev.nota_minima);
end $$;

-- Evaluaciones publicadas de los eventos donde el usuario está confirmado, con su propia nota (CA-05).
create function public.mis_evaluaciones(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = capa, extensions, public as $$
declare
  u capa.usuarios := capa.usuario_sesion(p);
begin
  return (select coalesce(jsonb_agg(capa.evaluacion_json(ev) || jsonb_build_object('resultado', capa.intento_json(it))
                                    order by ev.fecha_limite), '[]'::jsonb)
          from capa.evaluaciones ev
          join capa.inscripciones i on i.evento_id = ev.evento_id and i.usuario_id = u.id and i.estado = 'confirmada'
          left join capa.intentos it on it.evaluacion_id = ev.id and it.usuario_id = u.id
          where ev.publicada_en is not null);
end $$;

-- ---------------------------------------------------------------------------
-- CA-04 · Calificaciones del evento (solo su organizador)
-- ---------------------------------------------------------------------------

-- p: { evento_id }. Lista a todos los confirmados: con nota si la rindieron, «pendiente» si no.
create function public.calificaciones_evento(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = capa, extensions, public as $$
declare
  u capa.usuarios := capa.usuario_sesion(p);
  e capa.eventos;
  ev capa.evaluaciones;
  v_filas jsonb;
begin
  perform capa.exigir_rol(u, 'organizador');
  e := capa.evento_del_organizador(u, capa.txt(p, 'evento_id')::uuid);
  select * into ev from capa.evaluaciones where evento_id = e.id;
  if not found then
    return jsonb_build_object('evaluacion', null, 'filas', '[]'::jsonb,
      'resumen', jsonb_build_object('participantes', 0, 'rendidas', 0, 'aprobados', 0, 'promedio', null));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'nombre', capa.nombre_completo(us), 'correo', us.correo,
           'nota', it.nota, 'aprobado', it.aprobado, 'aciertos', it.aciertos, 'total', it.total, 'rendido_en', it.rendido_en)
         order by us.apellidos, us.nombres), '[]'::jsonb)
    into v_filas
  from capa.inscripciones i
  join capa.usuarios us on us.id = i.usuario_id
  left join capa.intentos it on it.evaluacion_id = ev.id and it.usuario_id = us.id
  where i.evento_id = e.id and i.estado = 'confirmada';
  return jsonb_build_object(
    'evaluacion', capa.evaluacion_json(ev),
    'filas', v_filas,
    'resumen', (select jsonb_build_object(
                  'participantes', jsonb_array_length(v_filas),
                  'rendidas', count(*), 'aprobados', count(*) filter (where aprobado),
                  'promedio', round(avg(nota), 2))
                from capa.intentos where evaluacion_id = ev.id));
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function public.guardar_evaluacion(jsonb), public.evaluacion_gestion(jsonb),
      public.evaluacion_para_rendir(jsonb), public.rendir_evaluacion(jsonb), public.mis_evaluaciones(jsonb),
      public.calificaciones_evento(jsonb) to anon, authenticated';
  end if;
end $$;
