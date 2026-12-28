import { db } from "./_lib.js";
export default async function handler(req,res){
 try{
  const id=Number(req.query?.id||new URL(req.url,"https://local").searchParams.get("id"));
  if(!Number.isInteger(id)||id<1){res.statusCode=400;return res.end("Invalid image id");}
  const q=await db().query("SELECT image_data,image_mime FROM makhwar_products WHERE id=$1 AND is_active=true",[id]);
  if(!q.rowCount){res.statusCode=404;return res.end("Not found");}
  res.statusCode=200;res.setHeader("Content-Type",q.rows[0].image_mime);res.setHeader("Cache-Control","public, max-age=300, s-maxage=3600");res.end(q.rows[0].image_data);
 }catch(e){console.error("image api",e);res.statusCode=500;res.end("Image unavailable");}
}