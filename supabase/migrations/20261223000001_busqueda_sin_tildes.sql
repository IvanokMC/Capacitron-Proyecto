-- CAPACITRON · Búsqueda del catálogo sin distinguir tildes (CAP-113, hallazgo H-01 de la HU-15)
-- Portable (Supabase y PGlite). Requiere 20261118000001_busqueda_catalogo.sql (CAP-80).
-- En Supabase se ejecuta después de 20261219000001_evaluaciones.sql.
--
-- Problema: «robotica» no encontraba «Robótica» y «pabellon» no encontraba «Pabellón», y en el celular
-- mucha gente escribe sin tildes. Ahora se quitan las tildes de los dos lados antes de comparar.
-- La ñ no se cambia: es otra letra, no una n con tilde («año» y «ano» son palabras distintas).
--
-- Teoría de Diseño de Software aplicada:
-- · Duplicación (diap. 33): la regla está en un solo lugar, capa.sin_tildes. La usan el patrón y las columnas.
-- · SRP (diap. 39–49): sin_tildes solo quita tildes; patron_busqueda solo arma el patrón; catalogo_eventos consulta.
-- · OCP y compatibilidad (diap. 50–63): no cambian los parámetros ni la respuesta; lo que ya se encontraba
--   con tilde se sigue encontrando.
-- · Evitar sobreingeniería (diap. 135–139): translate() viene en PostgreSQL. No se usa la extensión unaccent,
--   porque PGlite (modo local y pruebas) no la trae.
--
-- Rol: Backend (Carlos) · Tarea: CAP-113 · Historia: HU-15.

-- Quita tildes y diéresis de las vocales. `immutable`: con el mismo texto siempre da el mismo resultado.
create or replace function capa.sin_tildes(t text) returns text
language sql immutable as $$
  select translate(t, 'áéíóúüÁÉÍÓÚÜ', 'aeiouuAEIOUU')
$$;

-- Patrón para ILIKE: igual que en CAP-80 (escapa % _ y \), y además sin tildes.
create or replace function capa.patron_busqueda(t text) returns text
language sql immutable as $$
  select case when t is null then null
              else '%' || replace(replace(replace(capa.sin_tildes(t), '\', '\\'), '%', '\%'), '_', '\_') || '%' end
$$;

-- Misma consulta de CAP-80; solo cambia que cada columna de texto se compara sin tildes.
create or replace function public.catalogo_eventos(p jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path = capa, extensions, public as $$
declare
  f record := capa.filtros_catalogo(p);
  v_q text := capa.patron_busqueda(capa.txt(p, 'q'));
  v_lugar text := capa.patron_busqueda(capa.txt(p, 'ubicacion'));
  r jsonb;
begin
  select coalesce(jsonb_agg(capa.evento_json(e) order by (e.fecha_fin < capa.ahora()), e.fecha_inicio), '[]'::jsonb)
  into r
  from capa.eventos e
  where e.estado = 'publicado'
    and (coalesce((p ->> 'incluir_pasados')::boolean, false) or e.fecha_fin >= capa.ahora())
    and (capa.txt(p, 'modalidad') is null or e.modalidad = capa.txt(p, 'modalidad'))
    and (capa.txt(p, 'precio') is null
         or (capa.txt(p, 'precio') = 'gratis' and e.costo = 0)
         or (capa.txt(p, 'precio') = 'pago' and e.costo > 0))
    -- CA-01: tema en nombre, descripción, institución o nombre público del organizador, sin distinguir tildes
    and (v_q is null
         or capa.sin_tildes(e.nombre) ilike v_q
         or capa.sin_tildes(e.descripcion) ilike v_q
         or capa.sin_tildes(e.organizador_nombre) ilike v_q
         or exists (select 1 from capa.instituciones i where i.id = e.institucion_id
                    and (capa.sin_tildes(i.nombre) ilike v_q or capa.sin_tildes(i.siglas) ilike v_q)))
    -- CA-03: tipo y ubicación
    and (f.v_tipo is null or e.tipo = f.v_tipo)
    and (v_lugar is null or capa.sin_tildes(e.lugar) ilike v_lugar)
    -- CA-02: el evento inicia dentro del rango (días de Lima, ambos extremos incluidos)
    and (f.v_desde is null or e.fecha_inicio >= (f.v_desde::timestamp at time zone 'America/Lima'))
    and (f.v_hasta is null or e.fecha_inicio < ((f.v_hasta + 1)::timestamp at time zone 'America/Lima'));
  return r;
end $$;
