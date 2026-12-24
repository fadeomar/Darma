/**
 * Runs first inside every isolated project frame.
 *
 * A sandboxed frame has no storage: touching `localStorage` or
 * `document.cookie` throws, which would stop many ordinary projects. The shim
 * supplies in-memory stand-ins that vanish with the frame. It is a
 * compatibility layer only; the sandbox attribute is the security boundary.
 */
export const STORAGE_SHIM = `(function(){
  function memoryStorage(){
    var data=Object.create(null);
    var api={
      getItem:function(k){k=String(k);return k in data?data[k]:null},
      setItem:function(k,v){data[String(k)]=String(v)},
      removeItem:function(k){delete data[String(k)]},
      clear:function(){data=Object.create(null)},
      key:function(i){var keys=Object.keys(data);return i<keys.length?keys[i]:null}
    };
    return new Proxy(api,{
      get:function(t,k){if(k==="length")return Object.keys(data).length;if(k in t)return t[k];return typeof k==="string"&&k in data?data[k]:undefined},
      set:function(t,k,v){data[String(k)]=String(v);return true},
      deleteProperty:function(t,k){delete data[String(k)];return true},
      ownKeys:function(){return Object.keys(data)},
      getOwnPropertyDescriptor:function(t,k){return k in data?{value:data[k],enumerable:true,configurable:true,writable:true}:undefined}
    });
  }
  ["localStorage","sessionStorage"].forEach(function(name){
    try{window[name].length}catch(e){
      try{Object.defineProperty(window,name,{value:memoryStorage(),configurable:true})}catch(_){}
    }
  });
  try{document.cookie}catch(e){
    try{Object.defineProperty(document,"cookie",{get:function(){return ""},set:function(){},configurable:true})}catch(_){}
  }
})();`;

/** `<base>` makes "#section" links resolve to another document; scroll instead. */
export const HASH_LINK_SHIM = `document.addEventListener("click",function(e){
  var a=e.target&&e.target.closest&&e.target.closest('a[href^="#"]');
  if(!a||e.defaultPrevented)return;
  e.preventDefault();
  var id=decodeURIComponent(a.getAttribute("href").slice(1));
  var target=id&&document.getElementById(id);
  if(target)target.scrollIntoView();
});`;

export const PREVIEW_MESSAGE_SOURCE = "darma-project-preview";

export type PreviewMessage = {
  kind: "ready" | "error" | "blocked" | "warning";
  text: string;
};

/** Reports problems to the editor. `channel` ties messages to one preview run. */
export function diagnosticsShim(channel: string): string {
  return `(function(){
  var count=0;
  function send(kind,text){
    if(count++>50)return;
    parent.postMessage({source:${JSON.stringify(PREVIEW_MESSAGE_SOURCE)},channel:${JSON.stringify(channel)},kind:kind,text:String(text).slice(0,500)},"*");
  }
  addEventListener("error",function(e){
    if(e.message)send("error",e.message+(e.lineno?" (line "+e.lineno+")":""));
    else if(e.target&&e.target!==window)send("error","Could not load "+(e.target.src||e.target.href||e.target.tagName));
  },true);
  addEventListener("unhandledrejection",function(e){send("error","Unhandled promise rejection: "+(e.reason&&e.reason.message||e.reason))});
  document.addEventListener("securitypolicyviolation",function(e){send("blocked",(e.blockedURI||"inline")+" ("+e.effectiveDirective+")")});
  var original=console.error;
  console.error=function(){send("error",Array.prototype.map.call(arguments,function(x){return x&&x.message||String(x)}).join(" "));original.apply(console,arguments)};
  ["alert","confirm","prompt"].forEach(function(name){
    window[name]=function(message){send("warning",name+"() is not available in Explore projects: "+message);return name==="confirm"?false:name==="prompt"?null:undefined};
  });
  addEventListener("load",function(){send("ready","")});
})();`;
}

/** Narrows an untrusted postMessage payload. Callers must also check event.source. */
export function parsePreviewMessage(data: unknown, channel: string): PreviewMessage | null {
  if (!data || typeof data !== "object") return null;
  const value = data as Record<string, unknown>;
  if (value.source !== PREVIEW_MESSAGE_SOURCE || value.channel !== channel) return null;
  if (typeof value.text !== "string") return null;
  if (value.kind !== "ready" && value.kind !== "error" && value.kind !== "blocked" && value.kind !== "warning") return null;
  return { kind: value.kind, text: value.text.slice(0, 500) };
}
