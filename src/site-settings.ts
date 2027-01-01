import type {NeonQueryFunction} from '@neondatabase/serverless';
import {defaults,type SiteSettings} from './shared';
type Sql=NeonQueryFunction<false,false>;

async function ensureSiteSettings(sql:Sql){
 await sql`CREATE TABLE IF NOT EXISTS site_settings (id text PRIMARY KEY, value jsonb NOT NULL CHECK (jsonb_typeof(value)='object'), updated_at timestamptz NOT NULL DEFAULT now())`;
}

// PostgreSQL is authoritative after the first migration. Never fall back to
// stale pricing or admissions settings when the connection fails.
export async function readSiteSettings(sql:Sql,readLegacy:()=>Promise<SiteSettings|undefined>):Promise<SiteSettings>{
 const read=()=>sql`SELECT value, xmin::text AS revision FROM site_settings WHERE id='public'`;
 let rows:Awaited<ReturnType<typeof read>>;
 try{rows=await read()}catch(e){if((e as {code?:string})?.code!=='42P01')throw e;await ensureSiteSettings(sql);rows=await read()}
 if(rows[0])return {...defaults,...rows[0].value,revision:rows[0].revision};
 const legacy={...defaults,...await readLegacy()};
 const inserted=await sql`INSERT INTO site_settings(id,value) VALUES('public',${JSON.stringify(legacy)}::jsonb) ON CONFLICT(id) DO NOTHING RETURNING value, xmin::text AS revision`;
 if(inserted[0])return {...defaults,...inserted[0].value,revision:inserted[0].revision};
 // A concurrent reader or admin publication may have inserted newer data.
 rows=await read();if(!rows[0])throw new Error('Site settings could not be initialized');return {...defaults,...rows[0].value,revision:rows[0].revision};
}
export async function writeSiteSettings(sql:Sql,v:SiteSettings,expected?:string){
 if(expected!==undefined){
  const [saved]=await sql`UPDATE site_settings SET value=${JSON.stringify(v)}::jsonb,updated_at=now() WHERE id='public' AND xmin::text=${expected} RETURNING value,xmin::text AS revision`;
  return saved?{...defaults,...saved.value,revision:saved.revision} as SiteSettings:null;
 }
 await ensureSiteSettings(sql);
 const [saved]=await sql`INSERT INTO site_settings(id,value) VALUES('public',${JSON.stringify(v)}::jsonb) ON CONFLICT(id) DO UPDATE SET value=EXCLUDED.value,updated_at=now() RETURNING value, xmin::text AS revision`;if(!saved)throw new Error('Site settings were not saved');return {...defaults,...saved.value,revision:saved.revision} as SiteSettings;
}

// Read the public page and photo revision in one round trip. Only a new
// deployment without a settings row needs the legacy MongoDB document.
export async function readPublicSettings(sql:Sql,readLegacy:()=>Promise<SiteSettings|undefined>,includeCourses=false){
 try{
  const [row]=await sql`SELECT value,
   CASE WHEN ${includeCourses}::boolean THEN (
    SELECT jsonb_agg(value || jsonb_build_object('id',substring(id from 8),'revision',xmin::text) ORDER BY updated_at DESC,id)
    FROM site_settings WHERE id LIKE 'course:%' AND value->>'published'='true'
   ) END AS listings,
   (SELECT xmin::text FROM public_site_image WHERE id='hero') AS cover_revision
   FROM site_settings WHERE id='public'`;
  if(row)return {...defaults,...row.value,coverRevision:row.cover_revision??'default',listings:row.listings??undefined};
 }catch(error){
  if((error as {code?:string}).code!=='42P01')throw error;
 }
 return {...await readSiteSettings(sql,readLegacy),coverRevision:'default'};
}
