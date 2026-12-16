import {Router} from 'express';
import {authenticateFollowToken} from '../middleware/authMiddleware.js';
import {AdminUserError,createAdminUserRepository} from '../repositories/adminUserRepository.js';
const invalid=()=>{throw new AdminUserError(400,'VALIDATION_ERROR');};
export function adminUserTransportError(error,req,res,next) {
  if(!/^\/api\/v1\/admin\/users(?:\/|$)/.test(req.originalUrl.split('?')[0]))return next(error);
  const validation=['entity.parse.failed','entity.too.large'].includes(error.type)||error instanceof URIError;
  res.set('Cache-Control','private, no-store');
  return res.status(validation?400:500).json({success:false,message:validation?'Invalid request':'User management is unavailable.',data:null,error:{code:validation?'VALIDATION_ERROR':'INTERNAL_ERROR',details:[]}});
}
export function createAdminUserRouter(repository=createAdminUserRepository()) {
  const router=Router();
  // Signature/required claims only. Current role/session authority is checked in SQL.
  router.use(authenticateFollowToken);
  const handle=fn=>async(req,res)=>{
    try {res.json({success:true,message:'OK',data:await fn(req),error:null});}
    catch(error) {
      const safe=error instanceof AdminUserError?error:new AdminUserError(500,'INTERNAL_ERROR');
      res.status(safe.status).json({success:false,message:safe.code==='INTERNAL_ERROR'?'User management is unavailable.':safe.code,data:null,error:{code:safe.code,details:[]}});
    }
  };
  router.get('/',handle(req=>{
    if(Object.keys(req.query).some(key=>!['q','role','is_banned','page'].includes(key)))invalid();
    const {q='',role=null,is_banned=null,page='1'}=req.query;
    if(typeof q!=='string'||q.length>200||(role!==null&&!['user','artist','admin'].includes(role))||
      (is_banned!==null&&!['true','false'].includes(is_banned))||typeof page!=='string'||!/^[1-9]\d{0,6}$/.test(page)||Number(page)>1000000)invalid();
    return repository.list(req.followPrincipal,{q:q.trim(),role,banned:is_banned===null?null:is_banned==='true',page:Number(page)});
  }));
  for(const [action,banned] of [['ban',true],['unban',false]])router.put(`/:id/${action}`,handle(req=>{
    const body=req.body;
    if(Object.keys(req.query).length||!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).some(key=>!banned||key!=='reason')||
      !req.params.id||req.params.id.length>200||/[\x00-\x1f\x7f]/.test(req.params.id))invalid();
    if('reason' in body&&(typeof body.reason!=='string'||!body.reason.trim()||body.reason.trim().length>1000))invalid();
    return repository.setBan(req.followPrincipal,req.params.id,banned,body.reason?.trim()??null);
  }));
  return router;
}
export default createAdminUserRouter();
