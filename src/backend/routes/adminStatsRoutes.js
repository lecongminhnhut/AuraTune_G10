import {Router} from 'express';
import {authenticateFollowToken} from '../middleware/authMiddleware.js';
import {AdminUserError} from '../repositories/adminUserRepository.js';
import {createAdminStatsRepository} from '../repositories/adminStatsRepository.js';
export function adminStatsTransportError(error,req,res,next) {
  if(!/^\/api\/v1\/admin\/stats(?:\/|$)/.test(req.originalUrl.split('?')[0]))return next(error);
  const invalid=['entity.parse.failed','entity.too.large'].includes(error.type)||error instanceof URIError;
  res.set('Cache-Control','private, no-store');res.status(invalid?400:500).json({success:false,message:'Statistics unavailable',data:null,error:{code:invalid?'VALIDATION_ERROR':'INTERNAL_ERROR',details:[]}});
}
export function createAdminStatsRouter(repository=createAdminStatsRepository()) {
  const router=Router();router.use(authenticateFollowToken);
  router.get('/',async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    try {
      if(Object.keys(req.query).length||Object.keys(req.body||{}).length)throw new AdminUserError(400,'VALIDATION_ERROR');
      res.json({success:true,message:'OK',data:await repository.read(req.followPrincipal),error:null});
    }catch(error){const safe=error instanceof AdminUserError?error:new AdminUserError(500,'INTERNAL_ERROR');res.status(safe.status).json({success:false,message:safe.code,data:null,error:{code:safe.code,details:[]}});}
  });return router;
}
export default createAdminStatsRouter();
