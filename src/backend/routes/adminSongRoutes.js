import {Router} from 'express';
import {authenticateFollowToken} from '../middleware/authMiddleware.js';
import {AdminUserError} from '../repositories/adminUserRepository.js';
import {createAdminSongRepository} from '../repositories/adminSongRepository.js';
const invalid=()=>{throw new AdminUserError(400,'VALIDATION_ERROR');};
const validId=id=>typeof id==='string'&&/^[1-9]\d{0,18}$/.test(id)&&BigInt(id)<=9223372036854775807n;
export function adminSongTransportError(error,req,res,next) {
  if(!/^\/api\/v1\/admin\/songs(?:\/|$)/.test(req.originalUrl.split('?')[0]))return next(error);
  const bad=['entity.parse.failed','entity.too.large'].includes(error.type)||error instanceof URIError;
  res.set('Cache-Control','private, no-store');return res.status(bad?400:500).json({success:false,message:bad?'Invalid request':'Moderation unavailable',data:null,error:{code:bad?'VALIDATION_ERROR':'INTERNAL_ERROR',details:[]}});
}
export function createAdminSongRouter(repository=createAdminSongRepository()) {
  const router=Router();router.use(authenticateFollowToken);
  const handle=fn=>async(req,res)=>{
    try{res.json({success:true,message:'OK',data:await fn(req),error:null});}
    catch(error){const safe=error instanceof AdminUserError?error:new AdminUserError(500,'INTERNAL_ERROR');res.status(safe.status).json({success:false,message:safe.code,data:null,error:{code:safe.code,details:[]}});}
  };
  router.get('/',handle(req=>{
    if(Object.keys(req.query).some(k=>!['q','restricted','page'].includes(k)))invalid();
    const {q='',restricted=null,page='1'}=req.query;
    if(typeof q!=='string'||q.length>200||(restricted!==null&&!['true','false'].includes(restricted))||typeof page!=='string'||!/^[1-9]\d{0,6}$/.test(page)||Number(page)>1000000)invalid();
    return repository.list(req.followPrincipal,{q:q.trim(),restricted:restricted===null?null:restricted==='true',page:Number(page)});
  }));
  router.put('/:id',handle(req=>{
    const body=req.body;
    if(!validId(req.params.id)||Object.keys(req.query).length||!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).some(k=>!['action','reason'].includes(k))||!['restrict','restore'].includes(body.action))invalid();
    if('reason'in body&&(body.action!=='restrict'||typeof body.reason!=='string'||!body.reason.trim()||body.reason.trim().length>1000))invalid();
    return repository.moderate(req.followPrincipal,req.params.id,body.action,body.reason?.trim()??null);
  }));
  router.delete('/:id',handle(req=>{
    if(!validId(req.params.id)||Object.keys(req.query).length||Object.keys(req.body||{}).length)invalid();
    return repository.moderate(req.followPrincipal,req.params.id,'delete');
  }));
  return router;
}
export default createAdminSongRouter();
