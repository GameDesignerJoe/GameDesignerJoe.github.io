// Ship It! talking to GitHub: read a file in the repo, write it back as a commit on main.
// The token is one you make yourself (fine-grained, this repo only, Contents: read and write).
// It lives in this browser's localStorage and goes nowhere except api.github.com.
var GH=(function(){
  var TK="shipit.token";
  function token(){ try{ return localStorage.getItem(TK)||""; }catch(e){ return ""; } }
  function setToken(t){ try{ if(t) localStorage.setItem(TK,t); else localStorage.removeItem(TK); }catch(e){} }
  function enc(path){ return path.split("/").map(encodeURIComponent).join("/"); }
  function api(path, opts){
    opts=opts||{};
    var h={"Accept":"application/vnd.github+json"}, t=token();
    if(t) h["Authorization"]="Bearer "+t;
    if(opts.body) h["Content-Type"]="application/json";
    return fetch("https://api.github.com/repos/"+REPO+(path?"/"+path:""), {method:opts.method||"GET", headers:h, body:opts.body?JSON.stringify(opts.body):undefined})
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){
        if(!r.ok){ var e=new Error(j.message||("GitHub said "+r.status)); e.status=r.status; throw e; }
        return j; }); });
  }
  function decode(b64){
    var bin=atob(String(b64).replace(/\s/g,"")), u=new Uint8Array(bin.length), i;
    for(i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
    return new TextDecoder().decode(u);
  }
  function encode(s){
    var u=new TextEncoder().encode(s), bin="", i;
    for(i=0;i<u.length;i+=0x8000) bin+=String.fromCharCode.apply(null, u.subarray(i,i+0x8000));
    return btoa(bin);
  }
  // { text, sha }: the sha is what makes a later save refuse if the file moved on meanwhile
  function get(path){
    return api("contents/"+enc(path)+"?ref=main&t="+Date.now()).then(function(j){
      if(j.encoding!=="base64") throw new Error("That file is too big to open here.");
      return {text:decode(j.content), sha:j.sha};
    });
  }
  function put(path, text, sha, message){
    return api("contents/"+enc(path), {method:"PUT", body:{message:message, content:encode(text), sha:sha, branch:"main"}})
      .then(function(j){ return {sha:j.content&&j.content.sha}; });
  }
  // true / false / null (GitHub didn't say)
  function canWrite(){
    return api("").then(function(j){ return j.permissions ? !!j.permissions.push : null; });
  }
  // Which hop fails? Plain request first (is GitHub reachable at all?), then with the token.
  function diagnose(){
    var url="https://api.github.com/repos/"+REPO, out=[];
    return fetch(url).then(function(r){ out.push("Reaching GitHub without the token: ok ("+r.status+")."); }, function(e){ out.push("Reaching GitHub without the token: blocked ("+e.message+"). This browser or a content blocker is stopping requests to api.github.com."); })
      .then(function(){ return fetch(url,{headers:{"Authorization":"Bearer "+token()}}).then(function(r){ out.push("With the token: GitHub answered "+r.status+(r.status===200?" (good).":r.status===401?" (the token is wrong or expired).":" (the token can't see this repository).")); }, function(e){ out.push("With the token: blocked ("+e.message+"). Sending the token is what fails, which usually means the browser's privacy protection."); }); })
      .then(function(){ return out.join(" "); });
  }
  // Every file path in the repo, kept for two minutes so opening several projects asks once.
  var treeAt=0, treeMem=null;
  function tree(){
    if(treeMem && Date.now()-treeAt<120e3) return Promise.resolve(treeMem);
    return api("git/trees/main?recursive=1").then(function(j){
      treeMem=(j.tree||[]).filter(function(x){ return x.type==="blob"; }).map(function(x){ return x.path; }); treeAt=Date.now(); return treeMem;
    });
  }
  return {tree:tree, token:token, setToken:setToken, diagnose:diagnose, get:get, put:put, canWrite:canWrite};
})();
