import {Router} from 'express';
import {authenticateStudioToken} from '../middleware/authMiddleware.js';
import {createArtistTrackRepository} from '../repositories/artistTrackRepository.js';
import {createArtistTrackService} from '../services/artistTrackService.js';
import {createArtistTrackController} from '../controllers/artistTrackController.js';
import {validateMetadataPatch} from '../utils/artistTrackValidation.js';
import {isArtistId} from '../repositories/artistRepository.js';
import {receiveMedia} from '../middleware/mediaUploadMiddleware.js';
import {StudioError} from '../repositories/artistTrackRepository.js';
import {createArtistDashboardRepository} from '../repositories/artistDashboardRepository.js';
export function createStudioRouter(repository=createArtistTrackRepository(),{lifecycleEnabled=process.env.NODE_ENV!=='production' && process.env.STUDIO_LIFECYCLE_ENABLED==='true',uploadService=null,dashboardRepository=createArtistDashboardRepository({trackRepository:repository})}={}) {
  const router=Router();const service=createArtistTrackService(repository);
  const metadataEnabled=process.env.NODE_ENV!=='production';
  router.get('/me',authenticateStudioToken,createArtistTrackController(service,'identity'));
  router.get('/me/tracks',authenticateStudioToken,createArtistTrackController(service,'catalog',{editMetadata:metadataEnabled}));
  router.get('/me/stats',authenticateStudioToken,createArtistTrackController(service,'stats'));
  // Artist dashboard: only the signed-in account's linked artist; no owner selector is accepted.
  router.get('/me/dashboard',authenticateStudioToken,async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    try {
      const keys=Object.keys(req.query);
      if(keys.some(key=>key!=='days') || req.query.days!==undefined && !['7','30'].includes(req.query.days))throw new StudioError(400,'VALIDATION_ERROR');
      const data=await dashboardRepository.read(req.studioPrincipal,Number(req.query.days ?? 30));
      return res.json({success:true,message:'Dashboard loaded',data,error:null});
    } catch(error) {
      const status=error instanceof StudioError?error.status:500;
      const code=error instanceof StudioError?error.code:'INTERNAL_ERROR';
      return res.status(status).json({success:false,message:status===400?'Invalid request':status===401?'Authentication required':status===403?'Artist Studio unavailable':'Dashboard temporarily unavailable',data:null,error:{code,details:[]}});
    }
  });
  // No default upload service is configured: activation requires reviewed persistence and media adapters.
  router.post('/me/tracks',authenticateStudioToken,(req,res,next)=>uploadService?next():res.status(503).json({success:false,message:'Upload unavailable',data:null,error:{code:'FEATURE_UNAVAILABLE',details:[]}}),receiveMedia,async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    try {
      if(Object.keys(req.query).length || Object.keys(req.body).some(k=>!['operationId','metadata'].includes(k)))throw new TypeError('Invalid request');
      let metadata;try{metadata=JSON.parse(req.body.metadata);}catch{throw new TypeError('Invalid metadata');}
      const data=await uploadService.upload({actor:req.studioPrincipal,operationId:req.body.operationId,metadata,audio:req.file.buffer});
      return res.status(data.replayed?200:201).json({success:true,message:'Track uploaded',data,error:null});
    }catch(error){const status=error instanceof TypeError?400:error.status || 500;return res.status(status).json({success:false,message:'Upload failed',data:null,error:{code:error instanceof TypeError?'VALIDATION_ERROR':error.code || 'UPLOAD_FAILED',details:[]}});}
  });
  router.get('/me/albums',authenticateStudioToken,async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    try {if(Object.keys(req.query).length)throw new TypeError('Invalid request');const data=await service.albums(req.studioPrincipal);return res.json({success:true,message:'Albums loaded',data,error:null});}
    catch(error){const status=error instanceof TypeError?400:error.status || 500;return res.status(status).json({success:false,message:'Unable to load albums',data:null,error:{code:error instanceof TypeError?'VALIDATION_ERROR':error.code || 'INTERNAL_ERROR',details:[]}});}
  });
  router.put('/me/tracks/:id/metadata',authenticateStudioToken,async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    if(!metadataEnabled)return res.status(503).json({success:false,message:'Studio actions are unavailable',data:null,error:{code:'FEATURE_UNAVAILABLE',details:[]}});
    try {
      if(!isArtistId(req.params.id) || Object.keys(req.query).length)throw new TypeError('Invalid request');
      const patch=validateMetadataPatch(req.body);
      await service.updateMetadata(req.studioPrincipal,req.params.id,patch);
      return res.json({success:true,message:'Metadata updated',data:null,error:null});
    } catch(error) {
      const status=error instanceof TypeError?400:error.status || 500;
      const code=error instanceof TypeError?'VALIDATION_ERROR':error.code || 'INTERNAL_ERROR';
      return res.status(status).json({success:false,message:'Unable to update metadata',data:null,error:{code,details:[]}});
    }
  });
  const lifecycle=action=>async(req,res)=>{
    res.set('Cache-Control','private, no-store');
    if(!lifecycleEnabled)return res.status(503).json({success:false,message:'Studio actions are unavailable',data:null,error:{code:'FEATURE_UNAVAILABLE',details:[]}});
    try {
      if(!isArtistId(req.params.id) || Object.keys(req.query).length)throw new TypeError('Invalid request');
      const body=req.body ?? {};
      if(typeof body!=='object' || Array.isArray(body) || (action==='visibility' ? Object.keys(body).length!==1 || !['active','hidden'].includes(body.artistPreference) : Object.keys(body).length!==0))throw new TypeError('Invalid request');
      await service.lifecycle(req.studioPrincipal,req.params.id,action,action==='visibility'?body.artistPreference:null);
      return res.json({success:true,message:action==='delete'?'Track deleted':'Visibility updated',data:null,error:null});
    } catch(error) {
      const status=error instanceof TypeError?400:error.status || 500;
      return res.status(status).json({success:false,message:'Unable to update track',data:null,error:{code:error instanceof TypeError?'VALIDATION_ERROR':error.code || 'INTERNAL_ERROR',details:[]}});
    }
  };
  router.put('/me/tracks/:id/visibility',authenticateStudioToken,lifecycle('visibility'));
  router.delete('/me/tracks/:id',authenticateStudioToken,lifecycle('delete'));
  return router;
}
export default createStudioRouter();
