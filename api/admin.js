import { db, body, send, hashPassword, verifyPassword, makeSession, requireAdmin } from "./_lib.js";
export default async function handler(req,res) {
  try {
    if(req.method!=="POST" && req.method!=="GET"){res.setHeader("Allow","GET, POST");return send(res,405,{error:"Method not allowed"});}
    if(req.method==="GET"){const email=requireAdmin(req,res);if(!email)return;return send(res,200,{authenticated:true,email});}
    const data=await body(req); const action=String(data.action||"");
    if(action==="setup") {
      if(!process.env.ADMIN_SETUP_TOKEN || data.token!==process.env.ADMIN_SETUP_TOKEN) return send(res,403,{error:"رمز التهيئة غير صحيح"});
      const email=String(data.email||"").trim().toLowerCase(), password=String(data.password||"");
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<10) return send(res,400,{error:"أدخل بريدًا صحيحًا وكلمة مرور من 10 أحرف على الأقل"});
      const q=await db().query("SELECT COUNT(*)::int AS count FROM store_admins");
      if(q.rows[0].count>0) return send(res,409,{error:"تم إنشاء حساب الإدارة مسبقًا"});
      await db().query("INSERT INTO store_admins(email,password_hash) VALUES($1,$2)",[email,hashPassword(password)]);
      return send(res,200,{created:true,message:"تم إنشاء حساب الإدارة. سجّل الدخول الآن."});
    }
    if(action==="login") {
      const email=String(data.email||"").trim().toLowerCase(), password=String(data.password||"");
      const q=await db().query("SELECT email,password_hash FROM store_admins WHERE email=$1",[email]);
      if(!q.rowCount||!verifyPassword(password,q.rows[0].password_hash)) return send(res,401,{error:"البريد أو كلمة المرور غير صحيحة"});
      const token=makeSession(email);
      return send(res,200,{authenticated:true,email},{ "Set-Cookie":`makhwar_session=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800` });
    }
    if(action==="logout") return send(res,200,{ok:true},{ "Set-Cookie":"makhwar_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0" });
    const email=requireAdmin(req,res); if(!email)return;
    return send(res,400,{error:"إجراء غير معروف"});
  } catch(e) { console.error("admin api",e); return send(res,500,{error:"حدث خطأ في الخادم"}); }
}