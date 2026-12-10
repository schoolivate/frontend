export default class Hub{
    #listeners=new Map();#emitters=new Map();#destroyed=false;
    register(name,type,targets="all",callback=(event)=>{}){
        if(this.#destroyed) return false;
        if(typeof name !=="string") throw new TypeError("Name must be a string.");
        if(typeof type !=="string") throw new TypeError("Type must be a string.");
        if(targets&&!(Array.isArray(targets)||targets=="all")) throw new TypeError("Targets must be either an array or the string \"all\".");
        if(type=="listener"&&typeof callback !=="function") throw new TypeError("Callback must be a function.");
        if(!targets) targets="all";
        if(type=="listener"){
            if(Array.from(this.#listeners.values()).find(listener=>listener.name==name)) throw new Error(`Listener with name "${name}" already exists.`);
            const sym=Symbol(name);
            this.#listeners.set(sym,{
                targets,
                name,
                sym,
                callback
            });
            return sym;
        } else if(type=="emitter"){
            if(Array.from(this.#emitters.values()).find(emitter=>emitter.name==name)) throw new Error(`Emitter with name "${name}" already exists.`);
            const sym=Symbol(name);
            this.#emitters.set(sym,{
                name,
                targets
            });
            return sym;
        } else throw new Error(`Unrecogized type "${type}".`);
    }
    async emit(emitter,data){
        if(typeof emitter !=="symbol") throw new TypeError("Emitter key must be a symbol.");
        const src=this.#emitters.get(emitter);
        if(!src) throw new Error("This emitter doesn't exist.");
        const targets=src.targets=="all"?Array.from(this.#listeners.values()):Array.from(this.#listeners.values()).filter(listener=>src.targets.includes(listener.name));
        if(Array.isArray(src.targets)&&targets.length<src.targets.length){
            throw new Error(`Emitter "${src.name}" can't find the following listeners: ${src.targets.filter(listenerName=>targets.findIndex(listener=>listener.name==listenerName)==-1).join()}`);
        }
        for(const target of targets){
            if(target.targets!="all"&&!target.targets.includes(src.name)) throw new Error(`Listener "${target.name}" doesn't want to receive inputs from emitter "${src.name}".`);
            await target.callback({src:src.name,payload:data});
        }
        return true;
    }
    unregister(key,type){
        if(this.#destroyed) return false;
        if(typeof key !=="symbol") throw new TypeError("Key must be a symbol.");
        if(typeof type !=="string") throw new TypeError("Type must be a string.");
        if(type =="listener"){
            if(this.#listeners.has(key)) {
                this.#listeners.delete(key);
                return true;
            }
            else throw new Error("This listener doesn't exist.");
        } else if(type =="emitter"){
            if(this.#emitters.has(key)) {
                this.#emitters.delete(key);
                return true;
            }
            else throw new Error("This emitter doesn't exist.");
        } else throw new Error(`Unrecogized type "${type}".`);
    }
    destroy(){
        this.#emitters.clear();
        this.#listeners.clear();
        this.#destroyed=true;
    }
}