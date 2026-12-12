export default class Loader{
    #parts;#cacheBust;#cacheBustLength;
    #prepareURL(url){
        url=String(url).trim();
        if(url.startsWith("data:")) return url;
        if(!/https?:\/\/.+/.test(url))url=window.location.origin+(url.startsWith("/")?url:"/"+url);
        if(this.#cacheBust?.trim()){
            const parsed=new URL(url);
            parsed.searchParams.append(this.#cacheBust.trim(),this.#generateCacheBust(this.#cacheBustLength));
            return parsed.toString();
        }
        else return url;
    };
    #generateCacheBust(length=30){
        const a="abcdefghijklmnopqrstuvwxyz";
        const charset=a+a.toUpperCase()+"0123456789";
        return new Array(length).fill(0).map(x=>charset[Math.floor(Math.random()*charset.length)]).join("");
    };
    constructor(parts,cacheBust,cacheBustLength){
        this.#parts=parts||[];
        this.#cacheBust=cacheBust||"c";
        this.#cacheBustLength=cacheBustLength||30;
    }
    async load(callback=(data)=>{}){
        var i=0;
        for(const part of this.#parts){
            await callback(i,this.#parts.length,await new Promise((resolve,reject)=>{
                if (part.type=="script") {
                    if (!part.src) throw new Error("No SRC present on load target.");
                    if(part.root){
                        import(this.#prepareURL(part.src)).then(res=>res.default(part.root)).then(res=>resolve({part})).catch(error=>reject({part, error}));
                    } else {
                        const el=document.createElement("script");
                        el.src=this.#prepareURL(part.src);
                        el.type=part.subtype||"text/javascript";
                        if(part.sync){
                            el.onerror=event=>reject({part,event});
                            el.onload=event=>resolve({part,event});
                        } else resolve({part});
                        document.body.appendChild(el);
                    }
                } else if (part.type=="css") {
                    const el=document.createElement("link");
                    el.rel="stylesheet";
                    if (!part.href) throw new Error("No HREF present on load target.");
                    el.href=this.#prepareURL(part.href);
                    if(part.sync){
                        el.onerror=event=>reject({part,event});
                        el.onload=event=>resolve({part,event});
                    } else resolve({part});
                    document.head.appendChild(el);
                } else if (part.type=="function") {
                    try{
                        if(typeof part.function!="function") throw new Error("No valid function present in target.");
                        const res=part.function(i,this.#parts.length,part,this.#parts);
                        resolve({part,result:res});
                    } catch (error) {
                        reject({part,error});
                    }
                } else throw new Error("Unrecognized loader type '"+part.type+"'.");
            }),this.#parts);
            i++;
        }
    }
}