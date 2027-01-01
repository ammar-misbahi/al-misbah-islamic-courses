import type {NeonQueryFunction} from '@neondatabase/serverless';
import type {CourseListing,ListingInput} from './catalog';
type Sql=NeonQueryFunction<false,false>;

// Owner setup creates these two tables. Each listing has its own revision and
// shares a namespaced key with its photo, separate from 'public' and 'hero'.
export async function listCourses(sql:Sql):Promise<CourseListing[]>{
 const rows=await sql`SELECT substring(id from 8) AS id,xmin::text AS revision,value
  FROM site_settings WHERE id LIKE 'course:%' ORDER BY updated_at DESC,id`;
 return rows.map(row=>({...row.value,id:row.id,revision:row.revision}));
}
export async function courseImage(sql:Sql,id:string,owner:boolean){
 const [row]=await sql`SELECT encode(p.bytes,'hex') AS hex FROM public_site_image p
  JOIN site_settings s ON s.id=p.id WHERE p.id=${'course:'+id}
  AND (${owner}::boolean OR s.value->>'published'='true')`;
 return row?.hex as string|undefined;
}
export async function saveListing(sql:Sql,id:string,data:ListingInput,revision:string,hex?:string){
 const key='course:'+id,value=JSON.stringify(data);
 // One statement per change. An outdated edit cannot replace the current photo.
 const [saved]=!revision?
  await sql`WITH created AS (
   INSERT INTO site_settings(id,value) VALUES (${key},${value}::jsonb)
   ON CONFLICT(id) DO NOTHING RETURNING id,xmin::text AS revision
  ), photo AS (
   INSERT INTO public_site_image(id,bytes,size_bytes)
   SELECT id,decode(${hex!},'hex'),${hex!.length/2} FROM created
  ) SELECT revision FROM created`:
  await sql`WITH updated AS (
   UPDATE site_settings SET value=${value}::jsonb,updated_at=now()
   WHERE id=${key} AND xmin::text=${revision} RETURNING id,xmin::text AS revision
  ), photo AS (
   UPDATE public_site_image p SET bytes=decode(${hex??''},'hex'),size_bytes=${(hex?.length||0)/2}
   FROM updated WHERE p.id=updated.id AND ${!!hex}::boolean
  ) SELECT revision FROM updated`;
 return saved?{...data,id,revision:String(saved.revision)}:null;
}
export async function deleteListing(sql:Sql,id:string,revision:string){
 const [removed]=await sql`WITH removed AS (
  DELETE FROM site_settings WHERE id=${'course:'+id} AND xmin::text=${revision} RETURNING id
 ), photo AS (
  DELETE FROM public_site_image WHERE id IN (SELECT id FROM removed)
 ) SELECT id FROM removed`;
 return !!removed;
}
