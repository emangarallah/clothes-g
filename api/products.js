import { db, body, send, requireAdmin } from "./_lib.js";
export default async function handler(req,res) {
 try {
  if(req.method==="GET") {
   const q=await db().query("SELECT id,name_ar,name_en,description_ar,description_en,price_aed,created_at FROM makhwar_products WHERE is_active=true ORDER BY sort_order ASC,created_at DESC");
   return send(res,200,{products:q.rows.map(p=>({...p,price_aed:Number(p.price_aed),image_url:"/api/image?id="+p.id}))});
  }
  if(req.method!=="POST"&&req.method!=="PUT"&&req.method!=="DELETE"){res.setHeader("Allow","GET, POST, PUT, DELETE");return send(res,405,{error:"Method not allowed"});}
  if(!requireAdmin(req,res)) return;
  const data=await body(req);
  if(req.method==="DELETE") {await db().query("DELETE FROM makhwar_products WHERE id=$1",[Number(data.id)]);return send(res,200,{deleted:true});}
  const name=String(data.name_ar||"").trim(), price=Number(data.price_aed);
  if(!name||!Number.isFinite(price)||price<0) return send(res,400,{error:"الاسم والسعر مطلوبان"});
  let image= data.image_base64 ? Buffer.from(String(data.image_base64).replace(/^data:image\/(?:webp|jpeg|png);base64,/,""),"base64") : null;
  if(image && image.length>1400000) return send(res,413,{error:"الصورة كبيرة؛ قلّل حجمها ثم أعد المحاولة"});
  const mime=String(data.image_mime||"image/webp");
  if(image && !["image/webp","image/jpeg","image/png"].includes(mime)) return send(res,400,{error:"صيغة الصورة غير مدعومة"});
  if(req.method==="POST"&&!image) return send(res,400,{error:"صورة المخور مطلوبة"});
  if(req.method==="POST") {
   const q=await db().query("INSERT INTO makhwar_products(name_ar,name_en,description_ar,description_en,price_aed,image_data,image_mime) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",[name,String(data.name_en||""),String(data.description_ar||""),String(data.description_en||""),price,image,mime]);
   return send(res,201,{created:true,id:q.rows[0].id});
  }
  if(image) await db().query("UPDATE makhwar_products SET name_ar=$1,name_en=$2,description_ar=$3,description_en=$4,price_aed=$5,image_data=$6,image_mime=$7,updated_at=NOW() WHERE id=$8",[name,String(data.name_en||""),String(data.description_ar||""),String(data.description_en||""),price,image,mime,Number(data.id)]);
  else await db().query("UPDATE makhwar_products SET name_ar=$1,name_en=$2,description_ar=$3,description_en=$4,price_aed=$5,updated_at=NOW() WHERE id=$6",[name,String(data.name_en||""),String(data.description_ar||""),String(data.description_en||""),price,Number(data.id)]);
  return send(res,200,{updated:true});
 } catch(e){console.error("products api",e);return send(res,500,{error:"تعذر تنفيذ العملية"});}
}