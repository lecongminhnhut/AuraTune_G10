import {apiFetch} from './sessionApiClient.js';
import {AdminUserApiError} from './adminUserApi.js';
export function createAdminStatsApi({request=apiFetch}={}) {
  return {async read(signal) {
    let response,body;
    try{response=await request('/admin/stats',{signal,cache:'no-store'});body=await response.json();}
    catch(error){if(error.name==='AbortError')throw error;throw new AdminUserApiError('UNAVAILABLE');}
    if(!response.ok||body.success!==true)throw new AdminUserApiError(body.error?.code||'UNAVAILABLE');
    const metrics={};
    for(const key of ['users','artists','tracks','plays']) {
      const metric=body.data?.metrics?.[key];
      if(metric?.status==='available'&&typeof metric.value==='string'&&/^(0|[1-9]\d*)$/.test(metric.value)&&typeof metric.calculatedAt==='string'&&Number.isFinite(Date.parse(metric.calculatedAt)))metrics[key]={status:'available',value:metric.value,calculatedAt:metric.calculatedAt};
      else if(metric?.status==='unavailable'&&metric.value===null&&metric.calculatedAt===null)metrics[key]={status:'unavailable',value:null,calculatedAt:null};
      else throw new AdminUserApiError('INVALID_RESPONSE');
    }
    return metrics;
  }};
}
export const adminStatsApi=createAdminStatsApi();
