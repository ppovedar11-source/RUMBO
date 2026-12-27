function applicationKey(value) {
  const padded=(value+'='.repeat((4-value.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/');
  return Uint8Array.from(atob(padded),c=>c.charCodeAt(0));
}

function sameApplicationKey(subscription,publicKey) {
  const current=subscription?.options?.applicationServerKey;
  if(!current) return false;
  const actual=new Uint8Array(current), expected=applicationKey(publicKey);
  return actual.length===expected.length && actual.every((byte,index)=>byte===expected[index]);
}

export async function enablePush({registration,auth,endpoint,publicKey}) {
  if(!('PushManager' in window) || !('Notification' in window)) throw new Error('push_unsupported');
  if(Notification.permission==='denied') throw new Error('permission_denied');
  const permission=Notification.permission==='granted' ? 'granted' : await Notification.requestPermission();
  if(permission!=='granted') throw new Error('permission_denied');
  const user=auth.currentUser;
  if(!user) throw new Error('sign_in_required');
  const token=await user.getIdToken();
  let subscription=await registration.pushManager.getSubscription();
  let created=false;
  if(subscription && !sameApplicationKey(subscription,publicKey)) {
    const removed=await fetch(endpoint+'/v1/subscription',{method:'DELETE',headers:{
      'Authorization':'Bearer '+token,'Content-Type':'application/json'
    },body:JSON.stringify({endpoint:subscription.endpoint})});
    if(!removed.ok) throw new Error('registration_cleanup_failed');
    await subscription.unsubscribe();
    subscription=null;
  }
  if(!subscription) {
    subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:applicationKey(publicKey)});
    created=true;
  }
  try {
    const response=await fetch(endpoint+'/v1/subscription',{method:'POST',headers:{
      'Authorization':'Bearer '+token,'Content-Type':'application/json'
    },body:JSON.stringify(subscription)});
    if(!response.ok) throw new Error('registration_failed');
    return subscription;
  } catch(error) {
    if(created) await subscription.unsubscribe();
    throw error;
  }
}

export async function disablePush({registration,auth,endpoint}) {
  const subscription=await registration.pushManager.getSubscription();
  if(!subscription) return;
  const user=auth.currentUser;
  if(!user) throw new Error('sign_in_required');
  const response=await fetch(endpoint+'/v1/subscription',{method:'DELETE',headers:{
    'Authorization':'Bearer '+await user.getIdToken(),'Content-Type':'application/json'
  },body:JSON.stringify({endpoint:subscription.endpoint})});
  if(!response.ok) throw new Error('removal_failed');
  await subscription.unsubscribe();
}

async function reminderRequest({auth,endpoint},method,body) {
  const user=auth.currentUser;
  if(!user) throw new Error('sign_in_required');
  const response=await fetch(endpoint+'/v1/reminder',{method,headers:{
    Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'
  },body:JSON.stringify(body)});
  if(!response.ok) throw new Error(method==='POST'?'reminder_registration_failed':'reminder_cancellation_failed');
}
export function schedulePushReminder(options,reminder) {
  return reminderRequest(options,'POST',reminder);
}
export function cancelPushReminder(options,id) {
  return reminderRequest(options,'DELETE',{id});
}


export async function sendTestPush({auth,endpoint}) {
  const user=auth.currentUser;
  if(!user) throw new Error('sign_in_required');
  const response=await fetch(endpoint+'/v1/test-send',{method:'POST',headers:{
    Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'
  },body:'{}'});
  let result={};
  try { result=await response.json(); } catch {}
  if(response.status===409) throw new Error('subscription_missing');
  if(!response.ok) {
    const code=result.reason||result.error||'test_push_failed';
    const detail=result.providerStatus?' (HTTP '+result.providerStatus+')':result.detail?' ('+result.detail+')':'';
    throw new Error(code+detail);
  }
  if(!result.providerAccepted) throw new Error('provider_acceptance_unknown');
}
